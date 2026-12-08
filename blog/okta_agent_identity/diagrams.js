import React, {useState} from 'react';
import useBaseUrl from '@docusaurus/useBaseUrl';
import s from './diagrams.module.css';

const cx = (...names) => names.filter(Boolean).map(name => s[name]).join(' ');

const Markers = ({id}) => (
  <defs>
    {['', 'a', 'm', 'ok', 'err'].map(k => (
      <marker
        key={k || 'base'}
        id={k ? `${id}-${k}` : id}
        viewBox="0 0 10 10"
        refX="9"
        refY="5"
        markerUnits="userSpaceOnUse"
        markerWidth="10"
        markerHeight="10"
        orient="auto-start-reverse">
        <path
          d="M2 1L9 5L2 9"
          className={cx(
            'head',
            k === 'a' && 'headA',
            k === 'm' && 'headM',
            k === 'ok' && 'headOk',
            k === 'err' && 'headErr',
          )}
        />
      </marker>
    ))}
  </defs>
);

const Box = ({x, y, w, h, v = 'box', rx = 9}) => (
  <rect x={x} y={y} width={w} height={h} rx={rx} className={s[v]} />
);

const Lines = ({x, y, lines, cls = ['s'], step = 17, anchor}) =>
  lines.map((line, i) => (
    <text key={i} x={x} y={y + i * step} className={cx(...cls)} textAnchor={anchor}>
      {line}
    </text>
  ));

const Wire = ({d, id, v, dashed, dim}) => (
  <path
    d={d}
    className={cx(
      'wire',
      v === 'a' && 'wireA',
      v === 'ok' && 'wireOk',
      v === 'err' && 'wireErr',
      v === 'm' && 'wireM',
      dim && 'wireDim',
      dashed && 'dashed',
    )}
    markerEnd={dim ? undefined : `url(#${v ? `${id}-${v}` : id})`}
  />
);

const Step = ({x, y, n, v}) => (
  <g>
    <circle
      cx={x}
      cy={y}
      r={9.5}
      className={cx('stepDot', v === 'ok' && 'stepDotOk', v === 'err' && 'stepDotErr', v === 'muted' && 'stepDotMuted')}
    />
    <text x={x} y={y + 3.8} className={s.stepNum} textAnchor="middle">
      {n}
    </text>
  </g>
);

/* -------------------------------------------------------------------------- */
/* 1. Interactive Architecture Explorer                                       */
/* -------------------------------------------------------------------------- */

const OVERVIEW_MODES = {
  delegated: {
    label: 'Delegated',
    badge: 'mode: delegated · uid + cid',
    summary:
      'A signed-in user invokes the agent. The agent exchanges the user token with Okta for a delegated access token carrying cid and uid. LiteLLM verifies both the agent and the user, then enforces only the agent grants.',
    agentLines: ['Exchanges user token', 'with Okta (no virtual key)'],
    tokenLabel: 'Bearer (cid + uid)',
    logLines: ['actor_agent_id +', 'verified_human_user_id'],
    showPerson: true,
    showSubagent: false,
  },
  autonomous: {
    label: 'Autonomous',
    badge: 'mode: autonomous · sub == cid',
    summary:
      'A background worker runs with no human in the loop. It requests a client_credentials token directly from Okta (sub == cid, no uid). LiteLLM checks its active binding and grants, then logs the agent alone.',
    agentLines: ['Client credentials grant', 'directly against Okta'],
    tokenLabel: 'Bearer (sub == cid)',
    logLines: ['actor_agent_id +', 'mode: autonomous'],
    showPerson: false,
    showSubagent: false,
  },
  subagent: {
    label: 'Subagent hand-off',
    badge: 'mode: delegated · nested act chain',
    summary:
      'The assistant passes its token to a research subagent. The subagent runs a second Okta token exchange with its own client secret, appending itself to act. LiteLLM checks the outermost actor and logs the full chain.',
    agentLines: ['Exchanges parent token,', 'adds itself to act.sub'],
    tokenLabel: 'Bearer (act + uid)',
    logLines: ['agent_actor_chain[0..N]', '+ verified_human_user_id'],
    showPerson: true,
    showSubagent: true,
  },
};

