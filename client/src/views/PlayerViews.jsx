import { useEffect, useState } from 'react';
import { ArrowLeft, BookOpen, Camera, Crown, Ghost, History, ListChecks, MoonStar, NotebookPen, Shuffle, Skull, Trophy } from 'lucide-react';
import { CAMP, campOf } from '../lib/handbook';
import { send } from '../lib/connection';
import { useCountdown } from '../lib/useCountdown';
import { alertMe } from '../lib/sound';
import { VoteRecord } from '../components/VoteHistoryModal';
import { useMember } from '../lib/member';
import { LogList } from '../components/LogList';

export function PlayerLogin({ invite, busy, onJoin, onBack, onScan }) {
  const [code, setCode] = useState(invite?.roomCode || '');
  const member = useMember();
  const [name, setName] = useState(member?.name || '');
  const [pwd, setPwd] = useState(invite?.password || '');
  const digits = (v) => v.replace(/\D/g, '');
  // 登入的社員打一個字，就列出名冊中符合的名字，讓每次的名字一致
  const [names, setNames] = useState([]);
  const q = name.trim();
  useEffect(() => {
    if (!q || code.length !== 6 || !member?.token) return undefined;
    const t = setTimeout(async () => { const r = await send('player:suggest', { roomCode: code, q, member: member.token }); if (r.ok) setNames(r.names || []); }, 250);
    return () => clearTimeout(t);
  }, [q, code, member?.token]);
  const hints = q && member ? names.filter((n) => n !== q && n.includes(q)) : [];
  return (
    <form className="page narrow center" onSubmit={(e) => { e.preventDefault(); onJoin({ roomCode: code, nickname: name.trim(), password: pwd }); }}>
      <h2 className="center-text">加入對局</h2>
      <input className="field code" inputMode="numeric" maxLength={6} placeholder="6 碼房號" aria-label="房號" value={code} onChange={(e) => setCode(digits(e.target.value))} />
      <input className="field" maxLength={16} placeholder="你的暱稱" aria-label="暱稱" autoFocus={Boolean(invite)} value={name} onChange={(e) => setName(e.target.value)} />
      {hints.length > 0 && <div className="row wrap small" style={{ gap: '.4rem' }}><span className="muted">社員名冊：</span>{hints.map((n) => <button key={n} type="button" className="chip" onClick={() => setName(n)}>{n}</button>)}</div>}
      <input className="field code" inputMode="numeric" maxLength={4} placeholder="密碼（沒有就不用填）" aria-label="密碼" style={{ letterSpacing: pwd ? 3 : 0, fontSize: '1rem' }} value={pwd} onChange={(e) => setPwd(digits(e.target.value))} />
      <button type="submit" className="btn primary big" disabled={busy || code.length !== 6 || !name.trim()}>{busy ? '加入中…' : '進入房間'}</button>
      <button type="button" className="btn" onClick={onScan}><Camera size={18} />掃描 QR 碼</button>
      <button type="button" className="btn plain" onClick={onBack}><ArrowLeft size={16} />返回</button>
    </form>
  );
}

export function PlayerLobby({ state, act }) {
  return (
    <div className="page">
      <div className="center-text"><h2>{state.mySeat ? `你坐在 ${state.mySeat} 號` : '請選擇座位'}</h2><p className="muted small">{state.nickname}，{state.mySeat ? '等待法官發牌。要換位子直接點空位。' : '點一個空位入座。'}</p></div>
      <div className="grid3">
        {Object.entries(state.seats).map(([n, s]) => {
          const mine = state.mySeat === Number(n);
          return <button key={n} type="button" disabled={Boolean(s) && !mine} className={`tile ${mine ? 'on' : ''}`} style={{ minHeight: 72 }} onClick={() => !mine && act('player:select_seat', { seat: Number(n) })}><span style={{ fontSize: '1.15rem' }}>{n} 號</span><span className="sub ellipsis">{mine ? '你的座位' : s ? s.nickname : '空位'}</span></button>;
        })}
      </div>
    </div>
  );
}

function HoldToSee({ label, children }) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const hide = () => setShow(false);
    ['pointerup', 'pointercancel', 'blur'].forEach((e) => window.addEventListener(e, hide));
    document.addEventListener('visibilitychange', hide);
    return () => { ['pointerup', 'pointercancel', 'blur'].forEach((e) => window.removeEventListener(e, hide)); document.removeEventListener('visibilitychange', hide); };
  }, []);
  return (
    <div className="stack" style={{ gap: '1rem' }}>
      <div className="reveal" style={{ background: show ? 'var(--bg-card)' : undefined }}>{show ? children : <span className="muted">身分已隱藏</span>}</div>
      <button type="button" className="btn primary hold" onPointerDown={() => setShow(true)} onContextMenu={(e) => e.preventDefault()}
        onKeyDown={(e) => { if (e.key === ' ' || e.key === 'Enter') setShow(true); }} onKeyUp={() => setShow(false)}>{label}</button>
    </div>
  );
}

