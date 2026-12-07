---
slug: okta-agent-identity
title: "Okta agent identity on the LiteLLM AI Gateway"
date: 2026-12-15T09:00:00
authors:
  - shrey
description: "AI agents authenticate to the LiteLLM AI Gateway with Okta access tokens instead of virtual keys. Every call logs the agent and the person it acts for."
tags: [agents, identity, okta, mcp, ai-gateway]
hide_table_of_contents: false
---

import { AgentIdentityOverview, RunSequence, SessionLog } from './diagrams';

*Last Updated: December 2026*

AI agents can now authenticate to the LiteLLM AI Gateway with Okta access tokens instead of virtual keys. You register each agent with the client ID of its Okta app. LiteLLM checks the agent's Okta token on every model and MCP call. The spend log shows which agent made each call and which person it acted for.

Okta agent identity ships in the upcoming LiteLLM v1.114.0 release. Upgrade to v1.114.0 or later to use it.

<AgentIdentityOverview />

{/* truncate */}

## Why virtual keys fall short for agents

A virtual key is a bearer secret: it proves the caller holds the key, and nothing else. When several agents share a team key, their calls are indistinguishable in the spend log. When an agent acts for a person, the key carries no record of that person. And revocation lives in two places, because disabling an agent in Okta leaves its LiteLLM key working until someone revokes it separately.

Agent identity moves all three into Okta. The agent's identity, the person it acts for and any hand-off between agents are claims in a token that Okta signs, and a disabled Okta app stops getting tokens.

## The claims LiteLLM reads

An Okta access token is a JWT: a JSON document signed by your Okta authorization server. This is the token Okta issues to an assistant agent signed in on behalf of a person:

```json
{
  "iss": "https://acme.okta.com/oauth2/aus1example",
  "aud": "api://litellm",
  "cid": "0oa1assistant",
  "uid": "00u1example",
  "sub": "user@acme.com",
  "scp": ["litellm.agent"]
}
```

| Claim | Meaning | How LiteLLM uses it |
| --- | --- | --- |
| `iss` | The issuer: the Okta authorization server that signed the token | Must match the issuer you configured |
| `aud` | The audience: who the token is for | Must match the audience you configured, such as `api://litellm` |
| `cid` | The client ID of the Okta app the token was issued to | Identifies the agent |
| `uid` | The Okta user ID of the person the agent acts for | Mapped to a LiteLLM user; absent on autonomous tokens |
| `sub` | The subject: the person's username, or the app's client ID when no person is involved | Distinguishes client-credentials tokens |
| `scp` | The scopes granted to the token | Must include every scope the agent requires |
| `act` | The actor chain, present on tokens obtained through token exchange | Identifies the subagent and the agents that delegated to it |

## Validation on every request

The agent sends its Okta token in the `Authorization` header, where a virtual key would go:

```bash
curl https://litellm.example.com/v1/chat/completions \
  -H "Authorization: Bearer $OKTA_ACCESS_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"model": "gpt-5.4-mini", "messages": [{"role": "user", "content": "Summarize ticket LIT-42"}]}'
```

LiteLLM first validates the token itself: the signature against your Okta org's signing keys, `iss` against the configured issuer, and `aud` against the configured audience. A failure here returns 401.

It then looks up the agent registered for the token's `cid` in that Okta org. When an agent is bound to that client ID, LiteLLM checks it in order, and the first failure returns a 403 with the reason:

1. Execution mode: the agent's mode allows this token shape.
2. Scopes: `scp` contains every scope the agent requires.
3. Person: when the token carries a `uid`, it maps to a LiteLLM user who has access to the agent.

A request that passes runs with the agent's own grants, meaning the models and MCP servers assigned to that agent. The person's identity is recorded for attribution and never widens those grants.

A token whose `cid` has no agent binding is not refused. It falls back to standard JWT auth and is attributed to the person in `uid`, with no agent, so bind every agent you want attributed.

## Token shapes and execution modes

Each agent has an execution mode: `autonomous`, `delegated` (on behalf of a user) or `both`. The mode determines which token shapes LiteLLM accepts for the agent, and LiteLLM classifies the token from its claims alone:

| Shape | Claims | Accepted for modes |
| --- | --- | --- |
| Client credentials | `cid` present, no `uid`, `sub` equals `cid` | `autonomous`, `both` |
| Person token | `cid` and `uid` present, no `act` | `delegated`, `both` |
| Exchanged (subagent) token | `cid`, `uid` and `act` present | `delegated`, `both`, checked against the outermost actor |

