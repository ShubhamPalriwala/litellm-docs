---
slug: okta-agent-identity
title: "Okta Agent Identity on the LiteLLM AI Gateway"
subtitle: "Static API keys were built for services, not agents. Bind each agent to its own Okta app so LiteLLM can verify every hop, isolate tool credentials, and trace every call back to a person."
date: 2026-12-15T09:00:00
authors:
  - shrey
description: "Bind each AI agent to its own Okta app on the LiteLLM AI Gateway. Verify every call, trace multi-agent delegation chains, and isolate MCP tool credentials."
image: ./hero.png
image_alt: "Okta agent identity on LiteLLM: Okta above the LiteLLM AI Gateway with three agents connected"
tags: [agents, identity, okta, mcp, ai-gateway]
hide_table_of_contents: true
---

import {OverviewDiagram, DemoVideo, TokenInspector, ActorChainExplorer, ToolsAuthDiagram, SessionLog} from './diagrams';

*Last Updated: December 2026*

Static API keys worked for a decade because services had simple identities. One backend held one key, called one endpoint, and owned the bill.

AI agents broke that assumption. An agent calls a model, delegates a lookup to a subagent, and reaches into Linear or an internal database on behalf of a signed-in engineer. Hand that chain a shared virtual key and every question security asks after an incident has the same useless answer: the key was valid.

Okta agent identity gives every agent its own Okta application. LiteLLM issues no virtual key to rotate or leak. On every model and MCP call, the AI Gateway verifies the agent's signed Okta token, bounds the request to the agent's own grants, and writes the agent, the human, and every hand-off in between to the spend log.

Available in the upcoming LiteLLM v1.114.0 release.

<OverviewDiagram />

{/* truncate */}

## Why static keys fail once agents start delegating

A virtual key proves one thing: the caller possessed a secret string. It cannot tell you whether the call came from your main assistant, a research subagent it spawned three seconds ago, or a nightly cron job.

That blindness compounds when something goes wrong. If one subagent starts hammering an internal MCP tool, you cannot turn it off without rotating the shared key and taking down every healthy agent that holds it. If an engineer leaves a team, the key they used through an assistant keeps working until someone hunts it down.

Moving identity into Okta changes the unit of trust from a shared secret to a short-lived, signed assertion. Each agent holds its own Okta app. When a human is in the loop, the token names both the agent and the human. When work crosses from one agent to another, Okta appends the new agent to the token instead of erasing the old one.

## Watch a real run before opening the hood

Everything below comes from a live run against a real Okta org, a Linear workspace, an internal spend service, and `gpt-5.4-mini`. The recording shows the gateway config, agent registration, two user questions (one hitting Cross App Access, one delegating to a research subagent calling Linear), and the logs that landed in LiteLLM.

<DemoVideo />

## Inside the token: how the AI Gateway knows who is calling

The agent sends its Okta access token in the `Authorization` header, in the exact slot a virtual key used to occupy.

```bash keep-model-ids
curl https://litellm.example.com/v1/chat/completions \
  -H "Authorization: Bearer $OKTA_ACCESS_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"model": "gpt-5.4-mini", "messages": [{"role": "user", "content": "What did my agents spend this week?"}]}'
```

Every Okta access token that reaches LiteLLM carries four structural claims: `cid`, `uid`, `sub`, and optionally `act`. LiteLLM reads those four fields before doing anything else, because their combination determines whether a human is in the room:

- **`ClientCredentials` (`autonomous`):** `cid` is present, `uid` is absent, and `sub == cid`. The agent is acting on its own, like a nightly triage worker.
- **`Person` (`delegated`):** `cid` and `uid` are present with no `act` claim. A signed-in user invoked an Okta app bound directly to the agent.
- **`Actor` (`delegated` with delegation chain):** `cid`, `uid`, and a nested RFC 8693 `act` object are all present. The agent obtained this token via OAuth token exchange on behalf of a signed-in user.

Click any token shape and claim below to trace how raw JWT fields map to the checks LiteLLM runs.

<TokenInspector />

### Five checks, and two traps they close

Once LiteLLM classifies the token, every request runs through five ordered checks. The first check that fails stops the request and returns HTTP `403` with the exact reason (or `503` if the policy store is unreachable).

| Step | What LiteLLM verifies | HTTP 403 reason on failure |
| :--- | :--- | :--- |
| **1. Signature, `iss`, `aud`** | Validates the JWT against cached Okta JWKS keys and an opted-in issuer with an explicit audience | Invalid signature, issuer, or audience |
| **2. Active & retired binding** | Resolves `(okta_org, cid)` or `act.sub` against active bindings and `retired_identities` | `Agent is disabled or no longer bound to an identity` / `Token does not match the registered Okta application` |
| **3. Execution mode** | Confirms the token shape matches the agent's `autonomous`, `delegated`, or `both` setting | `Agent is not enabled for this execution mode` |
| **4. Required scopes** | Confirms every entry in `required_scopes` appears in the token's `scp` array | `Token lacks the required scopes` |
| **5. User & team grant** | Maps `uid` to an existing LiteLLM user and checks team access to the agent | `Select a team that grants access to this agent using x-litellm-team-id` |

