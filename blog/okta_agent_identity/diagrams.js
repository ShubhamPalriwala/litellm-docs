import React from 'react';
import useBaseUrl from '@docusaurus/useBaseUrl';
import s from './diagrams.module.css';

// Figures for the Okta agent identity post. Each one is a plain SVG themed through the CSS
// variables in diagrams.module.css, so it follows the site's light and dark mode.

const cx = (...names) => names.filter(Boolean).map(name => s[name]).join(' ');

function Fig({n, eyebrow, title, label, viewBox, caption, children}) {
  return (
    <figure className={s.fig}>
      <div className={s.art}>
        <div className={s.head}>
          <span className={s.eyebrow}>
            <span className={s.num}>{n}</span>
            {eyebrow}
          </span>
          <p className={s.title}>{title}</p>
        </div>
        <div className={s.scroll}>
          <svg className={s.svg} viewBox={viewBox} role="img" aria-label={label}>
            {children}
          </svg>
        </div>
      </div>
      {caption && <figcaption>{caption}</figcaption>}
    </figure>
  );
}

const MARKER_KINDS = ['', 'ok', 'bad', 'okta', 'gw', 'agent', 'person', 'soft'];
const Markers = ({id}) => (
  <defs>
    {MARKER_KINDS.map(k => (
      <marker
        key={k || 'base'}
        id={k ? `${id}-${k}` : id}
        viewBox="0 0 10 10"
        refX="9"
        refY="5"
        markerWidth="7"
        markerHeight="7"
        orient="auto-start-reverse">
        <path d="M0 0L10 5L0 10Z" className={cx('head1', k && `head_${k}`)} />
      </marker>
    ))}
  </defs>
);

const Box = ({x, y, w, h, v = 'box', dashed, shadow, rx = 10}) => (
  <rect x={x} y={y} width={w} height={h} rx={rx} className={cx(v, dashed && 'dashed', shadow && 'shadow')} />
);

const Lines = ({x, y, lines, cls = ['s'], step = 17, anchor}) =>
  lines.map((line, i) => (
    <text key={i} x={x} y={y + i * step} className={cx(...cls)} textAnchor={anchor}>
      {line}
    </text>
  ));

const Wire = ({d, id, v, flow, dashed}) => (
  <>
    <path
      d={d}
      className={cx(v === 'soft' ? 'wireSoft' : 'wire', v && v !== 'soft' && `wire_${v}`, dashed && 'dashed')}
      markerEnd={`url(#${v ? `${id}-${v}` : id})`}
    />
    {flow && <path d={d} className={cx('flow', v && v !== 'soft' && `flow_${v}`)} />}
  </>
);

const Tick = ({x, y}) => (
  <g transform={`translate(${x} ${y})`}>
    <circle r={7} className={s.iconOk} />
    <path d="M-3 0.2l2 2 4-4.4" className={s.iconMark} />
  </g>
);
const Cross = ({x, y}) => (
  <g transform={`translate(${x} ${y})`}>
    <circle r={7} className={s.iconBad} />
    <path d="M-2.6 -2.6l5.2 5.2M2.6 -2.6l-5.2 5.2" className={s.iconMark} />
  </g>
);
const Step = ({x, y, n}) => (
  <g>
    <circle cx={x} cy={y} r={9} className={s.stepDot} />
    <text x={x} y={y + 3.6} className={s.stepNum} textAnchor="middle">{n}</text>
  </g>
);