A client credentials token for a `delegated` agent is refused with "Agent is not enabled for this execution mode". A person token whose `cid` belongs to an `autonomous` agent is not attributed to that agent; it falls back to standard JWT auth like an unbound token.

### Autonomous

An autonomous agent authenticates with Okta's client credentials grant, using its own client ID and secret. The resulting token names only the app:

```json
{
  "iss": "https://acme.okta.com/oauth2/aus1example",
  "aud": "api://litellm",
  "cid": "0oa1triagebot",
  "sub": "0oa1triagebot",
  "scp": ["litellm.agent"]
}
```

### Delegated

A delegated agent acts for the person who signed in to it, and its token carries both `cid` and `uid`. LiteLLM resolves `uid` to a LiteLLM user through the issuer's `user_id_jwt_field`. If no user matches, the call fails with "The delegated person has no LiteLLM user".

### Subagents

A subagent obtains its own token through OAuth token exchange: it presents the token it received to Okta and gets a token issued to itself. Okta records the delegation in a nested `act` claim, outermost actor first:

```json
{
  "cid": "0oa1research",
  "uid": "00u1example",
  "act": {
    "sub": "0oa1research",
    "act": { "sub": "0oa1assistant" }
  }
}
```

LiteLLM validates the outermost actor (`0oa1research`) against that agent's registration and requires the token's `cid` to belong to the same agent. It reads up to five actors and stores the chain in the spend log as `agent_actor_chain`.

### Cross-app access (ID-JAG)

With Okta Cross App Access, the agent's app does not send an access token to LiteLLM. It requests an ID-JAG (identity assertion JWT authorization grant) from Okta for the signed-in person and redeems it at LiteLLM's `POST /token` for a LiteLLM credential.

When the ID-JAG's client belongs to an agent registered as `delegated` or `both`, LiteLLM checks that the ID-JAG carries the agent's required scopes and that the person has access to the agent directly or through a LiteLLM team, then stamps the credential with the agent and its binding revision. An ID-JAG from an app with no such agent gets a user credential with no agent attached.

LiteLLM rechecks a stamped credential on every request. Disabling the agent fails the next request with "Agent execution is disabled", and changing its Okta binding fails it with "Agent binding changed; redeem a new assertion".

Cross App Access is enabled per app in the Okta admin console; the Okta management API cannot enable it.

## Worked example: an assistant and a subagent

In our test deployment, a delegated assistant agent received the question "What's the status of the Okta agent identity ticket?" It handed the research to a subagent, which exchanged the assistant's token for its own and called Linear's `list_issues` tool through LiteLLM. The question produced nine calls:

<RunSequence />

## Spend log fields

LiteLLM adds five fields to the metadata of every spend log entry an agent creates:

| Field | Value |
| --- | --- |
| `actor_agent_id` | The LiteLLM agent that made the call |
| `billing_agent_id` | The agent the call's cost is attributed to |
| `agent_execution_mode` | `autonomous` or `delegated` |
| `verified_human_user_id` | The LiteLLM user the agent acted for |
| `agent_actor_chain` | Okta client IDs of the agents the call passed through, newest first |

The five model and tool calls from the worked example, as the Logs page shows them (the other four calls were tool listings):

<SessionLog />

## Set it up on your AI Gateway

### 1. Create the agent's app in Okta

Create a custom authorization server under Security, then API, with an audience for LiteLLM (for example `api://litellm`) and a scope for agents (for example `litellm.agent`). Create one Okta app per agent and note its client ID.

An autonomous agent needs an API Services app with the client credentials grant. A delegated agent uses the app that signs people in; Okta includes `uid` in its access tokens. A subagent's app needs the token exchange grant, and Okta refuses token exchange between two web apps. For cross-app access, follow the [ID-JAG guide](https://docs.litellm.ai/docs/proxy/id_jag/overview).

### 2. Trust the Okta issuer in LiteLLM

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

`issuer` and `audience` must match the `iss` and `aud` claims, and LiteLLM rejects an Okta agent issuer without an audience. `agent_identity_provider: okta` enables agent identity for the issuer, and `okta_org` names the Okta org the bindings belong to. `user_id_jwt_field: uid` maps people by Okta user ID, so each person's LiteLLM `user_id` must equal their Okta user ID.

### 3. Register the agent

