import React from 'react';
import useBaseUrl from '@docusaurus/useBaseUrl';
import s from './diagrams.module.css';

// Figures for the Okta agent identity post. Each one is a plain SVG themed through the CSS
// variables in diagrams.module.css, so it follows the site's light and dark mode.

const cx = (...names) => names.filter(Boolean).map(name => s[name]).join(' ');

function Fig({label, viewBox, caption, children}) {
  return (
    <figure className={s.fig}>
      <div className={cx('art', 'dots')}>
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

// Open chevron arrowheads: ink by default, 'a' for the accent path, 'm' for muted returns.
const Markers = ({id}) => (
  <defs>
    {['', 'a', 'm'].map(k => (
      <marker
        key={k || 'base'}
        id={k ? `${id}-${k}` : id}
        viewBox="0 0 10 10"
        refX="9"
        refY="5"
        markerUnits="userSpaceOnUse"
        markerWidth="11"
        markerHeight="11"
        orient="auto-start-reverse">
        <path d="M2 1L9 5L2 9" className={cx('head', k === 'a' && 'headA', k === 'm' && 'headM')} />
      </marker>
    ))}
  </defs>
);

const Box = ({x, y, w, h, v = 'box', rx = 8}) => <rect x={x} y={y} width={w} height={h} rx={rx} className={s[v]} />;

const Lines = ({x, y, lines, cls = ['s'], step = 18, anchor}) =>
  lines.map((line, i) => (
    <text key={i} x={x} y={y + i * step} className={cx(...cls)} textAnchor={anchor}>
      {line}
    </text>
  ));

const Wire = ({d, id, v, dashed}) => (
  <path
    d={d}
    className={cx('wire', v === 'a' && 'wireA', v === 'm' && 'wireM', dashed && 'dashed')}
    markerEnd={`url(#${v ? `${id}-${v}` : id})`}
  />
);

const Step = ({x, y, n}) => (
  <g>
    <circle cx={x} cy={y} r={9} className={s.stepDot} />
    <text x={x} y={y + 3.8} className={s.stepNum} textAnchor="middle">{n}</text>
  </g>
);

// The whole system on one picture.
export function OverviewDiagram() {
  const id = 'oai-overview';
  return (
    <Fig
      viewBox="0 0 760 400"
      label="1, the person signs in with Okta. 2, the person asks your agent for something. 3, the agent asks Okta for a token and gets one back. 4, the agent sends that token to the LiteLLM AI Gateway as a Bearer token. 5, LiteLLM checks the token's signature against Okta. When every check passes, the call reaches the models and MCP tools granted to the agent. Every call is written to the spend log with the agent and the person."
      caption="Okta issues every identity, and LiteLLM checks it on every call. The agent can use only the models and tools granted to it.">
      <Markers id={id} />

      <Box x={190} y={20} w={180} h={64} />
      <Lines x={206} y={47} lines={['Okta']} cls={['t']} />
      <Lines x={206} y={68} lines={["Signs each agent's token"]} />

      <Box x={20} y={170} w={120} h={72} />
      <Lines x={36} y={199} lines={['The person']} cls={['t']} />
      <Lines x={36} y={220} lines={['uses your agent']} />

      <Box x={190} y={160} w={180} h={92} />
      <Lines x={206} y={189} lines={['Your agent']} cls={['t']} />
      <Lines x={206} y={211} lines={['Its own Okta app,', 'no LiteLLM key']} />

      <Box x={510} y={150} w={230} h={112} v="key" />
      <Lines x={526} y={179} lines={['LiteLLM AI Gateway']} cls={['t', 'a']} />
      <Lines x={526} y={203} lines={['Checks the token on every call', "Allows only the agent's grants"]} step={20} />

      <Box x={510} y={320} w={230} h={64} v="key" />
      <Lines x={526} y={348} lines={['Models and MCP tools']} cls={['t']} />
      <Lines x={526} y={369} lines={['granted to the agent']} />

      <Box x={190} y={320} w={180} h={64} />
      <Lines x={206} y={348} lines={['Spend log']} cls={['t']} />
      <Lines x={206} y={369} lines={['names agent and person']} />

      <Wire d="M80 168V52H186" id={id} />
      <Step x={80} y={110} n={1} />
      <text x={94} y={114} className={cx('s', 'halo')}>signs in</text>

      <Wire d="M140 206H186" id={id} />
      <Step x={163} y={188} n={2} />
      <text x={163} y={230} className={s.s} textAnchor="middle">asks</text>

      <Wire d="M240 158V88" id={id} />
      <Step x={240} y={123} n={3} />
      <text x={228} y={127} className={cx('s', 'halo')} textAnchor="end">gets a token</text>
      <Wire d="M320 88V156" id={id} v="m" dashed />
      <text x={330} y={127} className={cx('s', 'halo')}>token</text>

      <Wire d="M370 206H506" id={id} v="a" />
      <Step x={388} y={188} n={4} />
      <text x={402} y={192} className={s.s}>sends its token</text>
      <text x={438} y={226} className={s.mS} textAnchor="middle">Bearer</text>

      <Wire d="M625 148V60H374" id={id} v="m" dashed />
      <Step x={440} y={44} n={5} />
      <text x={454} y={48} className={s.s}>checks the signature</text>

      <Wire d="M625 262V316" id={id} v="a" />
      <text x={637} y={294} className={cx('s', 'a')}>when checks pass</text>

      <Wire d="M510 240H450V352H374" id={id} />
      <text x={458} y={300} className={s.s}>every call</text>
    </Fig>
  );
}

// The five checks, in order, with the refusal each one returns.
export function ChecksDiagram() {
  const id = 'oai-checks';
  const checks = [
    ['Signature, issuer, audience', "Okta's signing keys · iss · aud", ['Refused: wrong signer,', 'issuer or audience']],
    ['Agent binding', 'cid → a registered agent', ['Token does not match the', 'registered Okta application']],
    ['Execution mode', 'token shape allowed by the mode', ['Agent is not enabled for', 'this execution mode']],
    ['Scopes', 'scp has every required scope', ['Token lacks the', 'required scopes']],
    ['Person', 'uid → a LiteLLM user with access', ['The delegated person has', 'no LiteLLM user']],
  ];
  const y0 = 50;
  const gap = 86;
  const rail = 685;
  const end = y0 + 4 * gap + 92;
  return (
    <Fig
      viewBox="0 0 760 560"
      label="The agent's request carries its Okta token as a Bearer token. LiteLLM checks the signature, issuer and audience; then that cid names a registered agent; then that the token shape fits the agent's execution mode; then that the scopes include the agent's required scopes; then that the person maps to a LiteLLM user with access. Each failed check returns a 403 with its reason. A request that passes runs with the agent's own grants and is logged with the agent and the person."
      caption="Each refusal carries its reason, so the agent's developer can see which check failed.">
      <Markers id={id} />
      <text x={20} y={24} className={cx('l', 'b')}>The agent's request</text>
      <text x={168} y={24} className={s.mS}>Bearer &lt;Okta token&gt;</text>
      <Wire d={`M44 32V${y0 - 4}`} id={id} v="a" />
      <path d={`M${rail} ${y0 + 44}V${end - 4}`} className={s.rail} markerEnd={`url(#${id}-m)`} />
      {checks.map(([name, what, refusal], i) => {
        const y = y0 + i * gap;
        return (
          <g key={name}>
            <Box x={20} y={y} w={440} h={64} v="group" />
            <Step x={44} y={y + 24} n={i + 1} />
            <text x={62} y={y + 29} className={s.t}>{name}</text>
            <text x={62} y={y + 50} className={s.mS}>{what}</text>
            <path d={`M460 ${y + 44}H${rail}`} className={s.rail} />
            <Lines x={476} y={y + 20} lines={refusal} step={16} />
            {i < checks.length - 1 && (
              <>
                <Wire d={`M44 ${y + 64}V${y + gap - 4}`} id={id} v="a" />
                <text x={56} y={y + 79} className={cx('s', 'a')}>pass</text>
              </>
            )}
          </g>
        );
      })}
      <Wire d={`M44 ${y0 + 4 * gap + 64}V${end - 4}`} id={id} v="a" />
      <text x={56} y={y0 + 4 * gap + 79} className={cx('s', 'a')}>pass</text>
      <Box x={20} y={end} w={440} h={60} v="solid" />
      <text x={240} y={end + 26} className={cx('t', 'onAccent')} textAnchor="middle">Runs with the agent's own grants</text>
      <text x={240} y={end + 46} className={cx('s', 'onAccent')} textAnchor="middle">and is logged with the agent and the person</text>
      <Box x={630} y={end} w={110} h={60} />
      <text x={rail} y={end + 26} className={s.t} textAnchor="middle">403</text>
      <text x={rail} y={end + 46} className={s.s} textAnchor="middle">with the reason</text>
    </Fig>
  );
}

// How LiteLLM authenticates to each tool on the agent's behalf.
export function ToolsDiagram() {
  const id = 'oai-tools';
  const tools = [
    ['Linear', 'Per-user OAuth', ["the person's own Linear token,", 'saved once when they connect'], 'auth_type: oauth2 · authorization_code'],
    ['Spend service', 'Cross App Access', ['an Okta ID-JAG for the person,', "redeemed for the service's token"], 'auth_type: oauth2_id_jag'],
    ['Internal service', 'Machine to machine', ["LiteLLM's own Okta app,", 'client credentials'], 'auth_type: oauth2 · client_credentials'],
  ];
  return (
    <Fig
      viewBox="0 0 760 384"
      label="The agent sends only its Okta token to LiteLLM. LiteLLM checks the agent, then sends each tool the credential it expects: for Linear, the person's own Linear token saved when they connected; for the spend service, an Okta ID-JAG for the person redeemed for the service's own token; for an internal service, LiteLLM's own Okta app with client credentials."
      caption="The three ways LiteLLM signs in to an MCP server for an agent.">
      <Markers id={id} />
      <Box x={20} y={154} w={140} h={76} />
      <Lines x={36} y={184} lines={['Agent']} cls={['t']} />
      <Lines x={36} y={206} lines={['holds only its', 'Okta token']} step={17} />
      <Wire d="M160 192H226" id={id} v="a" />
      <Box x={230} y={130} w={150} h={124} v="key" />
      <Lines x={246} y={158} lines={['LiteLLM']} cls={['t', 'a']} />
      <Lines x={246} y={182} lines={['checks the agent,', 'then sends each', 'tool the credential', 'it expects']} />
      {tools.map(([name, kind, lines, cfg], i) => {
        const y = 20 + i * 120;
        return (
          <g key={name}>
            <Wire d={`M380 192H408V${y + 52}H426`} id={id} />
            <Box x={430} y={y} w={310} h={104} />
            <text x={446} y={y + 28} className={s.t}>{name}</text>
            <text x={724} y={y + 28} className={cx('s', 'a')} textAnchor="end">{kind}</text>
            <Lines x={446} y={y + 50} lines={lines} />
            <text x={446} y={y + 92} className={s.mS}>{cfg}</text>
          </g>
        );
      })}
    </Fig>
  );
}

// A sequence diagram: lanes across the top, numbered messages down the page.
function Sequence({label, caption, lanes, steps, id}) {
  const x0 = 120;
  const dx = 180;
  const lx = Object.fromEntries(lanes.map((l, i) => [l.key, x0 + i * dx]));
  const top = 78;
  const row = 48;
  // A row with a note under its arrow gets extra room, so the note never touches the next label.
  const ys = [];
  let y = top + 14;
  for (const st of steps) {
    ys.push(y);
    y += row + (st.note ? 14 : 0);
  }
  const height = y - 14 + 10;
  return (
    <Fig label={label} caption={caption} viewBox={`0 0 760 ${height}`}>
      <Markers id={id} />
      {lanes.map(l => (
        <g key={l.key}>
          <line x1={lx[l.key]} y1={46} x2={lx[l.key]} y2={height - 6} className={s.lane} />
          <Box x={lx[l.key] - 65} y={12} w={130} h={34} v={l.v || 'box'} />
          <text x={lx[l.key]} y={34} className={cx('l', 'b', l.v === 'key' && 'a')} textAnchor="middle">{l.label}</text>
        </g>
      ))}
      {steps.map((st, i) => {
        const y = ys[i];
        const a = lx[st.from];
        const b = lx[st.to];
        const left = Math.min(a, b);
        return (
          <g key={i}>
            {st.n && <Step x={24} y={y} n={st.n} />}
            <Wire d={`M${a} ${y}H${b > a ? b - 3 : b + 3}`} id={id} v={st.back ? 'm' : st.v} dashed={st.back} />
            <text x={left + 10} y={y - 8} className={cx(st.back ? 's' : 'l', 'halo')}>{st.label}</text>
            {st.note && <text x={left + 10} y={y + 18} className={cx('s', 'halo')}>{st.note}</text>}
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
      label="1, the assistant connects to the spend service through LiteLLM with its Okta token. 2, LiteLLM sends the person's ID token from their SSO sign-in to Okta and gets back an ID-JAG for the person. 3, LiteLLM sends the ID-JAG to the spend service and gets back the service's own token. 4, the assistant calls the my_agent_usage tool; LiteLLM sends the call to the spend service with the service's token, and passes the usage numbers back to the assistant."
      caption="From the real run: LiteLLM gets the spend service's token by itself. The assistant only ever sends its Okta token. Model calls are left out."
      lanes={[
        {key: 'agent', label: 'Assistant'},
        {key: 'gw', label: 'LiteLLM', v: 'key'},
        {key: 'okta', label: 'Okta'},
        {key: 'svc', label: 'Spend service'},
      ]}
      steps={[
        {n: 1, from: 'agent', to: 'gw', label: 'connects to the spend service', note: 'with its Okta token'},
        {n: 2, from: 'gw', to: 'okta', label: "sends the person's ID token", note: 'from their SSO sign-in', v: 'a'},
        {from: 'okta', to: 'gw', back: true, label: 'an ID-JAG for the person'},
        {n: 3, from: 'gw', to: 'svc', label: 'sends the ID-JAG', v: 'a'},
        {from: 'svc', to: 'gw', back: true, label: "the service's own token"},
        {n: 4, from: 'agent', to: 'gw', label: 'calls my_agent_usage'},
        {from: 'gw', to: 'svc', label: "sends the call with the service's token", v: 'a'},
        {from: 'svc', to: 'gw', back: true, label: 'usage numbers'},
        {from: 'gw', to: 'agent', back: true, label: 'passes them back'},
      ]}
    />
  );
}

// The act claim nests one actor per hand-off; LiteLLM flattens it into the log.
export function ActorChainDiagram() {
  const id = 'oai-chain';
  return (
    <Fig
      viewBox="0 0 760 302"
      label="The research subagent's token is about the person (sub). Its act claim names the research subagent, which nests an act claim for the assistant, which nests one for the chat app the person signed in to. LiteLLM writes this chain to the spend log as agent_actor_chain, newest first, and the person as verified_human_user_id."
      caption="The research subagent's token from the real run, and the log fields LiteLLM writes from it. The log stores Okta client IDs; names stand in for them here.">
      <Markers id={id} />
      <Box x={20} y={20} w={440} h={262} v="group" />
      <text x={36} y={46} className={s.t}>sub: the person</text>
      <text x={444} y={46} className={s.s} textAnchor="end">who it is all for</text>
      <Box x={40} y={62} w={400} h={204} v="group2" />
      <text x={56} y={88} className={cx('t', 'a')}>act: research subagent</text>
      <text x={424} y={88} className={s.s} textAnchor="end">made this call</text>
      <Box x={60} y={104} w={360} h={146} v="group" />
      <text x={76} y={130} className={s.t}>act: assistant</text>
      <text x={404} y={130} className={s.s} textAnchor="end">handed it off</text>
      <Box x={80} y={146} w={320} h={88} />
      <text x={96} y={172} className={s.t}>act: chat app</text>
      <text x={384} y={172} className={s.s} textAnchor="end">where the person signed in</text>
      <Lines x={96} y={198} lines={['The innermost actor is where', 'the chain started.']} />

      <Wire d="M460 150H496" id={id} />
      <Box x={500} y={40} w={240} h={220} v="key" />
      <text x={516} y={68} className={s.t}>Spend log entry</text>
      <text x={516} y={98} className={s.mS}>agent_actor_chain</text>
      <Lines x={528} y={122} lines={['1  research subagent', '2  assistant', '3  chat app']} cls={['m']} step={22} />
      <text x={516} y={200} className={s.mS}>verified_human_user_id</text>
      <text x={528} y={224} className={s.m}>the person</text>
      <text x={516} y={248} className={s.s}>newest actor first</text>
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
                <tr key={time}>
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
                    <span className={`${s.chip} ${agent === 'research subagent' ? s.chipSub : ''}`}>{agent}</span>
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
        Every row carries <code>agent_execution_mode: delegated</code> and the
        same <code>verified_human_user_id</code>, the person's Okta user ID. Seven tool listings are left out. The model calls cost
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

// The test app's log of the ticket question from the real run, redrawn as HTML so it stays sharp.
const TICKET_RUN = [
  {who: ['Assistant agent', 'LiteLLM', 'OpenAI'], what: "model call, with its JWT · LiteLLM uses its own OpenAI key", got: 'model: call research_subagent'},
  {who: ['Assistant agent', 'Research subagent'], what: 'hands off the ticket'},
  {
    who: ['Research subagent', 'Okta'],
    what: "trades the assistant's JWT + its own secret",
    got: 'JWT  sub: the user · act: Research subagent ← Assistant agent ← chat app',
    hi: true,
  },
  {who: ['Research subagent', 'LiteLLM', 'OpenAI'], what: "model call, with its JWT · LiteLLM uses its own OpenAI key", got: 'model: call list_issues'},
  {who: ['Research subagent', 'LiteLLM', 'Linear'], what: "calls list_issues, with its JWT · LiteLLM sends the user's own Linear token"},
  {who: ['Research subagent', 'LiteLLM', 'OpenAI'], what: "model call, with its JWT · LiteLLM uses its own OpenAI key", got: 'model: an answer'},
  {who: ['Research subagent', 'Assistant agent'], what: 'reports back'},
  {who: ['Assistant agent', 'LiteLLM', 'OpenAI'], what: "model call, with its JWT · LiteLLM uses its own OpenAI key", got: 'model: an answer'},
  {who: ['Assistant agent', 'User'], what: 'the answer'},
];

export function TicketRun() {
  return (
    <figure className={s.fig}>
      <div
        className={cx('art', 'run')}
        role="img"
        aria-label="The test app's log for the ticket question. 1, the assistant agent makes a model call through LiteLLM, and the model asks for the research subagent. 2, the assistant hands off the ticket to the research subagent. 3, the research subagent trades the assistant's JWT and its own secret at Okta, and gets a JWT whose subject is the user and whose act chain is research subagent, assistant agent, chat app. 4 to 6, the subagent makes model calls through LiteLLM and calls list_issues on Linear, where LiteLLM sends the user's own Linear token. 7, the subagent reports back. 8, the assistant makes a final model call. 9, the assistant answers the user: the Okta agent identity ticket is In Progress.">
        <div className={s.runAsk}>What's the status of the Okta agent identity ticket?</div>
        <ol className={s.runRows}>
          {TICKET_RUN.map((row, i) => (
            <li key={i} className={cx('runRow', row.hi && 'runHi')}>
              <span className={s.runNum}>{String(i + 1).padStart(2, '0')}</span>
              <div className={s.runBody}>
                <div className={s.runLine}>
                  {row.who.map((name, j) => (
                    <React.Fragment key={name}>
                      {j > 0 && <span className={s.runArrow}>→</span>}
                      <span className={cx('pill', name === 'LiteLLM' && 'pillGw')}>{name}</span>
                    </React.Fragment>
                  ))}
                  <span className={s.runWhat}>{row.what}</span>
                </div>
                {row.got && <div className={s.runGot}>↳ {row.got}</div>}
              </div>
            </li>
          ))}
        </ol>
        <div className={s.runAnswer}>
          <p>
            The Okta agent identity ticket is <b>In Progress</b>.
          </p>
          <p>
            It's <b>LIT-11585</b>: agents sign in with Okta and call MCP servers through LiteLLM.
          </p>
          <p>I don't have a blocker from the report.</p>
        </div>
      </div>
      <figcaption>
        The ticket question in our test app. After step 3, the subagent's token names three actors: the subagent, the assistant and
        the chat app.
      </figcaption>
    </figure>
  );
}
