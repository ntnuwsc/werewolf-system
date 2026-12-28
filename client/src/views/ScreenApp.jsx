import { useEffect, useRef, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { Crown, Maximize, MoonStar, WifiOff } from 'lucide-react';
import { socket, send } from '../lib/connection';
import { describe } from '../lib/effects';
import { useCountdown } from '../lib/useCountdown';

// 大螢幕投影頁：只有公開資訊（發言、倒數、存活、警長），看不到任何人的身分
const params = new URLSearchParams(window.location.search);
const WIN = { good: ['好人陣營獲勝', 'ok'], wolves: ['狼人陣營獲勝', 'danger'], third: ['第三方陣營獲勝', 'accent'] };

function BigTimer({ timer }) {
  const left = useCountdown(timer);
  if (!timer.running && timer.msLeft === timer.length * 1000) return null;
  const mm = Math.floor(left / 60);
  return <div role="timer" className={`screen-timer ${left <= 5 ? 'danger' : left <= 30 ? 'warn' : ''}`}>{left > 0 ? `${mm}:${String(left % 60).padStart(2, '0')}` : '時間到'}</div>;
}

export default function ScreenApp() {
  const [code, setCode] = useState((params.get('screen') || '').replace(/\D/g, '').slice(0, 6));
  const [pwd, setPwd] = useState((params.get('pwd') || '').replace(/\D/g, '').slice(0, 4));
  const [state, setState] = useState(null);
  const [message, setMessage] = useState('');
  const [online, setOnline] = useState(socket.connected);
  const [banner, setBanner] = useState(null);
  const want = useRef(null); // 已經成功進入的房間，斷線後自動接回

  const join = async (roomCode, password) => {
    const r = await send('screen:join', { roomCode, password });
    if (r.ok) { want.current = { roomCode, password }; setMessage(''); } else setMessage(r.message);
    return r;
  };
  useEffect(() => {
    let retry;
    let banTimer;
    const enter = async () => {
      setOnline(true);
      const w = want.current || (code.length === 6 ? { roomCode: code, password: pwd } : null);
      if (!w) return;
      const r = await join(w.roomCode, w.password);
      // 伺服器重新啟動時，要等法官的手機把房間接回來
      if (!r.ok && r.code === 'not_found' && want.current) { clearTimeout(retry); retry = setTimeout(enter, 5000); }
    };
    const off = () => setOnline(false);
    const onState = (s) => setState(s);
    const onEffect = (e) => {
      const d = describe(e);
      if (['night', 'started', 'ended'].includes(e.type)) setBanner(null);
      if (!d.text || e.type === 'pin_viewed') return;
      setBanner({ text: d.text, tone: d.tone });
      clearTimeout(banTimer);
      if (!d.stay) banTimer = setTimeout(() => setBanner(null), 12000);
    };
    const closed = (m) => { want.current = null; setState(null); setMessage(m); };
    socket.on('connect', enter); socket.on('disconnect', off); socket.on('screen:state', onState); socket.on('effect', onEffect); socket.on('room:closed', closed);
    if (socket.connected) enter();
    return () => { clearTimeout(retry); clearTimeout(banTimer); socket.off('connect', enter); socket.off('disconnect', off); socket.off('screen:state', onState); socket.off('effect', onEffect); socket.off('room:closed', closed); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  if (!state) return (
    <div className="app"><form className="page narrow center" onSubmit={(e) => { e.preventDefault(); join(code, pwd); }}>
      <div className="center-text"><h2>大螢幕投影頁</h2><p className="muted small" style={{ marginTop: '.3rem' }}>只顯示發言、倒數和存活，不會出現身分。</p></div>
      {!online && <p className="warn small center-text">正在連線…</p>}
      <input className="field code" inputMode="numeric" maxLength={6} placeholder="6 碼房號" aria-label="房號" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} />
      <input className="field code" inputMode="numeric" maxLength={4} placeholder="密碼（沒有就不用填）" aria-label="密碼" style={{ letterSpacing: pwd ? 3 : 0, fontSize: '1rem' }} value={pwd} onChange={(e) => setPwd(e.target.value.replace(/\D/g, ''))} />
      {message && <p className="warn small center-text" role="alert">{message}</p>}
      <button type="submit" className="btn primary big" disabled={code.length !== 6}>顯示</button>
    </form></div>
  );

  const seats = Object.keys(state.seats).map(Number);
  const inGame = state.status === 'in-game';
  const night = inGame && state.phase === 'night';
  const speaker = state.enableSpeechQueue && !state.gameResult ? state.currentSpeaker : null;
  const url = `${window.location.origin}/?room=${state.roomCode}${pwd ? `&pwd=${pwd}` : ''}`;
  const last = state.voteHistory.at(-1);
  const vote = inGame && !night && last?.title.startsWith(`第 ${Math.max(1, state.dayNumber)} 天`) ? last : null;
  return (
    <div className={`screen ${night ? 'dark' : ''}`}>
      <header className="row between"><span className="bold">{state.label || '狼人殺'}・#{state.roomCode}</span>
        <span className="row">{!online && <WifiOff size={22} className="warn" />}<span className="bold">{!inGame ? '等待入座' : night ? `第 ${state.dayNumber} 夜` : state.stage === 'sheriff' ? '警長競選' : state.dayNumber ? `第 ${state.dayNumber} 天` : '看牌時間'}</span>
          <button type="button" className="icon-btn" aria-label="全螢幕" onClick={() => document.documentElement.requestFullscreen?.().catch(() => {})}><Maximize size={22} /></button></span></header>
      <main>
        {!inGame ? (
          <div className="screen-lobby"><div style={{ background: '#fff', padding: 20, borderRadius: 16 }}><QRCodeSVG value={url} size={300} level="M" /></div><div><p className="muted">掃碼進房，或輸入房號</p><p className="screen-code">{state.roomCode}</p><p className="bold">已入座 {seats.filter((s) => state.seats[s]).length}／{state.totalSeats}</p></div></div>
        ) : state.gameResult ? <><p className={`screen-title ${WIN[state.gameResult.winner]?.[1]}`}>{WIN[state.gameResult.winner]?.[0]}</p>{state.gameResult.reason && <p className="muted">{state.gameResult.reason}</p>}</>
          : night ? <><MoonStar size={90} /><p className="screen-title">天黑請閉眼</p></>
            : <>
              {speaker && <p className="screen-title accent">{speaker} 號發言{speaker === state.sheriffSeat && <Crown size={40} className="warn" />}</p>}
              <BigTimer timer={state.timer} />
              {state.ballot && <p className="screen-title">手機投票進行中</p>}
              {!speaker && vote && !state.ballot && <div className="stack">{vote.records.map((r) => <p key={r.target} className="bold">{r.target} 號 {r.totalScore} 票{r.voters.length > 0 && <span className="muted">（{r.voters.map((v) => v.seat).join('、')}）</span>}</p>)}</div>}
            </>}
      </main>
      {banner && !night && <div className={`banner ${banner.tone}`}>{banner.text}</div>}
      {!night && <footer>{seats.map((s) => { const up = !inGame || state.playerStatus[s]?.isAlive; return <span key={s} className={`screen-seat ${up ? '' : 'out'} ${s === speaker ? 'now' : ''}`}><b>{s}</b><small className="ellipsis">{state.seats[s]?.nickname || '空位'}</small>{!up ? <small className="danger">出局</small> : s === state.sheriffSeat ? <small className="warn">警長</small> : state.revealed?.[s] ? <small className="warn">已翻牌</small> : null}</span>; })}</footer>}
    </div>
  );
}
