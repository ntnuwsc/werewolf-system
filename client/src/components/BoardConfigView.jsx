import { useMemo, useState } from 'react';
import { BookOpen, BookmarkPlus, Layers, Search, Star, Trash2 } from 'lucide-react';
import { RoleGroups, HandbookLink } from './ui';
import { CAMP, CAMP_ORDER, boardLink, boardRoles, boardToDeal, campOf, canonRole, roleInfo, slotCamp, useHandbook } from '../lib/handbook';
import { load, save } from '../lib/storage';

const STORE = 'f2f_saved_custom_boards';
const many = (name, n) => Array.from({ length: n }, () => name);

// 手冊目前只有 12 人版型，其他人數先用這些常見配置
const SMALL_BOARDS = {
  6: [{ name: '六人局（預女）', roles: [...many('狼人', 2), '預言家', '女巫', ...many('平民', 2)] }],
  7: [{ name: '七人局（預女獵）', roles: [...many('狼人', 2), '預言家', '女巫', '獵人', ...many('平民', 2)] }],
  8: [
    { name: '八人狼王守衛', roles: [...many('狼人', 2), '狼王', '預言家', '女巫', '守衛', ...many('平民', 2)] },
    { name: '八人狼王獵人', roles: [...many('狼人', 2), '狼王', '預言家', '女巫', '獵人', ...many('平民', 2)] }
  ],
  9: [
    { name: '九人局（預女獵）', roles: [...many('狼人', 3), '預言家', '女巫', '獵人', ...many('平民', 3)] },
    { name: '九人純白夜影', roles: [...many('狼人', 2), '狼巫', '純白之女', '女巫', '獵人', ...many('平民', 3)] }
  ],
  10: [
    { name: '十人騎士局', roles: [...many('狼人', 3), '預言家', '女巫', '獵人', '騎士', ...many('平民', 3)] },
    { name: '十人白狼王守衛', roles: [...many('狼人', 2), '白狼王', '預言家', '女巫', '獵人', '守衛', ...many('平民', 3)] }
  ],
  11: [{ name: '十一人狼王守衛', roles: [...many('狼人', 3), '狼王', '預言家', '女巫', '獵人', '守衛', ...many('平民', 3)] }]
};
const DUAL_BOARDS = {
  8: [{ name: '八人雙身分', roles: [...many('狼人', 3), '狼王', '預言家', '女巫', '獵人', '守衛', '騎士', '白痴', ...many('平民', 6)] }]
};

const toConfigs = (roles) => {
  const map = new Map();
  roles.forEach((r) => map.set(r, (map.get(r) || 0) + 1));
  return [...map].map(([name, n]) => ({ name, guaranteed: n, pool: 0 }));
};
const fromRaw = (raw) => {
  if (!raw?.poolConfig?.isPoolMode) return toConfigs(raw?.roles || []);
  const list = toConfigs(raw.poolConfig.guaranteedRoles);
  raw.poolConfig.poolRoles.forEach((r) => {
    const hit = list.find((x) => x.name === r);
    if (hit) hit.pool += 1; else list.push({ name: r, guaranteed: 0, pool: 1 });
  });
  return list;
};