// 1. The whole system on one picture.
export function OverviewDiagram() {
  const id = 'oai-overview';
  const checks = ['signed by your Okta issuer', 'agent is registered', "token fits the agent's mode", 'required scopes present', 'person is a LiteLLM user'];
  return (
    <Fig
      n="01"
      eyebrow="HOW IT FITS TOGETHER"
      title="Okta issues every identity. LiteLLM checks it on every call."
      viewBox="0 0 760 290"
      label="1, the person signs in with Okta. 2, the person asks your agent for something. 3, the agent asks Okta for a token and gets one back. 4, the agent sends that token to the LiteLLM AI Gateway as a Bearer token. 5, LiteLLM checks the token's signature against Okta, runs five checks, and only then reaches models and MCP tools. Every call is written to the spend log with the agent and the person."
      caption="The agent holds an Okta token, never a LiteLLM key. LiteLLM checks the token, allows only the models and tools granted to the agent, and logs which agent called and for whom.">
      <Markers id={id} />

      <Box x={150} y={14} w={170} h={58} v="okta" />
      <Lines x={166} y={38} lines={['Okta']} cls={['t', 'tOkta']} />
      <Lines x={166} y={58} lines={["signs the agent's token"]} />

      <Box x={20} y={150} w={140} h={64} v="person" />
      <Lines x={36} y={176} lines={['The person']} cls={['t', 'tPerson']} />
      <Lines x={36} y={196} lines={['uses your agent']} />

      <Box x={206} y={150} w={150} h={80} v="agent" shadow />
      <Lines x={222} y={178} lines={['Your agent']} cls={['t', 'tAgent']} />
      <Lines x={222} y={198} lines={['holds an Okta token,', 'no LiteLLM key']} />

      <Box x={418} y={24} w={210} h={240} v="gw" shadow />
      <Lines x={434} y={52} lines={['LiteLLM AI Gateway']} cls={['t', 'tGw']} />
      <text x={434} y={76} className={s.e}>ON EVERY CALL</text>
      {checks.map((c, i) => (
        <g key={c}>
          <Tick x={441} y={100 + i * 30} />
          <text x={455} y={104 + i * 30} className={s.s}>{c}</text>
        </g>
      ))}

      <Box x={652} y={24} w={94} h={58} />
      <Lines x={699} y={58} lines={['Models']} cls={['t']} anchor="middle" />
      <Box x={652} y={112} w={94} h={58} />
      <Lines x={699} y={146} lines={['MCP tools']} cls={['t']} anchor="middle" />
      <Box x={652} y={200} w={94} h={64} v="ok" />
      <Lines x={699} y={226} lines={['Spend log']} cls={['t', 'tOk']} anchor="middle" />
      <Lines x={699} y={245} lines={['agent, person']} anchor="middle" />

      <Wire d="M90 148V42H148" id={id} v="person" />
      <Step x={90} y={100} n={1} />
      <text x={104} y={104} className={cx('s', 'halo')}>signs in</text>
      <Wire d="M160 182H204" id={id} v="person" />
      <Step x={182} y={164} n={2} />
      <text x={182} y={204} className={s.s} textAnchor="middle">asks</text>
      <Wire d="M246 148V74" id={id} v="agent" />
      <Step x={246} y={112} n={3} />
      <text x={234} y={116} className={cx('s', 'halo')} textAnchor="end">gets a token</text>
      <Wire d="M306 74V148" id={id} v="okta" dashed />
      <text x={314} y={116} className={cx('s', 'halo')}>token</text>
      <Wire d="M356 190H416" id={id} v="gw" flow />
      <Step x={386} y={172} n={4} />
      <text x={386} y={212} className={s.mS} textAnchor="middle">Bearer</text>
      <Wire d="M418 42H322" id={id} v="soft" dashed />
      <Step x={370} y={42} n={5} />
      <Lines x={370} y={66} lines={['checks the', 'signature']} anchor="middle" />
      <Wire d="M628 53H650" id={id} />
      <Wire d="M628 141H650" id={id} />
      <Wire d="M628 232H650" id={id} v="ok" />
    </Fig>
  );
}

