---
slug: okta-agent-identity
title: "Okta agent identity on the LiteLLM AI Gateway"
subtitle: "Each agent signs in with its own Okta app. LiteLLM checks every call and logs the agent and the person it acted for."
date: 2026-12-15T09:00:00
authors:
  - shrey
description: "Your AI agents sign in to the LiteLLM AI Gateway with Okta instead of virtual keys. LiteLLM checks every model and MCP call and logs the agent and the person it acted for."
image: ./hero.png
image_alt: "Okta agent identity on LiteLLM: Okta above the LiteLLM gateway, with three agents connected to it"
tags: [agents, identity, okta, mcp, ai-gateway]
hide_table_of_contents: false
---

import {OverviewDiagram, DemoVideo, ChecksDiagram, ActorChainDiagram, ToolsDiagram, SpendQuestionDiagram, SessionLog, Screenshot} from './diagrams';

Your AI agents can now sign in to LiteLLM with Okta.

Each agent has its own Okta app. LiteLLM checks the agent's Okta token on every model and MCP call. Each log entry names the agent and the person it acted for.

Okta agent identity ships in the upcoming LiteLLM v1.114.0 release.

<OverviewDiagram />

{/* truncate */}

## Why virtual keys fall short

A virtual key only proves the caller holds it. It can't say which agent is calling, or which person the agent is acting for.

With Okta agent identity:

- **Each agent has its own identity.** The agent is its Okta app. LiteLLM issues it no key to rotate or leak.
- **Every call is checked.** LiteLLM checks who signed the token, which agent sent it, and who it's for. A failed check returns a 403 with the reason.
- **Every call is logged with the agent and the person.** For a subagent, the log also lists every agent that handed it the work.

## See it run

This film is a real run on a real Okta org, with our Linear workspace and `gpt-5.4-mini`. It shows the setup, then an assistant agent answering two questions for a signed-in person, then the logs.

<DemoVideo />

## How an agent proves who it is

The agent sends its Okta token in the `Authorization` header, where a virtual key used to go. Nothing else changes on the agent's side.

```bash
curl https://litellm.example.com/v1/chat/completions \
  -H "Authorization: Bearer $OKTA_ACCESS_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"model": "gpt-5.4-mini", "messages": [{"role": "user", "content": "What did my agents spend this week?"}]}'
```

An Okta access token is a JWT: a JSON document signed by your Okta authorization server. This is the token our assistant agent sent, with the IDs replaced by examples:

```json
{
  "iss": "https://acme.okta.com/oauth2/aus1example",
  "aud": "api://litellm",
  "cid": "0oa1assistant",
  "uid": "00u1example",
  "sub": "user@acme.com",
  "scp": ["litellm.agent"],
  "act": {"sub": "0oa1assistant", "act": {"sub": "0oa1chatapp"}}
}
```

LiteLLM reads five things from it:

- **Who signed it?** `iss` is the Okta authorization server that signed the token. `aud` is the audience it was issued for. Both must match an issuer you configured.
- **Which agent is calling?** `cid` is the client ID of the agent's Okta app. LiteLLM finds the registered agent by it.
- **Who is it acting for?** `uid` is the person's Okta user ID. LiteLLM looks up the LiteLLM user with that ID.
- **What may it do?** `scp` lists the scopes Okta granted. It must include every scope you required for the agent.
- **Who handed it the work?** `act` lists the agents the work passed through. In this token, the chat app the person signed in to handed the work to the assistant.

The assistant got this token through OAuth token exchange. The person signed in to a chat app with Okta. The assistant sent that sign-in token and its own client secret to Okta. Okta returned a new token with the assistant in `cid` and the person in `uid`.

LiteLLM runs five checks, in order. The first one that fails returns a 403 with its reason:

<ChecksDiagram />

A call that passes can use only the models and MCP servers you granted the agent. The person must have access to the agent, but the person's own access never adds to the agent's. An agent acting for an admin gets the agent's grants and nothing more.

Some agents act for a person and some act alone, so each agent has an execution mode:

