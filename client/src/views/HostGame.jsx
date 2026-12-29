import { useCallback, useEffect, useRef, useState } from 'react';
import { BookOpen, Compass, Crown, Flame, Heart, History, ListChecks, MoonStar, QrCode, RotateCcw, ScrollText, Sun, Swords, Trophy, Undo2, Vote, Award, Crosshair, Link2, Sparkles } from 'lucide-react';
import { Modal, SeatGrid } from '../components/ui';
import DualWheelModal from '../components/DualWheelModal';
import DayVoteModal from '../components/DayVoteModal';
import SheriffElectionModal from '../components/SheriffElectionModal';
import NightWizardModal from '../components/NightWizardModal';
import WolfExplodeModal from '../components/WolfExplodeModal';
import GunModal from '../components/GunModal';
import KnightDuelModal from '../components/KnightDuelModal';
import LogModal from '../components/LogList';
import SpeechTimer from '../components/SpeechTimer';
import { clock } from '../lib/format';
import { PinCard } from './HostViews';
import { CAMP, CAMP_ORDER, campOf, canonRole, roleInfo } from '../lib/handbook';
import { send } from '../lib/connection';
import { AMBIENCE, playSound, setAmbienceVolume, startAmbience, stopAmbience } from '../lib/sound';
import { load, save } from '../lib/storage';
import { buildReport } from '../lib/report';
import { tailsLeft } from '../lib/night';

// 進行到一半的內容（夜間選擇、計票）：本機先更新讓操作順手，同時存到伺服器
function useScratch(state, creds) {
  const [value, setValue] = useState(state.scratch || {});
  const seq = useRef(state.scratchSeq || 0);
  const dirty = useRef(false);
  const latest = useRef(value);
  const post = useCallback(async (data) => {
    const r = await send('host:scratch', { ...creds, ...data, seq: seq.current });
    dirty.current = !r.ok;
  }, [creds]);
  useEffect(() => {
    if (state.scratchSeq >= seq.current) {
      seq.current = state.scratchSeq;
      latest.current = state.scratch || {};
      setValue(latest.current);
      save('f2f_scratch', latest.current);
    } else if (dirty.current) post({ patch: latest.current, replace: true }); // 斷線時點的內容，接回後補送
  }, [state, post]);
  const patch = useCallback((p) => {
    latest.current = { ...latest.current, ...p };
    seq.current += 1;
    setValue(latest.current);
    save('f2f_scratch', latest.current);
    post({ patch: p });
  }, [post]);
  return [value, patch];
}

// 夜間環境音：從法官的裝置播放，入夜開始、天亮停止
function Ambience({ night }) {
  const [kind, setKind] = useState(() => (AMBIENCE[load('f2f_ambience')] ? load('f2f_ambience') : 'off'));
  const [volume, setVolume] = useState(() => { const v = Number(load('f2f_volume', 50)); return v >= 0 && v <= 100 ? v : 50; });
  const vol = useRef(volume);
  useEffect(() => { if (night) startAmbience(kind, vol.current / 100); else stopAmbience(); return stopAmbience; }, [night, kind]);
  const louder = (v) => { vol.current = v; setVolume(v); save('f2f_volume', v); setAmbienceVolume(v / 100); };
  return (
    <details className="card"><summary className="small">夜間環境音：{AMBIENCE[kind]}</summary>
      <div className="stack" style={{ marginTop: '.6rem' }}>
        <div className="row" style={{ gap: '.35rem' }}>{Object.entries(AMBIENCE).map(([k, l]) => <button key={k} type="button" className={`btn sm grow ${kind === k ? 'on' : ''}`} style={{ padding: '.3rem 0' }} onClick={() => { setKind(k); save('f2f_ambience', k); }}>{l}</button>)}</div>
        {kind !== 'off' && <label className="row small">音量<input type="range" min="5" max="100" value={volume} onChange={(e) => louder(Number(e.target.value))} style={{ flex: 1 }} /></label>}
        <p className="muted small">入夜後由你的裝置播放，用來蓋掉走動聲；天亮自動停止。</p>
      </div>
    </details>
  );
}

