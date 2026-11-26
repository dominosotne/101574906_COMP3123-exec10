import { useEffect, useState, useSyncExternalStore } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { filterChanged, login, logout, observer, request, sessionExpired, syncTasks } from './store.js';

function decodePart(part) {
  const base64 = part.replace(/-/g, '+').replace(/_/g, '/');
  return JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(base64), char => char.charCodeAt(0))));
}

function SignIn() {
  const dispatch = useDispatch();
  const { status, error } = useSelector(state => state.auth);
  const [email, setEmail] = useState('student@example.com');
  const [password, setPassword] = useState('Study123!');
  const [shortSession, setShortSession] = useState(false);
  return <section className="card signin">
    <div className="eyebrow">01 / AUTHENTICATE</div>
    <h2>A small app. Two big ideas.</h2>
    <p>Sign in to manage your study tasks, then see how Redux and JWT work behind the scenes.</p>
    <form onSubmit={event => { event.preventDefault(); dispatch(login({ email, password, shortSession })); }}>
      <label>Email<input type="email" required autoComplete="username" value={email} onChange={event => setEmail(event.target.value)} /></label>
      <label>Password<input type="password" required autoComplete="current-password" value={password} onChange={event => setPassword(event.target.value)} /></label>
      <label className="check-label"><input type="checkbox" checked={shortSession} onChange={event => setShortSession(event.target.checked)} /> Use a 30-second token to test expiry</label>
      <button className="primary" disabled={status === 'loading'}>{status === 'loading' ? 'Signing in…' : 'Sign in to StudyDesk →'}</button>
      {error && <p className="error" role="alert">{error}</p>}
    </form>
    <div className="demo-note"><strong>Demo account</strong><span>student@example.com · Study123!</span></div>
    <p className="small">The server signs a JWT after checking these credentials. Every task request must include that token.</p>
  </section>;
}

function TaskBoard() {
  const dispatch = useDispatch();
  const { items, filter, status, error } = useSelector(state => state.tasks);
  const [text, setText] = useState('');
  const busy = status === 'loading';
  const completed = items.filter(item => item.completed).length;
  const visible = items.filter(item => filter === 'all' || (filter === 'completed' ? item.completed : !item.completed));
  async function addTask(event) {
    event.preventDefault();
    const result = await dispatch(syncTasks({ kind: 'add', text: text.trim() }));
    if (syncTasks.fulfilled.match(result)) setText('');
  }
  return <section className="card taskboard">
    <div className="section-top"><div><div className="eyebrow">01 / YOUR WORKSPACE</div><h2>Make room for learning.</h2></div><span className="badge">JWT protected</span></div>
    <div className="stats"><div><b>{items.length}</b><span>Total tasks</span></div><div><b>{items.length - completed}</b><span>In progress</span></div><div><b>{completed}</b><span>Completed</span></div></div>
    <form className="add-task" onSubmit={addTask}><label className="sr-only" htmlFor="new-task">New task</label><input id="new-task" placeholder="What do you want to learn next?" required maxLength={120} value={text} onChange={event => setText(event.target.value)} /><button className="primary" disabled={busy || !text.trim()}>+ Add task</button></form>
    <div className="filters" aria-label="Filter tasks">{['all', 'active', 'completed'].map(value => <button key={value} aria-pressed={filter === value} className={filter === value ? 'selected' : ''} onClick={() => dispatch(filterChanged(value))}>{value[0].toUpperCase() + value.slice(1)}</button>)}<span aria-live="polite">{busy ? 'Syncing…' : 'Saved in server memory'}</span></div>
    {error && <p className="error" role="alert">{error} <button onClick={() => dispatch(syncTasks({ kind: 'load' }))} disabled={busy}>Retry</button></p>}
    <ul className="tasks">{visible.map(item => <li key={item.id}><label><input type="checkbox" checked={item.completed} disabled={busy} onChange={() => dispatch(syncTasks({ kind: 'toggle', id: item.id, completed: !item.completed }))} /><span className={item.completed ? 'done' : ''}>{item.text}</span></label><button className="delete" aria-label={`Delete ${item.text}`} disabled={busy} onClick={() => dispatch(syncTasks({ kind: 'delete', id: item.id }))}>×</button></li>)}</ul>
    {visible.length === 0 && !busy && <p className="empty">No tasks here yet. Add one or choose a different filter.</p>}
    <div className="flow-note"><span>DATA FLOW</span> Click → Dispatch → Reducer → Store → UI</div>
  </section>;
}

