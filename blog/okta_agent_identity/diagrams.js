import React from 'react';

const s = {
  fig: {margin: '2.5rem 0', fontFamily: 'inherit'},
  box: {borderRadius: 12, border: '1px solid #e5e7eb', background: '#fff', padding: 'clamp(12px, 4%, 36px)', color: '#374151', overflowX: 'auto'},
  caption: {textAlign: 'center', fontSize: 12, color: '#6b7280', marginTop: 12},
  node: (border = '#d1d5db', bg = '#f9fafb') => ({
    border: `1px solid ${border}`, borderRadius: 8, padding: '10px 14px', fontSize: 13, background: bg, lineHeight: 1.45,
  }),
  title: {fontWeight: 600, color: '#111827', fontSize: 14},
  sub: {fontSize: 12, color: '#6b7280'},
  edge: {fontSize: 11, color: '#4b5563', textAlign: 'center', padding: '0 6px'},
};

const BLUE = '#0117BE';

const Arrow = ({label, down = false}) => (
  <div style={{display: 'flex', flexDirection: down ? 'column' : 'row', alignItems: 'center', justifyContent: 'center', gap: 4, minWidth: down ? 0 : 92}}>
    {label && <span style={s.edge}>{label}</span>}
    {down ? (
      <svg width="12" height="26"><line x1="6" y1="0" x2="6" y2="19" stroke="#9ca3af" strokeWidth="1.5" /><polygon points="6,26 2,18 10,18" fill="#9ca3af" /></svg>
    ) : (
      <svg width="64" height="12"><line x1="0" y1="6" x2="56" y2="6" stroke="#9ca3af" strokeWidth="1.5" /><polygon points="64,6 55,2 55,10" fill="#9ca3af" /></svg>
    )}
  </div>
);

const Check = ({children}) => (
  <li style={{display: 'flex', gap: 8, alignItems: 'baseline', fontSize: 12.5, margin: '3px 0'}}>
    <span style={{color: BLUE, fontWeight: 700}}>✓</span><span>{children}</span>
  </li>
);

export function AgentIdentityOverview() {
  const row = {display: 'flex', justifyContent: 'center', alignItems: 'stretch', gap: 12, flexWrap: 'wrap'};
  return (
    <figure style={s.fig}>
      <div style={s.box}>
        <div style={{display: 'flex', flexDirection: 'column', alignItems: 'center'}}>
          <div style={row}>
            <div style={{...s.node(), minWidth: 200}}><div style={s.title}>Okta</div><div style={s.sub}>issues the agent an access token</div></div>
            <div style={{...s.node(), minWidth: 200}}><div style={s.title}>Your agent</div><div style={s.sub}>holds no LiteLLM key</div></div>
          </div>
          <Arrow down label="Authorization: Bearer <Okta access token>" />
          <div style={{...s.node(BLUE, '#F5F7FF'), width: 'min(100%, 420px)'}}>
            <div style={{...s.title, color: BLUE}}>LiteLLM AI Gateway</div>
            <ul style={{listStyle: 'none', padding: 0, margin: '6px 0 0'}}>
              <Check>signed by your Okta issuer, for your audience</Check>
              <Check>client ID matches a registered agent</Check>
              <Check>kind of token allowed by the agent's mode</Check>
              <Check>required scopes present</Check>
              <Check>the person maps to a LiteLLM user</Check>
            </ul>
          </div>
          <Arrow down label="only the agent's own grants" />
          <div style={row}>
            <div style={{...s.node(), minWidth: 150}}><div style={s.title}>Models</div></div>
            <div style={{...s.node(), minWidth: 150}}><div style={s.title}>MCP tools</div></div>
            <div style={{...s.node('#A7F3D0', '#F0FDF4'), minWidth: 150}}><div style={s.title}>Spend log</div><div style={s.sub}>agent, person, chain</div></div>
          </div>
        </div>
      </div>
      <figcaption style={s.caption}>The agent carries an Okta token, not a key. LiteLLM verifies it on every call and logs the agent and the person.</figcaption>
    </figure>
  );
}

const ROWS = [
  ['Model call', 'Assistant agent', null],
  ['Model call', 'Research subagent', 'Assistant agent'],
  ['MCP tools/call', 'Research subagent', 'Assistant agent'],
  ['Model call', 'Research subagent', 'Assistant agent'],
  ['Model call', 'Assistant agent', null],
];

