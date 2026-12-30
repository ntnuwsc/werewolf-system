import { useCallback, useEffect, useRef, useState } from 'react';
import { BarChart3, LayoutGrid, LogOut, Megaphone, PlusCircle, Users, WifiOff } from 'lucide-react';
import { socket, send } from '../lib/connection';
import RoomsTab from './RoomsTab';
import OpenTab from './OpenTab';
import PeopleTab from './PeopleTab';
import StatsTab from './StatsTab';
import MemberModal from '../components/MemberModal';
import { useMember } from '../lib/member';

// 主控端：社長同時看多桌。只有公開進度，看不到任何人的身分，社長自己也能下場玩
const KEY = 'f2f_admin';
const read = () => { try { return sessionStorage.getItem(KEY); } catch { return null; } };
const write = (v) => { try { if (v) sessionStorage.setItem(KEY, v); else sessionStorage.removeItem(KEY); } catch { /* 存不了就每次登入 */ } };
const TABS = [['rooms', '各桌', LayoutGrid], ['open', '開桌', PlusCircle], ['say', '公告', Megaphone], ['stats', '統計', BarChart3], ['people', '名單', Users]];

export default function AdminApp() {
  const [token, setToken] = useState(read);
  const [online, setOnline] = useState(socket.connected);
  const [state, setState] = useState(null);
  const [tab, setTab] = useState('rooms');
  const [key, setKey] = useState('');
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState('');
  const [message, setMessage] = useState('');
  const [signIn, setSignIn] = useState(false);
  const member = useMember();
  const timer = useRef(null);
  const say = useCallback((m) => { setToast(m); clearTimeout(timer.current); timer.current = setTimeout(() => setToast(''), 3800); }, []);
  const logout = useCallback((m) => { write(null); setToken(null); setState(null); if (m) say(m); }, [say]);
  const call = useCallback(async (event, data = {}) => {
    const r = await send(event, { ...data, token });
    if (!r.ok) { if (r.code === 'denied') logout(r.message); else say(r.message); }
    return r;
  }, [token, logout, say]);

  useEffect(() => {
    const watch = () => { setOnline(true); if (token) call('admin:watch'); };
    const off = () => setOnline(false);
    socket.on('connect', watch); socket.on('disconnect', off); socket.on('admin:state', setState);
    if (socket.connected) watch();
    return () => { socket.off('connect', watch); socket.off('disconnect', off); socket.off('admin:state', setState); };
  }, [token, call]);

  const login = async (e) => {
    e.preventDefault();
    setBusy(true);
    const r = await send('admin:login', { key });
    setBusy(false);
    if (!r.ok) { say(r.message); return; }
    setKey('');
    write(r.token);
    setToken(r.token);
  };

  const memberLogin = async () => {
    setBusy(true);
    const r = await send('admin:member_login', { token: member.token }, 40000);
    setBusy(false);
    if (!r.ok) { say(r.code === 'timeout' ? '伺服器還沒更新完，請稍後再試' : r.message); return; }
    write(r.token);
    setToken(r.token);
  };

  return (
    <div className="app">
      <header className="topbar"><span className="bold">主控端</span>{token && <button type="button" className="btn sm plain" onClick={() => logout()}><LogOut size={14} />登出</button>}</header>
      {!online && <div className="banner warn" role="status"><WifiOff size={16} style={{ verticalAlign: '-3px', marginRight: 6 }} />連線中…伺服器閒置後第一次開啟，可能要等約 1 分鐘</div>}
      {!token ? (
        <main className="page narrow center">
          <div className="center-text"><h2>登入主控端</h2><p className="muted small" style={{ marginTop: '.3rem' }}>給社長和幹部管理多桌使用。玩家和法官請回<a href="/">首頁</a>。</p></div>
          {member?.name ? (
            <>
              <button type="button" className="btn primary big" disabled={busy || !online} onClick={memberLogin}>{busy ? '確認中…' : `用「${member.name}」的帳號進入`}</button>
              <button type="button" className="btn plain sm" onClick={() => setSignIn(true)}>換帳號</button>
            </>
          ) : <button type="button" className="btn primary big" disabled={!online} onClick={() => setSignIn(true)}>用幹部帳號登入</button>}
          <details className="card"><summary>改用共用密碼</summary>
            <form className="stack" style={{ marginTop: '.6rem' }} onSubmit={login}>
              <input className="field" type="password" autoComplete="current-password" placeholder="主控端密碼" aria-label="主控端密碼" value={key} onChange={(e) => setKey(e.target.value)} />
              <button type="submit" className="btn" disabled={busy || !key || !online}>用密碼登入</button>
            </form>
          </details>
        </main>
      ) : (
        <div className="admin">
          <nav className="row admin-nav" style={{ gap: '.4rem' }}>{TABS.map(([id, label, Icon]) => <button key={id} type="button" className={`btn grow ${tab === id ? 'primary' : ''}`} style={{ padding: '.4rem' }} aria-current={tab === id ? 'page' : undefined} onClick={() => setTab(id)}><Icon size={16} />{label}</button>)}</nav>
          {tab === 'rooms' && <RoomsTab state={state} call={call} say={say} onOpen={() => setTab('open')} />}
          {tab === 'open' && <OpenTab call={call} />}
          {tab === 'say' && (
            <form className="card stack" onSubmit={async (e) => { e.preventDefault(); const r = await call('admin:announce', { message }); if (r.ok) { say(`已送到 ${r.count} 桌`); setMessage(''); } }}>
              <span className="bold">對所有桌公告</span>
              <p className="muted small">會出現在每一桌玩家、法官和大螢幕的上方。只對一桌公告，請到「各桌」點該桌。</p>
              <input className="field" maxLength={80} placeholder="例如：10 分鐘後換桌" value={message} onChange={(e) => setMessage(e.target.value)} />
              <button type="submit" className="btn primary" disabled={!message.trim() || !state?.rooms.length}>{state?.rooms.length ? `送出（${state.rooms.length} 桌）` : '目前沒有房間'}</button>
            </form>
          )}
          {tab === 'stats' && <StatsTab call={call} />}
          {tab === 'people' && <PeopleTab call={call} say={say} />}
        </div>
      )}
      {signIn && <MemberModal onClose={() => setSignIn(false)} />}
      {toast && <div className="toast" role="alert">{toast}</div>}
    </div>
  );
}