In the LiteLLM UI, open Agents and click Add New Agent. Under Agent Identity, select Okta, pick the Trusted Okta Authorization Server (the wizard lists the issuers from step 2), enter the app's client ID and choose the execution mode, then grant the agent's models and MCP servers. An Okta agent with no model grants is refused, so grant at least one model.

Through the API:

```bash
curl -X POST https://litellm.example.com/v1/agents \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "agent_name": "assistant-agent",
    "execution_mode": "delegated",
    "identity": {
      "provider": "okta",
      "issuer": "https://acme.okta.com/oauth2/aus1example",
      "client_id": "0oa1assistant",
      "required_scopes": ["litellm.agent"]
    },
    "object_permission": {
      "models": ["gpt-5.4-mini"],
      "mcp_servers": ["linear"]
    }
  }'
```

`object_permission` holds the same model and MCP server grants the UI sets.

### 4. Grant people access to delegated agents

A delegated agent can act only for people with access to it. Grant the agent to each person or to one of their teams; LiteLLM refuses delegated calls and ID-JAGs for anyone else.

### 5. Verify

Send a request with the agent's Okta token, then open the request in the Logs page. Its metadata shows `actor_agent_id`, `agent_execution_mode`, `verified_human_user_id` and, for subagents, `agent_actor_chain`.

## Errors

| Message | Cause |
| --- | --- |
| Token does not match the registered Okta application | The token's `iss` or `cid` differs from the agent's binding. |
| Agent is not enabled for this execution mode | The token shape does not match the agent's mode, such as a client credentials token for a delegated agent. |
| This agent has no model grants | The agent has no `models` in its `object_permission`. |
| Token lacks the required scopes | `scp` is missing a scope the agent requires. |
| The delegated person has no LiteLLM user | No LiteLLM user matches the token's `uid`. |
| Agent is disabled or no longer bound to an identity | The agent is disabled or its Okta binding was removed. |
| Select a team that grants access to this agent using x-litellm-team-id | The person the agent acts for has no access to the agent. |
| Agent execution is disabled | The agent behind an ID-JAG credential was disabled. Re-enable it and redeem a new ID-JAG. |
| Agent binding changed; redeem a new assertion | The binding changed after LiteLLM accepted an ID-JAG. Redeem a new ID-JAG. |

## Key Takeaways

Agents authenticate to the LiteLLM AI Gateway with Okta access tokens, and no virtual key is issued. For every agent bound to an Okta client ID, LiteLLM enforces the token's issuer and audience, the agent's execution mode, its scopes and the person's access on each request, across autonomous, delegated, subagent and ID-JAG flows. Spend logs record the agent, the person and the delegation chain for every call. Okta agent identity ships in the upcoming LiteLLM v1.114.0 release.

---

### Frequently Asked Questions

### Do agents still need a virtual key?

No. A registered agent authenticates with its Okta token alone. Agents not yet bound to Okta keep working with their keys.

### What happens when I disable an agent in LiteLLM?

Its next request fails with "Agent is disabled or no longer bound to an identity". ID-JAG credentials fail too, because LiteLLM rechecks the binding on every request.

### Can a delegated agent exceed its own grants?

No. Every request runs with the agent's model and MCP grants, regardless of the person it acts for. LiteLLM also requires the person to have access to the agent.

### Does it work with Microsoft Entra?

Yes. Microsoft Entra agent identities use the same model: register the agent with `"provider": "microsoft_entra"`.

### Is this available in LiteLLM OSS?

Okta agent identity builds on LiteLLM's [JWT auth](https://docs.litellm.ai/docs/proxy/token_auth), which is part of [LiteLLM Enterprise](https://litellm.ai/enterprise). Enterprise also adds SSO/SCIM, air-gapped deployment and 24/7 SLA support.

---

## Conclusion

A production-grade AI Gateway needs to know which agent made a call and who it acted for, not just which key was used. Okta agent identity takes both from a token your Okta org signs, enforces the agent's mode and scopes on every request, and records the full delegation chain in the spend log. For teams with strict compliance requirements, [LiteLLM Enterprise](https://litellm.ai/enterprise) provides the additional controls needed for regulated production environments.

## Recommended Reading

- [JWT auth: per-issuer configuration](https://docs.litellm.ai/docs/proxy/jwt_auth_reference)
- [ID-JAG with LiteLLM](https://docs.litellm.ai/docs/proxy/id_jag/overview)
- [Secure shared AI agents with identity-aware access and spend controls](https://docs.litellm.ai/blog/ai-gateway-identity-and-finops)
