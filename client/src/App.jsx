import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Leaf, LogOut, Moon, MoonStar, Play, Radio, Sun, User, WifiOff } from 'lucide-react';
import { socket, send, boot, saveSession, clearSession, SERVER_URL } from './lib/connection';
import { checkHandbook, refreshHandbook } from './lib/handbook';
import { load, save } from './lib/storage';
import { describe } from './lib/effects';
import { playSound, unlockSound, vibrate } from './lib/sound';
import { HostSetup, HostTakeover, HostLobby, HostDraft, QrModal } from './views/HostViews';
import { PlayerLogin, PlayerLobby, PlayerGame } from './views/PlayerViews';
import HostGame from './views/HostGame';
import BoardConfigView from './components/BoardConfigView';
import BoardInfoModal from './components/BoardInfoModal';
import RoleGuideModal from './components/RoleGuideModal';
import VoteHistoryModal from './components/VoteHistoryModal';
import GameOverModal from './components/GameOverModal';
import QrScannerModal from './components/QrScannerModal';
import MemberModal from './components/MemberModal';
import { backFromLine, memberToken, useMember } from './lib/member';
import NotesModal from './components/NotesModal';
import ChangelogModal from './components/ChangelogModal';
import { LATEST } from './data/changelog';

const THEMES = { dark: ['深色', Moon, 'light'], light: ['淺色', Sun, 'gray'], gray: ['護眼灰', Leaf, 'dark'] };

// 更新期間網頁可能比伺服器早換新，缺的欄位先補上預設值，畫面才不會壞掉
const fill = (s) => ({ timer: { length: 90, msLeft: 90000, running: false }, guns: [], undoLabel: null, used: {}, revealed: {}, ...s });