// 2. What a key cannot say, and what the token says instead.
// 3. The three ways an agent gets a token, and what each token carries.
// 4. The five checks, in order, with the refusal each one returns.
export function ChecksDiagram() {
  const id = 'oai-checks';
  const checks = [
    ['Signature, issuer, audience', "Okta's signing keys · iss · aud", ['Refused: wrong signer,', 'issuer or audience']],
    ['Agent binding', 'cid → a registered agent', ['Token does not match the', 'registered Okta application']],
    ['Execution mode', "token shape allowed by the mode", ['Agent is not enabled for', 'this execution mode']],
    ['Scopes', 'scp has every required scope', ['Token lacks the', 'required scopes']],
    ['Person', 'uid → a LiteLLM user with access', ['The delegated person has', 'no LiteLLM user']],
  ];
  const top = 20;
  const gap = 70;
  return (
    <Fig
      n="02"
      eyebrow="ON EVERY MODEL AND MCP CALL"
      title="Five checks, in order. The first one that fails returns a 403 with its reason."
      viewBox="0 0 760 450"
      label="The agent's request carries its Okta token. LiteLLM checks the signature, issuer and audience; then that cid names a registered agent; then that the token shape fits the agent's execution mode; then that the scopes include the agent's required scopes; then that the person maps to a LiteLLM user with access. Each failed check returns a 403 with its reason. A request that passes runs with the agent's own grants and is logged."
      caption="Each refusal carries its reason, so the agent's developer can see which check failed.">
      <Markers id={id} />
      <Box x={20} y={top} w={176} h={60} v="agent" />
      <Lines x={36} y={top + 26} lines={["The agent's request"]} cls={['t', 'tAgent']} />
      <Lines x={36} y={top + 45} lines={['Bearer <Okta token>']} cls={['mS']} />
      <Wire d={`M196 ${top + 30}H226`} id={id} v="gw" flow />
      {checks.map(([name, what, refusal], i) => {
        const y = top + i * gap;
        return (
          <g key={name}>
            <Box x={228} y={y} w={262} h={52} v="gw" />
            <Step x={248} y={y + 19} n={i + 1} />
            <text x={266} y={y + 23} className={s.t}>{name}</text>
            <text x={266} y={y + 41} className={s.mS}>{what}</text>
            {i < checks.length - 1 && <Wire d={`M359 ${y + 52}V${y + gap - 2}`} id={id} v="gw" />}
            <Wire d={`M490 ${y + 26}H518`} id={id} v="bad" dashed />
            <Box x={520} y={y + 2} w={226} h={48} v="bad" rx={8} />
            <text x={532} y={y + 20} className={cx('s', 'tBad', 'b')}>403</text>
            <Lines x={560} y={y + 20} lines={refusal} cls={['s', 'tInk']} step={16} />
          </g>
        );
      })}
      <Wire d={`M359 ${top + 4 * gap + 52}V${top + 5 * gap + 10}`} id={id} v="ok" />
      <Box x={228} y={top + 5 * gap + 12} w={262} h={54} v="ok" />
      <text x={244} y={top + 5 * gap + 36} className={cx('t', 'tOk')}>Runs with the agent's own grants</text>
      <text x={244} y={top + 5 * gap + 54} className={s.s}>logged with the agent and the person</text>
    </Fig>
  );
}