function DualOrder({ dual, act, both }) {
  const [swap, setSwap] = useState(false);
  const [left, setLeft] = useState(dual.secondsLeft);
  useEffect(() => { const t = setInterval(() => setLeft((x) => Math.max(0, x - 1)), 1000); return () => clearInterval(t); }, []);
  const [a, b] = swap ? [dual.roles[1], dual.roles[0]] : dual.roles;
  return (
    <div className="card stack" style={{ borderColor: 'var(--warn)' }}>
      <div className="center-text"><h3 className="warn">{both ? '先失去哪一張？' : '排定兩張身分的順序'}</h3>{both && <p className="small">兩張的能力同時有效。第一次受到傷害時，會先失去擋刀卡。</p>}<p className="small muted">剩 {left} 秒，時間到就照發牌時的順序鎖定。</p></div>
      <HoldToSee label="按住看牌">
        <span className="muted small">{both ? '擋刀卡（先失去）' : '先生效'}</span><span className="bold" style={{ fontSize: '1.5rem' }}>{a}</span>
        <span className="muted small">{both ? '留到最後' : '第一張出局後才生效'}</span><span className="bold" style={{ fontSize: '1.2rem' }}>{b}</span>
      </HoldToSee>
      <button type="button" className="btn" onClick={() => setSwap(!swap)}><Shuffle size={16} />對調順序{swap && '（已對調）'}</button>
      <button type="button" className="btn primary big" onClick={() => act('player:lock_role_order', { swap })}>確認並鎖定</button>
    </div>
  );
}

function VoteScreen({ ballot, sent, act }) {
  const [pick, setPick] = useState(null); // 0＝棄票
  const [busy, setBusy] = useState(false);
  const submit = async () => { setBusy(true); await act('player:vote', { ballotId: ballot.id, target: pick }); setBusy(false); };
  // 送出後不顯示投給誰，避免旁邊的人看到
  if (sent) return <div className="night-cover"><h2>已送出</h2><p className="small">請蓋上手機，等法官開票</p></div>;
  return (
    <div className="vote-cover">
      <div className="center-text"><h2>{ballot.type === 'sheriff' ? '警長投票' : '放逐投票'}{ballot.isPk && '（PK）'}</h2><p className="muted small">{ballot.anonymous ? '匿名投票，其他玩家只看得到票數。' : '開票後會公開誰投誰。'}送出後不能更改。</p></div>
      {ballot.call && <p className="inset bold warn center-text">警長歸票：{ballot.call} 號</p>}
      <div className="grid3">{ballot.targets.map((s) => <button key={s} type="button" aria-pressed={pick === s} className={`tile ${pick === s ? 'on' : ''}`} style={{ minHeight: 60 }} onClick={() => setPick(s)}>{s} 號</button>)}</div>
      <button type="button" aria-pressed={pick === 0} className={`btn ${pick === 0 ? 'on' : ''}`} onClick={() => setPick(0)}>棄票</button>
      <button type="button" className="btn primary big" disabled={pick === null || busy} onClick={submit}>{pick === null ? '請選擇' : pick === 0 ? '送出：棄票' : `送出：投 ${pick} 號`}</button>
    </div>
  );
}

// 和法官同步的發言倒數。只有正在發言的人會震動提醒
function SpeakerCard({ state }) {
  const { timer, currentSpeaker } = state;
  const mine = currentSpeaker === state.mySeat;
  const left = useCountdown(timer, (s) => { if (mine && (s === 30 || s === 0)) alertMe(s ? 120 : [200, 100, 200], s ? 660 : 440); });
  const turn = Boolean(mine && state.enableSpeechQueue && state.phase === 'day');
  useEffect(() => { if (turn) alertMe([150, 80, 150], 880); }, [turn]);
  const speaking = state.enableSpeechQueue && currentSpeaker;
  const show = timer.running || timer.msLeft !== timer.length * 1000;
  if (!speaking && !show) return null;
  return (
    <div className="inset row between bold" style={{ minHeight: 56 }}>
      <span className="accent">{!speaking ? '發言倒數' : mine ? '輪到你發言' : `${currentSpeaker} 號發言中`}</span>
      {show && <span role="timer" className={left <= 5 ? 'danger' : left <= 30 ? 'warn' : ''} style={{ fontVariantNumeric: 'tabular-nums' }}>{left > 0 ? <><span style={{ fontSize: '1.7rem' }}>{left}</span> 秒{!timer.running && '（暫停）'}</> : '時間到'}</span>}
    </div>
  );
}