export default function App() {
  const [theme, setTheme] = useState(() => (THEMES[load('f2f_theme')] ? load('f2f_theme') : 'dark'));
  const [online, setOnline] = useState(socket.connected);
  const [offlineLong, setOfflineLong] = useState(false);
  const [session, setSession] = useState(boot.session);
  const [rawState, setRawState] = useState(null);
  const [screen, setScreen] = useState(boot.session ? 'home' : boot.takeover ? 'takeover' : boot.invite ? 'player_login' : boot.board ? 'host_setup' : 'home');
  const [invite, setInvite] = useState(boot.invite);
  const [wantBoard, setWantBoard] = useState(boot.board); // 從手冊帶過來的版型
  const [configuring, setConfiguring] = useState(false);
  const [missing, setMissing] = useState(false); // 有房間紀錄，但伺服器找不到房間
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState('');
  const [banner, setBanner] = useState(null);
  const member = useMember();
  const [dialog, setDialog] = useState(backFromLine ? 'member' : null); // board | guide | history | result | qr | scan
  const [guideRole, setGuideRole] = useState(null);

  const state = session && rawState?.roomCode === session.roomCode ? rawState : null;
  const isHost = session?.role === 'host';
  const sessionRef = useRef(session);
  useEffect(() => { sessionRef.current = session; }, [session]);

  const say = useCallback((msg) => { setToast(msg); clearTimeout(say.t); say.t = setTimeout(() => setToast(''), 3800); }, []);
  const leave = useCallback((msg) => {
    clearSession();
    sessionRef.current = null;
    setSession(null); setRawState(null); setConfiguring(false); setDialog(null); setBanner(null); setMissing(false);
    setScreen('home');
    if (msg) say(msg);
  }, [say]);
  const enter = (s) => { saveSession(s); sessionRef.current = s; setSession(s); setInvite(null); setMissing(false); };

  /* ---------- 連線：每次接上都自動回到房間 ---------- */
  const resume = useCallback(async () => {
    const s = sessionRef.current;
    if (!s || !socket.connected) return;
    clearTimeout(resume.t);
    const creds = { roomCode: s.roomCode };
    let r;
    if (s.role === 'host') {
      creds.hostToken = s.token;
      r = await send('host:reconnect', creds);
      if (!r.ok && r.code === 'not_found') {
        // 伺服器重新啟動過：把手機裡的備份送回去，房間和所有玩家都能接回
        const backup = load('f2f_backup');
        if (backup?.roomCode === s.roomCode) r = await send('host:reconnect', { ...creds, backup: { ...backup, scratch: load('f2f_scratch', {}) } });
      }
    } else r = await send('player:reconnect', { ...creds, playerToken: s.token });
    if (sessionRef.current !== s) return;
    if (r.ok) { setMissing(false); saveSession(s); return; }
    if (r.code === 'not_found') { setMissing(true); resume.t = setTimeout(resume, 4000); }
    else if (r.code === 'removed' || r.code === 'denied') { leave(r.message); if (boot.invite) setScreen('player_login'); }
    else resume.t = setTimeout(resume, 2000);
  }, [leave]);

  useEffect(() => {
    let slow;
    const markOffline = () => { setOnline(false); clearTimeout(slow); slow = setTimeout(() => setOfflineLong(true), 6000); };
    const onConnect = () => { clearTimeout(slow); setOnline(true); setOfflineLong(false); resume(); };
    const onHost = ({ state: s, backup }) => { setRawState(fill(s)); save('f2f_backup', backup); };
    const onPlayer = (s) => setRawState(fill(s));
    const onClosed = (msg) => leave(msg);
    const onEffect = (e) => {
      const d = describe(e);
      if (d.sound) playSound(...d.sound);
      if (d.buzz) vibrate(d.buzz);
      if (e.type === 'ended') setDialog('result');
      if (e.type === 'undo') setDialog((d) => (d === 'result' ? null : d));
      if (['night', 'started'].includes(e.type)) { setBanner(null); if (e.type === 'night') setDialog(null); }
      if (e.type === 'ballot' && sessionRef.current?.role === 'player') setDialog(null);
      if (d.text) {
        setBanner({ text: d.text, tone: d.tone });
        clearTimeout(onEffect.t);
        if (!d.stay) onEffect.t = setTimeout(() => setBanner(null), 10000);
      }
    };
    // 手機從鎖定畫面回來時，馬上確認連線是不是真的還活著
    const onVisible = async () => {
      if (document.visibilityState !== 'visible') return;
      if (!socket.connected) { socket.connect(); return; }
      socket.timeout(2500).emit('alive', {}, (err) => { if (err) socket.disconnect().connect(); });
    };
    socket.on('connect', onConnect);
    socket.on('disconnect', markOffline);
    socket.on('host:state', onHost);
    socket.on('player:state', onPlayer);
    socket.on('room:closed', onClosed);
    socket.on('effect', onEffect);
    document.addEventListener('visibilitychange', onVisible);
    if (socket.connected) onConnect(); else markOffline();
    return () => {
      clearTimeout(slow);
      socket.off('connect', onConnect); socket.off('disconnect', markOffline); socket.off('host:state', onHost);
      socket.off('player:state', onPlayer); socket.off('room:closed', onClosed); socket.off('effect', onEffect);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [resume, leave]);

  useEffect(() => { checkHandbook(); refreshHandbook(); return unlockSound(); }, []);

  const inGame = state?.status === 'in-game';
  // 法官在對局中：避免伺服器休眠，並讓螢幕保持亮著
  useEffect(() => {
    if (!isHost || !state) return undefined;
    const t = setInterval(() => { fetch(`${SERVER_URL}/health`).catch(() => {}); }, 4 * 60 * 1000);
    return () => clearInterval(t);
  }, [isHost, Boolean(state)]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!isHost || !inGame) return undefined;
    let lock;
    const get = async () => { try { if (document.visibilityState === 'visible') lock = await navigator.wakeLock?.request('screen'); } catch { /* 裝置不支援 */ } };
    get();
    document.addEventListener('visibilitychange', get);
    return () => { document.removeEventListener('visibilitychange', get); lock?.release?.().catch(() => {}); };
  }, [isHost, inGame]);

  const hostNight = isHost && inGame && state.phase === 'night';
  useEffect(() => { document.documentElement.dataset.theme = hostNight ? 'night' : theme; }, [theme, hostNight]);

  useEffect(() => {
    if (!inGame) return undefined;
    const warn = (e) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [inGame]);

  /* ---------- 操作 ---------- */
  const creds = useMemo(() => (session ? { roomCode: session.roomCode, [session.role === 'host' ? 'hostToken' : 'playerToken']: session.token } : {}), [session]);
  const act = useCallback(async (event, data = {}) => {
    const r = await send(event, { ...creds, ...data });
    if (!r.ok) say(r.message);
    return r.ok;
  }, [creds, say]);

  const create = async (form) => {
    setBusy(true);
    const r = await send('host:create_room', { ...form, timerLength: load('f2f_timer', 90) });
    setBusy(false);
    if (!r.ok) return say(r.message);
    return enter({ role: 'host', roomCode: r.roomCode, token: r.hostToken });
  };
  const takeover = async (form) => {
    setBusy(true);
    const r = await send('host:takeover', form);
    setBusy(false);
    if (!r.ok) return say(r.message);
    return enter({ role: 'host', roomCode: r.roomCode, token: r.hostToken });
  };
  const join = async (form) => {
    setBusy(true);
    const r = await send('player:join_room', { ...form, member: memberToken(form.nickname) });
    setBusy(false);
    if (!r.ok) return say(r.message);
    return enter({ role: 'player', roomCode: r.roomCode, token: r.playerToken });
  };
  const scanned = (raw) => {
    setDialog(null);
    let code = '';
    let pwd = '';
    try { const u = new URL(raw); code = u.searchParams.get('room') || ''; pwd = u.searchParams.get('pwd') || ''; } catch { code = raw.trim(); }
    if (!/^\d{6}$/.test(code)) { say('這不是房間的 QR 碼'); return; }
    setInvite({ roomCode: code, password: /^\d{4}$/.test(pwd) ? pwd : '' });
    say('已帶入房號，請輸入暱稱');
  };
  const quit = async () => {
    if (isHost) {
      if (!window.confirm('離開會解散房間，所有玩家都會退出。確定嗎？')) return;
      if (state && !(await act('host:close_room'))) return;
    } else {
      if (!window.confirm(inGame ? '對局還在進行，離開後要請法官「頂替」才能回來。確定離開嗎？' : '確定離開房間嗎？')) return;
      await send('player:leave_room', creds);
    }
    leave();
  };
  const showRole = (role) => { setGuideRole(role); setDialog('guide'); };
  const openDialog = (name) => { setGuideRole(null); setDialog(name); };

  /* ---------- 畫面 ---------- */
  const [themeName, ThemeIcon, nextTheme] = THEMES[theme];
  let body;
  if (session && !state) {
    body = (
      <div className="page narrow center center-text">
        <h2>{missing ? `找不到房間 #${session.roomCode}` : `正在回到房間 #${session.roomCode}…`}</h2>
        <p className="muted small">{missing ? (isHost ? '房間可能已經結束。' : '房間可能已經結束，或伺服器剛重新啟動。法官接回後，這裡會自動恢復。') : '請稍候'}</p>
        <button type="button" className="btn" onClick={() => leave()}>不等了，回首頁</button>
      </div>
    );
  } else if (state && isHost) {
    if (inGame) body = <HostGame state={state} creds={creds} act={act} open={openDialog} onRole={showRole} onQr={() => setDialog('qr')} />;
    else if (configuring) body = <BoardConfigView state={state} wantBoard={wantBoard} onBack={() => setConfiguring(false)} onRole={showRole} onDeal={async (cfg) => { if (await act('host:generate_draft', cfg)) { setConfiguring(false); setWantBoard(null); } }} />;
    else if (state.status === 'draft') body = <HostDraft state={state} act={act} onConfig={() => setConfiguring(true)} />;
    else body = <HostLobby state={state} act={act} onConfig={() => setConfiguring(true)} onQr={() => setDialog('qr')} />;
  } else if (state) {
    body = inGame ? <PlayerGame state={state} act={act} open={openDialog} /> : <PlayerLobby state={state} act={act} />;
  } else if (screen === 'host_setup') body = <HostSetup busy={busy} board={wantBoard} onCreate={create} onBack={() => { setWantBoard(null); setScreen('home'); }} />;
  else if (screen === 'takeover') body = <HostTakeover code={boot.takeover} busy={busy} onSubmit={takeover} onBack={() => setScreen('home')} />;
  else if (screen === 'player_login') body = <PlayerLogin key={invite?.roomCode || 'x'} invite={invite} busy={busy} onJoin={join} onBack={() => setScreen('home')} onScan={() => setDialog('scan')} />;
  else {
    body = (
      <main className="page narrow center">
        <div className="center-text" style={{ marginBottom: '1rem' }}><h1 style={{ fontSize: '1.8rem' }}>狼人殺輔助程式</h1><p className="muted small" style={{ marginTop: '.3rem' }}>面殺發牌與主持工具</p></div>
        <button type="button" className="btn primary big" onClick={() => setScreen('player_login')}><User size={20} />我是玩家</button>
        <button type="button" className="btn big" onClick={() => setScreen('host_setup')}><Play size={20} />我是法官，開新房間</button>
        <button type="button" className="btn plain" onClick={() => setScreen('takeover')}>換裝置，接管房間</button>
        <button type="button" className="btn plain" onClick={() => openDialog('guide')}>查角色技能</button>
        <button type="button" className="btn plain" onClick={() => openDialog('member')}>{member?.name ? `${member.name}・我的戰績` : '登入，看自己的戰績'}</button>
        <span className="row" style={{ justifyContent: 'center' }}><button type="button" className="btn plain sm" onClick={() => openDialog('changelog')}>更新日誌（{LATEST}）</button><a className="btn plain sm" style={{ textDecoration: 'none' }} href="/?admin">主控端</a></span>
      </main>
    );
  }

  return (
    <div className="app">
      <header className="topbar">
        <span className="row bold"><Radio size={18} className="accent" />{session ? `#${session.roomCode}` : '狼人殺'}{hostNight && <span className="chip"><MoonStar size={13} />夜晚</span>}</span>
        <span className="row">
          {session && <button type="button" className="btn sm plain" onClick={quit}><LogOut size={14} />離開</button>}
          <button type="button" className="btn sm" onClick={() => { setTheme(nextTheme); save('f2f_theme', nextTheme); }} aria-label={`主題：${themeName}，點擊切換`}><ThemeIcon size={15} />{themeName}</button>
        </span>
      </header>
      {!online && <div className="banner warn" role="status"><WifiOff size={16} style={{ verticalAlign: '-3px', marginRight: 6 }} />{offlineLong ? '連線中…伺服器閒置後第一次開啟，可能要等約 1 分鐘' : '正在連線…'}</div>}
      {banner && <button type="button" className={`banner ${banner.tone}`} onClick={() => setBanner(null)}>{banner.text}</button>}
      {body}

      {state && dialog === 'board' && inGame && <BoardInfoModal state={state} onClose={() => setDialog(null)} onRole={showRole} />}
      {dialog === 'guide' && <RoleGuideModal key={guideRole || 'g'} boardRoles={inGame ? state.boardConfig : []} custom={state?.roleCamps} initialRole={guideRole} onClose={() => setDialog(null)} />}
      {state && dialog === 'history' && <VoteHistoryModal history={state.voteHistory} onClose={() => setDialog(null)} onDelete={isHost ? (id) => act('host:delete_vote', { id }) : null} />}
      {state?.gameResult && dialog === 'result' && <GameOverModal state={state} onClose={() => setDialog(null)} onReset={isHost ? () => { setDialog(null); act('host:reset_to_lobby'); } : null} onRetry={() => act('host:retry_record')} />}
      {state && isHost && dialog === 'qr' && <QrModal state={state} onClose={() => setDialog(null)} />}
      {state && !isHost && inGame && dialog === 'notes' && state.phase !== 'night' && <NotesModal gameKey={`${state.roomCode}-${state.round || ''}`} seats={Object.keys(state.seats).map(Number)} names={Object.fromEntries(Object.entries(state.seats).map(([s, x]) => [s, x?.nickname]))} isOut={(s) => !state.playerStatus[s]?.isAlive} boardName={state.boardName} boardRoles={state.boardConfig} custom={state.roleCamps} me={state.mySeat} history={state.voteHistory} today={state.stage === 'sheriff' ? 'up' : `d${Math.min(20, Math.max(1, state.dayNumber))}`} onClose={() => setDialog(null)} />}
      {dialog === 'member' && <MemberModal onClose={() => setDialog(null)} />}
      {dialog === 'changelog' && <ChangelogModal onClose={() => setDialog(null)} />}
      <QrScannerModal isOpen={dialog === 'scan'} onClose={() => setDialog(null)} onScanSuccess={scanned} />
      {toast && <div className="toast" role="alert">{toast}</div>}
    </div>
  );
}
