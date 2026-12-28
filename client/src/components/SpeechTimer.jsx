import { useState } from 'react';
import { Pause, Play, Settings2, Timer } from 'lucide-react';
import { Modal } from './ui';
import { playSound } from '../lib/sound';
import { load, save } from '../lib/storage';
import { useCountdown } from '../lib/useCountdown';

const DEFAULT = { slots: [30, 60, 90, 120, 150], warn: 5 };
const readPrefs = () => {
  const p = load('f2f_timer_prefs');
  const slots = Array.isArray(p?.slots) ? p.slots.map(Number).filter((n) => n >= 5 && n <= 600) : [];
  return { slots: slots.length ? slots.slice(0, 6) : DEFAULT.slots, warn: p?.warn >= 0 && p?.warn <= 30 ? Number(p.warn) : DEFAULT.warn };
};

function TimerPrefs({ prefs, onSave, onClose }) {
  const [slots, setSlots] = useState(() => [...prefs.slots.map(String), '', '', '', '', '', ''].slice(0, 6));
  const [warn, setWarn] = useState(String(prefs.warn));
  const list = [...new Set(slots.filter(Boolean).map(Number))].sort((a, b) => a - b);
  const bad = !list.length || list.some((n) => !(n >= 5 && n <= 600)) || warn === '' || Number(warn) > 30;
  const digits = (v) => v.replace(/\D/g, '').slice(0, 3);
  return (
    <Modal title="計時器設定" icon={<Settings2 size={20} />} onClose={onClose}
      footer={<><button type="button" className="btn" onClick={() => { onSave(DEFAULT); onClose(); }}>恢復預設</button><button type="button" className="btn primary" disabled={bad} onClick={() => { onSave({ slots: list, warn: Number(warn) }); onClose(); }}>儲存</button></>}>
      <span className="bold">常用秒數（5–600 秒，最多 6 個，留空就不顯示）</span>
      <div className="grid3">{slots.map((v, i) => <input key={i} className="field code" inputMode="numeric" aria-label={`第 ${i + 1} 個秒數`} placeholder="—" value={v} onChange={(e) => setSlots(slots.map((x, k) => (k === i ? digits(e.target.value) : x)))} />)}</div>
      <label className="row between"><span className="bold">剩幾秒開始每秒提醒（0 為不提醒）</span><input className="field code" style={{ width: 90 }} inputMode="numeric" value={warn} onChange={(e) => setWarn(digits(e.target.value).slice(0, 2))} /></label>
      {bad && <p className="warn small">秒數要在 5–600 之間，提醒最多 30 秒。</p>}
    </Modal>
  );
}

export default function SpeechTimer({ timer, act }) {
  const { length, running } = timer;
  const [prefs, setPrefs] = useState(readPrefs);
  const [open, setOpen] = useState(false);
  const left = useCountdown(timer, (s) => {
    if (s === 30 && prefs.warn < 30) playSound(320, 'sine', 0.2);
    if (s <= prefs.warn && s > 0) playSound(650, 'triangle', 0.08);
    if (s === 0) playSound(880, 'sawtooth', 0.45);
  });
  const active = running && left > 0;
  const go = (action, seconds) => act('host:timer', { action, seconds });
  const choose = (sec) => { save('f2f_timer', sec); go('set', sec); };
  return (
    <div className="card stack">
      <div className="row between">
        <span className="row bold"><Timer size={20} className="accent" /><span style={{ fontSize: '1.9rem', fontVariantNumeric: 'tabular-nums' }} className={left <= prefs.warn ? 'danger' : ''}>{left}</span><span className="muted small">秒</span></span>
        <span className="row" style={{ gap: '.35rem' }}>
          <button type="button" className={`btn ${active ? 'warn' : 'primary'}`} onClick={() => go(active ? 'pause' : 'start')}>{active ? <Pause size={16} /> : <Play size={16} />}{active ? '暫停' : '開始'}</button>
          <button type="button" className="btn" style={{ padding: '.55rem .6rem' }} onClick={() => go('add', 30)}>+30</button>
          <button type="button" className="btn" style={{ padding: '.55rem .6rem' }} onClick={() => go('reset')}>重置</button>
        </span>
      </div>
      <div className="row" style={{ gap: '.35rem' }}>
        {prefs.slots.map((s) => <button key={s} type="button" className={`btn sm grow ${length === s ? 'on' : ''}`} style={{ padding: '.3rem 0' }} onClick={() => choose(s)}>{s}</button>)}
        <button type="button" className="btn sm" style={{ padding: '.3rem .5rem' }} onClick={() => setOpen(true)} aria-label="計時器設定"><Settings2 size={15} /></button>
      </div>
      {open && <TimerPrefs prefs={prefs} onSave={(p) => { setPrefs(p); save('f2f_timer_prefs', p); }} onClose={() => setOpen(false)} />}
    </div>
  );
}