export function OverviewDiagram() {
  const [mode, setMode] = useState('delegated');
  const cfg = OVERVIEW_MODES[mode];
  const id = 'oai-overview';

  return (
    <figure className={s.fig}>
      <div className={s.card}>
        <div className={s.bar}>
          <span className={s.barTitle}>Architecture · switch execution path</span>
          <div className={s.pills} role="tablist" aria-label="Execution path">
            {Object.entries(OVERVIEW_MODES).map(([key, item]) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={mode === key}
                className={cx('pill', mode === key && 'pillActive')}
                onClick={() => setMode(key)}>
                {item.label}
              </button>
            ))}
          </div>
        </div>

        <div className={cx('scroll', 'dots')}>
          <svg
            className={s.svg}
            viewBox="0 0 760 404"
            role="img"
            aria-label={`Okta agent identity architecture in ${cfg.label} mode`}>
            <Markers id={id} />

            {/* Okta */}
            <Box x={200} y={20} w={190} h={64} />
            <Lines x={216} y={47} lines={['Okta']} cls={['t']} />
            <Lines x={216} y={67} lines={['Custom auth server + JWKS']} />

            {/* Person */}
            <Box x={18} y={166} w={132} h={78} v={cfg.showPerson ? 'box' : 'boxDim'} />
            <Lines x={34} y={195} lines={['Signed-in user']} cls={[cfg.showPerson ? 't' : 's']} />
            <Lines
              x={34}
              y={216}
              lines={cfg.showPerson ? ['Okta SSO session'] : ['Not in the loop']}
            />

            {/* Agent */}
            <Box x={200} y={156} w={190} h={98} v={cfg.showSubagent ? 'warnBox' : 'box'} />
            <Lines
              x={216}
              y={184}
              lines={[cfg.showSubagent ? 'Research subagent' : 'Your agent']}
              cls={['t', cfg.showSubagent && 'warn']}
            />
            <Lines x={216} y={205} lines={cfg.agentLines} />
            {cfg.showSubagent && (
              <text x={216} y={242} className={cx('mS', 'warn')}>
                handed off by assistant
              </text>
            )}

            {/* LiteLLM AI Gateway */}
            <Box x={516} y={146} w={226} h={118} v="key" />
            <Lines x={532} y={175} lines={['LiteLLM AI Gateway']} cls={['t', 'a']} />
            <Lines
              x={532}
              y={198}
              lines={['5-check token gate', 'Enforces agent grants only', 'Terminates Okta token']}
              step={19}
            />

            {/* Models & MCP tools */}
            <Box x={516} y={314} w={226} h={76} v="okBox" />
            <Lines x={532} y={343} lines={['Models and MCP tools']} cls={['t', 'ok']} />
            <Lines x={532} y={365} lines={['Per-tool creds minted here']} />

            {/* Spend log */}
            <Box x={200} y={314} w={190} h={76} />
            <Lines x={216} y={341} lines={['Audit & spend log']} cls={['t']} />
            <Lines x={216} y={362} lines={cfg.logLines} step={16} />

            {/* Wires */}
            <Wire d="M84 166V52H196" id={id} dim={!cfg.showPerson} />
            {cfg.showPerson && (
              <>
                <Step x={84} y={108} n={1} />
                <text x={98} y={112} className={cx('s', 'halo')}>
                  SSO sign-in
                </text>
              </>
            )}

            <Wire d="M150 205H196" id={id} dim={!cfg.showPerson} />
            {cfg.showPerson && (
              <>
                <Step x={173} y={187} n={2} />
                <text x={173} y={228} className={s.s} textAnchor="middle">
                  {cfg.showSubagent ? 'hand-off' : 'prompts'}
                </text>
              </>
            )}

            <Wire d="M250 154V88" id={id} />
            <Step x={250} y={120} n={cfg.showPerson ? 3 : 1} />
            <text x={236} y={124} className={cx('s', 'halo')} textAnchor="end">
              {cfg.showPerson ? 'token exchange' : 'client creds'}
            </text>
            <Wire d="M336 88V152" id={id} v="m" dashed />
            <text x={346} y={124} className={cx('s', 'halo')}>
              signed JWT
            </text>

            <Wire d="M390 205H512" id={id} v="a" />
            <Step x={410} y={187} n={cfg.showPerson ? 4 : 2} />
            <text x={425} y={191} className={s.s}>
              API / MCP call
            </text>
            <text x={452} y={225} className={cx('mS', 'a')} textAnchor="middle">
              {cfg.tokenLabel}
            </text>

            <Wire d="M629 144V52H394" id={id} v="m" dashed />
            <Step x={460} y={38} n={cfg.showPerson ? 5 : 3} />
            <text x={474} y={42} className={s.s}>
              verify via cached JWKS
            </text>

            <Wire d="M629 264V310" id={id} v="ok" />
            <text x={641} y={292} className={cx('s', 'ok')}>
              all 5 checks pass
            </text>

            <Wire d="M516 244H456V352H394" id={id} />
            <text x={464} y={302} className={s.s}>
              every call
            </text>
          </svg>
        </div>

        <div className={s.detailStrip}>
          <span>{cfg.summary}</span>
          <span className={cx('badge', 'badgeAccent')}>{cfg.badge}</span>
        </div>
      </div>
      <figcaption>
        Switch modes above to compare delegated, autonomous, and multi-hop subagent requests through the LiteLLM AI Gateway.
      </figcaption>
    </figure>
  );
}

/* -------------------------------------------------------------------------- */
/* 2. Interactive Okta JWT Claim Inspector                                    */
/* -------------------------------------------------------------------------- */