- **`autonomous`**: the agent acts as itself, such as a nightly triage bot. It gets its token with its own client ID and secret, so the token has no `uid` and no `act`.
- **`delegated`**: the agent acts for a signed-in person. Its token must name the person in `uid`.
- **`both`**: the agent may do either.

LiteLLM refuses a token that doesn't fit the mode. An `autonomous` agent that sends a person's token gets "Agent is not enabled for this execution mode".

## What happens when an agent hands off work

When an agent hands work to a subagent, the subagent gets its own token. That token lists every agent before it.

The subagent sends Okta the token it was handed, plus its own client secret. Okta returns a new token with the subagent added to `act`. LiteLLM checks the newest agent in `act` against the subagent's registration, accepts up to five agents in the chain, and logs the whole chain.

In our run, the assistant handed a Linear ticket lookup to a research subagent. Step 3 is the subagent's token exchange:

<Screenshot
  src="/img/blog/okta-agent-identity/subagent-run.png"
  alt="The test app's debug log for the ticket question. The assistant agent hands off the ticket. The research subagent trades the assistant's JWT and its own secret at Okta, and gets a JWT whose act chain is research subagent, assistant agent, chat app. The subagent then makes model calls and a Linear list_issues call through LiteLLM, reports back, and the answer says the Okta agent identity ticket is In Progress."
  caption="The ticket question in our test app. After step 3, the subagent's token names three actors: the subagent, the assistant and the chat app."
/>

<ActorChainDiagram />

The log entry for each subagent call names the subagent, the assistant that sent it, and the chat app the person started in.

## How agents reach your tools

The agent's Okta token stops at LiteLLM. Your MCP servers never see it.

Each server's `auth_type` tells LiteLLM which credential the server expects, and LiteLLM gets that credential. The agent holds one token. LiteLLM holds the rest.

<ToolsDiagram />

Our run used two servers:

- **Linear, with per-user OAuth.** Each person connects their Linear account once. LiteLLM then calls Linear with that person's Linear token, so Linear sees which person made each call.
- **An internal spend service, with Cross App Access.** The service accepts only tokens from its own authorization server, which trusts Okta. LiteLLM asks Okta for an ID-JAG (identity assertion JWT authorization grant) for the person. It sends the ID-JAG to the service's authorization server and gets back a token for the service.

<SpendQuestionDiagram />

Steps 2 and 3 show no consent screen, because your Okta admin already allowed LiteLLM to connect to the service.

