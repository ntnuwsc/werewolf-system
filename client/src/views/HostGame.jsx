import { useCallback, useEffect, useRef, useState } from 'react';
import { BookOpen, Compass, Crown, Flame, History, ListChecks, MoonStar, Pause, Play, QrCode, RotateCcw, Sun, Swords, Timer, Trophy, Undo2, Vote, Award, Crosshair } from 'lucide-react';
import { Modal, SeatGrid } from '../components/ui';
import DualWheelModal from '../components/DualWheelModal';
import DayVoteModal from '../components/DayVoteModal';
import SheriffElectionModal from '../components/SheriffElectionModal';
import NightWizardModal from '../components/NightWizardModal';
import WolfExplodeModal from '../components/WolfExplodeModal';
import GunModal from '../components/GunModal';
import KnightDuelModal from '../components/KnightDuelModal';
import { PinCard } from './HostViews';
import { CAMP, CAMP_ORDER, campOf, roleInfo } from '../lib/handbook';
import { send } from '../lib/connection';
import { playSound } from '../lib/sound';
import { save } from '../lib/storage';
import { useCountdown } from '../lib/useCountdown';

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

const PRESETS = [30, 60, 90, 120, 150];
function SpeechTimer({ timer, act }) {
  const { length, running } = timer;
  const left = useCountdown(timer, (s) => {
    if (s === 30) playSound(320, 'sine', 0.2);
    if (s <= 5 && s > 0) playSound(650, 'triangle', 0.08);
    if (s === 0) playSound(880, 'sawtooth', 0.45);
  });
  const active = running && left > 0;
  const go = (action, seconds) => act('host:timer', { action, seconds });
  const choose = (sec) => { save('f2f_timer', sec); go('set', sec); };
  const custom = () => { const n = Number(window.prompt('設定秒數（5–600）', length)); if (n >= 5 && n <= 600) choose(Math.round(n)); };
  return (
    <div className="card stack">
      <div className="row between">
        <span className="row bold"><Timer size={20} className="accent" /><span style={{ fontSize: '1.9rem', fontVariantNumeric: 'tabular-nums' }} className={left <= 5 ? 'danger' : ''}>{left}</span><span className="muted small">秒</span></span>
        <span className="row">
          <button type="button" className={`btn ${active ? 'warn' : 'primary'}`} onClick={() => go(active ? 'pause' : 'start')}>{active ? <Pause size={16} /> : <Play size={16} />}{active ? '暫停' : '開始'}</button>
          <button type="button" className="btn" onClick={() => go('reset')}>重置</button>
        </span>
      </div>
      <div className="row" style={{ gap: '.35rem' }}>
        {PRESETS.map((s) => <button key={s} type="button" className={`btn sm grow ${length === s ? 'on' : ''}`} style={{ padding: '.3rem 0' }} onClick={() => choose(s)}>{s}</button>)}
        <button type="button" className={`btn sm grow ${PRESETS.includes(length) ? '' : 'on'}`} style={{ padding: '.3rem 0' }} onClick={custom}>{PRESETS.includes(length) ? '自訂' : length}</button>
      </div>
    </div>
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
  const camps = () => (state.isDualRole ? {} : Object.fromEntries(Object.entries(state.draftRoles).map(([s, r]) => [s, state.seatCamps[s] || campOf(r, state.roleCamps)])));
  return (
    <Modal title="結束對局" icon={<Trophy size={20} className="warn" />} onClose={onClose}
      footer={<button type="button" className="btn primary" disabled={!winner} onClick={async () => { if (await act('host:end_game', { winner, reason, record, camps: camps() })) onClose(); }}>公布結果與全場身分</button>}>
      <p className="small muted">按下後，所有玩家的手機都會看到勝負和全場身分。</p>
      <div className="grid3">{[['good', '好人'], ['wolves', '狼人'], ['third', '第三方']].map(([k, l]) => <button key={k} type="button" className={`tile ${winner === k ? 'on' : ''}`} onClick={() => setWinner(k)}>{l}獲勝</button>)}</div>
      <input className="field" maxLength={60} placeholder="原因（可不填）" value={reason} onChange={(e) => setReason(e.target.value)} />
      {state.recordOn && <label className="check"><input type="checkbox" checked={record} onChange={(e) => setRecord(e.target.checked)} />存到社團試算表</label>}
    </Modal>
  );
}

export default function HostGame({ state, creds, act, open, onRole, onQr }) {
  const [scratch, patch] = useScratch(state, creds);
  const [panel, setPanel] = useState(() => (state.phase === 'night' && !state.isSimpleMode ? 'night' : state.stage === 'sheriff' ? 'sheriff' : null));
  const [seat, setSeat] = useState(null);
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
  const dualCards = (s) => { const d = state.playerDualRoles[s]; return d ? d.roles.slice(d.activeIndex) : [roleOf(s)]; };
  const campAt = (s) => state.seatCamps[s] || campOf(roleOf(s), state.roleCamps);
  const isWolf = (s) => campAt(s) === 'wolf';
  const holdsWolf = (s) => isWolf(s) || dualCards(s).some((r) => campOf(r, state.roleCamps) === 'wolf');
  const c = state.counts;
  const unsettled = [...new Set(alive.filter((s) => ['variable', 'third'].includes(campAt(s))).map(roleOf))];
  const knight = alive.some((s) => roleOf(s) === '騎士');
  const close = () => setPanel(null);
  const openWheel = (mode, list = null) => setWheel({ open: true, mode, seats: list });
  const saveVote = (record) => act('host:save_vote', { record });
  const gun = !simple && !night && !state.gameResult ? state.guns[0] : null;
  const undo = () => { if (window.confirm(`復原「${state.undoLabel}」？會回到按下之前的狀態。`)) act('host:undo'); };
  const speakerIndex = state.speechQueue.indexOf(state.currentSpeaker);

  const Tool = (key, icon, label, onClick, disabled) => <button key={key} type="button" className="btn grow" style={{ flexDirection: 'column', gap: '.15rem', fontSize: '.82rem', padding: '.4rem .2rem', minWidth: 62 }} disabled={disabled} onClick={onClick}>{icon}{label}</button>;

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

      <div className="row wrap" style={{ gap: '.4rem' }}>
        {Tool('wheel', <Compass size={18} className="accent" />, '轉盤', () => openWheel('all'))}
        {!simple && [
          Tool('vote', <Vote size={18} className="accent" />, '投票', () => setPanel('vote'), night),
          Tool('hist', <History size={18} />, '紀錄', () => open('history')),
          Tool('boom', <Flame size={18} className="danger" />, '自爆', () => setPanel('explode'), night),
          state.boardConfig.includes('騎士') && Tool('duel', <Swords size={18} className="god" />, '決鬥', () => setPanel('duel'), night || !knight)
        ]}
        {Tool('board', <ListChecks size={18} />, '版型', () => open('board'))}
      </div>

      {gun && (
        <div className="card stack" style={{ borderColor: 'var(--danger)', borderWidth: 2 }}>
          <span className="row bold"><Crosshair size={18} className="danger" />{gun.seat} 號（{gun.role}）出局</span>
          <span className={`small bold ${gun.can === false ? 'danger' : gun.can ? 'ok' : 'warn'}`}>{gun.why}</span>
          {gun.can === false
            ? <div className="row"><button type="button" className="btn grow" onClick={() => setPanel('gun')}>仍要開槍</button><button type="button" className="btn primary grow" onClick={() => act('host:shoot', { seat: gun.seat, targets: [] })}>知道了</button></div>
            : <div className="row"><button type="button" className="btn grow" onClick={() => act('host:shoot', { seat: gun.seat, targets: [] })}>不開槍</button><button type="button" className="btn solid-danger grow" onClick={() => setPanel('gun')}>選擇帶走誰</button></div>}
        </div>
      )}

      {state.undoLabel && <button type="button" className="btn sm" style={{ alignSelf: 'flex-start' }} onClick={undo}><Undo2 size={15} />復原：{state.undoLabel}</button>}

      {state.ballot && <button type="button" className="btn on" onClick={() => setPanel(state.ballot.type === 'sheriff' ? 'sheriff' : 'vote')}>手機投票中：已投 {state.ballot.sent.length}／{state.ballot.voters.length}，點這裡開票</button>}

      <SpeechTimer timer={state.timer} act={act} />

      {!simple && (
        <div className="card stack">
          <div className="row between wrap">
            <label className="check small"><input type="checkbox" checked={state.enableSpeechQueue} onChange={(e) => act('host:set_speech_queue', { enabled: e.target.checked })} />發言順序</label>
            {state.enableSpeechQueue && <span className="row"><button type="button" className="btn sm" disabled={speakerIndex === 0} onClick={() => act('host:move_speaker', { step: -1 })}>上一位</button><button type="button" className="btn sm primary" disabled={!state.currentSpeaker} onClick={() => act('host:move_speaker', { step: 1 })}>下一位</button></span>}
          </div>
          {state.enableSpeechQueue && <div className="scroll-x">{state.speechQueue.map((s, i) => <span key={s} className={`chip ${s === state.currentSpeaker ? 'on' : ''}`} style={{ opacity: !state.currentSpeaker || i < speakerIndex || !state.playerStatus[s]?.isAlive ? 0.45 : 1 }}>{s}</span>)}{!state.currentSpeaker && <span className="muted small">發言完畢</span>}</div>}
        </div>
      )}

      {!simple && (
        <div className="card stack">
          <div className="row between wrap">
            <span className="row bold">{night ? <MoonStar size={18} /> : <Sun size={18} className="warn" />}{night ? `第 ${state.dayNumber} 夜` : state.stage === 'sheriff' ? '警長競選中' : state.dayNumber ? `第 ${state.dayNumber} 天` : '看牌時間'}</span>
            {night ? <span className="row"><button type="button" className="btn sm" onClick={() => { if (window.confirm('取消入夜？今晚選擇的內容會清空。')) act('host:cancel_night'); }}>取消入夜</button><button type="button" className="btn sm primary" onClick={() => setPanel('night')}>夜間流程</button></span>
              : state.stage === 'sheriff' ? <button type="button" className="btn sm primary" onClick={() => setPanel('sheriff')}><Award size={15} />回到競選</button>
                : <button type="button" className="btn primary" disabled={Boolean(state.gameResult)} onClick={() => { if (window.confirm(`${gun && gun.can !== false ? `${gun.seat} 號的開槍還沒處理。` : ''}進入黑夜？玩家手機會變成全黑。`)) act('host:start_night'); }}><MoonStar size={16} />進入黑夜</button>}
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
              {dual ? dual.roles.map((r, i) => <span key={i} style={{ color: CAMP[campOf(r, state.roleCamps)].color, textDecoration: i < 2 - dual.lives ? 'line-through' : 'none', fontWeight: i === dual.activeIndex ? 700 : 400, fontSize: '.92rem' }}>{r}</span>)
                : <span style={{ color: CAMP[campAt(s)].color, fontSize: '1.05rem' }}>{roleOf(s)}</span>}
              <span className={`sub bold ${up ? 'ok' : 'danger'}`} style={{ color: up ? 'var(--ok)' : 'var(--danger)' }}>{up ? (dual ? `${dual.lives} 條命${dual.locked ? '' : '・排序中'}` : '存活') : '出局'}{state.seatCamps[s] && `・${CAMP[state.seatCamps[s]].short}`}</span>
            </button>
          );
        })}
      </div>
      <p className="muted small">實心綠點＝連線中，紅圈＝離線。玩家鎖定螢幕也會顯示離線，重新打開就會自動接回。</p>

      {state.undrawnRoles.length > 0 && <div className="inset small">沒發出的底牌：<b>{state.undrawnRoles.join('、')}</b></div>}
      <PinCard pin={state.hostPin} />
      <div className="row wrap">
        <button type="button" className="btn grow" onClick={onQr}><QrCode size={16} />房號</button>
        {!state.gameResult && <button type="button" className="btn grow" style={{ padding: '.55rem .4rem', whiteSpace: 'nowrap' }} onClick={() => setPanel('end')}><Trophy size={16} />結束對局</button>}
        <button type="button" className="btn danger grow" onClick={() => { if (window.confirm('回到大廳？這局的紀錄會清空。')) act('host:reset_to_lobby'); }}><RotateCcw size={16} />回大廳</button>
      </div>

      {panel === 'night' && night && <NightWizardModal state={state} night={scratch.night || {}} onChange={(n) => patch({ night: n })} onClose={close} onRole={onRole} onFinish={(result) => act('host:finish_night', result)} />}
      {panel === 'sheriff' && state.stage === 'sheriff' && <SheriffElectionModal ballot={state.ballot} act={act} alive={alive} value={scratch.sheriff} onChange={(v) => patch({ sheriff: v })} onClose={close} onSave={saveVote} onWheel={(l) => openWheel('sheriff', l)} onFinish={(s) => act('host:finish_election', { sheriffSeat: s })} />}
      {panel === 'vote' && <DayVoteModal ballot={state.ballot} act={act} alive={alive} sheriffSeat={state.sheriffSeat} isDualRole={state.isDualRole} value={scratch.day} onChange={(v) => patch({ day: v })} onClose={close} onSave={saveVote} onExile={(s) => act('host:set_alive', { seat: s, alive: false, reason: 'exile' })} onWheel={(l) => openWheel('tied', l)} />}
      {panel === 'explode' && <WolfExplodeModal alive={alive} roleOf={(s) => dualCards(s).find((r) => campOf(r, state.roleCamps) === 'wolf') || roleOf(s)} isWolf={holdsWolf} onClose={close} onExplode={(s, force) => act('host:wolf_explode', { seat: s, force })} />}
      {panel === 'duel' && <KnightDuelModal alive={alive} roleOf={roleOf} isWolf={isWolf} onClose={close} onDuel={(k, t) => act('host:knight_duel', { knight: k, target: t })} />}
      {panel === 'gun' && gun && <GunModal key={gun.seat} gun={gun} alive={alive} onClose={close} onShoot={(targets) => act('host:shoot', { seat: gun.seat, targets })} />}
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
