---
slug: okta-agent-identity
title: "Okta Agent Identity on the LiteLLM AI Gateway"
subtitle: "Agents sign in to LiteLLM with Okta instead of static virtual keys. Every model and MCP call is verified and attributed to the agent and user."
date: 2026-12-15T09:00:00
authors:
  - shrey
description: "Authenticate AI agents to the LiteLLM AI Gateway with Okta instead of static virtual keys. Verify every call, isolate MCP credentials, and log actor chains."
image: ./hero.png
image_alt: "Okta agent identity on LiteLLM: Okta above the LiteLLM AI Gateway with three agents connected"
tags: [agents, identity, okta, mcp, ai-gateway]
hide_table_of_contents: true
---

import {OverviewDiagram, DemoVideo, TokenInspector, ActorChainExplorer, ToolsAuthDiagram, SessionLog} from './diagrams';

*Last Updated: December 2026*

Enterprise AI Gateway deployments running dozens of agents hit a hard ceiling with static virtual keys. A virtual key proves only that the caller holds a secret string; it cannot identify which agent made the request, which human the agent acted for, or which upstream agent delegated the work.

With Okta agent identity, each agent authenticates to the LiteLLM AI Gateway using its own Okta application. LiteLLM issues no static key to rotate or leak. On every model and MCP call, LiteLLM verifies the Okta JWT against the agent's active binding, restricts execution to the agent's own grants, and records both the agent and the delegated human in the spend log.

Available in the upcoming LiteLLM v1.114.0 release.

<OverviewDiagram />

{/* truncate */}

## Why static virtual keys break down in multi-agent production

When teams share a virtual key across an assistant and its subagents, audit trails collapse into one credential. If a subagent calls an internal MCP tool on behalf of an engineer, the gateway cannot tell whether the request came from the top-level assistant, a delegated subagent, or a background job.

Rotating or revoking that key also creates blast radius. Disabling a misbehaving subagent forces a key rotation across every agent sharing the credential, or leaves previously issued credentials active until manual cleanup.

Okta agent identity replaces static keys with short-lived, signed Okta tokens bound directly to each registered agent in LiteLLM. Every request carries cryptographic proof of the calling application, the human subject when delegated, and the chain of agents that handed off the work.

## End-to-end run on a live Okta org

The recording below captures a real run against a live Okta org, a Linear workspace, an internal spend service, and `gpt-5.4-mini`. It walks through the gateway config, agent registration, two user prompts (one hitting Cross App Access, one delegating to a research subagent calling Linear), and the resulting spend log.

<DemoVideo />

## How the AI Gateway classifies and verifies Okta tokens

The agent sends its Okta access token in the `Authorization` header where a virtual key used to go.

```bash keep-model-ids
curl https://litellm.example.com/v1/chat/completions \
  -H "Authorization: Bearer $OKTA_ACCESS_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"model": "gpt-5.4-mini", "messages": [{"role": "user", "content": "What did my agents spend this week?"}]}'
```

LiteLLM reads four structural claims (`cid`, `uid`, `sub`, and `act`) to classify every Okta access token into one of three shapes:

- **`ClientCredentials` (`autonomous`):** `cid` is present, `uid` is absent, and `sub == cid`. Used by headless workers such as a nightly triage bot.
- **`Person` (`delegated`):** `cid` and `uid` are present with no `act` claim. Issued when a human signs in through an Okta app bound directly to the agent.
- **`Actor` (`delegated` with delegation chain):** `cid`, `uid`, and a nested RFC 8693 `act` object are present. Issued through OAuth token exchange when an assistant or subagent acts for a signed-in user.

Inspect each token shape and click any claim below to see the exact rule LiteLLM enforces on it.

<TokenInspector />

### Request verification order

LiteLLM runs five ordered checks on every request and stops at the first failure with HTTP `403` (or `503` if the identity policy store is unreachable):

| Step | What LiteLLM checks | HTTP 403 reason on failure |
| :--- | :--- | :--- |
| **1. Signature, `iss`, `aud`** | Verifies the JWT against cached Okta JWKS keys and an opted-in issuer with an explicit audience | Invalid signature, issuer, or audience |
| **2. Active & retired binding** | Resolves `(okta_org, cid)` or `act.sub` against active bindings and `retired_identities` | `Agent is disabled or no longer bound to an identity` / `Token does not match the registered Okta application` |
| **3. Execution mode** | Confirms the token shape matches the agent's `autonomous`, `delegated`, or `both` setting | `Agent is not enabled for this execution mode` |
| **4. Required scopes** | Confirms every entry in `required_scopes` appears in the token's `scp` array | `Token lacks the required scopes` |
| **5. User & team grant** | Maps `uid` to an existing LiteLLM user and checks team access to the agent | `Select a team that grants access to this agent using x-litellm-team-id` |

