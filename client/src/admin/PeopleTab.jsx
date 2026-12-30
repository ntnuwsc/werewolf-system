import { useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';

// 名單：登入過的人分成社員、同意的非社員、其他人，再加上幹部。資料存在試算表的「帳號」分頁，統計會跟著重算
const ROLES = [['member', '社員'], ['guest', '同意的非社員'], ['none', '其他人']];
const FILTERS = [['all', '全部'], ...ROLES];

export default function PeopleTab({ call, say }) {
  const [data, setData] = useState(null);
  const [filter, setFilter] = useState('all');
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState('');
  const [round, setRound] = useState(0);
  const [failed, setFailed] = useState('');
  useEffect(() => { let live = true; call('admin:people').then((r) => { if (!live) return; if (r.ok) { setData(r); setFailed(''); } else setFailed(r.message); }); return () => { live = false; }; }, [call, round]);
  const change = async (p, role, officer) => {
    if (busy || (p.role === role && p.officer === officer)) return;
    if (officer !== p.officer && !window.confirm(officer ? `把「${p.name}」設為幹部？對方可以進入主控端，也能勾選社員。` : `取消「${p.name}」的幹部身分？對方會立刻不能進入主控端。`)) return;
    setBusy(p.id);
    const r = await call('admin:set_role', { id: p.id, role, officer });
    setBusy('');
    if (r.ok) { setData(r); say(`已更新「${p.name}」`); }
  };
  const again = () => { setData(null); setFailed(''); setRound(round + 1); };
  if (!data) return failed ? <div className="card stack"><p>{failed}</p><button type="button" className="btn" onClick={again}><RefreshCw size={14} />再試一次</button></div> : <p className="muted center-text">讀取中…</p>;
  const count = (k) => (k === 'all' ? data.people.length : data.people.filter((p) => p.role === k).length);
  const shown = data.people.filter((p) => (filter === 'all' || p.role === filter) && p.name.includes(query.trim())).sort((a, b) => a.name.localeCompare(b.name, 'zh-Hant'));
  return (
    <>
      <p className="muted small">這裡列出登入過的人。沒登入過的人不會出現，請對方先在首頁登入一次。{!data.head && '要指定或移除幹部，請社長用共用密碼登入。'}</p>
      <div className="row wrap" style={{ gap: '.4rem' }}>{FILTERS.map(([k, l]) => <button key={k} type="button" className={`chip ${filter === k ? 'on' : ''}`} aria-pressed={filter === k} onClick={() => setFilter(k)}>{l} {count(k)}</button>)}<button type="button" className="btn sm plain" onClick={again}><RefreshCw size={14} />更新</button></div>
      <input className="field" placeholder="搜尋名字" aria-label="搜尋名字" value={query} onChange={(e) => setQuery(e.target.value)} />
      {!shown.length && <p className="muted center-text">{data.people.length ? '沒有符合的人' : '還沒有人登入過'}</p>}
      {shown.map((p) => {
        const locked = Boolean(busy) || (p.officer && !data.head);
        return (
          <div key={p.id} className="card stack" aria-busy={busy === p.id}>
            <div className="row wrap between"><span className="bold">{p.name}{p.officer && <span className="accent">・幹部</span>}</span><span className="muted small">{busy === p.id ? '儲存中…' : p.provider}</span></div>
            <div className="row wrap" style={{ gap: '.4rem' }} role="group" aria-label={`${p.name}的身分`}>
              {ROLES.map(([k, l]) => <button key={k} type="button" className={`chip ${p.role === k ? 'on' : ''}`} aria-pressed={p.role === k} disabled={locked || (p.officer && k !== 'member')} onClick={() => change(p, k, p.officer)}>{l}</button>)}
              {data.head && <button type="button" className={`chip ${p.officer ? 'on' : ''}`} aria-pressed={p.officer} disabled={locked} onClick={() => change(p, p.officer ? p.role : 'member', !p.officer)}>幹部</button>}
            </div>
          </div>
        );
      })}
    </>
  );
}