An agent can also use Cross App Access to sign in to LiteLLM itself. The agent sends an ID-JAG to LiteLLM's `POST /token` and gets back a LiteLLM credential. LiteLLM rechecks the agent's registration on every request made with that credential. The [ID-JAG guide](https://docs.litellm.ai/docs/proxy/id_jag/overview) covers the setup.

## What lands in your logs

LiteLLM logs every agent call with the agent, the person, and the agents in between.

This is one chat from our run, as one session in LiteLLM's Logs page:

<SessionLog />

Each log entry stores five fields in its metadata:

- `actor_agent_id`: the LiteLLM agent that made the call.
- `billing_agent_id`: the agent the call's cost is charged to.
- `agent_execution_mode`: `autonomous` or `delegated`.
- `verified_human_user_id`: the LiteLLM user the agent acted for.
- `agent_actor_chain`: the Okta client IDs of every agent the call passed through, newest first.

## Turning an agent off

Disable the agent in LiteLLM, and its next call gets a 403.

You can also deactivate the agent's Okta app, and Okta stops issuing it tokens. A token Okta already issued keeps working until it expires, because LiteLLM caches Okta's signing keys and checks each token without calling Okta. To stop an agent now, disable it in LiteLLM.

## Set it up

You need an Okta app per agent, two blocks of config, and two API calls.

### 1. Create the agent's app in Okta

Create a custom authorization server under Security, then API. Give it an audience for LiteLLM, such as `api://litellm`, and a scope for agents, such as `litellm.agent`. Then create one Okta app per agent and note its client ID:

- **An autonomous agent** needs an API Services app with the client credentials grant.
- **A delegated agent or a subagent** needs an API Services app with the token exchange grant. People sign in to a separate web app, such as your chat app. Okta refuses token exchange between two web apps, so the agent's own app can't be a web app.

### 2. Trust the Okta issuer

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

`issuer` and `audience` must match the token's `iss` and `aud`, and LiteLLM rejects an Okta agent issuer without an audience. `agent_identity_provider: okta` turns on agent identity for this issuer, and `okta_org` names the Okta org your agents belong to. `user_id_jwt_field: uid` maps people by Okta user ID, so each person's LiteLLM `user_id` must equal their Okta user ID.

### 3. Register the agent

This call registers the assistant from our run. It binds the agent to its Okta app, sets its mode, and grants it one model and the `agent-tools` group of MCP servers:

```bash
curl -X POST https://litellm.example.com/v1/agents \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "agent_name": "assistant-agent",
    "identity": {
      "provider": "okta",
      "issuer": "https://acme.okta.com/oauth2/aus1example",
      "client_id": "0oa1assistant"
    },
    "execution_mode": "delegated",
    "object_permission": {
      "models": ["gpt-5.4-mini"],
      "mcp_access_groups": ["agent-tools"]
    }
  }'
```

Add `"required_scopes": ["litellm.agent"]` to `identity` to require scopes in every token. LiteLLM refuses an Okta agent with no model grants, so grant at least one model. The agent's secret never reaches LiteLLM. You can do the same in the UI: open Agents, click Add New Agent, and pick Okta under Agent Identity.

### 4. Let the person's team use the agent

A delegated agent can only act for people who have access to it. Grant it to their team:

```bash
curl -X POST https://litellm.example.com/team/update \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "team_id": "<team id>",
    "object_permission": {
      "agents": ["<agent id from step 3>"],
      "mcp_access_groups": ["agent-tools"]
    }
  }'
```

Anyone else gets "Select a team that grants access to this agent using x-litellm-team-id".

### 5. Connect your tools

These are the two MCP servers from our run. Both are in the `agent-tools` access group, so the grant in step 3 covers both:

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

An `oauth2_id_jag` server needs SSO set up on the gateway, because LiteLLM uses the ID token from each person's SSO sign-in. Its `audience` is the issuer ID of the service's own authorization server. The [MCP ID-JAG guide](https://docs.litellm.ai/docs/mcp_id_jag) covers each field.

### 6. Send one request

Call LiteLLM with the agent's Okta token, then open the request in the Logs page. Its metadata shows `actor_agent_id`, `agent_execution_mode`, `verified_human_user_id` and, for a subagent, `agent_actor_chain`.

## Errors

| Message | Cause |
| --- | --- |
| Token does not match the registered Okta application | The token's `iss` or `cid` differs from the agent's binding. |
| Agent is not enabled for this execution mode | The token shape does not fit the agent's mode, such as a person's token for an autonomous agent. |
| Token lacks the required scopes | `scp` is missing a scope the agent requires. |
| The delegated person has no LiteLLM user | No LiteLLM user matches the token's `uid`. |
| Agent is disabled or no longer bound to an identity | The agent is disabled, or its Okta binding was removed. |
| Select a team that grants access to this agent using x-litellm-team-id | The person the agent acts for has no access to the agent. |
| Agent binding changed; redeem a new assertion | The binding changed after LiteLLM accepted an ID-JAG. Redeem a new one. |

## Availability

Okta agent identity builds on LiteLLM's [JWT auth](https://docs.litellm.ai/docs/proxy/token_auth), which is part of [LiteLLM Enterprise](https://litellm.ai/enterprise). Agents that aren't bound to Okta keep working with their virtual keys. Microsoft Entra agent identities work the same way: register the agent with `"provider": "microsoft_entra"`.

Start with one agent: add the issuer block, register the agent, and send one request with its Okta token. The Logs page shows the agent and the person it acted for.
