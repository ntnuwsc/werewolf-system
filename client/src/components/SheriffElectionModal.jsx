import { Award } from 'lucide-react';
import { Modal, SeatGrid } from './ui';
import VotePanel from './VotePanel';
import PhoneBallot from './PhoneBallot';
import { tally, toRecord } from '../lib/votes';

const EMPTY = { up: [], gone: [], ballots: {}, extras: {}, pk: null, saved: false };

export default function SheriffElectionModal({ onClose, alive, value, onChange, onSave, onFinish, onWheel, ballot, act, revealed = {} }) {
  const e = { ...EMPTY, ...value };
  const set = (patch) => onChange({ ...e, ...patch });
  const pk = e.pk;
  const running = e.up.filter((s) => !e.gone.includes(s));
  const targets = pk ? pk.seats : running;
  // 第一輪由警下投票；PK 時台下所有人都可以投
  const voters = alive.filter((s) => !revealed[s] && (pk ? !pk.seats.includes(s) : !e.up.includes(s)));
  const box = pk || e;
  const result = tally(targets, voters, box.ballots, box.extras);
  const tied = result.winners.length > 1;
  const chosen = targets.length === 1 ? targets[0] : result.winners.length === 1 ? result.winners[0] : null;
  const record = () => toRecord('sheriff', Boolean(pk), result, null, Boolean(box.anonymous));
  const saveOnce = async () => box.saved || !result.max || onSave(record());
  const toggle = (s) => {
    if (e.gone.includes(s)) set({ gone: e.gone.filter((x) => x !== s), up: e.up.filter((x) => x !== s) });
    else if (e.up.includes(s)) set({ up: e.up.filter((x) => x !== s) });
    else set({ up: [...e.up, s].sort((a, b) => a - b) });
  };
  const finish = async (seat) => {
    const msg = seat ? `${seat} 號當選警長，並公布昨晚死訊？` : '本局沒有警長，並公布昨晚死訊？';
    if (window.confirm(msg) && await saveOnce()) onFinish(seat);
  };
  return (
    <Modal title={pk ? '警長 PK 投票' : '警長競選'} icon={<Award size={20} className="warn" />} onClose={onClose}
      footer={<>
        <button type="button" className="btn danger" disabled={Boolean(ballot)} onClick={() => finish(null)}>無人當選</button>
        <button type="button" className="btn primary" disabled={!chosen || Boolean(ballot)} onClick={() => finish(chosen)}>{chosen ? `${chosen} 號當選` : '尚未選出'}</button>
      </>}>
      <p className="muted small">結束競選後才會公布昨晚死訊。可以先關閉這個視窗，稍後再回來。</p>
      {!pk && !ballot && (
        <div className="stack">
          <span className="bold">1. 點選上警的玩家</span>
          <SeatGrid seats={alive} selected={running} tone="yellow" onPick={toggle} sub={(s) => (e.gone.includes(s) ? '已退水' : e.up.includes(s) ? '上警' : '')} />
          {running.length > 0 && (
            <>
              <span className="muted small">退水（退水的人不能投票）：</span>
              <div className="row wrap" style={{ gap: '.4rem' }}>{running.map((s) => <button key={s} type="button" className="chip" onClick={() => set({ gone: [...e.gone, s] })}>{s} 號退水</button>)}</div>
              <button type="button" className="btn sm" onClick={() => onWheel(running)}>用轉盤抽警上發言順序</button>
            </>
          )}
        </div>
      )}
      <div className="stack">
        <span className="bold">{pk ? `PK 台：${pk.seats.map((s) => `${s} 號`).join('、')}` : '2. 警下投票'}</span>
        <PhoneBallot ballot={ballot} act={act} type="sheriff" isPk={Boolean(pk)} targets={targets.length > 1 ? targets : []} voters={voters} />
        {!ballot && <VotePanel key={pk ? 'pk' : 'first'} result={result} voters={voters} ballots={box.ballots} extras={box.extras} emptyText="還沒有人上警" onChange={(p) => (pk ? set({ pk: { ...pk, ...p, saved: false } }) : set({ ...p, saved: false }))} />}
      </div>
      {!ballot && tied && !pk && <button type="button" className="btn warn" onClick={async () => { if (await saveOnce()) set({ saved: true, pk: { seats: result.winners, ballots: {}, extras: {}, saved: false } }); }}>{result.winners.join('、')} 號平票：存檔並進入 PK</button>}
      {!ballot && tied && pk && <p className="inset bold warn">再次平票，請依規則決定；可按「無人當選」。</p>}
      {!ballot && pk && <button type="button" className="btn sm" onClick={() => set({ pk: null })}>回到第一輪</button>}
    </Modal>
  );
}