const TOKEN_SHAPES = {
  actor: {
    label: 'Delegated + act chain',
    badge: 'okta_token -> Actor',
    claims: [
      {
        key: 'iss',
        val: '"https://acme.okta.com/oauth2/aus1example"',
        title: 'Custom authorization server issuer',
        check:
          'Must match an issuer opted in with agent_identity_provider: okta and an explicit audience. Access tokens require a custom Okta authorization server URL (/oauth2/<id>).',
        fail: '403: Issuer is not opted in or signature fails JWKS verification.',
      },
      {
        key: 'aud',
        val: '"api://litellm"',
        title: 'Target gateway audience',
        check:
          'Must match the audience configured on the issuer entry. LiteLLM refuses to load an Okta agent issuer that omits audience so tokens minted for other APIs cannot replay here.',
        fail: '403: Invalid token audience.',
      },
      {
        key: 'cid',
        val: '"0oa1assistant"',
        title: 'Calling Okta application client ID',
        check:
          'Identifies the Okta app that requested the token. When act is present, LiteLLM verifies cid matches the same active binding as act.sub (either client_id or workload_principal_id).',
        fail: '403: Token actor does not match its client.',
      },
      {
        key: 'uid',
        val: '"00u1example"',
        title: 'Delegated human user ID',
        check:
          'Mapped via user_id_jwt_field (default uid) to an existing LiteLLM user. That user must belong to a team granted access to the agent, and the user permissions never widen the agent grants.',
        fail: '403: Select a team that grants access to this agent using x-litellm-team-id.',
      },
      {
        key: 'sub',
        val: '"user@acme.com"',
        title: 'Token subject',
        check:
          'Names the signed-in person in delegated tokens. In autonomous client_credentials tokens, uid is absent and sub equals cid.',
        fail: '403: Token shape does not match autonomous or delegated rules.',
      },
      {
        key: 'scp',
        val: '["litellm.agent"]',
        title: 'Granted OAuth scopes',
        check:
          'Validated strictly as a list of strings. Every scope listed in the agent binding required_scopes must appear in scp.',
        fail: '403: Token lacks the required scopes.',
      },
      {
        key: 'act',
        val: '{"sub": "0oa1assistant", "act": {"sub": "0oa1chatapp"}}',
        title: 'RFC 8693 actor delegation chain',
        check:
          'LiteLLM walks nested act.sub objects up to 5 hops deep. The outermost act.sub is checked against the active binding; the full chain is flattened newest-first into agent_actor_chain.',
        fail: '403: Invalid actor claim.',
      },
    ],
  },
  person: {
    label: 'Delegated (direct)',
    badge: 'okta_token -> Person',
    claims: [
      {
        key: 'iss',
        val: '"https://acme.okta.com/oauth2/aus1example"',
        title: 'Custom authorization server issuer',
        check: 'Verified against cached Okta JWKS keys and the opted-in issuer configuration.',
        fail: '403: Issuer is not opted in or signature fails JWKS verification.',
      },
      {
        key: 'aud',
        val: '"api://litellm"',
        title: 'Target gateway audience',
        check: 'Must match the issuer audience configured in litellm_jwtauth.issuers.',
        fail: '403: Invalid token audience.',
      },
      {
        key: 'cid',
        val: '"0oa1assistant"',
        title: 'Delegated Okta app client ID',
        check:
          'Resolved in (okta_org, cid) against active agent bindings. The agent must have execution_mode set to delegated or both.',
        fail: '403: Token does not match the registered Okta application.',
      },
      {
        key: 'uid',
        val: '"00u1example"',
        title: 'Delegated human user ID',
        check: 'Resolved to a LiteLLM user ID via user_id_jwt_field. Team access to the agent is checked on every request.',
        fail: '403: Select a team that grants access to this agent using x-litellm-team-id.',
      },
      {
        key: 'sub',
        val: '"user@acme.com"',
        title: 'Human subject',
        check: 'Identifies the person whose session produced this token.',
        fail: '403: Token lacks a valid delegated user mapping.',
      },
      {
        key: 'scp',
        val: '["litellm.agent"]',
        title: 'Granted OAuth scopes',
        check: 'Must include every scope configured in required_scopes for the agent binding.',
        fail: '403: Token lacks the required scopes.',
      },
    ],
  },
  autonomous: {
    label: 'Autonomous (client_credentials)',
    badge: 'okta_token -> ClientCredentials',
    claims: [
      {
        key: 'iss',
        val: '"https://acme.okta.com/oauth2/aus1example"',
        title: 'Custom authorization server issuer',
        check: 'Verified against cached Okta JWKS keys and the opted-in issuer configuration.',
        fail: '403: Issuer is not opted in or signature fails JWKS verification.',
      },
      {
        key: 'aud',
        val: '"api://litellm"',
        title: 'Target gateway audience',
        check: 'Must match the issuer audience configured in litellm_jwtauth.issuers.',
        fail: '403: Invalid token audience.',
      },
      {
        key: 'cid',
        val: '"0oa1triagebot"',
        title: 'Autonomous Okta API Services app',
        check:
          'Resolved in (okta_org, cid) with retired-identity checking enabled. Even if disabled or unbound, it fails closed instead of falling through.',
        fail: '403: Agent is disabled or no longer bound to an identity.',
      },
      {
        key: 'sub',
        val: '"0oa1triagebot"',
        title: 'Machine subject (sub == cid, no uid)',
        check:
          'Absence of uid combined with sub == cid classifies this token as ClientCredentials. The agent must allow autonomous or both execution mode.',
        fail: '403: Agent is not enabled for this execution mode.',
      },
      {
        key: 'scp',
        val: '["litellm.agent"]',
        title: 'Granted OAuth scopes',
        check: 'Every required_scopes entry on the agent binding must appear in scp.',
        fail: '403: Token lacks the required scopes.',
      },
    ],
  },
};