function TokenPanel() {
  const token = useSelector(state => state.auth.token);
  const dispatch = useDispatch();
  const busy = useSelector(state => state.tasks.status === 'loading');
  const [result, setResult] = useState(null);
  const [checking, setChecking] = useState(false);
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const timer = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(timer); }, []);
  const parts = token?.split('.') || [];
  const header = token ? decodePart(parts[0]) : null;
  const payload = token ? decodePart(parts[1]) : null;
  const seconds = payload ? Math.max(0, payload.exp - Math.floor(now / 1000)) : 0;
  async function check(tamper) {
    setChecking(true);
    // Change the first signature character so the signature bytes definitely change.
    const badToken = token ? `${parts[0]}.${parts[1]}.${parts[2][0] === 'a' ? 'b' : 'a'}${parts[2].slice(1)}` : 'invalid.token.value';
    try {
      const response = await request('/me', { token: tamper ? badToken : token });
      setResult({ ok: true, text: response.message });
    } catch (error) {
      setResult({ ok: false, text: `${error.status || 'Network error'}: ${error.message}${tamper ? ' Your original token was kept.' : ''}` });
      if (!tamper && error.status === 401) dispatch(sessionExpired(error.message));
    } finally { setChecking(false); }
  }
  return <section className="card token-panel">
    <div className="section-top"><div><div className="eyebrow">02 / JWT EXPLORER</div><h2>The token behind the session.</h2></div><span className={`badge ${seconds === 0 ? 'muted' : ''}`}>{token ? (seconds > 0 ? `${seconds}s remaining` : 'Expired') : 'Signed out'}</span></div>
    <p className="small">A signed JWT has three parts. Decoding lets us read it; the server verifies whether it can be trusted.</p>
    <div className="token-parts"><span>Header</span><i>.</i><span>Payload</span><i>.</i><span>Signature</span></div>
    {token ? <>
      <details><summary>View encoded token</summary><code className="encoded">{token}</code></details>
      <div className="decoded"><div><h3>HEADER <span>Algorithm & type</span></h3><pre>{JSON.stringify(header, null, 2)}</pre></div><div><h3>PAYLOAD <span>Claims about this session</span></h3><pre>{JSON.stringify(payload, null, 2)}</pre></div></div>
      <div className="button-row"><button onClick={() => check(false)} disabled={checking || busy}>Verify protected request</button><button onClick={() => check(true)} disabled={checking || busy}>Try a tampered token</button></div>
    </> : <div className="placeholder">Sign in to inspect a real server-issued token.</div>}
    {result && <p className={result.ok ? 'success' : 'error'} role="status">{result.text}</p>}
    <p className="small token-foot">Signed with HS256 · Payload is readable, not encrypted · Signing key stays on the server</p>
  </section>;
}

function ReduxPanel() {
  const auth = useSelector(state => state.auth);
  const tasks = useSelector(state => state.tasks);
  const audit = useSyncExternalStore(observer.subscribe, observer.getSnapshot);
  const [tab, setTab] = useState('actions');
  const safeState = { auth: { ...auth, token: auth.token ? '[JWT in memory — see explorer]' : null }, tasks };
  return <aside className="card redux-panel">
    <div className="eyebrow">03 / REDUX INSPECTOR</div><h2>See each change.</h2><p className="small">One store connects the session and tasks to every component.</p>
    <div className="subscriber"><div><span className={`dot ${audit.active ? '' : 'paused'}`} /><strong>{audit.active ? 'Subscribed' : 'Unsubscribed'}</strong><small>{audit.count} notifications</small></div><button onClick={() => observer.toggle()}>{audit.active ? 'Unsubscribe' : 'Subscribe'}</button></div>
    <p className="small">Unsubscribe pauses this action log. React Redux keeps its own subscriptions, so the app still updates.</p>
    <div className="tabs"><button aria-pressed={tab === 'actions'} onClick={() => setTab('actions')}>Action log</button><button aria-pressed={tab === 'state'} onClick={() => setTab('state')}>Current state</button></div>
    {tab === 'state' ? <pre className="state-view">{JSON.stringify(safeState, null, 2)}</pre> : <ol className="action-log">{audit.events.map(event => <li key={event.number}><span>{String(event.number).padStart(2, '0')}</span><code>{event.type}</code></li>)}{audit.events.length === 0 && <li>Sign in to dispatch your first action.</li>}</ol>}
    <div className="concepts"><h3>THE SIX CONCEPTS</h3>{[
      ['0', 'State', 'The current session, tasks and filter.'],
      ['1', 'Store', 'The central container created by configureStore().'],
      ['2', 'Reducer', 'Calculates the next state for an action.'],
      ['3', 'Action', 'An object describing what happened.'],
      ['4', 'Dispatch', 'Sends an action to the store.'],
      ['5', 'Subscribe', 'Runs a listener after a dispatch.'],
    ].map(([number, title, description]) => <div key={number}><span>{number}</span><p><strong>{title}</strong><small>{description}</small></p></div>)}</div>
  </aside>;
}

export default function App() {
  const dispatch = useDispatch();
  const user = useSelector(state => state.auth.user);
  const busy = useSelector(state => state.tasks.status === 'loading');
  useEffect(() => { if (user) dispatch(syncTasks({ kind: 'load' })); }, [user, dispatch]);
  return <div className="app-shell"><header><a className="brand" href="/" aria-label="StudyDesk home"><span className="brand-icon">S</span>StudyDesk<span className="brand-tag">THE CONCEPT LAB</span></a><div className="account">{user ? <><span>Hi, {user.name}</span><button onClick={() => dispatch(logout())} disabled={busy}>Sign out</button></> : <span className="badge muted">Demo workspace</span>}</div></header>
    <main><div className="intro"><div className="eyebrow">REACT + REDUX TOOLKIT + JSON WEB TOKEN</div><h1>Learn it. Try it. <em>See it work.</em></h1><p>A study workspace with the state and session made visible.</p></div><div className="workspace"><div className="main-column">{user ? <TaskBoard /> : <SignIn />}<TokenPanel /></div><ReduxPanel /></div></main>
    <footer><span>Alikhan Zhilkibayev · 101574906</span><span>Self Directed Research & Innovation · Redux / JWT</span></footer></div>;
}