function SeatSheet({ seat, state, act, onClose, onRole }) {
  const [name, setName] = useState('');
  const role = state.draftRoles[seat];
  const dual = state.playerDualRoles[seat];
  const alive = state.playerStatus[seat]?.isAlive;
  const who = state.seats[seat];
  const setAlive = async (v) => { if (await act('host:set_alive', { seat, alive: v })) onClose(); };
  const swapPhone = async () => {
    if (await act('host:substitute_player', { seat, nickname: name.trim() })) {
      window.alert(`請接手的人用房號 ${state.roomCode} 和暱稱「${name.trim()}」進房，就會接回 ${seat} 號。`);
      onClose();
    }
  };
  return (
    <Modal title={`${seat} 號 ${who?.nickname || ''}`} onClose={onClose}>
      <div className="row between wrap">
        <span className="bold" style={{ fontSize: '1.3rem', color: CAMP[state.seatCamps[seat] || campOf(role, state.roleCamps)].color }}>{role}</span>
        <button type="button" className="btn sm" onClick={() => onRole(role)}><BookOpen size={14} />查技能</button>
      </div>
      {dual && <p className="small">第一張 <b>{dual.roles[0]}</b>{dual.lives < 2 && '（已出局）'}；第二張 <b>{dual.roles[1]}</b>{dual.lives === 0 && '（已出局）'}；剩 {dual.lives} 條命</p>}
      <div className="row">
        {alive && <button type="button" className="btn solid-danger grow big" onClick={() => setAlive(false)}>{dual?.lives === 2 ? '扣一條命' : '出局'}</button>}
        {(!alive || dual?.lives === 1) && <button type="button" className="btn grow big" onClick={() => setAlive(true)}>{dual ? '還一條命' : '恢復存活'}</button>}
      </div>
      {!state.isSimpleMode && (!alive || dual?.lives === 1) && !state.guns.some((g) => g.seat === seat) && !state.gameResult && state.phase !== 'night' && <button type="button" className="btn" onClick={async () => { if (await act('host:give_gun', { seat })) onClose(); }}><Crosshair size={16} />讓 {seat} 號開槍</button>}
      <details className="inset"><summary>調整陣營</summary>
        <p className="muted small" style={{ margin: '.3rem 0 .6rem' }}>混血兒、野孩子、被感染等情況使用。只影響勝負計算和自爆、決鬥、查驗的判定，不會改變玩家看到的身分。</p>
        <div className="row wrap" style={{ gap: '.4rem' }}>
          <button type="button" className={`chip ${state.seatCamps[seat] ? '' : 'on'}`} onClick={() => act('host:set_camp', { seat, camp: null })}>照原本</button>
          {CAMP_ORDER.filter((c) => c !== 'variable').map((c) => <button key={c} type="button" className={`chip ${state.seatCamps[seat] === c ? 'on' : ''}`} onClick={() => act('host:set_camp', { seat, camp: c })}>{CAMP[c].short}</button>)}
        </div>
      </details>
      <details className="inset"><summary>換手機／頂替</summary>
        {state.enableSubstitute ? (
          <div className="stack" style={{ marginTop: '.5rem' }}>
            <p className="muted small">原本的手機會失效，新手機接手身分和存活狀態。</p>
            <div className="row"><input className="field grow" maxLength={16} placeholder="接手的人的暱稱" value={name} onChange={(e) => setName(e.target.value)} /><button type="button" className="btn primary" disabled={!name.trim()} onClick={swapPhone}>確認</button></div>
          </div>
        ) : <button type="button" className="btn sm" style={{ marginTop: '.5rem' }} onClick={() => act('host:set_options', { enableSubstitute: true })}>開啟這個功能</button>}
      </details>
    </Modal>
  );
}