// 5. How LiteLLM authenticates to each tool on the agent's behalf.
export function ToolsDiagram() {
  const id = 'oai-tools';
  const tools = [
    ['Linear', 'Per-user OAuth', ["the person's own Linear token,", 'saved once when they connect'], 'auth_type: oauth2 · authorization_code'],
    ['Spend service', 'Cross App Access', ['an Okta ID-JAG for the person,', "redeemed for the service's token"], 'auth_type: oauth2_id_jag'],
    ['Internal service', 'Machine to machine', ["LiteLLM's own Okta app,", 'client credentials'], 'auth_type: oauth2 · client_credentials'],
  ];
  return (
    <Fig
      n="04"
      eyebrow="BEHIND THE GATEWAY"
      title="The agent never holds a tool's credential"
      viewBox="0 0 760 344"
      label="The agent sends only its Okta token to LiteLLM. LiteLLM picks the credential each tool expects: for Linear, the person's own Linear token saved when they connected; for the spend service, an Okta ID-JAG for the person redeemed for the service's own token; for an internal service, LiteLLM's own Okta app with client credentials."
      caption="Each MCP server's auth_type decides what LiteLLM sends upstream. The agent's token stops at LiteLLM.">
      <Markers id={id} />
      <Box x={20} y={135} w={150} h={74} v="agent" shadow />
      <Lines x={36} y={163} lines={['Agent']} cls={['t', 'tAgent']} />
      <Lines x={36} y={183} lines={['sends only its', 'Okta token']} />
      <Wire d="M170 172H214" id={id} v="gw" flow />
      <Box x={216} y={102} w={170} h={140} v="gw" shadow />
      <Lines x={232} y={132} lines={['LiteLLM']} cls={['t', 'tGw']} />
      <Lines x={232} y={154} lines={['checks the agent,', 'then swaps in the', 'credential each', 'tool expects']} />
      <circle cx={420} cy={172} r={4} className={s.stepDot} />
      {tools.map(([name, kind, lines, cfg], i) => {
        const y = 20 + i * 108;
        return (
          <g key={name}>
            <Wire d={`M386 172H420V${y + 48}H452`} id={id} />
            <Box x={454} y={y} w={286} h={96} />
            <text x={470} y={y + 26} className={s.t}>{name}</text>
            <text x={724} y={y + 26} className={cx('s', 'tGw', 'b')} textAnchor="end">{kind}</text>
            <Lines x={470} y={y + 46} lines={lines} />
            <text x={470} y={y + 84} className={s.mS}>{cfg}</text>
          </g>
        );
      })}
    </Fig>
  );
}

// A sequence diagram: lanes across the top, numbered messages down the page.
function Sequence({n, eyebrow, title, label, caption, lanes, steps, id}) {
  const x0 = 70;
  const dx = 124;
  const lx = Object.fromEntries(lanes.map((l, i) => [l.key, x0 + i * dx]));
  const top = 64;
  const row = 44;
  const height = top + steps.length * row + 16;
  return (
    <Fig n={n} eyebrow={eyebrow} title={title} label={label} caption={caption} viewBox={`0 0 760 ${height}`}>
      <Markers id={id} />
      {lanes.map(l => (
        <g key={l.key}>
          <line x1={lx[l.key]} y1={44} x2={lx[l.key]} y2={height - 8} className={s.lane} />
          <Box x={lx[l.key] - 56} y={12} w={112} h={32} v={l.v} rx={8} />
          <text x={lx[l.key]} y={33} className={cx('s', 'b', 'tInk')} textAnchor="middle">{l.label}</text>
        </g>
      ))}
      {steps.map((st, i) => {
        const y = top + i * row + 14;
        const a = lx[st.from];
        const b = lx[st.to];
        const via = st.via ? lx[st.via] : null;
        const left = Math.min(a, b);
        const v = st.v || (st.back ? 'okta' : undefined);
        return (
          <g key={i}>
            {st.n && <Step x={18} y={y} n={st.n} />}
            {via ? (
              <>
                <Wire d={`M${a} ${y}H${via - 4}`} id={id} v={v} dashed={st.back} />
                <circle cx={via} cy={y} r={3.5} className={s.stepDot} />
                <Wire d={`M${via + 4} ${y}H${b}`} id={id} v={v} dashed={st.back} />
              </>
            ) : (
              <Wire d={`M${a} ${y}H${b > a ? b - 2 : b + 2}`} id={id} v={v} dashed={st.back} />
            )}
            <text x={left + 8} y={y - 6} className={cx('s', 'tInk', 'halo')}>{st.label}</text>
            {st.note && <text x={left + 8} y={y + 15} className={cx('mS', 'halo')}>{st.note}</text>}
          </g>
        );
      })}
    </Fig>
  );
}

