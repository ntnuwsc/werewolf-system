import { History, Award, Vote } from 'lucide-react';
import { Modal } from './ui';

const clock = (at) => new Date(at).toLocaleTimeString('zh-TW', { hour: '2-digit', minute: '2-digit', hour12: false });

// 一筆票型。投票紀錄和玩家頁面共用
export function VoteRecord({ rec, onDelete }) {
  return (
    <div className="inset stack">
      <div className="row between">
        <span className="row bold">{rec.type === 'sheriff' ? <Award size={16} className="warn" /> : <Vote size={16} className="accent" />}{rec.title}{rec.anonymous && <span className="chip">匿名</span>}</span>
        <span className="muted small">{clock(rec.at)}</span>
      </div>
      {typeof rec.call === 'number' && <span className="small muted">警長歸票：{rec.call ? `${rec.call} 號` : '沒有歸票給一人'}</span>}
      {rec.records.map((r) => (
        <div key={r.target} className="row between small">
          <span className="grow"><b>{r.target} 號</b>{rec.anonymous && !r.voters.length ? '' : ' ← '}{rec.anonymous && !r.voters.length ? '' : r.voters.length ? r.voters.map((v) => `${v.seat}${v.isSheriff ? `（警長 ${rec.call === 0 ? 1 : 1.5}）` : ''}`).join('、') : '無'}{r.extra > 0 && `，加 ${r.extra} 票`}</span>
          <b>{r.totalScore} 票</b>
        </div>
      ))}
      <div className="row between muted small">
        <span>未投票：{rec.abstainCount !== undefined ? `${rec.abstainCount} 人` : rec.abstains.length ? rec.abstains.join('、') : '無'}</span>
        {onDelete && <button type="button" className="btn sm plain" onClick={() => { if (window.confirm('刪除這筆紀錄？')) onDelete(rec.id); }}>刪除</button>}
      </div>
    </div>
  );
}

export default function VoteHistoryModal({ onClose, history = [], onDelete }) {
  return (
    <Modal title="投票紀錄" icon={<History size={20} />} onClose={onClose} z={180}>
      {!history.length && <p className="muted center-text" style={{ padding: '2rem 0' }}>還沒有投票紀錄</p>}
      {[...history].reverse().map((rec) => <VoteRecord key={rec.id} rec={rec} onDelete={onDelete} />)}
    </Modal>
  );
}
