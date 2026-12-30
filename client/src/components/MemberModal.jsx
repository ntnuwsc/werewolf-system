import { useEffect, useRef, useState } from 'react';
import { UserRound } from 'lucide-react';
import { Modal } from './ui';
import { send } from '../lib/connection';
import { percent } from '../lib/format';
import { GOOGLE_SDK, LINE_SDK, backFromLine, loadScript, login, logout, myGames, rename, useMember } from '../lib/member';

const WIN = { good: '好人勝', wolves: '狼人勝', third: '第三方勝' };

export function SignIn({ intro = '登入後，換手機也會回到自己的位子，並且可以看自己的戰績。不登入一樣可以玩。' }) {
  const [config, setConfig] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const box = useRef(null);
  const done = async (provider, idToken) => {
    setBusy(true); setError('');
    const r = await login(provider, idToken);
    setBusy(false);
    if (!r.ok) setError(r.message);
    return r.ok;
  };
  const line = async (liffId, start) => {
    setError('');
    try {
      await loadScript(LINE_SDK);
      await window.liff.init({ liffId });
      if (!window.liff.isLoggedIn()) { if (start) window.liff.login({ redirectUri: `${window.location.origin}/` }); return; }
      const ok = await done('line', window.liff.getIDToken());
      if (backFromLine) window.history.replaceState(null, '', window.location.pathname);
      if (!ok) window.liff.logout(); // 登入憑證過期，下次重新登入
    } catch (e) { setError(e.message || 'LINE 登入失敗，請再試一次'); }
  };
  useEffect(() => { let live = true; send('member:config').then((r) => { if (live) { if (r.ok) setConfig(r); else setError(r.code === 'timeout' ? '伺服器還沒更新完，請稍後再試' : r.message); } }); return () => { live = false; }; }, []);
  useEffect(() => {
    if (!config) return;
    if (config.line && backFromLine) line(config.line, false);
    if (config.google) loadScript(GOOGLE_SDK).then(() => {
      if (!box.current) return;
      window.google.accounts.id.initialize({ client_id: config.google, callback: (x) => done('google', x.credential) });
      window.google.accounts.id.renderButton(box.current, { theme: 'outline', size: 'large', text: 'signin_with', locale: 'zh_TW', width: 260 });
    }).catch((e) => setError(e.message));
  }, [config]); // eslint-disable-line react-hooks/exhaustive-deps
  if (config && !config.google && !config.line) return <p>帳號登入還沒啟用。現在直接填暱稱就能玩。</p>;
  return (
    <>
      <p className="small">{intro}</p>
      {!config && !error && <p className="muted small">讀取中…</p>}
      {config?.google && <div ref={box} style={{ minHeight: 44, display: 'flex', justifyContent: 'center', colorScheme: 'light' }} />}
      {config?.google && config.line && <p className="small">建議用 Google 登入，之後暗月聯賽也用同一個帳號。LINE 不能登入聯賽，戰績也不會和 Google 合併。請用自己的 Google 帳號，不要用學校信箱，畢業後學校帳號可能會停用。</p>}
      {config?.line && <button type="button" className="btn" disabled={busy} onClick={() => line(config.line, true)}><span aria-hidden="true" style={{ width: 10, height: 10, borderRadius: 5, background: '#06c755' }} />用 LINE 登入</button>}
      {busy && <p className="small center-text">登入中…</p>}
      {error && <p className="warn small bold" role="alert">{error}</p>}
      <p className="muted small">社團只會存你取的名字和對局紀錄，不會存信箱（<a href="/privacy.html" target="_blank" rel="noreferrer">隱私權說明</a>）。{config?.google && '在 LINE 裡面打開這個網頁時，Google 登入可能會被擋，請改用瀏覽器。'}</p>
    </>
  );
}

function NameForm({ member, onDone }) {
  const [name, setName] = useState(member.name || member.hint || '');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e) => { e.preventDefault(); setBusy(true); const r = await rename(name.trim()); setBusy(false); if (r.ok) onDone(); else setError(r.message); };
  return (
    <form className="stack" onSubmit={submit}>
      <label className="stack"><span className="bold">{member.name ? '改名字' : '你的名字（社員請填在社團用的名字）'}</span><input className="field" maxLength={16} value={name} onChange={(e) => setName(e.target.value)} /></label>
      <p className="muted small">會顯示在座位和對局紀錄上，之後可以改。</p>
      {error && <p className="warn small bold" role="alert">{error}</p>}
      <button type="submit" className="btn primary" disabled={busy || !name.trim()}>{busy ? '儲存中…' : '儲存'}</button>
    </form>
  );
}

function MyStats() {
  const [data, setData] = useState(null);
  useEffect(() => { let live = true; myGames().then((r) => { if (live) setData(r); }); return () => { live = false; }; }, []);
  if (!data) return <p className="muted small">讀取戰績中…</p>;
  if (!data.ok) return <p className="warn small bold">{data.message}</p>;
  const { games } = data;
  if (!games.length) return <p className="muted small">還沒有對局紀錄。登入後玩的局才會記在這裡。</p>;
  const judged = games.filter((g) => typeof g.win === 'boolean');
  const side = (f) => { const l = judged.filter(f); return `${l.filter((g) => g.win).length}／${l.length}（${percent(l.filter((g) => g.win).length, l.length)}）`; };
  const wolf = (g) => g.camp === 'wolf';
  const good = (g) => ['god', 'villager'].includes(g.camp);
  const votes = judged.filter(good).reduce((n, g) => n + (Number(g.votes) || 0), 0);
  const hits = judged.filter(good).reduce((n, g) => n + (Number(g.votesOnWolf) || 0), 0);
  return (
    <>
      <div className="inset stack small" style={{ gap: '.3rem' }}>
        <span className="bold" style={{ fontSize: '1.1rem' }}>共 {games.length} 場</span>
        <span>勝場：{side(() => true)}</span><span>當好人：{side(good)}</span><span>當狼人：{side(wolf)}</span>
        {votes > 0 && <span>當好人時投中狼：{hits}／{votes}（{percent(hits, votes)}）</span>}
      </div>
      <ul className="list small">{games.slice(0, 50).map((g) => <li key={g.id}>{new Date(g.at).toLocaleDateString('zh-TW', { month: 'numeric', day: 'numeric' })} {g.board}：{g.role}・{g.win === true ? '勝' : g.win === false ? '負' : '不計輸贏'}<span className="muted">（{WIN[g.winner]}，{g.alive ? '存活' : '出局'}）</span></li>)}</ul>
      <p className="muted small">雙身分的局只算出席，不計輸贏。</p>
    </>
  );
}

export default function MemberModal({ onClose }) {
  const member = useMember();
  const [editing, setEditing] = useState(false);
  return (
    <Modal title={member?.name ? '我的戰績' : '登入'} icon={<UserRound size={20} />} onClose={onClose} z={180}>
      {!member ? <SignIn /> : !member.name || editing ? <NameForm member={member} onDone={() => setEditing(false)} /> : (
        <>
          <div className="row between"><span className="bold" style={{ fontSize: '1.2rem' }}>{member.name}</span><span className="row"><button type="button" className="btn sm" onClick={() => setEditing(true)}>改名字</button><button type="button" className="btn sm plain" onClick={logout}>登出</button></span></div>
          <MyStats key={member.token} />
        </>
      )}
    </Modal>
  );
}