function EndGame({ state, act, onClose }) {
  const [winner, setWinner] = useState(state.suggestion?.winner || null);
  const [reason, setReason] = useState(state.suggestion?.reason || '');
  const [record, setRecord] = useState(true);
  // 陣營以手冊為準，中途改變過的用法官調整後的結果
  const base = (s) => state.seatCamps[s] || campOf(state.draftRoles[s], state.roleCamps);
  const idol = state.used.idols?.['混血兒'];
  const campAt = (s) => (idol && !state.seatCamps[s] && canonRole(state.draftRoles[s]) === '混血兒' ? base(idol) : base(s)); // 混血兒跟著榜樣
  const camps = () => (state.isDualRole ? {} : Object.fromEntries(Object.keys(state.draftRoles).map((s) => [s, campAt(s)])));
  const open = state.isDualRole ? [] : Object.keys(state.draftRoles).filter((s) => campAt(s) === 'variable');
  // 復盤文字和結果一起送出，存進試算表；玩家之後在自己的手機上也看得到
  const allRoles = Object.fromEntries(Object.keys(state.draftRoles).map((s) => [s, state.playerDualRoles[s] ? state.playerDualRoles[s].roles.join('＋') : state.draftRoles[s]]));
  const finish = async () => { if (await act('host:end_game', { winner, reason, record, camps: camps(), report: buildReport({ ...state, gameResult: { winner, reason, allRoles } }) })) onClose(); };
  return (
    <Modal title="結束對局" icon={<Trophy size={20} className="warn" />} onClose={onClose}
      footer={<button type="button" className="btn primary" disabled={!winner} onClick={finish}>公布結果與全場身分</button>}>
      <p className="small muted">按下後，所有玩家的手機都會看到勝負、全場身分和整局復盤。</p>
      <div className="grid3">{[['good', '好人'], ['wolves', '狼人'], ['third', '第三方']].map(([k, l]) => <button key={k} type="button" className={`tile ${winner === k ? 'on' : ''}`} onClick={() => setWinner(k)}>{l}獲勝</button>)}</div>
      <input className="field" maxLength={60} placeholder="原因（可不填）" value={reason} onChange={(e) => setReason(e.target.value)} />
      {state.recordOn && <label className="check"><input type="checkbox" checked={record} onChange={(e) => setRecord(e.target.checked)} />存進社團試算表（出席、勝負、復盤）</label>}
      {state.recordOn && record && open.length > 0 && <p className="warn small">{open.map((s) => `${s} 號（${state.draftRoles[s]}）`).join('、')}還沒決定跟哪一邊，紀錄不會算輸贏。要算的話，先點座位調整陣營。</p>}
    </Modal>
  );
}

