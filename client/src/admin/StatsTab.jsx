import { useEffect, useMemo, useState } from 'react';
import { Download, RefreshCw } from 'lucide-react';
import { DEFAULT_POINTS, boardStats, hasMembers, inRange, memberCheck, playerStats, toCsv } from '../lib/stats';
import { clock, percent } from '../lib/format';
import { load, save } from '../lib/storage';

const RANGES = [['today', '今天'], ['month', '本月'], ['term', '本學期'], ['all', '全部']];
const WHO = [['club', '社員＋同意的非社員'], ['member', '只看社員'], ['all', '全部玩家']];
const WIN = { good: '好人', wolves: '狼人', third: '第三方' };
const rate = (a, b) => (b ? a / b : -1);
const COLS = [
  ['name', '名字', (x) => (x.guest ? `${x.name}（非社員）` : x.name), (x) => x.name],
  ['points', '積分', (x) => x.points, (x) => x.points],
  ['played', '場數', (x) => x.played, (x) => x.played],
  ['won', '勝場', (x) => x.won, (x) => x.won],
  ['rate', '勝率', (x) => percent(x.won, x.judged), (x) => rate(x.won, x.judged)],
  ['goodRate', '好人勝率', (x) => percent(x.goodWon, x.good), (x) => rate(x.goodWon, x.good)],
  ['wolfRate', '狼人勝率', (x) => percent(x.wolfWon, x.wolf), (x) => rate(x.wolfWon, x.wolf)],
  ['hit', '好人投中狼', (x) => (x.votes ? `${x.hits}／${x.votes}` : '—'), (x) => rate(x.hits, x.votes)],
  ['speech', '平均發言', (x) => (x.spoke ? clock(Math.round(x.speech / x.spoke)) : '—'), (x) => rate(x.speech, x.spoke)],
  ['hosted', '當法官', (x) => x.hosted, (x) => x.hosted]
];