export function SpendQuestionDiagram() {
  return (
    <Sequence
      id="oai-q1"
      n="05"
      eyebrow="CROSS APP ACCESS · FROM THE REAL RUN"
      title="LiteLLM gets the spend service's token by itself"
      label="1, the assistant connects to the spend service through LiteLLM with its Okta token. 2, LiteLLM sends the person's ID token from their SSO sign-in to Okta and gets back an ID-JAG for the person. 3, LiteLLM sends the ID-JAG to the spend service and gets back the service's own token. 4, when the assistant calls the my_agent_usage tool, LiteLLM attaches the service's token, and passes the usage numbers back to the assistant."
      caption="The assistant only ever sends its Okta token. Model calls from the run are left out."
      lanes={[
        {key: 'agent', label: 'Assistant', v: 'agent'},
        {key: 'gw', label: 'LiteLLM', v: 'gw'},
        {key: 'okta', label: 'Okta', v: 'okta'},
        {key: 'svc', label: 'Spend service', v: 'box'},
      ]}
      steps={[
        {n: 1, from: 'agent', to: 'gw', label: 'connects to the spend service', note: 'with its Okta token', v: 'agent'},
        {n: 2, from: 'gw', to: 'okta', label: "sends the person's ID token", note: 'kept from their SSO sign-in', v: 'gw'},
        {from: 'okta', to: 'gw', back: true, label: 'an ID-JAG for the person'},
        {n: 3, from: 'gw', to: 'svc', label: 'sends the ID-JAG', v: 'gw'},
        {from: 'svc', to: 'gw', back: true, label: "the service's own token"},
        {n: 4, from: 'agent', via: 'gw', to: 'svc', label: 'calls my_agent_usage', note: "LiteLLM attaches the service's token", v: 'agent'},
        {from: 'svc', to: 'gw', back: true, label: 'usage numbers'},
        {from: 'gw', to: 'agent', back: true, label: 'usage numbers'},
      ]}
    />
  );
}

// 8. The act claim nests one actor per hand-off; LiteLLM flattens it into the log.
export function ActorChainDiagram() {
  const id = 'oai-chain';
  return (
    <Fig
      n="03"
      eyebrow="THE ACTOR CHAIN"
      title="Every hand-off adds one actor. LiteLLM logs the whole chain."
      viewBox="0 0 760 290"
      label="The research subagent's token is about the person (sub). Its act claim names the research subagent, which nests an act claim for the assistant, which nests one for the chat app the person signed in to. LiteLLM writes this chain to the spend log as agent_actor_chain, newest first, and the person as verified_human_user_id."
      caption="The research subagent's token from the real run, and the spend log fields LiteLLM writes from it. The log stores Okta client IDs; names stand in for them here.">
      <Markers id={id} />
      <Box x={20} y={20} w={430} h={252} v="person" />
      <text x={36} y={44} className={cx('t', 'tPerson')}>sub: the person</text>
      <text x={434} y={44} className={s.s} textAnchor="end">who it is all for</text>
      <Box x={40} y={58} w={390} h={200} v="agent" />
      <text x={56} y={82} className={cx('t', 'tAgent')}>act: research subagent</text>
      <text x={414} y={82} className={s.s} textAnchor="end">made this call</text>
      <Box x={60} y={96} w={350} h={148} v="agent" />
      <text x={76} y={120} className={cx('t', 'tAgent')}>act: assistant</text>
      <text x={394} y={120} className={s.s} textAnchor="end">handed it off</text>
      <Box x={80} y={134} w={310} h={96} v="box" />
      <text x={96} y={158} className={s.t}>act: chat app</text>
      <text x={374} y={158} className={s.s} textAnchor="end">where the person signed in</text>
      <Lines x={96} y={184} lines={['The innermost actor is where the', 'chain started.']} />

      <Wire d="M450 146H500" id={id} v="ok" />
      <Box x={502} y={40} w={238} h={212} v="ok" shadow />
      <text x={518} y={66} className={cx('t', 'tOk')}>Spend log entry</text>
      <text x={518} y={94} className={s.mS}>agent_actor_chain</text>
      <Lines x={530} y={116} lines={['1  research subagent', '2  assistant', '3  chat app']} cls={['m']} step={20} />
      <text x={518} y={188} className={s.mS}>verified_human_user_id</text>
      <text x={530} y={210} className={s.m}>the person</text>
      <text x={518} y={238} className={s.s}>newest actor first</text>
    </Fig>
  );
}

