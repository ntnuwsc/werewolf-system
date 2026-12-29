import { useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { ArrowLeft, KeyRound, MonitorUp, QrCode, RotateCcw, Shuffle, Users, CheckCircle } from 'lucide-react';
import { Modal } from '../components/ui';
import { CAMP, campOf, useHandbook } from '../lib/handbook';
import { load, save } from '../lib/storage';

export function HostSetup({ board, onBack, onCreate, busy }) {
  const found = useHandbook().boards.find((b) => b.name === board);
  const [f, setF] = useState({ totalSeats: found?.players || 12, winRule: 'side_kill', isSimpleMode: !board && load('f2f_simple', false) === true, isDualRole: false, dualMode: 'order', hostName: load('f2f_host_name', ''), enableSheriff: true, enableSubstitute: false, usePassword: false, password: '' });
  const set = (patch) => setF((p) => ({ ...p, ...patch }));
  const badPwd = f.usePassword && !/^\d{4}$/.test(f.password);
  const Check = (key, label, hint) => (
    <label className="card check"><input type="checkbox" checked={f[key]} onChange={(e) => set({ [key]: e.target.checked })} /><span>{label}{hint && <span className="muted small" style={{ display: 'block', fontWeight: 400 }}>{hint}</span>}</span></label>
  );
  return (
    <form className="page narrow center" onSubmit={(e) => { e.preventDefault(); if (badPwd) return; save('f2f_host_name', f.hostName.trim()); if (!board) save('f2f_simple', f.isSimpleMode); onCreate({ ...f, password: f.usePassword ? f.password : '' }); }}>
      <div className="center-text"><h2>建立新對局</h2>{board && <p className={`small ${found ? 'accent' : 'warn'}`} style={{ marginTop: '.3rem' }}>{found ? `版型：${board}，開房後會自動選好` : `手冊裡找不到「${board}」，開房後請自己選版型`}</p>}</div>
      <label className="stack"><span className="muted small">人數</span>
        <select className="field" value={f.totalSeats} onChange={(e) => { const n = Number(e.target.value); set({ totalSeats: n, enableSheriff: n >= 10 }); }}>
          {[6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 18].map((n) => <option key={n} value={n}>{n} 人</option>)}
        </select></label>
      <label className="stack"><span className="muted small">勝利規則</span>
        <select className="field" value={f.winRule} onChange={(e) => set({ winRule: e.target.value })}>
          <option value="side_kill">屠邊：神職或平民全部出局</option>
          <option value="all_kill">屠城：好人全部出局</option>
        </select></label>
      <label className="stack"><span className="muted small">主持模式（對局中可以切換）</span>
        <select className="field" value={f.isSimpleMode ? 's' : 'w'} onChange={(e) => set({ isSimpleMode: e.target.value === 's' })}>
          <option value="w">智慧向導：引導夜晚、計票、警長</option>
          <option value="s">極簡：發牌、轉盤、計時、存活</option>
        </select></label>
      {!f.isSimpleMode && Check('enableSheriff', '警長競選')}
      {Check('isDualRole', '雙身分', '每人兩張牌、兩條命')}
      {f.isDualRole && <label className="stack"><span className="muted small">雙身分規則</span>
        <select className="field" value={f.dualMode} onChange={(e) => set({ dualMode: e.target.value })}>
          <option value="order">序位扣命：第一張出局，第二張才生效</option>
          <option value="both">雙能並存：兩張同時生效</option>
        </select>
        {f.dualMode === 'both' && <span className="muted small">查驗時只要有一張是狼就顯示狼人；同一晚中兩次傷害會扣兩條命；發牌時狼人不會和神職配在一起。</span>}</label>}
      {Check('enableSubstitute', '允許換手機／頂替', '對局中也可以再開啟')}
      <div className="card stack">
        <label className="check"><input type="checkbox" checked={f.usePassword} onChange={(e) => set({ usePassword: e.target.checked })} />進房密碼</label>
        {f.usePassword && <input className="field code" inputMode="numeric" maxLength={4} placeholder="4 位數字" value={f.password} onChange={(e) => set({ password: e.target.value.replace(/\D/g, '') })} />}
      </div>
      <input className="field" maxLength={16} placeholder="法官名字（可不填，會寫進對局紀錄）" aria-label="法官名字" value={f.hostName} onChange={(e) => set({ hostName: e.target.value })} />
      <button type="submit" className="btn primary big" disabled={busy || badPwd}>{busy ? '建立中…' : '開房'}</button>
      <button type="button" className="btn plain" onClick={onBack}><ArrowLeft size={16} />返回</button>
    </form>
  );
}

// 接管碼：平常隱藏，避免玩家看到
export function PinCard({ pin }) {
  const [show, setShow] = useState(false);
  return (
    <div className="card stack">
      <div className="row between wrap">
        <span className="row bold"><KeyRound size={16} className="warn" />接管碼</span>
        {show && <span className="bold" style={{ letterSpacing: 3, fontSize: '1.2rem' }}>{pin}</span>}
        <button type="button" className="btn sm" onClick={() => setShow(!show)}>{show ? '隱藏' : '顯示'}</button>
      </div>
      <p className="muted small">你的裝置沒電時，用另一台裝置輸入房號和接管碼，就能繼續主持。請先抄下來，不要給玩家看。</p>
    </div>
  );
}

export function HostTakeover({ code: given, onBack, onSubmit, busy }) {
  const [code, setCode] = useState(given || '');
  const [pin, setPin] = useState('');
  const digits = (v) => v.replace(/\D/g, '');
  return (
    <form className="page narrow center" onSubmit={(e) => { e.preventDefault(); onSubmit({ roomCode: code, pin }); }}>
      <div className="center-text"><h2>接管房間</h2><p className="muted small" style={{ marginTop: '.3rem' }}>接手後，原本的法官裝置會自動退出。</p></div>
      <input className="field code" inputMode="numeric" maxLength={6} placeholder="6 碼房號" aria-label="房號" value={code} onChange={(e) => setCode(digits(e.target.value))} />
      <input className="field code" inputMode="numeric" maxLength={6} placeholder="6 碼接管碼" aria-label="接管碼" value={pin} onChange={(e) => setPin(digits(e.target.value))} />
      <button type="submit" className="btn primary big" disabled={busy || code.length !== 6 || pin.length !== 6}>{busy ? '接管中…' : '接管'}</button>
      <button type="button" className="btn plain" onClick={onBack}><ArrowLeft size={16} />返回</button>
    </form>
  );
}

export function QrModal({ state, onClose }) {
  // 在自己電腦試玩時，把 localhost 換成區域網路位址，手機才掃得進來
  const local = ['localhost', '127.0.0.1'].includes(window.location.hostname);
  const lan = local && __LAN_ADDRESS__;
  const origin = lan ? `http://${lan}:${window.location.port}` : window.location.origin;
  const url = `${origin}/?room=${state.roomCode}${state.password ? `&pwd=${state.password}` : ''}`;
  return (
    <Modal title="掃碼進房" icon={<QrCode size={20} />} onClose={onClose} z={200}>
      <div className="center-text stack" style={{ alignItems: 'center' }}>
        <div style={{ background: '#fff', padding: 16, borderRadius: 12 }}><QRCodeSVG value={url} size={230} level="M" /></div>
        <span className="bold" style={{ fontSize: '1.6rem', letterSpacing: 4 }}>{state.roomCode}</span>
        {state.password && <span>密碼 <b>{state.password}</b></span>}
        <a className="btn sm" style={{ textDecoration: 'none' }} href={`${window.location.origin}/?screen=${state.roomCode}${state.password ? `&pwd=${state.password}` : ''}`} target="_blank" rel="noreferrer"><MonitorUp size={15} />開大螢幕投影頁</a>
        {lan && <p className="muted small">試玩模式：手機要和電腦連同一個 Wi-Fi。<br />{origin}</p>}
        {local && !lan && <p className="warn small">找不到電腦的區域網路位址，手機掃了會連不到。請確認電腦有連上 Wi-Fi。</p>}
      </div>
    </Modal>
  );
}

export function HostLobby({ state, act, onConfig, onQr }) {
  const seats = Object.entries(state.seats);
  const taken = seats.filter(([, s]) => s).length;
  const [pick, setPick] = useState(null); // 要移動的座位
  const picked = pick && state.seats[pick] ? pick : null;
  const tap = async (n) => {
    if (!picked) { if (state.seats[n]) setPick(n); return; }
    setPick(null);
    if (n !== picked) await act('host:move_seat', { from: picked, to: n });
  };
  return (
    <div className="page">
      <div className="row between wrap">
        <div><span className="muted small">房號</span><div className="bold" style={{ fontSize: '1.9rem', letterSpacing: 4, lineHeight: 1.2 }}>{state.roomCode}</div></div>
        <button type="button" className="btn on" onClick={onQr}><QrCode size={18} />QR 碼</button>
      </div>
      <div className="row between small muted"><span className="row"><Users size={16} />已入座 {taken}／{state.totalSeats}</span><span>{state.winRule === 'side_kill' ? '屠邊' : '屠城'}{state.isDualRole && `・雙身分（${state.dualMode === 'both' ? '雙能並存' : '序位扣命'}）`}{state.password && `・密碼 ${state.password}`}</span></div>
      <div className="grid4">
        {seats.map(([n, s]) => (
          <button key={n} type="button" className={`tile ${picked === Number(n) ? 'on yellow' : ''}`} disabled={!s && !picked} style={{ opacity: 1 }} onClick={() => tap(Number(n))}>
            <span className={s ? 'accent' : 'muted'}>{n} 號</span>
            <span className="sub row" style={{ gap: '.3rem', maxWidth: '100%' }}>{s && <i className={`dot ${s.online ? '' : 'off'}`} />}<span className="ellipsis">{s ? s.nickname : '空位'}</span></span>
          </button>
        ))}
      </div>
      {picked ? <div className="inset stack"><span className="small bold">{picked} 號 {state.seats[picked].nickname}：點另一個座位就會互換，點空位就會移過去。</span>
        <div className="row"><button type="button" className="btn sm grow" onClick={() => setPick(null)}>取消</button><button type="button" className="btn sm danger grow" onClick={() => { if (window.confirm(`把 ${state.seats[picked].nickname} 移出 ${picked} 號座位？`)) { act('host:clear_seat', { seat: picked }); setPick(null); } }}>移出座位</button></div></div>
        : taken > 0 && <p className="muted small">點有人的座位可以換位子或移出。</p>}
      <button type="button" className="btn primary big" onClick={onConfig}>選擇版型</button>
      <PinCard pin={state.hostPin} />
    </div>
  );
}

// 發牌預覽：每張牌是一格，任意兩格都能對調（含沒發出的底牌）
export function HostDraft({ state, act, onConfig }) {
  const [pick, setPick] = useState(null);
  const per = state.isDualRole ? 2 : 1;
  const same = (a, b) => a && b && a.from === b.from && a.index === b.index;
  const tap = async (slot) => {
    if (!pick) return setPick(slot);
    setPick(null);
    if (!same(pick, slot)) await act('host:swap_cards', { a: pick, b: slot });
    return undefined;
  };
  const Card = ({ slot, role }) => <button type="button" className={`btn block sm ${same(pick, slot) ? 'warn' : ''}`} style={{ color: CAMP[campOf(role, state.roleCamps)].color, padding: '.3rem' }} onClick={() => tap(slot)}>{role}</button>;
  const empty = Object.entries(state.seats).filter(([, s]) => !s).map(([n]) => n);
  const launch = () => {
    if (empty.length && !window.confirm(`${empty.join('、')} 號還沒有人入座，他們的手機不會收到身分。仍要開局嗎？`)) return;
    act('host:launch_game');
  };
  return (
    <div className="page">
      <div><h2>發牌預覽</h2><p className="muted small">{state.boardName || '自訂配置'}。點兩張牌就能對調；玩家現在還看不到。</p></div>
      <div className="grid3">
        {Object.entries(state.seats).map(([n, s]) => (
          <div key={n} className="card stack" style={{ padding: '.5rem', gap: '.35rem' }}>
            <span className="muted small center-text ellipsis">{n} 號 {s?.nickname || '（空）'}</span>
            {Array.from({ length: per }, (_, k) => { const index = (Number(n) - 1) * per + k; return <div key={k}>{Card({ slot: { from: 'deal', index }, role: state.deal[index] })}</div>; })}
          </div>
        ))}
      </div>
      {state.undrawnRoles.length > 0 && <div className="inset stack"><span className="bold warn">沒發出的底牌</span><div className="grid3">{state.undrawnRoles.map((r, index) => <div key={index}>{Card({ slot: { from: 'undrawn', index }, role: r })}</div>)}</div></div>}
      <div className="row">
        <button type="button" className="btn" onClick={onConfig}>改版型</button>
        <button type="button" className="btn grow" onClick={() => { setPick(null); act('host:redraft'); }}><Shuffle size={16} />重新洗牌</button>
      </div>
      <button type="button" className="btn primary big" onClick={launch}><CheckCircle size={18} />確認發牌，開始對局</button>
      <button type="button" className="btn plain" onClick={() => act('host:reset_to_lobby')}><RotateCcw size={16} />回大廳</button>
    </div>
  );
}