export function TokenInspector() {
  const [shape, setShape] = useState('actor');
  const [selectedKey, setSelectedKey] = useState('act');

  const current = TOKEN_SHAPES[shape];
  const activeClaim = current.claims.find(c => c.key === selectedKey) || current.claims[0];

  const handleShapeChange = next => {
    setShape(next);
    const hasKey = TOKEN_SHAPES[next].claims.some(c => c.key === selectedKey);
    if (!hasKey) {
      setSelectedKey(TOKEN_SHAPES[next].claims[2].key);
    }
  };

  return (
    <figure className={s.fig}>
      <div className={s.card}>
        <div className={s.bar}>
          <span className={s.barTitle}>Okta JWT claim inspector · click any claim</span>
          <div className={s.pills} role="tablist" aria-label="Token shape">
            {Object.entries(TOKEN_SHAPES).map(([key, item]) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={shape === key}
                className={cx('pill', shape === key && 'pillActive')}
                onClick={() => handleShapeChange(key)}>
                {item.label}
              </button>
            ))}
          </div>
        </div>

        <div className={s.inspectorGrid}>
          <div className={s.jsonPane}>
            <div className={s.jsonBrace}>{'{'}</div>
            {current.claims.map((claim, idx) => (
              <button
                key={claim.key}
                type="button"
                className={cx('claimRow', activeClaim.key === claim.key && 'claimRowActive')}
                onClick={() => setSelectedKey(claim.key)}>
                <span className={s.claimKey}>&nbsp;&nbsp;"{claim.key}":</span>
                <span className={s.claimVal}>
                  {claim.val}
                  {idx < current.claims.length - 1 ? ',' : ''}
                </span>
              </button>
            ))}
            <div className={s.jsonBrace}>{'}'}</div>
          </div>

          <div className={s.explainPane}>
            <div>
              <div className={s.explainLabel}>Claim · {activeClaim.key}</div>
              <h4 className={s.explainTitle}>{activeClaim.title}</h4>
              <p className={s.explainBody}>{activeClaim.check}</p>
            </div>
            <div className={s.failBox}>
              <div className={s.failBoxLabel}>If this check fails</div>
              <div className={s.failCode}>{activeClaim.fail}</div>
            </div>
          </div>
        </div>

        <div className={s.detailStrip}>
          <span>
            LiteLLM classifies every Okta access token into <strong>ClientCredentials</strong>, <strong>Person</strong>, or{' '}
            <strong>Actor</strong> from <code>cid</code>, <code>uid</code>, <code>sub</code>, and <code>act</code>.
          </span>
          <span className={cx('badge', 'badgeAccent')}>{current.badge}</span>
        </div>
      </div>
      <figcaption>
        Click a token shape and any JSON claim to see how LiteLLM maps raw Okta JWT fields to its verification checks.
      </figcaption>
    </figure>
  );
}

/* -------------------------------------------------------------------------- */
/* 3. Interactive 5-Check Request Gate Simulator                              */
/* -------------------------------------------------------------------------- */

const CHECK_STEPS = [
  {n: 1, name: 'Signature, issuer, and audience', detail: 'Cached Okta JWKS · iss · aud'},
  {n: 2, name: 'Active binding & retired check', detail: '(okta_org, cid / act.sub) · enabled · active'},
  {n: 3, name: 'Execution mode', detail: 'autonomous | delegated | both'},
  {n: 4, name: 'Required scopes', detail: 'required_scopes subset of scp'},
  {n: 5, name: 'User & team grant', detail: 'uid -> LiteLLM user · team grants agent'},
];

const GATE_SCENARIOS = {
  valid: {
    label: 'Valid delegated call',
    failAt: null,
    status: '200 OK',
    ok: true,
    response: `{
  "decision": "allow",
  "actor_agent_id": "assistant-agent",
  "agent_execution_mode": "delegated",
  "verified_human_user_id": "00u1example",
  "allowed_models": ["gpt-5.4-mini"],
  "allowed_mcp_groups": ["agent-tools"]
}`,
    note: 'All five checks pass. The request runs strictly with the agent object_permission grants, even if the signed-in user is a LiteLLM admin.',
  },
  disabled: {
    label: 'Disabled agent',
    failAt: 2,
    status: '403 Forbidden',
    ok: false,
    response: `{
  "detail": "Agent is disabled or no longer bound to an identity"
}`,
    note: 'Even before the Okta JWT expires, LiteLLM checks the live binding and retired_identities table so a disabled agent fails closed on its very next call.',
  },
  mode: {
    label: 'Wrong execution mode',
    failAt: 3,
    status: '403 Forbidden',
    ok: false,
    response: `{
  "detail": "Agent is not enabled for this execution mode"
}`,
    note: 'An autonomous-only agent presented a delegated user token (or a delegated-only agent presented a client_credentials token). LiteLLM blocks the mismatch.',
  },
  scope: {
    label: 'Missing scope',
    failAt: 4,
    status: '403 Forbidden',
    ok: false,
    response: `{
  "detail": "Token lacks the required scopes"
}`,
    note: 'The Okta token did not include every scope in the binding required_scopes list. Checked strictly as list[str] on scp.',
  },
  team: {
    label: 'No team grant',
    failAt: 5,
    status: '403 Forbidden',
    ok: false,
    response: `{
  "detail": "Select a team that grants access to this agent using x-litellm-team-id"
}`,
    note: 'The user exists in LiteLLM, but none of their teams grant access to this agent. Delegated calls cannot bypass team scoping.',
  },
};

