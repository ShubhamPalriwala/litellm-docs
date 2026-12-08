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
    badge: 'delegated · uid + cid',
    summary:
      'A signed-in user prompts the agent. The agent exchanges the user token with Okta for its own delegated JWT, and LiteLLM enforces only the agent grants.',
    agentTitle: 'Your agent',
    agentSub: 'Own Okta app',
    userArrow: 'prompts',
    oktaReq: 'token exchange',
    logSub: 'Agent + human user',
    showPerson: true,
    showSubagent: false,
  },
  autonomous: {
    label: 'Autonomous',
    badge: 'autonomous · client_credentials',
    summary:
      'A background worker runs with no human in the loop. It fetches a client_credentials JWT directly from Okta, and LiteLLM verifies its binding and grants.',
    agentTitle: 'Worker agent',
    agentSub: 'Client credentials',
    userArrow: '',
    oktaReq: 'client creds',
    logSub: 'Agent only',
    showPerson: false,
    showSubagent: false,
  },
  subagent: {
    label: 'Subagent',
    badge: 'delegated · nested act chain',
    summary:
      'The assistant passes its token to a subagent. The subagent runs a second Okta token exchange, adding itself to act, and LiteLLM logs the full delegation chain.',
    agentTitle: 'Subagent',
    agentSub: 'Adds itself to act',
    userArrow: 'hand-off',
    oktaReq: 'token exchange',
    logSub: 'Full actor chain + user',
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
          <span className={s.barTitle}>Architecture · switch flow</span>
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
            viewBox="0 0 840 364"
            role="img"
            aria-label={`Okta agent identity architecture in ${cfg.label} mode`}>
            <Markers id={id} />

            {/* Top: Okta */}
            <Box x={286} y={20} w={228} h={62} />
            <text x={400} y={46} className={s.t} textAnchor="middle">
              Okta
            </text>
            <text x={400} y={66} className={s.s} textAnchor="middle">
              Custom auth server · JWKS
            </text>

            {/* Spine left: User */}
            <Box x={20} y={154} w={128} h={72} v={cfg.showPerson ? 'box' : 'boxDim'} />
            <text x={84} y={184} className={cfg.showPerson ? s.t : s.s} textAnchor="middle">
              {cfg.showSubagent ? 'Assistant' : 'User'}
            </text>
            <text x={84} y={206} className={s.s} textAnchor="middle">
              {cfg.showPerson ? (cfg.showSubagent ? 'Parent agent' : 'Okta SSO') : 'Not in loop'}
            </text>

            {/* Spine center-left: Agent */}
            <Box x={224} y={148} w={164} h={84} v={cfg.showSubagent ? 'warnBox' : 'box'} />
            <text
              x={306}
              y={182}
              className={cx('t', cfg.showSubagent && 'warn')}
              textAnchor="middle">
              {cfg.agentTitle}
            </text>
            <text x={306} y={205} className={s.s} textAnchor="middle">
              {cfg.agentSub}
            </text>

            {/* Spine center-right: LiteLLM AI Gateway */}
            <Box x={474} y={142} w={180} h={96} v="key" />
            <text x={564} y={174} className={cx('t', 'a')} textAnchor="middle">
              LiteLLM Gateway
            </text>
            <text x={564} y={196} className={s.s} textAnchor="middle">
              Checks token &amp; grants
            </text>
            <text x={564} y={216} className={s.s} textAnchor="middle">
              Terminates Okta JWT
            </text>

            {/* Spine right: Models & MCP */}
            <Box x={712} y={154} w={112} h={72} v="okBox" />
            <text x={768} y={184} className={cx('t', 'ok')} textAnchor="middle">
              Models
            </text>
            <text x={768} y={206} className={s.s} textAnchor="middle">
              &amp; MCP tools
            </text>

            {/* Bottom: Audit & Spend Log */}
            <Box x={464} y={284} w={200} h={62} />
            <text x={564} y={310} className={s.t} textAnchor="middle">
              Audit &amp; Spend Log
            </text>
            <text x={564} y={330} className={s.s} textAnchor="middle">
              {cfg.logSub}
            </text>

            {/* Wires */}
            {cfg.showPerson && (
              <>
                <Wire d="M84 152V51H282" id={id} />
                <text x={96} y={102} className={cx('s', 'halo')}>
                  {cfg.showSubagent ? 'parent token' : 'SSO sign-in'}
                </text>

                <Wire d="M148 190H220" id={id} />
                <text x={184} y={178} className={s.s} textAnchor="middle">
                  {cfg.userArrow}
                </text>
              </>
            )}

            {/* Agent <-> Okta */}
            <Wire d="M312 146V86" id={id} />
            <text x={302} y={120} className={cx('s', 'halo')} textAnchor="end">
              {cfg.oktaReq}
            </text>
            <Wire d="M348 86V144" id={id} v="m" dashed />
            <text x={358} y={120} className={cx('s', 'halo')}>
              JWT
            </text>

            {/* Agent -> Gateway */}
            <Wire d="M388 190H470" id={id} v="a" />
            <text x={429} y={178} className={cx('s', 'a')} textAnchor="middle">
              Okta JWT
            </text>

            {/* Gateway -> Okta JWKS */}
            <Wire d="M564 140V51H518" id={id} v="m" dashed />
            <text x={576} y={98} className={s.s}>
              cached JWKS
            </text>

            {/* Gateway -> Models & MCP */}
            <Wire d="M654 190H708" id={id} v="ok" />
            <text x={681} y={178} className={cx('s', 'ok')} textAnchor="middle">
              allow
            </text>

            {/* Gateway -> Spend Log */}
            <Wire d="M564 238V280" id={id} />
            <text x={576} y={264} className={s.s}>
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
        Switch flows above to compare delegated, autonomous, and subagent requests through the LiteLLM AI Gateway.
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
/* 3. Interactive Multi-Hop Actor Chain Stepper                               */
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
