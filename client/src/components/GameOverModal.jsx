import { Trophy, Crown } from 'lucide-react';
import { Modal } from './ui';
import { CAMP, campOf } from '../lib/handbook';
import ReportBox from './ReportBox';

const TITLE = { good: '好人陣營獲勝', wolves: '狼人陣營獲勝', third: '第三方陣營獲勝' };
const TONE = { good: 'ok', wolves: 'danger', third: 'accent' };

export default function GameOverModal({ onClose, state, onReset }) {
  const { gameResult: g, seats, playerStatus, sheriffSeat, roleCamps } = state;
  return (
    <Modal title="對局結束" icon={<Trophy size={20} className="warn" />} onClose={onClose} z={170}
      footer={onReset ? <button type="button" className="btn primary" onClick={onReset}>回到大廳，準備下一局</button> : <button type="button" className="btn" onClick={onClose}>關閉</button>}>
      <div className="center-text">
        <h2 className={TONE[g.winner]}>{TITLE[g.winner]}</h2>
        {g.reason && <p className="muted small" style={{ marginTop: '.3rem' }}>{g.reason}</p>}
      </div>
      <div className="grid3">
        {Object.entries(g.allRoles).map(([s, role]) => (
          <div key={s} className={`tile ${playerStatus[s]?.isAlive ? '' : 'out'}`}>
            <span className="sub ellipsis">{s} 號 {seats[s]?.nickname || ''} {Number(s) === sheriffSeat && <Crown size={11} className="warn" />}</span>
            <span style={{ color: CAMP[campOf(role.split('＋')[0], roleCamps)].color }}>{role}</span>
            <span className="sub">{playerStatus[s]?.isAlive ? '存活' : '出局'}</span>
          </div>
        ))}
      </div>
      {onReset && <ReportBox state={state} />}
    </Modal>
  );
}