export default function StatsTab({ call }) {
  const [data, setData] = useState(null);
  const [range, setRange] = useState('term');
  const [view, setView] = useState('people');
  const [club, setClub] = useState('club');
  const [sort, setSort] = useState('points');
  const [query, setQuery] = useState('');
  const [points, setPoints] = useState(() => ({ ...DEFAULT_POINTS, ...load('f2f_points', {}) }));
  const [round, setRound] = useState(0);
  useEffect(() => { let live = true; call('admin:games').then((r) => { if (live && r.ok) setData(r); }); return () => { live = false; }; }, [call, round]);
  // 對局至少有一位名單上的人才列入，也只列名單上的人。還沒勾選任何人時顯示全部
  const marked = hasMembers(data?.people);
  const only = useMemo(() => (club !== 'all' && marked ? memberCheck(data.people, club === 'club') : null), [club, marked, data]);
  const games = useMemo(() => (data?.games || []).filter((g) => inRange(g.at, range) && (!only || g.players.some(only.player))), [data, range, only]);
  const people = useMemo(() => playerStats(games, points, only), [games, points, only]);
  const boards = useMemo(() => boardStats(games), [games]);
  if (!data) return <p className="muted center-text">讀取中…</p>;
  const key = COLS.find((c) => c[0] === sort);
  const shown = people.filter((x) => x.name.includes(query.trim())).sort((a, b) => (sort === 'name' ? a.name.localeCompare(b.name, 'zh-Hant') : key[3](b) - key[3](a) || b.played - a.played));
  const setPoint = (k, v) => { const next = { ...points, [k]: Math.max(-99, Math.min(99, Number(v) || 0)) }; setPoints(next); save('f2f_points', next); };
  const download = () => {
    const rows = view === 'people' ? [COLS.map((c) => c[1]), ...shown.map((x) => COLS.map((c) => c[2](x)))]
      : [['日期', '桌名', '版型', '勝方', '天數', '法官', '玩家'], ...games.map((g) => [new Date(g.at).toLocaleString('zh-TW'), g.label, g.board, WIN[g.winner], g.days, g.host, g.players.map((p) => `${p.seat}${p.name}`).join('、')])];
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([toCsv(rows)], { type: 'text/csv' }));
    a.download = `狼人殺${view === 'people' ? (club === 'member' && only ? '社員統計' : '玩家統計') : '對局紀錄'}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  };
  const total = (w) => games.filter((g) => g.winner === w).length;
  return (
    <>
      {data.warning && <p className="card warn small bold">{data.warning}</p>}
      {!data.saved && !data.warning && <p className="card small">還沒連到社團試算表，目前只有伺服器這次開機後的對局，重新啟動就會消失。連上試算表後會長期保存。</p>}
      <div className="row wrap" style={{ gap: '.4rem' }}>{RANGES.map(([k, l]) => <button key={k} type="button" className={`chip ${range === k ? 'on' : ''}`} onClick={() => setRange(k)}>{l}</button>)}<button type="button" className="btn sm plain" onClick={() => setRound(round + 1)}><RefreshCw size={14} />更新</button></div>
      {marked ? <div className="row wrap" style={{ gap: '.4rem' }}>{WHO.map(([k, l]) => <button key={l} type="button" className={`chip ${club === k ? 'on' : ''}`} aria-pressed={club === k} onClick={() => setClub(k)}>{l}</button>)}</div>
        : <p className="card small">目前顯示全部玩家。在試算表的「帳號」分頁勾選「社員」或「同意的非社員」後，這裡就能只看社團的人。</p>}
      <div className="card row wrap between"><span className="bold">{games.length} 場</span><span className="small">好人勝 {total('good')}（{percent(total('good'), games.length)}）・狼人勝 {total('wolves')}（{percent(total('wolves'), games.length)}）{total('third') > 0 && `・第三方勝 ${total('third')}`}</span></div>
      <div className="row" style={{ gap: '.4rem' }}>{[['people', club === 'member' && only ? '社員' : '玩家'], ['boards', '版型'], ['games', '對局']].map(([k, l]) => <button key={k} type="button" className={`btn sm grow ${view === k ? 'on' : ''}`} onClick={() => setView(k)}>{l}</button>)}{view !== 'boards' && <button type="button" className="btn sm" disabled={!games.length} onClick={download}><Download size={14} />CSV</button>}</div>
      {!games.length ? <p className="muted center-text">這段期間還沒有紀錄</p> : view === 'people' ? (
        <>
          <input className="field" placeholder="搜尋名字" aria-label="搜尋名字" value={query} onChange={(e) => setQuery(e.target.value)} />
          <div className="table-wrap"><table className="table"><thead><tr>{COLS.map((c) => <th key={c[0]} aria-sort={sort === c[0] ? 'descending' : undefined}><button type="button" className={sort === c[0] ? 'accent' : ''} onClick={() => setSort(c[0])}>{c[1]}{sort === c[0] && (c[0] === 'name' ? ' ▲' : ' ▼')}</button></th>)}</tr></thead>
            <tbody>{shown.map((x) => <tr key={x.name}>{COLS.map((c) => <td key={c[0]}>{c[2](x)}</td>)}</tr>)}</tbody></table></div>
          <p className="muted small">{only && (club === 'member' ? '只列社員；有社員參加的對局才會算進來。' : '只列社員和同意的非社員；有他們參加的對局才會算進來。')}登入過的人以帳號認人，沒登入的以名字認人。雙身分和沒有確定陣營的玩家只算出席，不算勝率。匿名投票不列入投中狼。</p>
          <details className="card"><summary>積分算法</summary><div className="grid4" style={{ marginTop: '.6rem' }}>{[['play', '每場出席'], ['win', '每勝一場'], ['hit', '每投中一次狼'], ['host', '每當一次法官']].map(([k, l]) => <label key={k} className="stack small">{l}<input className="field code" type="number" value={points[k]} onChange={(e) => setPoint(k, e.target.value)} /></label>)}</div><p className="muted small" style={{ marginTop: '.5rem' }}>只存在這台裝置，改了會立刻重算。</p></details>
        </>
      ) : view === 'boards' ? (
        <div className="table-wrap"><table className="table"><thead><tr>{['版型', '場數', '好人勝率', '狼人勝率', '平均天數', '平均時間'].map((h) => <th key={h}>{h}</th>)}</tr></thead>
          <tbody>{boards.map((b) => <tr key={b.board}><td>{b.board}</td><td>{b.total}</td><td>{percent(b.good, b.total)}</td><td>{percent(b.wolves, b.total)}</td><td>{(b.days / b.total).toFixed(1)}</td><td>{b.timed ? `${Math.round(b.minutes / b.timed)} 分` : '—'}</td></tr>)}</tbody></table></div>
      ) : games.slice(0, 100).map((g) => (
        <details key={g.id} className="card"><summary><span>{g.board}・{WIN[g.winner]}勝<span className="muted small" style={{ display: 'block', fontWeight: 400 }}>{new Date(g.at).toLocaleString('zh-TW', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false })}{g.label && `・${g.label}`}{g.host && `・法官 ${g.host}`}</span></span></summary>
          <ul className="list small" style={{ marginTop: '.5rem' }}>{g.players.map((p) => <li key={p.seat}>{p.seat} 號 {p.name}：{p.role}・{p.alive ? '存活' : '出局'}{p.win === true && '・勝'}{p.win === false && '・負'}</li>)}</ul></details>
      ))}
    </>
  );
}
