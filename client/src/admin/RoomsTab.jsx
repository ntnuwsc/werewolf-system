import { useEffect, useState } from 'react';
import { Modal } from '../components/ui';
import { useCountdown } from '../lib/useCountdown';

const WIN = { good: '好人獲勝', wolves: '狼人獲勝', third: '第三方獲勝' };
const stage = (r) => (r.status === 'lobby' ? '等待入座' : r.status === 'draft' ? '發牌中' : r.winner ? `已結束：${WIN[r.winner]}` : r.phase === 'night' ? `第 ${r.dayNumber} 夜` : r.stage === 'sheriff' ? '警長競選' : r.dayNumber ? `第 ${r.dayNumber} 天` : '看牌時間');
const ago = (ms) => { const m = Math.max(0, Math.floor(ms / 60000)); return m < 60 ? `${m} 分鐘` : `${Math.floor(m / 60)} 小時 ${m % 60} 分`; };

function Clock({ timer, speaker }) {
  const left = useCountdown(timer);
  if (!speaker && !timer.running) return null;
  return <span className="small accent bold">{speaker ? `${speaker} 號發言` : '倒數'}{timer.running && ` ${left} 秒`}</span>;
}

function RoomSheet({ room, call, say, onClose }) {
  const [pin, setPin] = useState(null);
  const [message, setMessage] = useState('');
  const showPin = async () => {
    if (room.hasHost && !window.confirm('這桌已經有法官。接管碼可以看到全場身分，查看會通知法官並寫進該桌紀錄。確定要看嗎？')) return;
    const r = await call('admin:room_pin', { roomCode: room.roomCode });
    if (r.ok) setPin(r.pin);
  };
  return (
    <Modal title={`${room.label || '房間'} #${room.roomCode}`} onClose={onClose}>
      <div className="row wrap" style={{ gap: '.4rem' }}>
        {room.seats.map((s) => <span key={s.n} className="chip" style={{ opacity: s.alive === false || !s.name ? 0.55 : 1 }}>{s.n} {s.name || '空位'}{s.name && !s.online && '・離線'}{s.alive === false && '・出局'}</span>)}
      </div>
      <form className="row" onSubmit={async (e) => { e.preventDefault(); const r = await call('admin:announce', { roomCode: room.roomCode, message }); if (r.ok) { say('已送出公告'); setMessage(''); } }}>
        <input className="field grow" maxLength={80} placeholder="只對這桌公告" aria-label="公告內容" value={message} onChange={(e) => setMessage(e.target.value)} />
        <button type="submit" className="btn primary" disabled={!message.trim()}>送出</button>
      </form>
      <div className="inset row between wrap"><span className="bold">接管碼{pin && <span style={{ letterSpacing: 3, fontSize: '1.3rem', marginLeft: '.6rem' }}>{pin}</span>}</span>{!pin && <button type="button" className="btn sm" onClick={showPin}>查看</button>}</div>
      <p className="muted small">法官裝置沒電時，給新法官房號和接管碼就能接手。</p>
      <a className="btn" style={{ textDecoration: 'none' }} href={`/?screen=${room.roomCode}`} target="_blank" rel="noreferrer">開大螢幕{room.hasPassword && '（要輸入房間密碼）'}</a>
      <button type="button" className="btn danger" onClick={async () => { if (!window.confirm(`關閉 #${room.roomCode}？所有玩家都會退出，沒存的紀錄會消失。`)) return; if ((await call('admin:close_room', { roomCode: room.roomCode })).ok) onClose(); }}>關閉這個房間</button>
    </Modal>
  );
}

export default function RoomsTab({ state, call, say, onOpen }) {
  const [open, setOpen] = useState(null);
  // 伺服器時間為準，每 30 秒更新一次「進行多久」
  const [shift, setShift] = useState(0);
  useEffect(() => { const from = Date.now(); const t = setInterval(() => setShift(Date.now() - from), 30000); return () => clearInterval(t); }, [state]);
  if (!state) return <p className="muted center-text">讀取中…</p>;
  const { rooms } = state;
  const people = rooms.reduce((n, r) => n + r.seats.filter((s) => s.name).length, 0);
  const picked = rooms.find((r) => r.roomCode === open);
  if (!rooms.length) return <div className="card stack center-text"><p className="bold">目前沒有房間</p><p className="muted small">法官自己開的房間也會出現在這裡。</p><button type="button" className="btn primary" onClick={onOpen}>開桌</button></div>;
  return (
    <>
      <p className="small bold">{rooms.length} 桌・{rooms.filter((r) => r.status === 'in-game' && !r.winner).length} 桌進行中・{people} 人入座</p>
      <p className="muted small">這裡看不到身分。實框是在線，紅框是離線，畫線是出局。</p>
      <div className="admin-grid">
        {rooms.map((r) => {
          const alive = r.seats.filter((s) => s.alive).length;
          return (
            <button key={r.roomCode} type="button" className="card stack" style={{ textAlign: 'left', gap: '.45rem' }} onClick={() => setOpen(r.roomCode)}>
              <span className="row between"><span className="bold" style={{ fontSize: '1.1rem' }}>{r.label || `#${r.roomCode}`}</span><span className={`chip ${r.winner ? 'warn' : ''}`}>{stage(r)}</span></span>
              <span className="small muted">#{r.roomCode}{r.boardName && `・${r.boardName}`}・{r.totalSeats} 人{r.isDualRole && '・雙身分'}</span>
              <span className="row wrap" style={{ gap: '.25rem' }}>{r.seats.map((s) => <span key={s.n} className={`mini-seat ${!s.name ? 'empty' : s.alive === false ? 'out' : ''} ${s.name && !s.online ? 'off' : ''}`}>{s.n}</span>)}</span>
              <span className="row between small wrap"><span className={r.hostOnline ? 'ok' : 'danger'}>法官{r.hostName && ` ${r.hostName}`}：{r.hostOnline ? '在線' : r.hasHost ? '離線' : '還沒接手'}</span>
                <span>{r.status === 'in-game' ? `存活 ${alive}／${r.totalSeats}` : `入座 ${r.seats.filter((s) => s.name).length}／${r.totalSeats}`}</span></span>
              <span className="row between"><Clock timer={r.timer} speaker={r.speaker} />{r.startedAt && <span className="muted small">已進行 {ago(state.now + shift - r.startedAt)}</span>}</span>
            </button>
          );
        })}
      </div>
      {picked && <RoomSheet key={picked.roomCode} room={picked} call={call} say={say} onClose={() => setOpen(null)} />}
    </>
  );
}
