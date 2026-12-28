import { Vote } from 'lucide-react';
import { Modal } from './ui';
import VotePanel from './VotePanel';
import PhoneBallot from './PhoneBallot';
import { tally, toRecord } from '../lib/votes';

const EMPTY = { ballots: {}, extras: {}, pk: null, saved: false };

export default function DayVoteModal({ onClose, alive, sheriffSeat, value, onChange, onSave, onExile, onWheel, isDualRole, ballot, act, cursed, revealed = {}, isIdiot = () => false, onReveal }) {
  const day = { ...EMPTY, ...value };
  const pk = day.pk;
  const set = (patch) => onChange({ ...day, ...patch });
  const setPk = (patch) => set({ pk: { ...pk, ...patch } });
  // PK 台上的人不投票，其他存活玩家都可以投
  // 翻牌的白痴不能投票，也不會再被放逐
  const voters = alive.filter((s) => !revealed[s] && !pk?.seats.includes(s));
  const targets = (pk ? pk.seats.filter((s) => alive.includes(s)) : alive).filter((s) => !revealed[s]);
  const box = pk || day;
  // 烏鴉的詛咒自動多算 1 票
  const crow = cursed && targets.includes(cursed) ? cursed : null;
  const extras = crow ? { ...box.extras, [crow]: (box.extras[crow] || 0) + 1 } : box.extras;
  // 警長歸票：每一輪各選一次。還沒選或沒有歸票給一人，都算 1 票
  const canCall = Boolean(sheriffSeat) && voters.includes(sheriffSeat);
  const call = canCall && (box.call === 0 || targets.includes(box.call)) ? box.call : null;
  const sheriffVote = call ? 1.5 : 1;
  const setCall = (v) => (pk ? setPk({ call: v, saved: false }) : set({ call: v, saved: false }));
  const result = tally(targets, voters, box.ballots, extras, sheriffSeat, sheriffVote);
  const tied = result.winners.length > 1;
  const voted = Object.values(box.ballots).some(Boolean) || Object.values(box.extras).some(Boolean); // 只有詛咒的 1 票不算開始投票
  const single = voted && result.winners.length === 1 ? result.winners[0] : null;
  const record = () => toRecord('exile', Boolean(pk), result, sheriffSeat, Boolean(box.anonymous), canCall ? call || 0 : null);
  const save = async () => { if (await onSave(record())) (pk ? setPk({ saved: true }) : set({ saved: true })); };
  const exile = async () => {
    if (!window.confirm(`確定放逐 ${single} 號嗎？${isDualRole ? '（雙身分會先扣一條命）' : ''}${canCall && call === null ? '\n還沒選警長歸票，警長的票算 1 票。' : ''}`)) return;
    if (!box.saved && !(await onSave(record()))) return;
    if (await onExile(single)) { onChange({}); onClose(); }
  };
  const idiot = single && isIdiot(single);
  const reveal = async () => {
    if (!window.confirm(`${single} 號翻牌為白痴，免疫放逐？之後不能投票。`)) return;
    if (!box.saved && !(await onSave(record()))) return;
    if (await onReveal(single)) { onChange({}); onClose(); }
  };
  return (
    <Modal title={pk ? '放逐 PK 投票' : '放逐投票'} icon={<Vote size={20} />} onClose={onClose}
      footer={<>
        <button type="button" className="btn" disabled={!result.max || box.saved || Boolean(ballot)} onClick={save}>{box.saved ? '已存檔' : '只存檔'}</button>
        {idiot && <button type="button" className="btn primary" disabled={Boolean(ballot)} onClick={reveal}>{single} 號翻牌免疫</button>}
        <button type="button" className={`btn ${idiot ? 'danger' : 'solid-danger'}`} disabled={!single || Boolean(ballot)} onClick={exile}>{single ? `存檔並放逐 ${single} 號` : '尚無最高票'}</button>
      </>}>
      {pk && <p className="small">PK 台：{pk.seats.map((s) => `${s} 號`).join('、')}。台上的人不投票。</p>}
      {idiot && <p className="inset bold warn">{single} 號是白痴，可以翻牌免疫放逐。</p>}
      {crow && <p className="warn small bold">{crow} 號被烏鴉詛咒，已自動加 1 票。投票結束後再公布。</p>}
      {canCall && (
        <label className="inset stack" style={{ gap: '.4rem' }}>
          <span className="row between bold"><span>{sheriffSeat} 號警長歸票</span><span className={call ? 'warn' : 'muted'}>算 {sheriffVote} 票</span></span>
          <select className="field" disabled={Boolean(ballot)} value={call === null ? '' : String(call)} onChange={(e) => setCall(e.target.value === '' ? null : Number(e.target.value))}>
            <option value="">還沒選（先算 1 票）</option>
            {targets.map((s) => <option key={s} value={s}>歸票 {s} 號</option>)}
            <option value="0">沒有歸票給一人</option>
          </select>
        </label>
      )}
      <PhoneBallot ballot={ballot} act={act} type="exile" isPk={Boolean(pk)} targets={targets} voters={voters} call={call} />
      {!ballot && <VotePanel key={pk ? 'pk' : 'first'} result={result} voters={voters} ballots={box.ballots} extras={box.extras} sheriffSeat={sheriffSeat} sheriffVote={sheriffVote} onChange={(p) => (pk ? setPk({ ...p, saved: false }) : set({ ...p, saved: false }))} />}
      {!ballot && tied && !pk && (
        <div className="inset stack">
          <span className="bold warn">{result.winners.map((s) => `${s} 號`).join('、')} 平票</span>
          <div className="row wrap">
            <button type="button" className="btn sm primary" onClick={async () => { if (!day.saved && !(await onSave(record()))) return; set({ saved: true, pk: { seats: result.winners, ballots: {}, extras: {}, saved: false } }); }}>存檔並進入 PK</button>
            <button type="button" className="btn sm" onClick={() => onWheel(result.winners)}>用轉盤抽發言順序</button>
          </div>
        </div>
      )}
      {!ballot && tied && pk && <p className="inset bold warn">再次平票：本日無人出局，可以存檔後入夜。</p>}
      {!ballot && <div className="row wrap">
        {pk && <button type="button" className="btn sm" onClick={() => set({ pk: null })}>回到第一輪</button>}
        <button type="button" className="btn sm" onClick={() => { if (window.confirm('清空目前的票？')) (pk ? setPk({ ballots: {}, extras: {}, saved: false, anonymous: false }) : onChange({ call: day.call })); }}>清空票數</button>
      </div>}
    </Modal>
  );
}