export function PlayerGame({ state, act, open }) {
  const dead = state.mySeat && !state.playerStatus[state.mySeat]?.isAlive;
  const dual = state.myDual;
  // 白天存檔的最新票型直接顯示，不用另外點開
  const last = state.voteHistory.at(-1);
  const todayVote = state.phase === 'day' && last?.title.startsWith(`第 ${Math.max(1, state.dayNumber)} 天`) ? last : null;
  if (!state.mySeat) return <div className="page center center-text"><h2>對局進行中</h2><p className="muted">你這局沒有入座，請等下一局。</p></div>;
  return (
    <div className="page" style={{ maxWidth: 440, flex: 1 }}>
      <div className="row between wrap">
        <span className="row bold">{dead ? <Skull size={18} className="danger" /> : null}{state.mySeat} 號{dead ? '（已出局）' : state.revealed?.[state.mySeat] ? '（已翻牌）' : ''}{state.mySeat === state.sheriffSeat && <span className="chip warn"><Crown size={13} />警長</span>}</span>
        <span className="muted small">{state.dayNumber ? `第 ${state.dayNumber} 天` : '看牌時間'}</span>
      </div>
      <div className="row wrap" style={{ gap: '.4rem' }}>
        {state.gameResult && <button type="button" className="btn sm warn" onClick={() => open('result')}><Trophy size={14} />結果</button>}
        <button type="button" className="btn sm" onClick={() => open('board')}><ListChecks size={14} />版型</button>
        <button type="button" className="btn sm" onClick={() => open('guide')}><BookOpen size={14} />技能</button>
        <button type="button" className="btn sm" onClick={() => open('history')}><History size={14} />票型</button>
        <button type="button" className="btn sm" onClick={() => open('notes')}><NotebookPen size={14} />筆記</button>
      </div>
      <SpeakerCard state={state} />
      <div className="page center" style={{ gap: '1rem' }}>
        {dead && state.ghostRoles ? (
          <>
            <div className="center-text"><Ghost size={34} style={{ color: 'var(--purple)' }} /><h3>觀戰中</h3><p className="muted small">全場身分已對你公開，請不要透露給場上玩家。</p></div>
            <div className="grid3">
              {Object.entries(state.ghostRoles).map(([s, role]) => <div key={s} className={`tile ${state.playerStatus[s]?.isAlive ? '' : 'out'}`}><span className="sub">{s} 號</span><span style={{ color: CAMP[campOf(role.split('＋')[0], state.roleCamps)].color }}>{role}</span><span className="sub">{state.playerStatus[s]?.isAlive ? '存活' : '出局'}</span></div>)}
            </div>
            {state.log?.length > 0 && <details className="card"><summary>夜間軌跡與事件紀錄</summary><div className="stack" style={{ marginTop: '.6rem' }}><LogList log={state.log} /></div></details>}
          </>
        ) : dual && !dual.locked ? <DualOrder dual={dual} act={act} both={state.dualMode === 'both'} /> : (
          <HoldToSee label="按住看身分">
            {dual?.lives === 2 && state.dualMode === 'both' ? <>
              <span className="muted small">兩張同時生效</span>
              <span className="bold accent" style={{ fontSize: '1.7rem' }}>{dual.roles.join('＋')}</span>
              <span className="muted small">擋刀卡（先失去）：{dual.roles[0]}</span>
            </> : <>
              <span className="muted small">{dual ? (dual.lives === 2 ? '目前生效的身分' : '第一張已出局，現在是') : '你的身分'}</span>
              <span className="bold accent" style={{ fontSize: '2rem' }}>{state.myRole}</span>
              {dual?.lives === 2 && <span className="muted small">下一張：{dual.roles[1]}</span>}
            </>}
          </HoldToSee>
        )}
      </div>
      {todayVote && !state.ballot && <VoteRecord rec={todayVote} />}
      {state.ballot && !state.myVote?.canVote && <p className="inset center-text small">手機投票進行中，你這次不用投票。</p>}
      {state.ballot && state.myVote?.canVote && <VoteScreen key={state.ballot.id} ballot={state.ballot} sent={state.myVote.sent} act={act} />}
      {state.phase === 'night' && (
        <div className="night-cover"><MoonStar size={48} /><h2>天黑請閉眼</h2><p className="small">請蓋上手機並閉眼</p></div>
      )}
    </div>
  );
}