// The real run's spend log, model and tool calls only.
const ROWS = [
  ['20:49:50', 'Model call', null, 'assistant', 'assistant ← chat app', '$0.000338'],
  ['20:49:51', 'Tool call', 'spend_service/my_agent_usage', 'assistant', 'assistant ← chat app', '$0'],
  ['20:49:52', 'Model call', null, 'assistant', 'assistant ← chat app', '$0.000510'],
  ['20:51:01', 'Model call', null, 'assistant', 'assistant ← chat app', '$0.000455'],
  ['20:51:03', 'Model call', null, 'research subagent', 'subagent ← assistant ← chat app', '$0.001439'],
  ['20:51:06', 'Tool call', 'linear_peruser/list_issues', 'research subagent', 'subagent ← assistant ← chat app', '$0'],
  ['20:51:07', 'Model call', null, 'research subagent', 'subagent ← assistant ← chat app', '$0.001233'],
  ['20:51:08', 'Model call', null, 'assistant', 'assistant ← chat app', '$0.000517'],
];

export function SessionLog() {
  return (
    <figure className={s.fig}>
      <div className={s.art}>
        <div className={s.head}>
          <span className={s.eyebrow}>
            <span className={s.num}>06</span>
            THE REAL RUN, AS LITELLM LOGGED IT
          </span>
          <p className={s.title}>One chat, one session. Every row names the agent, the chain and the person.</p>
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
              {ROWS.map(([time, call, tool, agent, chain, spend]) => (
                <tr key={time} className={agent === 'research subagent' ? s.subRow : undefined}>
                  <td className={s.mono}>{time}</td>
                  <td>
                    {call}
                    {tool && (
                      <div>
                        <code>{tool}</code>
                      </div>
                    )}
                  </td>
                  <td>
                    <span className={`${s.chip} ${agent === 'research subagent' ? s.chipSub : s.chipAgent}`}>{agent}</span>
                  </td>
                  <td className={s.muted}>{chain}</td>
                  <td className={s.mono}>{spend}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      <figcaption>
        Both questions, from LiteLLM's spend log. Every row carries <code>agent_execution_mode: delegated</code> and
        the same <code>verified_human_user_id</code>, the person's Okta user ID. Seven tool listings are left out. The model calls cost
        $0.0045 in total.
      </figcaption>
    </figure>
  );
}

export function DemoVideo() {
  const src = useBaseUrl('/img/blog/okta-agent-identity/demo.mp4');
  const poster = useBaseUrl('/img/blog/okta-agent-identity/demo-poster.jpg');
  return (
    <figure className={s.fig}>
      <div className={s.art}>
        <video className={s.video} controls preload="metadata" playsInline poster={poster}>
          <source src={src} type="video/mp4" />
        </video>
      </div>
      <figcaption>
        The setup and a real run, end to end (4:40): one config file, two API calls, then both questions from the real run, and the
        session in LiteLLM's Logs page.
      </figcaption>
    </figure>
  );
}

export function Screenshot({src, alt, caption}) {
  const url = useBaseUrl(src);
  return (
    <figure className={s.fig}>
      <div className={s.art}>
        <img className={s.shot} src={url} alt={alt} loading="lazy" />
      </div>
      {caption && <figcaption>{caption}</figcaption>}
    </figure>
  );
}
