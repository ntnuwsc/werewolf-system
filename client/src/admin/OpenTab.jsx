import { useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';

const NAMES = 'ABCDEFGHIJ';
export default function OpenTab({ call }) {
  const [rows, setRows] = useState([{ label: 'A 桌', hostName: '', totalSeats: 12 }, { label: 'B 桌', hostName: '', totalSeats: 12 }]);
  const [opt, setOpt] = useState({ isSimpleMode: false, enableSheriff: true, winRule: 'side_kill' });
  const [made, setMade] = useState([]);
  const [busy, setBusy] = useState(false);
  const edit = (i, p) => setRows(rows.map((r, k) => (k === i ? { ...r, ...p } : r)));
  const open = async () => {
    setBusy(true);
    const r = await call('admin:create_rooms', { rooms: rows.map((x) => ({ ...x, ...opt, enableSheriff: opt.enableSheriff && !opt.isSimpleMode })) });
    setBusy(false);
    if (r.ok) setMade(r.rooms);
  };
  if (made.length) return (
    <>
      <div className="card stack"><span className="bold">已開好 {made.length} 桌</span><p className="small">請每桌的法官掃 QR 碼，再輸入那一桌的接管碼。接管碼可以看到全場身分，請只給法官看。法官接手後，接管碼會自動更換。</p><button type="button" className="btn" onClick={() => setMade([])}>再開其他桌</button></div>
      <div className="admin-grid">{made.map((r) => <div key={r.roomCode} className="card stack" style={{ alignItems: 'center' }}><span className="bold" style={{ fontSize: '1.2rem' }}>{r.label || `#${r.roomCode}`}</span><div style={{ background: '#fff', padding: 12, borderRadius: 10 }}><QRCodeSVG value={`${window.location.origin}/?takeover=${r.roomCode}`} size={170} level="M" /></div><span>房號 <b>{r.roomCode}</b></span><span>接管碼 <b className="warn" style={{ letterSpacing: 2 }}>{r.pin}</b></span></div>)}</div>
    </>
  );
  return (
    <div className="card stack">
      <span className="bold">一次開多桌</span>
      {rows.map((r, i) => (
        <div key={i} className="row wrap">
          <input className="field" style={{ width: 92 }} maxLength={20} aria-label="桌名" value={r.label} onChange={(e) => edit(i, { label: e.target.value })} />
          <input className="field grow" style={{ minWidth: 110 }} maxLength={16} placeholder="法官名字" aria-label="法官名字" value={r.hostName} onChange={(e) => edit(i, { hostName: e.target.value })} />
          <select className="field" style={{ width: 92 }} aria-label="人數" value={r.totalSeats} onChange={(e) => edit(i, { totalSeats: Number(e.target.value) })}>{[6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 18].map((n) => <option key={n} value={n}>{n} 人</option>)}</select>
          <button type="button" className="btn sm plain" disabled={rows.length === 1} onClick={() => setRows(rows.filter((_, k) => k !== i))}>刪除</button>
        </div>
      ))}
      <button type="button" className="btn" disabled={rows.length >= 10} onClick={() => setRows([...rows, { label: `${NAMES[rows.length]} 桌`, hostName: '', totalSeats: rows.at(-1).totalSeats }])}>加一桌</button>
      <label className="check"><input type="checkbox" checked={!opt.isSimpleMode} onChange={(e) => setOpt({ ...opt, isSimpleMode: !e.target.checked })} />智慧向導（引導夜晚、計票、警長）</label>
      {!opt.isSimpleMode && <label className="check"><input type="checkbox" checked={opt.enableSheriff} onChange={(e) => setOpt({ ...opt, enableSheriff: e.target.checked })} />警長競選</label>}
      <select className="field" aria-label="勝利規則" value={opt.winRule} onChange={(e) => setOpt({ ...opt, winRule: e.target.value })}><option value="side_kill">屠邊</option><option value="all_kill">屠城</option></select>
      <p className="muted small">版型由各桌法官接手後自己選。</p>
      <button type="button" className="btn primary big" disabled={busy} onClick={open}>{busy ? '開桌中…' : `開 ${rows.length} 桌`}</button>
    </div>
  );
}