The interesting engineering is in two edge cases that naive JWT gateways get wrong.

**First, permissions never union upward.** When a LiteLLM admin invokes a delegated assistant, LiteLLM verifies that the admin exists and belongs to a team granted access to that assistant. Then it discards the admin's broader permissions for the call. The request runs with the agent's `object_permission` (its granted models and MCP access groups) and nothing else. A prompt injection against a narrow assistant never inherits the caller's admin privileges.

**Second, unbound apps fail closed.** Whenever you unbind an Okta app from an agent or rotate its binding, LiteLLM records `(provider, issuer, tenant_id, client_id)` in `retired_identities`. If a still-valid Okta JWT from that disabled or unbound app hits the gateway, LiteLLM catches the retired entry and returns `403`. Without that table, the token would look like an ordinary user JWT and silently fall through to normal user auth.

## When one agent hands work to another

Multi-agent systems fail auditability at the first hand-off. If an assistant forwards its own token to a research subagent, the gateway sees the assistant's `cid` and loses sight of the subagent completely.

Instead, the subagent performs a second OAuth token exchange with Okta, sending the parent token alongside its own client secret. Okta mints a fresh token with the subagent as the outermost `act.sub` and nests the assistant and the original chat app underneath it.

LiteLLM walks nested RFC 8693 `act` claims up to five hops deep. It verifies that the outermost `act.sub` and `cid` point to the same active Okta binding (`client_id` or `workload_principal_id`), checks the subagent's execution mode, and flattens the chain newest-first into `agent_actor_chain`.

<ActorChainExplorer />

## Stopping the agent's token at the gateway

Giving an agent a token that downstream tools also accept turns every agent into a confused deputy. If the agent can reach Linear or an internal billing service directly with its Okta JWT, the gateway loses control over what gets called.

In LiteLLM, the agent's Okta token terminates at the AI Gateway. Upstream MCP servers never see it. Each server declares its own `auth_type` in `config.yaml`, and LiteLLM acquires the credential that specific server expects.

<ToolsAuthDiagram />

In our recorded run, one user session crossed two different auth boundaries without handing the agent a single tool secret:

1. **Linear (`auth_type: oauth2`, `authorization_code`):** Each engineer connects Linear once. When the research subagent calls `linear_peruser/list_issues`, LiteLLM attaches that engineer's stored Linear token so Linear enforces their workspace permissions.
2. **Internal spend service (`auth_type: oauth2_id_jag`):** The service accepts tokens only from its own authorization server, which trusts Okta. LiteLLM sends the user's SSO ID token to Okta, gets back an ID-JAG (Identity Assertion JWT Authorization Grant), and redeems it at the spend service's `/as/token` endpoint. Because the Okta admin already approved the cross-app connection, the user never sees a consent screen.

The same ID-JAG mechanism works in reverse too. An agent can post an ID-JAG to LiteLLM's `POST /token` to obtain a LiteLLM credential stamped with the agent ID and current binding `revision`. LiteLLM rechecks the live agent and revision on every subsequent call.

## What lands in the log, and how you pull the plug

Every model and MCP call writes five attribution fields into LiteLLM's spend log metadata: `actor_agent_id`, `billing_agent_id`, `agent_execution_mode`, `verified_human_user_id`, and `agent_actor_chain`.

Filter the recorded session below by agent or call type, and click any row to inspect the exact metadata written to the log.

<SessionLog />

### The revocation gap, and how LiteLLM closes it

Validating JWTs locally against cached Okta JWKS keys keeps the hot path fast, because LiteLLM never calls Okta per request. That speed creates a classic distributed-systems tradeoff: if you deactivate an app in Okta, Okta stops minting new tokens, but any token already issued stays cryptographically valid until it expires.

To stop an agent immediately, disable it in LiteLLM (or unbind its identity). Because LiteLLM checks the live binding status and `revision` UUID on every request, the agent's very next call returns `403`, whether it sends a cached Okta JWT or a stamped ID-JAG session token.

## Set it up in six steps

You need one Okta app per agent, two blocks in `config.yaml`, and two API calls.

### 1. Create the Okta authorization server and apps

Create a custom authorization server under **Security -> API**. Give it an explicit audience for LiteLLM (such as `api://litellm`) and an agent scope (such as `litellm.agent`). Then create one Okta app per agent and copy its `client_id`:

- **Autonomous agents:** API Services app with the `client_credentials` grant.
- **Delegated agents and subagents:** API Services app with the OAuth `token_exchange` grant. Users sign in through a separate web app (such as your chat UI), because Okta refuses token exchange between two web apps.