Two design choices prevent silent privilege escalation in production:

**Permissions never union upward.** For delegated calls, LiteLLM verifies that the human user exists and belongs to a team granted access to that agent. Once verified, the call can use only the models and MCP access groups assigned to the agent's `object_permission`. An agent acting for a LiteLLM admin receives the agent's grants and nothing more.

**Retired bindings fail closed.** Whenever you unbind an Okta app from an agent or rotate its binding, LiteLLM records `(provider, issuer, tenant_id, client_id)` in `retired_identities`. If a still-valid Okta token from a disabled or unbound app hits the gateway, LiteLLM matches the retired entry and returns `403` ("Agent is disabled or no longer bound to an identity") instead of letting the token fall through to ordinary user JWT auth.

## Multi-hop delegation and RFC 8693 actor chains

When an assistant hands a task to a subagent, the subagent must never reuse the assistant's token as-is. Instead, the subagent sends the parent token plus its own client secret to Okta's token exchange endpoint. Okta mints a new token with the subagent as the outermost `act.sub` and nests the previous actors inside it.

LiteLLM parses nested `act` claims up to five hops deep, verifies that the outermost `act.sub` and `cid` both belong to the same active Okta binding (`client_id` or `workload_principal_id`), rejects any mode mismatch, and flattens the full chain newest-first into `agent_actor_chain`.

<ActorChainExplorer />

## Tool credential isolation across MCP servers

The agent's Okta token stops at the LiteLLM AI Gateway. Upstream MCP servers never receive it.

Each MCP server declares its own `auth_type` in `config.yaml`, and LiteLLM acquires the exact credential that server expects. The agent holds one short-lived Okta token; LiteLLM isolates every downstream credential behind the gateway boundary.

<ToolsAuthDiagram />

In the recorded run, two MCP servers authenticated in two distinct ways without exposing either credential to the agent:

1. **Linear (`auth_type: oauth2`, `authorization_code`):** Each user connects Linear once. When the research subagent calls `linear_peruser/list_issues`, LiteLLM attaches that user's stored Linear token so Linear enforces their workspace permissions.
2. **Internal spend service (`auth_type: oauth2_id_jag`):** The service accepts tokens only from its own authorization server, which trusts Okta. LiteLLM sends the user's SSO ID token to Okta, receives an ID-JAG (Identity Assertion JWT Authorization Grant), and redeems it at the spend service's `/as/token` endpoint. No consent screen appears because the Okta admin already authorized the cross-app connection.

An agent can also use Cross App Access to authenticate to LiteLLM itself by posting an ID-JAG to `POST /token`. LiteLLM stamps the resulting credential with the agent ID and current binding `revision`, then rechecks the live agent and revision on every subsequent request.

## Audit trails and instant revocation

Every model and MCP call writes five attribution fields into LiteLLM's spend log metadata: `actor_agent_id`, `billing_agent_id`, `agent_execution_mode`, `verified_human_user_id`, and `agent_actor_chain`.

Explore the recorded session log below by agent or call type, and click any row to inspect its stored metadata.

<SessionLog />

### Stopping a misbehaving agent immediately

Deactivating an app in Okta stops Okta from minting new tokens, but already-issued JWTs remain cryptographically valid until expiry because LiteLLM verifies signatures against cached Okta JWKS keys without calling Okta per request.

To cut off an agent immediately, disable it in LiteLLM (or unbind its identity). Because LiteLLM checks the live binding and `revision` on every request, the agent's very next call returns `403`, whether it presents a cached Okta access token or a stamped ID-JAG session credential.

## Production setup in six steps

You need one Okta app per agent, two blocks in `config.yaml`, and two LiteLLM API calls.

### 1. Create the Okta authorization server and apps

Create a custom authorization server under **Security -> API**. Configure an explicit audience for LiteLLM (for example `api://litellm`) and an agent scope (for example `litellm.agent`). Then create one Okta app per agent and note its `client_id`:

- **Autonomous agents:** API Services app with the `client_credentials` grant.
- **Delegated agents and subagents:** API Services app with the OAuth `token_exchange` grant. Users sign in through a separate web app (such as your chat UI), because Okta refuses token exchange between two web apps.

### 2. Opt in the Okta issuer in `config.yaml`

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

`issuer` must use a custom Okta authorization server URL (`/oauth2/<id>`) and match the token's `iss`. LiteLLM rejects any Okta agent issuer that omits `audience`. Setting `user_id_jwt_field: uid` maps delegated calls by Okta user ID, so each user's LiteLLM `user_id` must match their Okta `uid`.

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

The agent's Okta client secret never leaves the agent runtime or touches LiteLLM. LiteLLM requires at least one granted model on an Okta-bound agent. You can also configure the same binding in the Admin UI under **Agents -> Add New Agent -> Agent Identity (Okta)**.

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

### 5. Configure isolated MCP tool credentials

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

An `oauth2_id_jag` server requires SSO on the gateway so LiteLLM holds each user's SSO ID token, and its `audience` must match the target service's authorization server issuer. See the [MCP ID-JAG guide](https://docs.litellm.ai/docs/mcp_id_jag) for every field.

### 6. Send a call and verify attribution

Call `/v1/chat/completions` or an MCP endpoint with `Authorization: Bearer $OKTA_ACCESS_TOKEN`, then open **Logs** in the LiteLLM UI. Confirm `actor_agent_id`, `agent_execution_mode`, `verified_human_user_id`, and `agent_actor_chain` appear in the request metadata.

## Key Takeaways

- Each agent authenticates with its own Okta application; LiteLLM issues no static virtual keys to rotate or leak.
- Every request passes five fail-closed checks (JWKS/`iss`/`aud`, active and retired binding, execution mode, required scopes, and user/team grant) and returns HTTP `403` with the exact failure reason.
- Delegated agents never inherit a user's broader permissions; an agent acting for an admin stays bounded to its own `object_permission` grants.
- RFC 8693 `act` chains are verified up to five hops deep and logged newest-first alongside `actor_agent_id` and `verified_human_user_id`.
- Disabling an agent in LiteLLM blocks its next request immediately, even before cached Okta JWTs expire.

---

## Frequently Asked Questions

### Does Okta token verification call Okta on every request?

No. LiteLLM caches Okta's JWKS signing keys and validates JWT signatures locally on the gateway hot path. Active binding status, execution mode, and team grants are checked against LiteLLM's policy state on every request so disabling an agent takes effect immediately.

### What happens if a disabled agent sends an unexpired Okta JWT?

LiteLLM checks the `retired_identities` table in addition to active bindings. Even if the Okta token signature is still valid and unexpired, the request fails closed with HTTP `403` ("Agent is disabled or no longer bound to an identity") rather than falling back to regular user JWT authentication.

### How deep can subagent delegation chains go?

LiteLLM parses nested RFC 8693 `act` claims up to five actors deep. It verifies that the outermost `act.sub` matches both the token's `cid` and an active Okta agent binding, and writes the full chain newest-first into `agent_actor_chain`.

### Is Okta agent identity available in LiteLLM OSS?

Okta agent identity builds on LiteLLM's [JWT auth](https://docs.litellm.ai/docs/proxy/token_auth), which is part of [LiteLLM Enterprise](https://litellm.ai/enterprise). Enterprise adds SSO/SCIM, Okta and Entra managed agent identities, air-gapped deployment, and 24/7 SLA support on top of LiteLLM OSS (Apache 2.0).

---

## Conclusion

Production AI Gateway infrastructure needs cryptographic identity per agent, strict least-privilege enforcement, and instant revocation without rotating shared secrets across fleets. Binding Okta applications directly to LiteLLM agents isolates downstream MCP credentials, blocks privilege escalation, and records every human and subagent hop in the spend log.

For teams running multi-agent workloads under strict audit and compliance requirements, [LiteLLM Enterprise](https://litellm.ai/enterprise) provides managed agent identity, SSO/SCIM, and policy controls out of the box.

## Recommended Reading

- [LiteLLM AI Gateway overview](https://docs.litellm.ai/docs/simple_proxy)
- [JWT authentication on the LiteLLM proxy](https://docs.litellm.ai/docs/proxy/token_auth)
- [Cross App Access (ID-JAG) for MCP servers](https://docs.litellm.ai/docs/mcp_id_jag)
