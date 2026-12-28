import { useEffect, useRef } from 'react';
import { MoonStar } from 'lucide-react';
import { Modal, SeatGrid, RoleText } from './ui';
import { resolveNight, swapMap } from '../lib/night';
import { CAMP, campOf, interactions, meetsWolves, nightSteps, roleInfo, seerResult } from '../lib/handbook';

// 夜間流程：順序照社團手冊的版型。死訊的算法在 lib/night.js，沒列在那裡的角色只記錄目標
export default function NightWizardModal({ state, night, onChange, onClose, onFinish, onRole }) {
  const { draftRoles, playerStatus, playerDualRoles, used, totalSeats, seatCamps, roleCamps } = state;
  const seats = Array.from({ length: totalSeats }, (_, i) => i + 1);
  const alive = (s) => playerStatus[s]?.isAlive;
  const roleOf = (s) => draftRoles[s];
  const isWolf = (s) => (seatCamps[s] || campOf(roleOf(s), roleCamps)) === 'wolf';
  // 照整個版型念：沒發出的底牌、雙身分還沒生效的牌也要念，玩家才聽不出差別
  const steps = nightSteps(state.boardName, state.boardConfig, state.dayNumber === 1);
  const at = Math.min(night.step || 0, steps.length);
  const step = steps[at];
  // 目前的步驟自動捲到看得見的位置
  const strip = useRef(null);
  useEffect(() => { strip.current?.children[at]?.scrollIntoView({ block: 'nearest', inline: 'center' }); }, [at]);
  const set = (patch) => onChange({ ...night, ...patch });
  const go = (i) => set({ step: Math.max(0, Math.min(steps.length, i)) });

  const holders = (roles) => seats.filter((s) => roles.includes(roleOf(s)));
  const has = (role) => holders([role]).length > 0;
  const activeHolder = (role) => holders([role]).some(alive);

  // 自動計算死訊
  const { kill, guard, saved, poison, dream } = night;
  const swaps = night.swaps || {};
  const actual = swapMap(swaps);
  const dreamers = holders(['攝夢人']).filter(alive);
  const { causes, dreamed, notes } = resolveNight(night, { dreamers, lastDreamed: used.lastDreamed });
  const manual = night.manual || {};
  const casualties = seats.filter((s) => alive(s) && (manual[s] ?? Boolean(causes[s])));
  const moved = (s) => (s && actual(s) !== s ? `（交換後實際作用在 ${actual(s)} 號）` : '');

  const deadWhy = (s) => (alive(s) ? '' : '已出局');
  const toggle = (key, s) => set({ [key]: night[key] === s ? null : s });

  const who = (list) => (list.length
    ? list.map((s) => `${s} 號${roleOf(s) ? `（${roleOf(s)}${alive(s) ? '' : '・已出局'}）` : ''}`).join('、')
    : (state.isDualRole ? '目前沒有人生效這個身分，仍請照念流程' : '本局沒有發出這個角色，仍請照念流程'));

  const renderStep = () => {
    const name = step.name;
    const list = holders(step.roles);
    const idle = !list.some(alive);
    const idleNote = idle && list.length > 0 && <p className="inset warn small bold">已出局：照常念流程，但不能行動。</p>;

    if (name === '守衛') return (
      <>
        <p className="small">{who(list)}</p>{idleNote}
        {used.lastGuarded && <p className="warn small bold">上一晚守護 {used.lastGuarded} 號，今晚不能連守。</p>}
        <SeatGrid seats={seats} selected={guard} onPick={(s) => toggle('guard', s)} disabled={(s) => deadWhy(s) || (idle ? '—' : '') || (s === used.lastGuarded ? '不能連守' : '')} />
        <p className="muted small">{guard ? `守護 ${guard} 號` : '目前：空守'}</p>
      </>
    );
    if (name === '狼人') {
      const pack = seats.filter((s) => alive(s) && isWolf(s));
      const open = pack.filter((s) => meetsWolves(roleOf(s)));
      const hidden = pack.filter((s) => !meetsWolves(roleOf(s)));
      return (
        <>
          <p className="small">一起睜眼：{open.length ? who(open) : '沒有'}</p>
          {hidden.length > 0 && <p className="muted small">不見面的狼：{who(hidden)}</p>}
          <SeatGrid seats={seats} selected={kill} tone="red" onPick={(s) => set({ kill: kill === s ? null : s, saved: false })} disabled={deadWhy} />
          <p className="muted small">{kill ? `擊殺 ${kill} 號` : '目前：空刀'}</p>
        </>
      );
    }
    if (name === '女巫') {
      const self = kill && list.includes(kill);
      const noSave = idle || used.antidote || !kill || Boolean(poison) || (self && !night.selfSave);
      return (
        <>
          <p className="small">{who(list)}</p>{idleNote}
          <div className="inset">
            {used.antidote ? <span className="bold warn">解藥已用過，不告知誰被擊殺</span> : <span className="bold">今晚被擊殺：<span className="danger">{kill ? `${kill} 號` : '無人'}</span></span>}
          </div>
          <label className="check"><input type="checkbox" checked={Boolean(saved)} disabled={noSave} onChange={(e) => set({ saved: e.target.checked })} />使用解藥{used.antidote ? '（已用過）' : poison ? '（今晚已用毒藥）' : ''}</label>
          {self && !used.antidote && <label className="check small muted"><input type="checkbox" checked={Boolean(night.selfSave)} onChange={(e) => set({ selfSave: e.target.checked, saved: false })} />特殊規則：允許女巫自救</label>}
          <span className="bold">使用毒藥{used.poison ? '（已用過）' : saved ? '（今晚已用解藥）' : ''}</span>
          <SeatGrid seats={seats} selected={poison} tone="purple" onPick={(s) => toggle('poison', s)} disabled={(s) => deadWhy(s) || (idle || used.poison || saved ? '—' : '')} />
        </>
      );
    }
    if (name === '預言家') {
      const t = actual(night.check);
      const camp = t && (seatCamps[t] || campOf(roleOf(t), roleCamps));
      const bad = t && seerResult(roleOf(t), camp) === 'wolf';
      const related = t ? (roleInfo(roleOf(t))?.notes || []).filter((n) => n.includes('查驗')) : [];
      return (
        <>
          <p className="small">{who(list)}</p>{idleNote}
          <SeatGrid seats={seats} selected={night.check} tone={bad ? 'red' : 'green'} onPick={(s) => toggle('check', s)} disabled={(s) => deadWhy(s) || (idle ? '—' : '') || (list.includes(s) ? '自己' : '')} />
          {t && <div className="inset center-text stack"><span className="muted small">{night.check} 號的查驗結果（{moved(night.check) && `交換後實際驗到 ${t} 號，`}{roleOf(t)}）</span><span className={`bold ${bad ? 'danger' : 'ok'}`} style={{ fontSize: '1.5rem' }}>{bad ? '狼人' : '好人'}</span>
            {related.length > 0 && <ul className="list muted" style={{ textAlign: 'left' }}>{related.map((n) => <li key={n}>{n}</li>)}</ul>}</div>}
        </>
      );
    }
    if (name === '攝夢人') return (
      <>
        <p className="small">{who(list)}</p>{idleNote}
        {used.lastDreamed && <p className="warn small bold">上一晚夢遊者是 {used.lastDreamed} 號，今晚再選同一人會讓他被夢遊出局。</p>}
        <SeatGrid seats={seats} selected={dream} tone="purple" onPick={(s) => toggle('dream', s)} disabled={(s) => deadWhy(s) || (idle ? '—' : '') || (list.includes(s) ? '自己' : '')} />
        <p className={`small ${!dream && !idle ? 'warn bold' : 'muted'}`}>{dream ? `夢遊者：${dream} 號，免疫今晚的傷害` : idle ? '不用選擇' : '每晚必須選擇一名玩家'}</p>
      </>
    );
    if (name === '魔術師' || name === '狼術師') {
      const pair = swaps[name] || [];
      const gone = used.swapped?.[name] || [];
      const pick = (s) => set({ swaps: { ...swaps, [name]: pair.includes(s) ? pair.filter((x) => x !== s) : pair.length < 2 ? [...pair, s] : pair } });
      return (
        <>
          <p className="small">{who(list)}</p>{idleNote}
          <SeatGrid seats={seats} selected={pair} tone="yellow" onPick={pick} disabled={(s) => deadWhy(s) || (idle ? '—' : '') || (gone.includes(s) ? '換過了' : '')} />
          <p className="muted small">{pair.length === 2 ? `交換 ${pair[0]} 號和 ${pair[1]} 號` : pair.length === 1 ? '還要再選一個號碼，只選一個等於不換' : '目前：不交換'}</p>
          <p className="muted small">後面的步驟照玩家說的號碼選，程式會自動換算死訊和查驗結果。</p>
        </>
      );
    }
    if (step.roles.includes('通靈師') && !name.includes('（')) {
      const t = actual(night.psychic);
      const related = t ? (roleInfo('通靈師')?.notes || []).filter((n) => n.includes(roleOf(t))) : [];
      return (
        <>
          <p className="small">{who(list)}</p>{idleNote}
          <SeatGrid seats={seats} selected={night.psychic} tone="green" onPick={(s) => toggle('psychic', s)} disabled={(s) => deadWhy(s) || (idle ? '—' : '') || (list.includes(s) ? '自己' : '')} />
          {t && <div className="inset center-text stack"><span className="muted small">{night.psychic} 號的真實身分{moved(night.psychic) && `（交換後實際驗到 ${t} 號）`}</span><span className="bold" style={{ fontSize: '1.5rem', color: CAMP[campOf(roleOf(t), roleCamps)].color }}>{roleOf(t)}</span>
            {related.length > 0 && <ul className="list warn" style={{ textAlign: 'left' }}>{related.map((n) => <li key={n}>{n}</li>)}</ul>}</div>}
        </>
      );
    }
    const picks = night.picks?.[name] || [];
    const info = roleInfo(step.roles[0]);
    return (
      <>
        <p className="small">{who(list)}</p>{idleNote}
        {info?.text && <details className="inset"><summary>{step.roles[0]}的技能</summary><RoleText text={info.text} /></details>}
        <span className="muted small">記錄目標（可複選，只給你自己看）：</span>
        <SeatGrid seats={seats} selected={picks} tone="yellow" onPick={(s) => set({ picks: { ...night.picks, [name]: picks.includes(s) ? picks.filter((x) => x !== s) : [...picks, s] } })} disabled={deadWhy} />
        {picks.length > 0 && <p className="small">{who(picks)}</p>}
        <p className="warn small">這個角色造成的出局或保護不會自動計算，請在最後的「結算」調整。</p>
      </>
    );
  };

  const rules = interactions(Object.values(draftRoles));
  const pairs = Object.entries(swaps).filter(([, p]) => p.length === 2);
  const log = [
    ...pairs.map(([k, p]) => `${k}：交換 ${p[0]} 號和 ${p[1]} 號`),
    dream && `攝夢人：攝夢 ${dream} 號`,
    has('守衛') && `守衛：${guard ? `守護 ${guard} 號` : '空守'}`,
    `狼人：${kill ? `擊殺 ${kill} 號` : '空刀'}`,
    has('女巫') && `女巫：${saved ? `解藥救 ${kill} 號` : poison ? `毒 ${poison} 號` : '未用藥'}`,
    has('預言家') && `預言家：${night.check ? `查驗 ${night.check} 號` : '未查驗'}`,
    night.psychic && `通靈師：查驗 ${night.psychic} 號`,
    ...Object.entries(night.picks || {}).filter(([, v]) => v.length).map(([k, v]) => `${k}：${v.join('、')} 號`)
  ].filter(Boolean);
  const guns = casualties.filter((s) => ['獵人', '狼王'].includes(roleOf(s)));

  const summary = (
    <>
      <ul className="list">{log.map((l) => <li key={l}>{l}</li>)}</ul>
      {pairs.length > 0 && <p className="small muted">以上是玩家選的號碼，下面的死訊已經換算。</p>}
      {dreamers.length > 0 && !dream && <p className="warn small bold">攝夢人還沒選夢遊者。</p>}
      {notes.map((n) => <p key={n} className="warn small bold">{n}</p>)}
      <div className="stack">
        <span className="bold">今晚{state.isDualRole ? '受到致命傷害' : '出局'}：<span className={casualties.length ? 'danger' : 'ok'}>{casualties.length ? casualties.map((s) => `${s} 號`).join('、') : '平安夜'}</span></span>
        <span className="muted small">可以直接點座位修改，例如殉情等其他技能造成的結果。</span>
        <SeatGrid seats={seats} selected={casualties} tone="red" onPick={(s) => set({ manual: { ...manual, [s]: !casualties.includes(s) } })} disabled={deadWhy} sub={(s) => (playerDualRoles[s]?.lives === 2 ? `${roleOf(s)}・2 命` : roleOf(s))} />
      </div>
      {guns.map((s) => <p key={s} className="inset small bold">{s} 號{roleOf(s)}：{causes[s] === 'poison' ? '被毒出局，不能開槍' : causes[s] === 'dream' && roleOf(s) === '獵人' ? '被夢遊出局，不能開槍' : '天亮公布死訊後，會提醒你處理開槍'}</p>)}
      {rules.length > 0 && <details className="inset"><summary>本局角色互動判定（{rules.length}）</summary><ul className="list">{rules.map((r) => <li key={r.text}>{r.text}</li>)}</ul></details>}
    </>
  );
  const election = state.enableSheriff && !state.sheriffElectionDone;

  return (
    <Modal title={`第 ${state.dayNumber} 夜`} icon={<MoonStar size={20} />} onClose={onClose}
      footer={<>
        <button type="button" className="btn" disabled={at === 0} onClick={() => go(at - 1)}>上一步</button>
        {at < steps.length
          ? <button type="button" className="btn primary" onClick={() => go(at + 1)}>下一步</button>
          : <button type="button" className="btn primary" onClick={() => onFinish({ casualties, log, causes, dreamed })}>{election ? '天亮，開始警長競選' : '天亮，公布死訊'}</button>}
      </>}>
      <div className="scroll-x" ref={strip}>
        {steps.map((s, i) => <button key={s.name + i} type="button" className={`chip ${i === at ? 'on' : ''}`} onClick={() => go(i)}>{i + 1}. {s.name}</button>)}
        <button type="button" className={`chip ${at === steps.length ? 'on' : ''}`} onClick={() => go(steps.length)}>結算</button>
      </div>
      {step ? (
        <>
          <div className="row between">
            <h2 style={{ fontSize: '1.3rem', color: CAMP[campOf(step.roles[0], roleCamps)].color }}>{step.name}請睜眼</h2>
            {roleInfo(step.roles[0]) && <button type="button" className="btn sm" onClick={() => onRole(step.roles[0])}>查技能</button>}
          </div>
          {renderStep()}
        </>
      ) : summary}
      {!activeHolder('女巫') && at === steps.length && has('女巫') && <span className="muted small">女巫已出局。</span>}
    </Modal>
  );
}