export default function HostGame({ state, creds, act, open, onRole, onQr }) {
  const [scratch, patch] = useScratch(state, creds);
  const [panel, setPanel] = useState(() => (state.phase === 'night' && !state.isSimpleMode ? 'night' : state.stage === 'sheriff' ? 'sheriff' : null));
  const [seat, setSeat] = useState(null);
  const [skipNight, setSkipNight] = useState(null); // 自爆後選了「先不要」
  const [wheel, setWheel] = useState({ open: false, mode: 'all', seats: null });

  // 日夜切換時自動開啟對應的面板
  const phaseKey = `${state.phase}-${state.stage}-${state.dayNumber}`;
  const seen = useRef(phaseKey);
  useEffect(() => {
    if (seen.current === phaseKey) return;
    seen.current = phaseKey;
    if (state.stage === 'sheriff') setPanel('sheriff');
    else if (state.phase === 'night' && !state.isSimpleMode) setPanel('night');
    else setPanel(null);
  }, [phaseKey, state.stage, state.phase, state.isSimpleMode]);

  const simple = state.isSimpleMode;
  const night = state.phase === 'night';
  const seats = Object.keys(state.seats).map(Number);
  const alive = seats.filter((s) => state.playerStatus[s]?.isAlive);
  const roleOf = (s) => state.draftRoles[s];
  const both = state.isDualRole && state.dualMode === 'both';
  const dualCards = (s) => { const d = state.playerDualRoles[s]; return d ? d.roles.slice(d.activeIndex) : [roleOf(s)]; };
  const holds = (s, role) => (both ? dualCards(s) : [roleOf(s)]).some((r) => canonRole(r) === role);
  const campAt = (s) => state.seatCamps[s] || campOf(roleOf(s), state.roleCamps);
  const isWolf = (s) => campAt(s) === 'wolf' || (both && !state.seatCamps[s] && dualCards(s).some((r) => campOf(r, state.roleCamps) === 'wolf'));
  const c = state.counts;
  const unsettled = [...new Set(alive.filter((s) => ['variable', 'third'].includes(campAt(s))).map(roleOf))];
  const knight = alive.some((s) => holds(s, '騎士'));
  const close = () => setPanel(null);
  const openWheel = (mode, list = null) => setWheel({ open: true, mode, seats: list });
  const saveVote = (record) => act('host:save_vote', { record });
  const gun = !simple && !night && !state.gameResult ? state.guns[0] : null;
  const undo = () => { if (window.confirm(`復原「${state.undoLabel}」？會回到按下之前的狀態。`)) act('host:undo'); };
  const u = state.used;
  // 九尾妖狐：白天出局的人也會讓尾巴變少
  const nine = alive.find((s) => holds(s, '九尾妖狐'));
  const tails = nine ? tailsLeft(seats.filter((s) => s !== nine && !alive.includes(s)).map(campAt)) : null;
  const today = night || simple || state.gameResult || !state.dayNumber || state.stage === 'sheriff' ? [] : [
    u.bear && (u.bear === 'roar' ? '熊咆哮了' : '熊沒有咆哮'),
    u.silenced && alive.includes(u.silenced) && `${u.silenced} 號被禁言，今天不能出聲`,
    u.cursed && alive.includes(u.cursed) && `${u.cursed} 號被烏鴉詛咒，放逐投票會自動多 1 票，投票結束才公布`,
    u.charmed && alive.includes(u.charmed) && alive.some((s) => holds(s, '狼美人')) && `${u.charmed} 號被狼美人魅惑，狼美人出局時會提醒你處理殉情`,
    u.bound?.every((s) => alive.includes(s)) && `${u.bound.join('、')} 號被尋香魅影綁定，一方出局時會提醒你處理`,
    nine && (tails ? `九尾妖狐 ${nine} 號剩 ${tails} 條尾巴` : `九尾妖狐 ${nine} 號的尾巴用完了，應該出局。請點座位改成出局`)
  ].filter(Boolean);
  const blown = !simple && !night && !state.gameResult && state.dayNumber > 0 && u.exploded?.day === state.dayNumber;
  const blownKey = `${u.exploded?.day}-${u.exploded?.seat}`;
  const toNight = () => { const wait = state.guns.find((g) => g.can !== false); if (window.confirm(`${wait ? `${wait.seat} 號的${{ charm: '殉情', bind: '跟隨出局', heir: '身分變化' }[wait.kind] || '開槍'}還沒處理。` : ''}進入黑夜？玩家手機會變成全黑。`)) act('host:start_night'); };
  // 畫面底部的下一步：依目前進度決定主要按鈕，另一顆是次要的選擇
  const voted = Boolean(u.exiled?.day === state.dayNumber || blown || state.voteHistory.some((v) => v.type === 'exile' && v.title.startsWith(`第 ${state.dayNumber} 天`)));
  const go = (label, onClick) => ({ label, onClick });
  const nightStep = go('進入黑夜', toNight);
  const voteStep = go('放逐投票', () => setPanel('vote'));
  const steps = simple ? [] : state.gameResult ? [go('查看結果', () => open('result'))]
    : night ? [go('繼續夜間流程', () => setPanel('night'))]
      : state.stage === 'sheriff' ? [go('繼續警長競選', () => setPanel('sheriff'))]
        : gun ? [go(`處理 ${gun.seat} 號${{ charm: '的殉情', bind: '的綁定', heir: '的繼承' }[gun.kind] || '開槍'}`, () => window.scrollTo({ top: 0, behavior: 'smooth' }))]
          : state.suggestion ? [go('結束對局', () => setPanel('end')), nightStep]
            : state.ballot ? [go('開票', () => setPanel('vote'))]
              : !state.dayNumber ? [nightStep]
                : voted ? [nightStep, voteStep] : [voteStep, nightStep];
  const spoken = Object.entries(state.speech || {}).filter(([, v]) => v > 0);
  const speakerIndex = state.speechQueue.indexOf(state.currentSpeaker);

  const Tool = (key, icon, label, onClick, disabled) => <button key={key} type="button" className="btn grow" style={{ flexDirection: 'column', gap: '.15rem', fontSize: '.82rem', padding: '.4rem 0', minWidth: 0 }} disabled={disabled} onClick={onClick}>{icon}{label}</button>;

  return (
    <div className="page">
      <div className="card row between wrap" style={{ padding: '.6rem .9rem' }}>
        <span className="row bold small" style={{ gap: '.8rem' }}>
          <span className="danger">狼人 {c.wolves}</span><span className="god">神職 {c.gods}</span><span>平民 {c.villagers}</span>{c.others > 0 && <span className="warn">其他 {c.others}</span>}
          {state.isDualRole && <span className="muted">（剩餘身分牌）</span>}
        </span>
        <button type="button" className="btn sm" onClick={() => act('host:set_options', { isSimpleMode: !simple })}>{simple ? '極簡模式' : '智慧向導'}</button>
      </div>

      {state.gameResult ? <button type="button" className="btn warn big" onClick={() => open('result')}><Trophy size={18} />查看結果</button>
        : state.suggestion && !night && (
          <div className="card stack" style={{ borderColor: 'var(--warn)', borderWidth: 2 }}>
            <span className="bold warn">可能已經分出勝負：{state.suggestion.reason}</span>
            {[...state.suggestion.notes, unsettled.length && `${unsettled.join('、')}還在場，請依版型的獲勝條件判斷。`].filter(Boolean).map((n) => <span key={n} className="small">{n}</span>)}
            <span className="muted small">玩家還看不到，由你確認後才公布。</span>
            <div className="row"><button type="button" className="btn grow" onClick={() => act('host:dismiss_suggestion')}>還沒，繼續</button><button type="button" className="btn primary grow" onClick={() => setPanel('end')}>結束對局</button></div>
          </div>
        )}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(50px, 1fr))', gap: '.35rem' }}>
        {Tool('wheel', <Compass size={18} className="accent" />, '轉盤', () => openWheel('all'))}
        {!simple && [
          Tool('vote', <Vote size={18} className="accent" />, '投票', () => setPanel('vote'), night),
          Tool('hist', <History size={18} />, '票型', () => open('history')),
          Tool('log', <ScrollText size={18} />, '事件', () => setPanel('log')),
          Tool('boom', <Flame size={18} className="danger" />, '自爆', () => setPanel('explode'), night),
          state.boardConfig.includes('騎士') && Tool('duel', <Swords size={18} className="god" />, '決鬥', () => setPanel('duel'), night || !knight)
        ]}
        {Tool('board', <ListChecks size={18} />, '版型', () => open('board'))}
      </div>

      {gun && (
        <div className="card stack" style={{ borderColor: 'var(--danger)', borderWidth: 2 }}>
          <span className="row bold">{gun.kind === 'charm' ? <Heart size={18} className="danger" /> : gun.kind === 'bind' ? <Link2 size={18} className="danger" /> : gun.kind === 'heir' ? <Sparkles size={18} className="accent" /> : <Crosshair size={18} className="danger" />}{gun.seat} 號（{gun.role}）出局</span>
          <span className={`small bold ${gun.can === false ? 'danger' : gun.can ? 'ok' : 'warn'}`}>{gun.why}</span>
          {gun.kind === 'heir' && !gun.turn && <p className="muted small">按下後，{gun.target} 號的手機會改顯示「{gun.role}」。請在夜晚告訴他。</p>}
          {gun.kind === 'bind' || gun.kind === 'heir' ? <div className="row"><button type="button" className="btn grow" onClick={() => act('host:shoot', { seat: gun.seat, kind: gun.kind, targets: [] })}>{gun.kind === 'bind' ? '不跟隨' : '不處理'}</button><button type="button" className={`btn grow ${gun.kind === 'bind' ? 'solid-danger' : 'primary'}`} onClick={() => act('host:shoot', { seat: gun.seat, kind: gun.kind, targets: [gun.target] })}>{gun.target} 號{gun.kind === 'bind' ? '跟隨出局' : gun.turn ? '變成狼人' : '繼承身分'}</button></div>
            : gun.kind === 'charm' ? <div className="row"><button type="button" className={`btn grow ${gun.can ? '' : 'primary'}`} onClick={() => act('host:shoot', { seat: gun.seat, kind: 'charm', targets: [] })}>不殉情</button><button type="button" className={`btn grow ${gun.can ? 'solid-danger' : ''}`} onClick={() => act('host:shoot', { seat: gun.seat, kind: 'charm', targets: [gun.target] })}>{gun.target} 號殉情出局</button></div> : gun.can === false
            ? <div className="row"><button type="button" className="btn grow" onClick={() => setPanel('gun')}>仍要開槍</button><button type="button" className="btn primary grow" onClick={() => act('host:shoot', { seat: gun.seat, targets: [] })}>知道了</button></div>
            : <div className="row"><button type="button" className="btn grow" onClick={() => act('host:shoot', { seat: gun.seat, targets: [] })}>不開槍</button><button type="button" className="btn solid-danger grow" onClick={() => setPanel('gun')}>選擇帶走誰</button></div>}
        </div>
      )}

      {blown && !gun && !state.suggestion && skipNight !== blownKey && (
        <div className="card stack" style={{ borderColor: 'var(--danger)', borderWidth: 2 }}>
          <span className="row bold"><Flame size={18} className="danger" />{u.exploded.seat} 號自爆，白天結束</span>
          {state.stage === 'sheriff' ? <><span className="small">昨晚的死訊還沒公布。請先結束警長競選，再進入黑夜。</span><button type="button" className="btn primary" onClick={() => setPanel('sheriff')}>回到競選</button></>
            : <div className="row"><button type="button" className="btn grow" onClick={() => setSkipNight(blownKey)}>先不要</button><button type="button" className="btn primary grow" onClick={() => act('host:start_night')}><MoonStar size={16} />進入黑夜</button></div>}
        </div>
      )}

      {state.undoLabel && <button type="button" className="btn sm" style={{ alignSelf: 'flex-start' }} onClick={undo}><Undo2 size={15} />復原：{state.undoLabel}</button>}

      {state.ballot && <button type="button" className="btn on" onClick={() => setPanel(state.ballot.type === 'sheriff' ? 'sheriff' : 'vote')}>手機投票中：已投 {state.ballot.sent.length}／{state.ballot.voters.length}，點這裡開票</button>}

      {today.length > 0 && <div className="card stack" style={{ gap: '.3rem' }}><span className="bold small">今天要記得（只有你看得到）</span><ul className="list small">{today.map((t) => <li key={t}>{t}</li>)}</ul></div>}

      <SpeechTimer timer={state.timer} act={act} />

      {!simple && (
        <div className="card stack">
          <div className="row between wrap">
            <label className="check small"><input type="checkbox" checked={state.enableSpeechQueue} onChange={(e) => act('host:set_speech_queue', { enabled: e.target.checked })} />發言順序</label>
            {state.enableSpeechQueue && <span className="row"><button type="button" className="btn sm" disabled={speakerIndex === 0} onClick={() => act('host:move_speaker', { step: -1 })}>上一位</button><button type="button" className="btn sm primary" disabled={!state.currentSpeaker} onClick={() => act('host:move_speaker', { step: 1 })}>下一位</button></span>}
          </div>
          {state.enableSpeechQueue && <div className="scroll-x">{state.speechQueue.map((s, i) => <span key={s} className={`chip ${s === state.currentSpeaker ? 'on' : ''}`} style={{ opacity: !state.currentSpeaker || i < speakerIndex || !state.playerStatus[s]?.isAlive ? 0.45 : 1 }}>{s}</span>)}{!state.currentSpeaker && <span className="muted small">發言完畢</span>}</div>}
          {spoken.length > 0 && <details className="small"><summary>每人發言總時間</summary><p className="small" style={{ marginTop: '.4rem' }}>{spoken.map(([s, v]) => `${s} 號 ${clock(v)}`).join('、')}</p><p className="muted small">開啟發言順序並使用計時器時才會計算。</p></details>}
        </div>
      )}

      {!simple && (
        <div className="card stack">
          <div className="row between wrap">
            <span className="row bold">{night ? <MoonStar size={18} /> : <Sun size={18} className="warn" />}{night ? `第 ${state.dayNumber} 夜` : state.stage === 'sheriff' ? '警長競選中' : state.dayNumber ? `第 ${state.dayNumber} 天` : '看牌時間'}</span>
            {night ? <span className="row"><button type="button" className="btn sm" onClick={() => { if (window.confirm('取消入夜？今晚選擇的內容會清空。')) act('host:cancel_night'); }}>取消入夜</button><button type="button" className="btn sm primary" onClick={() => setPanel('night')}>夜間流程</button></span>
              : state.stage === 'sheriff' ? <button type="button" className="btn sm primary" onClick={() => setPanel('sheriff')}><Award size={15} />回到競選</button>
                : <button type="button" className="btn sm" disabled={Boolean(state.gameResult)} onClick={toNight}><MoonStar size={16} />進入黑夜</button>}
          </div>
          {state.enableSheriff && !night && state.stage !== 'sheriff' && <div className="row between wrap"><span className="row small"><Crown size={16} className="warn" />警長：{state.sheriffSeat ? `${state.sheriffSeat} 號` : '無'}</span><button type="button" className="btn sm" onClick={() => setPanel('badge')}>移交／撕毀</button></div>}
        </div>
      )}

      <div className="row between small muted"><span>點座位可改存活、查技能</span><span>存活 {alive.length}／{state.totalSeats}</span></div>
      <div className="grid3">
        {seats.map((s) => {
          const who = state.seats[s];
          const dual = state.playerDualRoles[s];
          const up = state.playerStatus[s]?.isAlive;
          return (
            <button key={s} type="button" className={`tile ${up ? '' : 'out'}`} style={{ background: 'var(--bg-card)', minHeight: 84 }} onClick={() => setSeat(s)}>
              <span className="sub row" style={{ gap: '.3rem', maxWidth: '100%' }}>{who && <i className={`dot ${who.online ? '' : 'off'}`} title={who.online ? '連線中' : '離線'} />}<span className="ellipsis">{s} 號 {who?.nickname || ''}</span>{s === state.sheriffSeat && <Crown size={12} className="warn" />}</span>
              {dual ? dual.roles.map((r, i) => <span key={i} style={{ color: CAMP[campOf(r, state.roleCamps)].color, textDecoration: i < 2 - dual.lives ? 'line-through' : 'none', fontWeight: both || i === dual.activeIndex ? 700 : 400, fontSize: '.92rem' }}>{r}</span>)
                : <span style={{ color: CAMP[campAt(s)].color, fontSize: '1.05rem' }}>{roleOf(s)}</span>}
              <span className={`sub bold ${up ? 'ok' : 'danger'}`} style={{ color: up ? 'var(--ok)' : 'var(--danger)' }}>{up ? (dual ? `${dual.lives} 條命${dual.locked ? '' : '・排序中'}` : state.revealed?.[s] ? '已翻牌' : '存活') : '出局'}{state.seatCamps[s] && `・${CAMP[state.seatCamps[s]].short}`}</span>
            </button>
          );
        })}
      </div>
      <p className="muted small">實心綠點＝連線中，紅圈＝離線。玩家鎖定螢幕也會顯示離線，重新打開就會自動接回。</p>

      {state.undrawnRoles.length > 0 && <div className="inset small">沒發出的底牌：<b>{state.undrawnRoles.join('、')}</b></div>}
      {!simple && <Ambience night={night} />}
      <PinCard pin={state.hostPin} />
      <div className="row wrap">
        <button type="button" className="btn grow" onClick={onQr}><QrCode size={16} />房號</button>
        {!state.gameResult && <button type="button" className="btn grow" style={{ padding: '.55rem .4rem', whiteSpace: 'nowrap' }} onClick={() => setPanel('end')}><Trophy size={16} />結束對局</button>}
        <button type="button" className="btn danger grow" onClick={() => { if (window.confirm('回到大廳？這局的紀錄會清空。')) act('host:reset_to_lobby'); }}><RotateCcw size={16} />回大廳</button>
      </div>

      {steps.length > 0 && <div className="nextbar">{[...steps].reverse().map((x) => <button key={x.label} type="button" className={`btn ${x === steps[0] ? 'primary' : ''}`} onClick={x.onClick}>{x.label}</button>)}</div>}

      {panel === 'night' && night && <NightWizardModal state={state} night={scratch.night || {}} onChange={(n) => patch({ night: n })} onClose={close} onRole={onRole} onFinish={(result) => act('host:finish_night', result)} />}
      {panel === 'sheriff' && state.stage === 'sheriff' && <SheriffElectionModal ballot={state.ballot} act={act} alive={alive} revealed={state.revealed || {}} value={scratch.sheriff} onChange={(v) => patch({ sheriff: v })} onClose={close} onSave={saveVote} onWheel={(l) => openWheel('sheriff', l)} onFinish={(s) => act('host:finish_election', { sheriffSeat: s })} />}
      {panel === 'vote' && <DayVoteModal ballot={state.ballot} act={act} alive={alive} cursed={u.cursed} revealed={state.revealed || {}} isIdiot={(s) => holds(s, '白痴')} onReveal={(s) => act('host:reveal_idiot', { seat: s })} sheriffSeat={state.sheriffSeat} isDualRole={state.isDualRole} value={scratch.day} onChange={(v) => patch({ day: v })} onClose={close} onSave={saveVote} onExile={(s) => act('host:set_alive', { seat: s, alive: false, reason: 'exile' })} onWheel={(l) => openWheel('tied', l)} />}
      {panel === 'explode' && <WolfExplodeModal alive={alive} roleOf={roleOf} isWolf={(s) => campAt(s) === 'wolf'} isDualRole={state.isDualRole} onClose={close} onExplode={(s, force) => act('host:wolf_explode', { seat: s, force })} />}
      {panel === 'duel' && <KnightDuelModal alive={alive} roleOf={(s) => (both ? dualCards(s).join('＋') : roleOf(s))} isKnight={(s) => holds(s, '騎士')} isWolf={isWolf} onClose={close} onDuel={(k, t) => act('host:knight_duel', { knight: k, target: t })} />}
      {panel === 'gun' && gun && !gun.kind && <GunModal key={gun.seat} gun={gun} alive={alive} onClose={close} onShoot={(targets) => act('host:shoot', { seat: gun.seat, targets })} />}
      {panel === 'log' && <LogModal log={state.log} onClose={close} />}
      {panel === 'end' && <EndGame state={state} act={act} onClose={close} />}
      {panel === 'badge' && (
        <Modal title="警徽" icon={<Crown size={20} className="warn" />} onClose={close} footer={<button type="button" className="btn danger" onClick={async () => { if (await act('host:update_sheriff', { seat: null })) close(); }}>撕毀警徽</button>}>
          <SeatGrid seats={alive} selected={state.sheriffSeat} tone="yellow" onPick={async (s) => { if (await act('host:update_sheriff', { seat: s })) close(); }} />
        </Modal>
      )}
      {seat && <SeatSheet seat={seat} state={state} act={act} onClose={() => setSeat(null)} onRole={(r) => onRole(roleInfo(r) ? r : null)} />}
      <DualWheelModal isOpen={wheel.open} onClose={() => setWheel((w) => ({ ...w, open: false }))} wheelNumberMode={wheel.mode} setWheelNumberMode={(mode) => setWheel((w) => ({ ...w, mode }))} customWheelSeats={wheel.seats} aliveSeats={alive} allSeats={seats} playSound={playSound}
        onApplySpeechQueue={simple ? null : (start, direction) => act('host:set_speech_queue', { start, direction, enabled: true })} />
    </div>
  );
}