### 2. Opt in the Okta issuer

```yaml title="config.yaml"
general_settings:
  enable_jwt_auth: true
  litellm_jwtauth:
    issuers:
      - issuer: "https://acme.okta.com/oauth2/aus1example"
        audience: "api://litellm"
        agent_identity_provider: okta
        okta_org: acme
        user_id_jwt_field: uid
```

`issuer` must be a custom Okta authorization server URL (`/oauth2/<id>`) matching the token's `iss`. LiteLLM rejects any Okta agent issuer that omits `audience`. Setting `user_id_jwt_field: uid` maps delegated calls by Okta user ID, so each person's LiteLLM `user_id` must match their Okta `uid`.

### 3. Register the agent and bind its Okta app

```bash keep-model-ids
curl -X POST https://litellm.example.com/v1/agents \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "agent_name": "assistant-agent",
    "identity": {
      "provider": "okta",
      "issuer": "https://acme.okta.com/oauth2/aus1example",
      "client_id": "0oa1assistant",
      "required_scopes": ["litellm.agent"]
    },
    "execution_mode": "delegated",
    "object_permission": {
      "models": ["gpt-5.4-mini"],
      "mcp_access_groups": ["agent-tools"]
    }
  }'
```

The agent's Okta client secret never leaves the agent runtime or reaches LiteLLM. LiteLLM requires at least one granted model on an Okta-bound agent. You can create the same binding in the Admin UI under **Agents -> Add New Agent -> Agent Identity (Okta)**.

### 4. Grant the agent to the user's team

Delegated agents can act only for users whose team has an explicit grant for that agent:

```bash
curl -X POST https://litellm.example.com/team/update \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "team_id": "<team_id>",
    "object_permission": {
      "agents": ["<agent_id_from_step_3>"],
      "mcp_access_groups": ["agent-tools"]
    }
  }'
```

### 5. Wire up isolated MCP servers

```yaml title="config.yaml"
mcp_servers:
  linear_peruser:
    url: https://mcp.linear.app/mcp/readonly
    transport: http
    auth_type: oauth2
    oauth2_flow: authorization_code
    client_id: os.environ/LINEAR_MCP_CLIENT_ID
    client_secret: os.environ/LINEAR_MCP_CLIENT_SECRET
    issuer: https://mcp.linear.app
    authorization_url: https://mcp.linear.app/authorize
    token_url: https://mcp.linear.app/token
    scopes: ["read"]
    access_groups: ["agent-tools"]
  spend_service:
    url: https://spend.internal.example.com/mcp
    transport: http
    auth_type: oauth2_id_jag
    token_exchange_endpoint: https://acme.okta.com/oauth2/v1/token
    id_jag_resource_token_endpoint: https://spend.internal.example.com/as/token
    client_id: os.environ/XAA_CLIENT_ID
    client_secret: os.environ/XAA_CLIENT_SECRET
    audience: https://spend.internal.example.com/as
    scopes: ["litellm:mcp"]
    access_groups: ["agent-tools"]
```

An `oauth2_id_jag` server requires SSO on the gateway so LiteLLM holds each user's SSO ID token, and its `audience` must match the target service's authorization server issuer. The [MCP ID-JAG guide](https://docs.litellm.ai/docs/mcp_id_jag) documents each field.

### 6. Send a request and check the Logs page

Call `/v1/chat/completions` or an MCP endpoint with `Authorization: Bearer $OKTA_ACCESS_TOKEN`, then open **Logs** in the LiteLLM UI. You will see `actor_agent_id`, `agent_execution_mode`, `verified_human_user_id`, and `agent_actor_chain` populated on the request.

---

## Frequently Asked Questions

### Does LiteLLM call Okta on every request?

No. LiteLLM caches Okta's JWKS keys and verifies token signatures locally. Active binding status, execution mode, and team grants are checked against LiteLLM's own policy state on every call so disabling an agent takes effect immediately.

### How deep can subagent delegation chains go?

Up to five actors deep. LiteLLM walks nested RFC 8693 `act` claims, verifies that the outermost `act.sub` matches both `cid` and an active Okta binding, and logs the full chain newest-first in `agent_actor_chain`.

### Is Okta agent identity available in LiteLLM OSS?

Okta agent identity builds on LiteLLM's [JWT auth](https://docs.litellm.ai/docs/proxy/token_auth), which is part of [LiteLLM Enterprise](https://litellm.ai/enterprise).

## Recommended Reading

- [LiteLLM AI Gateway overview](https://docs.litellm.ai/docs/simple_proxy)
- [JWT authentication on the LiteLLM proxy](https://docs.litellm.ai/docs/proxy/token_auth)
- [Cross App Access (ID-JAG) for MCP servers](https://docs.litellm.ai/docs/mcp_id_jag)
