import { useState } from 'react';
import { Smartphone } from 'lucide-react';

// 手機投票：放逐投票、警長競選和 PK 共用。開票後的票會直接出現在計票盤
export default function PhoneBallot({ ballot, act, type, isPk, targets, voters, call = null }) {
  const [anonymous, setAnonymous] = useState(false);
  if (!ballot) {
    if (!targets.length || !voters.length) return null;
    return (
      <div className="inset stack">
        <button type="button" className="btn block" onClick={() => act('host:open_ballot', { type, isPk, targets, voters, anonymous, call })}><Smartphone size={16} />改用手機投票（{voters.length} 人）</button>
        <label className="check small"><input type="checkbox" checked={anonymous} onChange={(e) => setAnonymous(e.target.checked)} />匿名（玩家看不到誰投誰）</label>
        <p className="muted small">開票後會取代目前計票盤上的票。{anonymous ? (type === 'exile' && '警長的票算 1.5 票時，匿名時可能會被看出來。') : '存檔後，玩家會看到每一票是幾號投的。'}</p>
      </div>
    );
  }
  const waiting = ballot.voters.filter((s) => !ballot.sent.includes(s));
  const close = () => {
    if (waiting.length && !window.confirm(`${waiting.join('、')} 號還沒投，會算未投票。確定開票嗎？`)) return;
    act('host:close_ballot');
  };
  return (
    <div className="inset stack">
      <span className="row bold accent"><Smartphone size={18} />手機投票中{ballot.anonymous && '（匿名）'}</span>
      <span className="bold" style={{ fontSize: '1.4rem' }}>已投 {ballot.sent.length}／{ballot.voters.length}</span>
      <span className="small">可以投：{ballot.targets.map((s) => `${s} 號`).join('、')}</span>
      <span className="small muted">{waiting.length ? `還沒投：${waiting.map((s) => `${s} 號`).join('、')}` : '所有人都投完了'}</span>
      <div className="row">
        <button type="button" className="btn grow" onClick={() => { if (window.confirm('取消這次手機投票？已送出的票會作廢。')) act('host:cancel_ballot'); }}>取消</button>
        <button type="button" className="btn primary grow" onClick={close}>開票</button>
      </div>
    </div>
  );
}