export function SessionLog() {
  const cell = {padding: '10px 14px', borderTop: '1px solid #eef0f3', fontSize: 13};
  const dot = (c) => <span style={{display: 'inline-block', width: 8, height: 8, borderRadius: 4, background: c, marginRight: 8}} />;
  return (
    <figure style={s.fig}>
      <div style={s.box}>
        <table style={{width: '100%', borderCollapse: 'collapse', display: 'table'}}>
          <thead>
            <tr>
              {[['Call', null], ['Agent', 'actor_agent_id'], ['Came through', 'agent_actor_chain'], ['Acting for', 'verified_human_user_id']].map(([h, f]) => (
                <th key={h} style={{...cell, borderTop: 'none', textAlign: 'left', fontSize: 12, color: '#6b7280', fontWeight: 600, textTransform: 'none', letterSpacing: 'normal'}}>
                  {h}{f && <div style={{fontFamily: 'var(--ifm-font-family-monospace)', fontWeight: 400, fontSize: 11}}>{f}</div>}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {ROWS.map(([call, agent, via], i) => (
              <tr key={i} style={{background: via ? '#F5F7FF' : 'transparent'}}>
                <td data-label="Call" style={cell}>{call}</td>
                <td data-label="Agent" style={cell}>{dot(via ? '#7C3AED' : BLUE)}{agent}</td>
                <td data-label="Came through" style={{...cell, color: '#6b7280'}}>{via ? `Research subagent, ${via}` : '(none)'}</td>
                <td data-label="Acting for" style={cell}>the signed-in person</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <figcaption style={s.caption}>One chat, as LiteLLM logs it. Every call names the agent that made it, the agents it came through, and the person it acted for. Names stand in for the agent IDs and Okta client IDs the log stores.</figcaption>
    </figure>
  );
}

const LANES = [
  {id: 'okta', name: 'Okta'},
  {id: 'asst', name: 'Assistant agent'},
  {id: 'sub', name: 'Research subagent'},
  {id: 'llm', name: 'LiteLLM', accent: true},
  {id: 'tools', name: 'Model / Linear'},
];

const STEPS = [
  {from: 'okta', to: 'asst', label: 'access token: cid, uid', reply: true},
  {from: 'asst', to: 'llm', label: 'model call + token'},
  {from: 'llm', to: 'tools', label: 'model call'},
  {from: 'asst', to: 'sub', label: 'hand off research'},
  {from: 'sub', to: 'okta', label: 'token exchange'},
  {from: 'okta', to: 'sub', label: 'token with act chain', reply: true},
  {from: 'sub', to: 'llm', label: 'list_issues + model calls'},
  {from: 'llm', to: 'tools', label: 'tool call, model calls'},
];

export function RunSequence() {
  const W = 760, x0 = 76, gap = (W - 2 * x0) / (LANES.length - 1);
  const lx = Object.fromEntries(LANES.map((l, i) => [l.id, x0 + i * gap]));
  const headY = 18, headH = 40, rowY = (i) => 100 + i * 46, H = rowY(STEPS.length) + 58;
  return (
    <figure style={s.fig}>
      <div style={{...s.box, padding: 'clamp(8px, 3%, 24px)'}}>
        <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label="Request sequence: assistant, subagent, Okta and LiteLLM" style={{display: 'block', fontFamily: 'inherit', minWidth: 640}}>
          <defs>
            <marker id="rs-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
              <path d="M0,0 L10,5 L0,10 z" fill="#6b7280" />
            </marker>
            <marker id="rs-arrow-blue" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
              <path d="M0,0 L10,5 L0,10 z" fill={BLUE} />
            </marker>
          </defs>
          {LANES.map((l) => (
            <g key={l.id}>
              <line x1={lx[l.id]} y1={headY + headH} x2={lx[l.id]} y2={H - 46} stroke={l.accent ? '#c7d0ff' : '#e5e7eb'} strokeWidth={l.accent ? 2 : 1.5} />
              <rect x={lx[l.id] - 64} y={headY} width={128} height={headH} rx={8} fill={l.accent ? '#F5F7FF' : '#f9fafb'} stroke={l.accent ? BLUE : '#d1d5db'} />
              <text x={lx[l.id]} y={headY + 25} textAnchor="middle" fontSize="12.5" fontWeight="600" fill={l.accent ? BLUE : '#111827'}>{l.name}</text>
            </g>
          ))}
          {STEPS.map((st, i) => {
            const a = lx[st.from], b = lx[st.to], y = rowY(i), dir = b > a ? 1 : -1;
            const toLLM = st.to === 'llm';
            return (
              <g key={i}>
                <line x1={a + dir * 6} y1={y} x2={b - dir * 8} y2={y} stroke={toLLM ? BLUE : '#6b7280'} strokeWidth="1.5" strokeDasharray={st.reply ? '5 4' : undefined} markerEnd={`url(#${toLLM ? 'rs-arrow-blue' : 'rs-arrow'})`} />
                <circle cx={a} cy={y} r="9" fill="#fff" stroke="#d1d5db" />
                <text x={a} y={y + 4} textAnchor="middle" fontSize="10" fontWeight="600" fill="#6b7280">{i + 1}</text>
                <rect x={(a + b) / 2 - st.label.length * 3.2 - 6} y={y - 21} width={st.label.length * 6.4 + 12} height={17} rx={4} fill="#fff" />
                <text x={(a + b) / 2} y={y - 8} textAnchor="middle" fontSize="11.5" fill="#374151">{st.label}</text>
              </g>
            );
          })}
          <rect x={lx.llm - 150} y={H - 40} width={300} height={28} rx={14} fill="#F0FDF4" stroke="#A7F3D0" />
          <text x={lx.llm} y={H - 22} textAnchor="middle" fontSize="12" fill="#166534">9 calls, each logged with agent, person, chain</text>
        </svg>
      </div>
      <figcaption style={s.caption}>The worked example: the assistant calls LiteLLM with its own token, and the subagent with an exchanged token that carries the hand-off.</figcaption>
    </figure>
  );
}