export default function BoardConfigView({ state, wantBoard, onBack, onDeal, onRole }) {
  const book = useHandbook();
  const need = state.totalSeats * (state.isDualRole ? 2 : 1);
  const presets = (state.isDualRole ? DUAL_BOARDS : SMALL_BOARDS)[state.totalSeats] || [];
  const boards = useMemo(() => (state.isDualRole ? [] : book.boards.filter((b) => b.players === state.totalSeats)), [book, state.isDualRole, state.totalSeats]);

  const [tab, setTab] = useState(boards.length || presets.length ? 'boards' : 'custom');
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('全部');
  const [roleQuery, setRoleQuery] = useState('');
  const [newCamp, setNewCamp] = useState('god');
  const [saved, setSaved] = useState(() => load(STORE, []));
  const [saveName, setSaveName] = useState('');
  const [customCamps, setCustomCamps] = useState(() => state.roleCamps || {});
  const [pick, setPick] = useState(() => {
    const want = wantBoard && boards.find((b) => b.name === wantBoard);
    if (want) return { name: want.name, ...boardToDeal(want) };
    if (state.rawConfig) return { name: state.boardName, configs: fromRaw(state.rawConfig), isPool: Boolean(state.rawConfig.poolConfig?.isPoolMode), note: '' };
    if (presets.length) return { name: presets[0].name, configs: toConfigs(presets[0].roles), isPool: false, note: '' };
    const std = boards.find((b) => b.name === '狼王守衛') || boards[0];
    return std ? { name: std.name, ...boardToDeal(std) } : { name: '', configs: [], isPool: false, note: '' };
  });

  /* ---- 版型篩選：分類、搜尋、計數都由同一份手冊資料算出 ---- */
  const q = query.trim();
  const hit = (b) => !q || b.name.includes(q) || b.aliases.some((a) => a.includes(q)) || boardRoles(b).some((r) => r.includes(q) || canonRole(r).includes(q));
  const found = boards.filter(hit);
  const cats = ['全部', ...book.categories.filter((c) => boards.some((b) => b.category.includes(c)))];
  const shown = category === '全部' ? found : found.filter((b) => b.category.includes(category));
  const chosenBoard = boards.find((b) => b.name === pick.name);

  /* ---- 目前配置 ---- */
  const { configs, isPool } = pick;
  const fixed = configs.reduce((s, c) => s + c.guaranteed, 0);
  const pool = configs.reduce((s, c) => s + c.pool, 0);
  const total = fixed + pool;
  const valid = isPool ? fixed <= need && total >= need : pool === 0 && fixed === need;
  const status = valid ? (isPool ? `固定 ${fixed} 張，從 ${pool} 張中抽 ${need - fixed} 張` : `共 ${total} 張，剛好`)
    : isPool ? (fixed > need ? `固定身分多了 ${fixed - need} 張` : `還差 ${need - total} 張`)
      : total > need ? `多了 ${total - need} 張。請減少，或開啟「隨機抽牌」` : `還差 ${need - total} 張`;

  const edit = (next) => setPick((p) => ({ ...p, ...next, name: '', note: '' }));
  const change = (name, key, d) => {
    const list = configs.some((c) => c.name === name) ? configs : [...configs, { name, guaranteed: 0, pool: 0 }];
    edit({ configs: list.map((c) => (c.name === name ? { ...c, [key]: Math.max(0, c[key] + d) } : c)).filter((c) => c.guaranteed + c.pool > 0) });
  };
  const add = (name) => change(name, isPool && fixed >= need ? 'pool' : 'guaranteed', 1);
  const togglePool = (on) => edit({ isPool: on, configs: on ? configs : configs.map((c) => ({ ...c, guaranteed: c.guaranteed + c.pool, pool: 0 })) });

  const rq = roleQuery.trim();
  const roleHits = Object.keys(book.roles).filter((r) => (rq ? r.includes(rq) || book.roles[r].aliases.some((a) => a.includes(rq)) : ['狼人', '狼王', '白狼王', '狼美人', '預言家', '女巫', '獵人', '守衛', '騎士', '白痴', '攝夢人', '平民'].includes(r)));
  const isNew = rq && !roleInfo(rq);
  const addNew = () => { setCustomCamps((c) => ({ ...c, [rq]: newCamp })); add(rq); setRoleQuery(''); };

  const pickPreset = (p) => setPick({ name: p.name, configs: toConfigs(p.roles), isPool: false, note: '' });
  const pickSaved = (b) => {
    if (b.camps) setCustomCamps((c) => ({ ...c, ...b.camps }));
    setPick({ name: b.name, configs: b.roleConfigs || toConfigs(b.roles || []), isPool: Boolean(b.isPoolModeEnabled), note: '' });
  };
  const mine = saved.filter((b) => b.totalSeats === state.totalSeats && Boolean(b.isDualRole) === state.isDualRole);
  const persist = (list) => { setSaved(list); save(STORE, list); };
  const store = () => {
    const name = saveName.trim() || `自訂 ${state.totalSeats} 人局`;
    const camps = Object.fromEntries(configs.filter((c) => customCamps[c.name] && !roleInfo(c.name)).map((c) => [c.name, customCamps[c.name]]));
    persist([...saved, { id: Date.now(), name, totalSeats: state.totalSeats, isDualRole: state.isDualRole, roleConfigs: configs, isPoolModeEnabled: isPool, camps }]);
    setPick((p) => ({ ...p, name }));
    setSaveName('');
    setTab('mine');
  };

  const dealNow = () => {
    const g = configs.flatMap((c) => many(c.name, c.guaranteed));
    const p = configs.flatMap((c) => many(c.name, c.pool));
    const roleCamps = {};
    configs.forEach((c) => { roleCamps[c.name] = slotCamp(c.name, customCamps); });
    onDeal({ roles: [...g, ...p], poolConfig: isPool ? { isPoolMode: true, guaranteedRoles: g, poolRoles: p } : null, roleCamps, boardName: pick.name });
  };

  const TabBtn = ({ id, icon, children }) => <button type="button" className={`btn grow ${tab === id ? 'primary' : ''}`} style={{ padding: '.4rem' }} onClick={() => setTab(id)}>{icon}{children}</button>;

  return (
    <div className="page">
      <div>
        <h2>選擇版型</h2>
        <p className="muted small">{state.totalSeats} 人{state.isDualRole ? `・雙身分，共需 ${need} 張身分牌` : ''}</p>
      </div>
      <div className="row">
        {TabBtn({ id: 'boards', icon: <BookOpen size={16} />, children: boards.length ? '社團手冊' : '常用' })}
        {TabBtn({ id: 'custom', icon: <Layers size={16} />, children: '自訂' })}
        {TabBtn({ id: 'mine', icon: <Star size={16} />, children: `我的（${mine.length}）` })}
      </div>

      {tab === 'boards' && (
        <div className="stack">
          {presets.map((p) => <button key={p.name} type="button" className={`btn block ${pick.name === p.name ? 'on' : ''}`} onClick={() => pickPreset(p)}>{p.name}</button>)}
          {boards.length > 0 && (
            <>
              <label className="row field" style={{ padding: '0 .8rem' }}><Search size={16} className="muted" /><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="搜尋版型或角色" style={{ flex: 1, minWidth: 0, border: 'none', background: 'transparent', outline: 'none', minHeight: 42 }} /></label>
              <div className="scroll-x">{cats.map((c) => <button key={c} type="button" className={`chip ${category === c ? 'on' : ''}`} onClick={() => setCategory(c)}>{c}（{c === '全部' ? found.length : found.filter((b) => b.category.includes(c)).length}）</button>)}</div>
              <div className="stack" style={{ maxHeight: '46vh', overflowY: 'auto' }}>
                {shown.map((b) => (
                  <button key={b.name} type="button" className="card" style={{ textAlign: 'left', borderColor: pick.name === b.name ? 'var(--accent-text)' : undefined, borderWidth: pick.name === b.name ? 2 : 1 }} onClick={() => setPick({ name: b.name, ...boardToDeal(b) })}>
                    <span className="row between"><span className="bold">{b.name}</span><span className="muted small">{b.category.join('・')}</span></span>
                    <span className="small" style={{ display: 'block', marginTop: '.2rem' }}>
                      {CAMP_ORDER.flatMap((camp) => (b.config[camp] || []).map(([n, c]) => <span key={camp + n} style={{ color: CAMP[camp].color, marginRight: '.5rem', display: 'inline-block' }}>{n}{c > 1 && `×${c}`}</span>))}
                    </span>
                  </button>
                ))}
                {!shown.length && <p className="muted center-text small" style={{ padding: '1.5rem 0' }}>沒有符合的版型</p>}
              </div>
            </>
          )}
          {!boards.length && !presets.length && <p className="muted small">這個人數還沒有現成版型，請用「自訂」。</p>}
        </div>
      )}

      {tab === 'mine' && (
        <div className="stack">
          {mine.map((b) => (
            <div key={b.id} className="row">
              <button type="button" className={`btn grow ${pick.name === b.name ? 'on' : ''}`} onClick={() => pickSaved(b)}>{b.name}</button>
              <button type="button" className="icon-btn danger" aria-label={`刪除 ${b.name}`} onClick={() => { if (window.confirm(`刪除「${b.name}」？`)) persist(saved.filter((x) => x.id !== b.id)); }}><Trash2 size={18} /></button>
            </div>
          ))}
          {!mine.length && <p className="muted small">還沒有存過 {state.totalSeats} 人的版型。到「自訂」調整好後可以存起來，會存在這台裝置。</p>}
        </div>
      )}

      {tab === 'custom' && (
        <div className="stack">
          <input className="field" value={roleQuery} onChange={(e) => setRoleQuery(e.target.value.slice(0, 20))} placeholder={`搜尋手冊 ${Object.keys(book.roles).length} 個角色，或輸入自創身分`} />
          <div className="row wrap" style={{ gap: '.4rem', maxHeight: 150, overflowY: 'auto' }}>
            {roleHits.map((r) => <button key={r} type="button" className="chip" style={{ color: CAMP[campOf(r)].color }} onClick={() => add(r)}>＋{r}</button>)}
          </div>
          {isNew && (
            <div className="inset row wrap">
              <span className="small grow">手冊沒有「{rq}」，陣營是：</span>
              <select className="field" style={{ width: 'auto', minHeight: 38 }} value={newCamp} onChange={(e) => setNewCamp(e.target.value)}>{CAMP_ORDER.map((c) => <option key={c} value={c}>{CAMP[c].short}</option>)}</select>
              <button type="button" className="btn sm primary" onClick={addNew}>加入</button>
            </div>
          )}
          <label className="check small"><input type="checkbox" checked={isPool} onChange={(e) => togglePool(e.target.checked)} />隨機抽牌：放入比人數多的牌，隨機留下幾張不發</label>
          {configs.map((c) => (
            <div key={c.name} className="row between wrap inset" style={{ padding: '.4rem .7rem' }}>
              <span className="bold" style={{ color: CAMP[campOf(c.name, customCamps)].color }}>{c.name}</span>
              <span className="row wrap">
                {[['guaranteed', '必發'], ...(isPool ? [['pool', '隨機']] : [])].map(([key, label]) => (
                  <span key={key} className="row" style={{ gap: '.2rem' }}>
                    {isPool && <span className="muted small">{label}</span>}
                    <button type="button" className="icon-btn" aria-label={`${c.name} ${label} 減一`} onClick={() => change(c.name, key, -1)}>−</button>
                    <b style={{ minWidth: 18, textAlign: 'center' }}>{c[key]}</b>
                    <button type="button" className="icon-btn" aria-label={`${c.name} ${label} 加一`} onClick={() => change(c.name, key, 1)}>＋</button>
                  </span>
                ))}
              </span>
            </div>
          ))}
          <div className="row">
            <input className="field grow" placeholder="版型名稱" value={saveName} onChange={(e) => setSaveName(e.target.value.slice(0, 20))} />
            <button type="button" className="btn warn" disabled={!valid} onClick={store}><BookmarkPlus size={16} />存起來</button>
          </div>
        </div>
      )}

      <div className="card stack" style={{ borderColor: valid ? 'var(--ok)' : 'var(--danger)' }}>
        <div className="row between wrap"><span className="bold">{pick.name || '自訂配置'}</span><span className={`small bold ${valid ? 'ok' : 'danger'}`}>{status}</span></div>
        <RoleGroups roles={configs.flatMap((c) => many(c.name, c.guaranteed + c.pool))} custom={customCamps} onRole={onRole} />
        {pick.note && <p className="warn small">{pick.note}</p>}
        {chosenBoard?.notices.length > 0 && <details><summary className="small">注意事項（{chosenBoard.notices.length}）</summary><ul className="list">{chosenBoard.notices.map((n) => <li key={n}>{n}</li>)}</ul></details>}
        {chosenBoard && <HandbookLink href={boardLink(chosenBoard.name)}>在社團手冊開啟</HandbookLink>}
        {state.isDualRole && <p className="muted small">平民有 2 張以上時，會保證至少一人拿到兩張平民。</p>}
      </div>
      <div className="row">
        <button type="button" className="btn" onClick={onBack}>返回</button>
        <button type="button" className="btn primary big grow" disabled={!valid} onClick={dealNow}>隨機發牌（先預覽）</button>
      </div>
    </div>
  );
}
