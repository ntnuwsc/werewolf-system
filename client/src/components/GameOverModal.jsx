import { Trophy, Crown } from 'lucide-react';
import { Modal } from './ui';
import { CAMP, campOf } from '../lib/handbook';
import ReportBox from './ReportBox';

const TITLE = { good: '好人陣營獲勝', wolves: '狼人陣營獲勝', third: '第三方陣營獲勝' };
const TONE = { good: 'ok', wolves: 'danger', third: 'accent' };

const RECORD = { saving: ['正在存到社團試算表…', 'muted'], saved: ['已存到社團試算表', 'ok'], failed: ['還沒存到社團試算表', 'danger'] };

export default function GameOverModal({ onClose, state, onReset, onRetry }) {
  const record = onReset && RECORD[state.recordStatus];
  const reset = () => { if (!record || state.recordStatus === 'saved' || window.confirm('這局還沒存到試算表。回到大廳後就不能再存，確定嗎？')) onReset(); };
  const { gameResult: g, seats, playerStatus, sheriffSeat, roleCamps } = state;
  return (
    <Modal title="對局結束" icon={<Trophy size={20} className="warn" />} onClose={onClose} z={170}
      footer={onReset ? <button type="button" className="btn primary" onClick={reset}>回到大廳，準備下一局</button> : <button type="button" className="btn" onClick={onClose}>關閉</button>}>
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
      {record && <div className="inset row between small bold" role="status"><span className={record[1]}>{record[0]}</span>{state.recordStatus === 'failed' && <button type="button" className="btn sm" onClick={onRetry}>再試一次</button>}</div>}
      {state.log && <ReportBox state={state} saved={state.recordStatus === 'saved'} />}
    </Modal>
  );
}
