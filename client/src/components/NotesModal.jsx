import { useState } from 'react';
import { NotebookPen } from 'lucide-react';
import { Modal } from './ui';
import RolePicker from './RolePicker';
import { boardRoles as rolesOf, useHandbook } from '../lib/handbook';
import { EMPTY, RUN, TAGS, dayLabel, daysOf, isBlank, readNotes, roleColor, writeNotes } from '../lib/notes';

const SmallBtn = ({ on, children, ...rest }) => <button type="button" aria-pressed={on} className={`btn sm grow ${on ? 'on' : ''}`} style={{ padding: '.3rem .2rem' }} {...rest}>{children}</button>;

/* 私人筆記。gameKey 換了（下一局）就是新的一份
   boardName、boardRoles：本局的版型，可以改選別的或不選；today：目前是哪一段（up、d1、d2…） */
export default function NotesModal({ gameKey, seats, names = {}, isOut = () => false, boardName = '', boardRoles = [], custom, today = 'd1', onClose }) {
  const book = useHandbook();
  const [data, setData] = useState(() => { const d = readNotes(gameKey); return { ...d, last: Math.max(d.last, today === 'up' ? 1 : Number(today.slice(1))) }; });
  const [view, setView] = useState('seat'); // seat：按號碼；day：按天；run：上警
  const [seat, setSeat] = useState(null);
  const [day, setDay] = useState(today);
  const [picking, setPicking] = useState(null); // role｜claim
  const [newTag, setNewTag] = useState('');

  const update = (patch) => { const next = { ...data, ...patch }; setData(next); writeNotes(gameKey, next); };
  const one = (s) => data.seats[s] || {};
  const edit = (s, patch) => update({ seats: { ...data.seats, [s]: { ...one(s), ...patch } } });
  const days = daysOf(data.last);
  const auto = data.board === undefined;
  const chosen = auto ? null : book.boards.find((b) => b.name === data.board);
  const roles = auto ? boardRoles : chosen ? rolesOf(chosen) : [];
  const allTags = [...TAGS, ...data.tags];
  const x = seat ? one(seat) : {};
  const toggleTag = (t) => edit(seat, { tags: x.tags?.includes(t) ? x.tags.filter((y) => y !== t) : [...(x.tags || []), t] });
  const addTag = () => {
    const t = newTag.trim();
    if (!t) return;
    update({ tags: allTags.includes(t) ? data.tags : [...data.tags, t], seats: { ...data.seats, [seat]: { ...x, tags: [...new Set([...(x.tags || []), t])] } } });
    setNewTag('');
  };
  const nextRun = { undefined: 'up', null: 'up', up: 'quit', quit: null };
  const open = (s) => { setSeat(seat === s ? null : s); setPicking(null); };

  const Seat = (s) => {
    const n = one(s);
    const extra = [n.claim && `跳${n.claim}`, ...(n.tags || [])].filter(Boolean);
    return (
      <button key={s} type="button" aria-label={`${s} 號`} aria-pressed={view === 'seat' && seat === s} className={`tile ${view === 'seat' && seat === s ? 'on' : ''} ${isOut(s) ? 'out' : ''}`} style={{ minHeight: 66, justifyContent: 'flex-start', gap: '.05rem' }}
        onClick={() => (view === 'run' ? edit(s, { run: nextRun[n.run] }) : open(s))}>
        <span className="row" style={{ gap: '.2rem' }}>{s}{n.run && <small className={n.run === 'up' ? 'warn' : 'muted'} style={{ textDecoration: n.run === 'quit' ? 'line-through' : 'none' }}>警</small>}</span>
        <span className="ellipsis" style={{ fontSize: '.85rem', color: n.role ? roleColor(n.role, custom) : 'var(--text-muted)' }}>{n.role || '—'}</span>
        <span className="sub ellipsis">{extra.join('・') || (isBlank(n) || n.role || n.run ? '' : '有筆記')}</span>
      </button>
    );
  };
  const DayTabs = (
    <div className="scroll-x">{days.map((d) => <button key={d} type="button" aria-pressed={day === d} className={`chip ${day === d ? 'on' : ''}`} onClick={() => setDay(d)}>{dayLabel(d)}</button>)}
      <button type="button" className="chip" disabled={data.last >= 20} onClick={() => { update({ last: data.last + 1 }); setDay(`d${data.last + 1}`); }}>＋下一天</button></div>
  );
  const Pick = (key, label) => <button type="button" className={`btn sm grow ${picking === key ? 'on' : ''}`} onClick={() => setPicking(picking === key ? null : key)}>{label}：<b style={{ color: x[key] ? roleColor(x[key], custom) : undefined }}>{x[key] || '選擇'}</b></button>;

  return (
    <Modal title="私人筆記" icon={<NotebookPen size={20} />} onClose={onClose} z={80}>
      <div className="row" style={{ gap: '.35rem' }}>{[['seat', '按號碼'], ['day', '按天'], ['run', '上警退水']].map(([k, l]) => <SmallBtn key={k} on={view === k} onClick={() => setView(k)}>{l}</SmallBtn>)}</div>
      {view === 'run' && <p className="small">點一下是上警，再點是退水，第三下清除。</p>}
      {view !== 'day' && <div className="grid4">{seats.map(Seat)}</div>}
      {view === 'run' && <p className="small">{Object.entries(RUN).map(([k, l]) => `${l}：${seats.filter((s) => one(s).run === k).join('、') || '無'}`).join('；')}</p>}

      {view === 'seat' && (seat ? (
        <div className="inset stack">
          <span className="row between"><span className="bold">{seat} 號 {names[seat] || ''}</span><span className="row" style={{ gap: '.35rem' }}>{Object.entries(RUN).map(([k, l]) => <button key={k} type="button" aria-pressed={x.run === k} className={`btn sm ${x.run === k ? 'on' : ''}`} onClick={() => edit(seat, { run: x.run === k ? null : k })}>{l}</button>)}</span></span>
          <div className="row" style={{ gap: '.35rem' }}>{Pick('role', '身分')}{Pick('claim', '自稱')}</div>
          {picking && <RolePicker key={`${picking}-${data.board}`} value={x[picking]} boardRoles={roles} custom={custom} onPick={(r) => { edit(seat, { [picking]: r }); setPicking(null); }} />}
          <div className="row wrap" style={{ gap: '.35rem' }}>{allTags.map((t) => <button key={t} type="button" aria-pressed={Boolean(x.tags?.includes(t))} className={`chip ${x.tags?.includes(t) ? 'on' : ''}`} onClick={() => toggleTag(t)}>{t}</button>)}</div>
          <form className="row" onSubmit={(e) => { e.preventDefault(); addTag(); }}><input className="field grow" maxLength={8} placeholder="自訂標記" aria-label="自訂標記" value={newTag} onChange={(e) => setNewTag(e.target.value)} /><button type="submit" className="btn sm" disabled={!newTag.trim()}>加入</button></form>
          {DayTabs}
          <textarea className="field" rows={3} maxLength={500} aria-label={`${seat} 號${dayLabel(day)}的筆記`} placeholder={`${dayLabel(day)}的發言重點`} style={{ resize: 'vertical' }} value={x.text?.[day] || ''} onChange={(e) => edit(seat, { text: { ...x.text, [day]: e.target.value } })} />
          {days.filter((d) => d !== day && x.text?.[d]).map((d) => <p key={d} className="small" style={{ whiteSpace: 'pre-wrap' }}><b className="muted">{dayLabel(d)}：</b>{x.text[d]}</p>)}
        </div>
      ) : <p className="muted small">點號碼來記錄。只存在這支手機，法官和其他玩家都看不到。</p>)}

      {view === 'day' && (
        <div className="stack">
          {DayTabs}
          <label className="stack"><span className="bold small">{dayLabel(day)}的整體筆記</span><textarea className="field" rows={2} maxLength={1000} placeholder="查驗、票型、想法" style={{ resize: 'vertical' }} value={data.free[day] || ''} onChange={(e) => update({ free: { ...data.free, [day]: e.target.value } })} /></label>
          {seats.map((s) => <label key={s} className="row" style={{ alignItems: 'flex-start' }}><span className="bold small" style={{ width: 58, flex: 'none', paddingTop: '.5rem' }}>{s} 號<span className="ellipsis" style={{ display: 'block', color: one(s).role ? roleColor(one(s).role, custom) : undefined }}>{one(s).role || ''}</span></span><textarea className="field" rows={1} maxLength={500} aria-label={`${s} 號${dayLabel(day)}的筆記`} style={{ resize: 'vertical' }} value={one(s).text?.[day] || ''} onChange={(e) => edit(s, { text: { ...one(s).text, [day]: e.target.value } })} /></label>)}
        </div>
      )}

      <label className="stack"><span className="bold small">角色從哪個版型選</span>
        <select className="field" value={auto ? '*' : data.board || ''} onChange={(e) => update({ board: e.target.value === '*' ? undefined : e.target.value || null })}>
          {boardRoles.length > 0 && <option value="*">本局：{boardName || '自訂配置'}</option>}
          <option value="">不選版型，從全部角色選</option>
          {book.boards.map((b) => <option key={b.name} value={b.name}>{b.name}</option>)}
        </select></label>
      {(Object.values(data.seats).some((n) => !isBlank(n)) || Object.values(data.free).some(Boolean)) && <button type="button" className="btn sm plain" onClick={() => { if (window.confirm('清空這局的筆記？')) { const next = { ...EMPTY, last: data.last }; setData(next); writeNotes(gameKey, next); setSeat(null); } }}>清空筆記</button>}
    </Modal>
  );
}