export function ChecksSimulator() {
  const [scenarioKey, setScenarioKey] = useState('valid');
  const sc = GATE_SCENARIOS[scenarioKey];

  return (
    <figure className={s.fig}>
      <div className={s.card}>
        <div className={s.bar}>
          <span className={s.barTitle}>Request gate simulator · test a scenario</span>
          <div className={s.pills} role="tablist" aria-label="Verification scenario">
            {Object.entries(GATE_SCENARIOS).map(([key, item]) => {
              const active = scenarioKey === key;
              return (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  className={cx('pill', active && (item.ok ? 'pillOkActive' : 'pillErrActive'))}
                  onClick={() => setScenarioKey(key)}>
                  {item.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className={s.gateLayout}>
          <div className={s.gateList}>
            {CHECK_STEPS.map(step => {
              const passed = sc.failAt === null || step.n < sc.failAt;
              const failed = sc.failAt === step.n;
              const skipped = sc.failAt !== null && step.n > sc.failAt;
              return (
                <div
                  key={step.n}
                  className={cx(
                    'gateRow',
                    passed && 'gatePass',
                    failed && 'gateFail',
                    skipped && 'gateSkipped',
                  )}>
                  <span className={s.gateNum}>{step.n}</span>
                  <div>
                    <div className={s.gateName}>{step.name}</div>
                    <div className={s.gateSub}>{step.detail}</div>
                  </div>
                  <span
                    className={cx(
                      'badge',
                      passed && 'badgeOk',
                      failed && 'badgeErr',
                    )}>
                    {passed ? 'PASS' : failed ? '403 STOP' : 'SKIPPED'}
                  </span>
                </div>
              );
            })}
          </div>

          <div className={s.gateResult}>
            <div>
              <div className={s.explainLabel}>Gateway response</div>
              <div style={{marginBottom: 10}}>
                <span className={cx('badge', sc.ok ? 'badgeOk' : 'badgeErr')}>{sc.status}</span>
              </div>
              <pre className={cx('httpBlock', sc.ok ? 'httpBlockOk' : 'httpBlockErr')}>{sc.response}</pre>
            </div>
            <p className={s.explainBody}>{sc.note}</p>
          </div>
        </div>
      </div>
      <figcaption>
        LiteLLM evaluates all five checks in order on every request and fails closed at the first violation with an explicit HTTP 403 reason.
      </figcaption>
    </figure>
  );
}

/* -------------------------------------------------------------------------- */
/* 4. Interactive Multi-Hop Actor Chain Stepper                               */
/* -------------------------------------------------------------------------- */

const HOPS = [
  {
    step: 1,
    actor: '0oa1chatapp',
    label: 'Chat app',
    role: 'User sign-in entry point',
    desc: 'The user signs in to the chat app with Okta SSO. The app receives the initial user token with uid: 00u1example.',
    chain: ['0oa1chatapp'],
    chainNames: ['chat app'],
  },
  {
    step: 2,
    actor: '0oa1assistant',
    label: 'Assistant agent',
    role: 'First OAuth token exchange',
    desc: 'The assistant sends the user token plus its own client secret to Okta. Okta returns a new token with cid: 0oa1assistant and act nesting the chat app.',
    chain: ['0oa1assistant', '0oa1chatapp'],
    chainNames: ['assistant', 'chat app'],
  },
  {
    step: 3,
    actor: '0oa1research',
    label: 'Research subagent',
    role: 'Second OAuth token exchange',
    desc: 'The assistant hands the Linear lookup to the research subagent. The subagent runs token exchange with Okta, adding itself as the outermost act.sub.',
    chain: ['0oa1research', '0oa1assistant', '0oa1chatapp'],
    chainNames: ['research subagent', 'assistant', 'chat app'],
  },
];

export function ActorChainExplorer() {
  const [hopIndex, setHopIndex] = useState(2);
  const current = HOPS[hopIndex];

  return (
    <figure className={s.fig}>
      <div className={s.card}>
        <div className={s.bar}>
          <span className={s.barTitle}>RFC 8693 actor chain · step through hand-offs</span>
          <div className={s.pills} role="tablist" aria-label="Delegation hop">
            {HOPS.map((h, i) => (
              <button
                key={h.actor}
                type="button"
                role="tab"
                aria-selected={hopIndex === i}
                className={cx('pill', hopIndex === i && 'pillActive')}
                onClick={() => setHopIndex(i)}>
                Hop {h.step}: {h.label}
              </button>
            ))}
          </div>
        </div>

        <div className={s.chainGrid}>
          <div className={s.chainLeft}>
            {HOPS.map((h, i) => {
              const active = i === hopIndex;
              const past = i < hopIndex;
              return (
                <button
                  key={h.actor}
                  type="button"
                  className={cx('hopCard', active ? 'hopCardActive' : past ? 'hopCardPast' : 'hopCardFuture')}
                  onClick={() => setHopIndex(i)}>
                  <div className={s.hopHead}>
                    <span className={s.hopTitle}>
                      {h.step}. {h.label}
                    </span>
                    <span className={cx('badge', active && 'badgeAccent')}>{h.actor}</span>
                  </div>
                  <p className={s.hopDesc}>{h.desc}</p>
                </button>
              );
            })}
          </div>

          <div className={s.chainRight}>
            <div>
              <div className={s.explainLabel}>Token act claim at hop {current.step}</div>
              <div className={s.nestOuter}>
                <div className={s.nestHeader}>
                  <span>uid: "00u1example"</span>
                  <span className={s.nestRole}>human subject</span>
                </div>

                {hopIndex === 0 && (
                  <div className={cx('nestLevel', 'nestLevelCurrent')}>
                    <div className={s.nestHeader}>
                      <span>cid: "0oa1chatapp"</span>
                      <span className={s.nestRole}>origin app (no act yet)</span>
                    </div>
                  </div>
                )}

                {hopIndex === 1 && (
                  <div className={cx('nestLevel', 'nestLevelCurrent')}>
                    <div className={s.nestHeader}>
                      <span>act.sub: "0oa1assistant"</span>
                      <span className={s.nestRole}>verified caller</span>
                    </div>
                    <div className={s.nestLevel}>
                      <div className={s.nestHeader}>
                        <span>act.sub: "0oa1chatapp"</span>
                        <span className={s.nestRole}>origin app</span>
                      </div>
                    </div>
                  </div>
                )}

                {hopIndex === 2 && (
                  <div className={cx('nestLevel', 'nestLevelCurrent')}>
                    <div className={s.nestHeader}>
                      <span>act.sub: "0oa1research"</span>
                      <span className={s.nestRole}>verified caller</span>
                    </div>
                    <div className={s.nestLevel}>
                      <div className={s.nestHeader}>
                        <span>act.sub: "0oa1assistant"</span>
                        <span className={s.nestRole}>handed off work</span>
                      </div>
                      <div className={s.nestLevel}>
                        <div className={s.nestHeader}>
                          <span>act.sub: "0oa1chatapp"</span>
                          <span className={s.nestRole}>origin app</span>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div>
              <div className={s.explainLabel}>Flattened in LiteLLM spend log (max 5 hops)</div>
              <div className={s.logArrayBox}>
                <div>
                  <span className={s.muted}>actor_agent_id:</span> "{current.label.toLowerCase().replace(' ', '-')}"
                </div>
                <div>
                  <span className={s.muted}>verified_human_user_id:</span> "00u1example"
                </div>
                <div>
                  <span className={s.muted}>agent_actor_chain:</span> [{current.chain.map(c => `"${c}"`).join(', ')}]
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className={s.detailStrip}>
          <span>
            LiteLLM verifies the outermost <code>act.sub</code> matches both <code>cid</code> and an active Okta binding, caps depth at <strong>5 hops</strong>, and logs newest actor first.
          </span>
          <span className={cx('badge', 'badgeWarn')}>depth: {current.chain.length} / 5</span>
        </div>
      </div>
      <figcaption>
        Step through each delegation hop to see how Okta nests the act claim and how LiteLLM flattens it into agent_actor_chain.
      </figcaption>
    </figure>
  );
}

/* -------------------------------------------------------------------------- */
/* 5. Interactive MCP Credential Isolation & Sequence Diagram                 */
/* -------------------------------------------------------------------------- */

function SequenceSvg({id, lanes, steps, label}) {
  const x0 = 115;
  const dx = 178;
  const lx = Object.fromEntries(lanes.map((l, i) => [l.key, x0 + i * dx]));
  const top = 74;
  const row = 46;
  const ys = [];
  let y = top + 14;
  for (const st of steps) {
    ys.push(y);
    y += row + (st.note ? 14 : 0);
  }
  const height = y - 10 + 12;

  return (
    <svg className={s.svg} viewBox={`0 0 760 ${height}`} role="img" aria-label={label}>
      <Markers id={id} />
      {lanes.map(l => (
        <g key={l.key}>
          <line x1={lx[l.key]} y1={46} x2={lx[l.key]} y2={height - 8} className={s.lane} />
          <Box x={lx[l.key] - 68} y={12} w={136} h={34} v={l.v || 'box'} />
          <text
            x={lx[l.key]}
            y={34}
            className={cx('l', 'b', l.v === 'key' && 'a')}
            textAnchor="middle">
            {l.label}
          </text>
        </g>
      ))}
      {steps.map((st, i) => {
        const py = ys[i];
        const a = lx[st.from];
        const b = lx[st.to];
        const left = Math.min(a, b);
        return (
          <g key={i}>
            {st.n && <Step x={22} y={py} n={st.n} v={st.v === 'ok' ? 'ok' : undefined} />}
            <Wire
              d={`M${a} ${py}H${b > a ? b - 3 : b + 3}`}
              id={id}
              v={st.back ? 'm' : st.v}
              dashed={st.back}
            />
            <text x={left + 10} y={py - 8} className={cx(st.back ? 's' : 'l', 'halo')}>
              {st.label}
            </text>
            {st.note && (
              <text x={left + 10} y={py + 17} className={cx('s', 'halo')}>
                {st.note}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
}

const TOOL_MODES = {
  id_jag: {
    label: 'Cross App Access (oauth2_id_jag)',
    badge: 'auth_type: oauth2_id_jag',
    summary:
      'LiteLLM exchanges the user SSO ID token with Okta for an ID-JAG, then redeems it at the spend service authorization server. No user consent screen is shown because Okta already trusts the app-to-app grant.',
    lanes: [
      {key: 'agent', label: 'Assistant'},
      {key: 'gw', label: 'LiteLLM', v: 'key'},
      {key: 'okta', label: 'Okta'},
      {key: 'svc', label: 'Spend service'},
    ],
    steps: [
      {n: 1, from: 'agent', to: 'gw', label: 'calls spend_service/my_agent_usage', note: 'with its Okta token'},
      {n: 2, from: 'gw', to: 'okta', label: 'exchanges user SSO ID token', note: 'requests ID-JAG for spend service', v: 'a'},
      {from: 'okta', to: 'gw', back: true, label: 'signed ID-JAG assertion'},
      {n: 3, from: 'gw', to: 'svc', label: 'redeems ID-JAG at /as/token', v: 'a'},
      {from: 'svc', to: 'gw', back: true, label: 'spend service access token'},
      {n: 4, from: 'gw', to: 'svc', label: 'forwards MCP tool call', note: 'using service token (never agent token)', v: 'ok'},
      {from: 'svc', to: 'gw', back: true, label: 'usage payload'},
      {from: 'gw', to: 'agent', back: true, label: 'returns tool result'},
    ],
  },
  per_user: {
    label: 'Per-user OAuth (Linear)',
    badge: 'auth_type: oauth2 · authorization_code',
    summary:
      'Each person connects Linear once via OAuth. When the research subagent invokes linear_peruser/list_issues, LiteLLM attaches that person Linear token so Linear enforces their exact workspace permissions.',
    lanes: [
      {key: 'agent', label: 'Subagent'},
      {key: 'gw', label: 'LiteLLM', v: 'key'},
      {key: 'store', label: 'OAuth store'},
      {key: 'svc', label: 'Linear MCP'},
    ],
    steps: [
      {n: 1, from: 'agent', to: 'gw', label: 'calls linear_peruser/list_issues', note: 'with subagent Okta token'},
      {n: 2, from: 'gw', to: 'store', label: 'looks up user Linear token', note: 'keyed by verified_human_user_id', v: 'a'},
      {from: 'store', to: 'gw', back: true, label: 'user Linear OAuth token'},
      {n: 3, from: 'gw', to: 'svc', label: 'calls Linear with user token', note: 'agent Okta token never leaves LiteLLM', v: 'ok'},
      {from: 'svc', to: 'gw', back: true, label: 'issues visible to that user'},
      {from: 'gw', to: 'agent', back: true, label: 'returns tool result'},
    ],
  },
  m2m: {
    label: 'Machine-to-machine',
    badge: 'auth_type: oauth2 · client_credentials',
    summary:
      'For shared internal services with no per-user context, LiteLLM authenticates using its own Okta API Services app. Agents still hold only their own Okta token and cannot see service credentials.',
    lanes: [
      {key: 'agent', label: 'Agent'},
      {key: 'gw', label: 'LiteLLM', v: 'key'},
      {key: 'okta', label: 'Okta'},
      {key: 'svc', label: 'Internal MCP'},
    ],
    steps: [
      {n: 1, from: 'agent', to: 'gw', label: 'calls internal MCP tool', note: 'with its Okta token'},
      {n: 2, from: 'gw', to: 'okta', label: 'client_credentials grant', note: 'using LiteLLM own Okta app', v: 'a'},
      {from: 'okta', to: 'gw', back: true, label: 'service access token'},
      {n: 3, from: 'gw', to: 'svc', label: 'forwards MCP call with service token', v: 'ok'},
      {from: 'svc', to: 'gw', back: true, label: 'tool response'},
      {from: 'gw', to: 'agent', back: true, label: 'returns tool result'},
    ],
  },
};

export function ToolsAuthDiagram() {
  const [tab, setTab] = useState('id_jag');
  const current = TOOL_MODES[tab];

  return (
    <figure className={s.fig}>
      <div className={s.card}>
        <div className={s.bar}>
          <span className={s.barTitle}>MCP credential isolation · choose upstream auth</span>
          <div className={s.pills} role="tablist" aria-label="MCP authentication mode">
            {Object.entries(TOOL_MODES).map(([key, item]) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={tab === key}
                className={cx('pill', tab === key && 'pillActive')}
                onClick={() => setTab(key)}>
                {item.label}
              </button>
            ))}
          </div>
        </div>

        <div className={cx('scroll', 'dots')}>
          <SequenceSvg
            id={`oai-tool-${tab}`}
            lanes={current.lanes}
            steps={current.steps}
            label={`MCP tool authentication sequence for ${current.label}`}
          />
        </div>

        <div className={s.detailStrip}>
          <span>{current.summary}</span>
          <span className={cx('badge', 'badgeAccent')}>{current.badge}</span>
        </div>
      </div>
      <figcaption>
        The agent Okta token terminates at the LiteLLM AI Gateway. Switch tabs to inspect how LiteLLM obtains per-tool credentials for each MCP server.
      </figcaption>
    </figure>
  );
}

/* -------------------------------------------------------------------------- */
/* 6. Interactive Audit & Spend Log Explorer                                  */
/* -------------------------------------------------------------------------- */

const LOG_ROWS = [
  {
    id: '1',
    time: '20:49:50',
    call: 'Model call',
    target: 'gpt-5.4-mini',
    tool: null,
    agent: 'assistant',
    agentId: 'assistant-agent',
    chain: ['0oa1assistant', '0oa1chatapp'],
    chainDisplay: 'assistant <- chat app',
    spend: '$0.000338',
  },
  {
    id: '2',
    time: '20:49:51',
    call: 'Tool call',
    target: 'spend_service/my_agent_usage',
    tool: 'spend_service/my_agent_usage',
    agent: 'assistant',
    agentId: 'assistant-agent',
    chain: ['0oa1assistant', '0oa1chatapp'],
    chainDisplay: 'assistant <- chat app',
    spend: '$0.000000',
  },
  {
    id: '3',
    time: '20:49:52',
    call: 'Model call',
    target: 'gpt-5.4-mini',
    tool: null,
    agent: 'assistant',
    agentId: 'assistant-agent',
    chain: ['0oa1assistant', '0oa1chatapp'],
    chainDisplay: 'assistant <- chat app',
    spend: '$0.000510',
  },
  {
    id: '4',
    time: '20:51:01',
    call: 'Model call',
    target: 'gpt-5.4-mini',
    tool: null,
    agent: 'assistant',
    agentId: 'assistant-agent',
    chain: ['0oa1assistant', '0oa1chatapp'],
    chainDisplay: 'assistant <- chat app',
    spend: '$0.000455',
  },
  {
    id: '5',
    time: '20:51:03',
    call: 'Model call',
    target: 'gpt-5.4-mini',
    tool: null,
    agent: 'research subagent',
    agentId: 'research-subagent',
    chain: ['0oa1research', '0oa1assistant', '0oa1chatapp'],
    chainDisplay: 'subagent <- assistant <- chat app',
    spend: '$0.001439',
  },
  {
    id: '6',
    time: '20:51:06',
    call: 'Tool call',
    target: 'linear_peruser/list_issues',
    tool: 'linear_peruser/list_issues',
    agent: 'research subagent',
    agentId: 'research-subagent',
    chain: ['0oa1research', '0oa1assistant', '0oa1chatapp'],
    chainDisplay: 'subagent <- assistant <- chat app',
    spend: '$0.000000',
  },
  {
    id: '7',
    time: '20:51:07',
    call: 'Model call',
    target: 'gpt-5.4-mini',
    tool: null,
    agent: 'research subagent',
    agentId: 'research-subagent',
    chain: ['0oa1research', '0oa1assistant', '0oa1chatapp'],
    chainDisplay: 'subagent <- assistant <- chat app',
    spend: '$0.001233',
  },
  {
    id: '8',
    time: '20:51:08',
    call: 'Model call',
    target: 'gpt-5.4-mini',
    tool: null,
    agent: 'assistant',
    agentId: 'assistant-agent',
    chain: ['0oa1assistant', '0oa1chatapp'],
    chainDisplay: 'assistant <- chat app',
    spend: '$0.000517',
  },
];

const FILTERS = [
  {key: 'all', label: 'All calls (8)'},
  {key: 'assistant', label: 'assistant (5)'},
  {key: 'subagent', label: 'research subagent (3)'},
  {key: 'tools', label: 'Tool calls (2)'},
];

export function SessionLog() {
  const [filter, setFilter] = useState('all');
  const [selectedId, setSelectedId] = useState('6');

  const rows = LOG_ROWS.filter(r => {
    if (filter === 'assistant') return r.agent === 'assistant';
    if (filter === 'subagent') return r.agent === 'research subagent';
    if (filter === 'tools') return r.call === 'Tool call';
    return true;
  });

  const selected = rows.find(r => r.id === selectedId) || rows[0];

  return (
    <figure className={s.fig}>
      <div className={s.card}>
        <div className={s.bar}>
          <span className={s.barTitle}>Recorded session log · click a row to inspect metadata</span>
          <div className={s.pills} role="tablist" aria-label="Filter spend log">
            {FILTERS.map(f => (
              <button
                key={f.key}
                type="button"
                role="tab"
                aria-selected={filter === f.key}
                className={cx('pill', filter === f.key && 'pillActive')}
                onClick={() => setFilter(f.key)}>
                {f.label}
              </button>
            ))}
          </div>
        </div>

        <div className={s.summaryRow}>
          <div className={s.statCell}>
            <div className={s.statLabel}>Calls shown</div>
            <div className={s.statValue}>{rows.length}</div>
          </div>
          <div className={s.statCell}>
            <div className={s.statLabel}>Agents active</div>
            <div className={s.statValue}>2</div>
          </div>
          <div className={s.statCell}>
            <div className={s.statLabel}>Human subject</div>
            <div className={s.statValue}>00u1example</div>
          </div>
          <div className={s.statCell}>
            <div className={s.statLabel}>Session spend</div>
            <div className={s.statValue}>$0.0045</div>
          </div>
        </div>

        <div className={s.tableWrap}>
          <table className={s.table}>
            <thead>
              <tr>
                <th>Time</th>
                <th>Call</th>
                <th>Agent</th>
                <th>Actor chain</th>
                <th>Spend</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(r => (
                <tr
                  key={r.id}
                  className={selected && selected.id === r.id ? s.rowSelected : undefined}
                  onClick={() => setSelectedId(r.id)}>
                  <td className={s.mono}>{r.time}</td>
                  <td>
                    <div>{r.call}</div>
                    <code>{r.target}</code>
                  </td>
                  <td>
                    <span className={cx('chip', r.agent === 'research subagent' && 'chipSub')}>{r.agent}</span>
                  </td>
                  <td className={s.muted}>{r.chainDisplay}</td>
                  <td className={s.mono}>{r.spend}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {selected && (
          <div className={s.metaPanel}>
            <div className={s.explainLabel}>
              Spend log metadata · {selected.time} · {selected.target}
            </div>
            <div className={s.metaGrid}>
              <div className={s.metaItem}>
                <span className={s.metaKey}>actor_agent_id / billing_agent_id</span>
                <span className={s.metaVal}>{selected.agentId}</span>
              </div>
              <div className={s.metaItem}>
                <span className={s.metaKey}>agent_execution_mode</span>
                <span className={s.metaVal}>delegated</span>
              </div>
              <div className={s.metaItem}>
                <span className={s.metaKey}>verified_human_user_id</span>
                <span className={s.metaVal}>00u1example</span>
              </div>
              <div className={s.metaItem}>
                <span className={s.metaKey}>agent_actor_chain</span>
                <span className={s.metaVal}>[{selected.chain.join(', ')}]</span>
              </div>
            </div>
          </div>
        )}
      </div>
      <figcaption>
        Recorded run from one chat session (seven MCP tool-listing calls omitted). Filter by agent or click any row to inspect the five attribution fields written to LiteLLM spend logs.
      </figcaption>
    </figure>
  );
}

/* -------------------------------------------------------------------------- */
/* 7. End-to-End Demo Video                                                   */
/* -------------------------------------------------------------------------- */

export function DemoVideo() {
  const src = useBaseUrl('/img/blog/okta-agent-identity/demo.mp4');
  const poster = useBaseUrl('/img/blog/okta-agent-identity/demo-poster.jpg');
  return (
    <figure className={s.fig}>
      <div className={s.card}>
        <video className={s.video} controls preload="metadata" playsInline poster={poster}>
          <source src={src} type="video/mp4" />
        </video>
      </div>
      <figcaption>
        End-to-end run (4:40) on a live Okta org with Linear MCP and an internal spend service: gateway config, agent registration, both questions, and the resulting audit log.
      </figcaption>
    </figure>
  );
}
