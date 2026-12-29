import { load, save } from './storage';
import { CAMP, campOf } from './handbook';

// 私人筆記的資料。只存在這台裝置，不會送到伺服器
// { board: undefined｜null｜版型名稱, last: 最多看到第幾天, tags: 自訂標記, seats: { 號碼: { role, claim, checks: [{ night, target, result }], badge: 警徽流, tags, run, text: { up, d1, d2… } } }, free: { up, d1… } }
const STORE = 'f2f_notes';
export const EMPTY = { last: 1, tags: [], seats: {}, free: {} };
export const readNotes = (key) => { const n = load(STORE); return n?.key === key && n.data?.seats ? { ...EMPTY, ...n.data } : EMPTY; };
export const writeNotes = (key, data) => save(STORE, { key, data });

// 還不確定是哪個角色時用的模糊身分
export const VAGUE = [['好人', 'var(--ok)'], ['神', CAMP.god.color], ['民', CAMP.villager.color], ['狼', CAMP.wolf.color], ['第三方', CAMP.third.color]];
export const roleColor = (role, custom) => VAGUE.find((v) => v[0] === role)?.[1] || CAMP[campOf(role, custom)].color;
// 標記名稱照社團手冊的術語表
export const TAGS = ['金水', '銀水', '銅水', '查殺', '悍跳', '衝鋒', '倒鉤', '焦點位'];
export const RUN = { up: '上警', quit: '退水' };

export const daysOf = (last) => ['up', ...Array.from({ length: last }, (_, i) => `d${i + 1}`)];
export const dayLabel = (d) => (d === 'up' ? '警上' : `第 ${d.slice(1)} 天`);
export const isBlank = (x) => !x || !(x.role || x.claim || x.checks?.length || x.badge || x.run || x.tags?.length || Object.values(x.text || {}).some(Boolean));

/* ---------- 自動整理（做法和工具箱相同） ---------- */
// 票型：直接用法官存檔的投票。匿名投票不會給投票的人，所以不列入
export const voteRounds = (history = []) => history.map((v) => ({
  label: v.type === 'sheriff' ? `警長投票${v.title.includes('PK') ? '（PK）' : ''}` : v.title.replace(' 放逐投票', ''),
  ballots: Object.fromEntries(v.records.flatMap((r) => r.voters.map((x) => [x.seat, r.target])))
})).filter((r) => Object.keys(r.ballots).length);
// 某個人和其他人投給同一個對象的次數，多的排前面
export function sameVotes(rounds, seat, seats) {
  return seats.filter((s) => s !== seat).map((s) => {
    const both = rounds.filter((r) => r.ballots[seat] && r.ballots[s]);
    return { seat: s, same: both.filter((r) => r.ballots[s] === r.ballots[seat]).length, shared: both.length };
  }).filter((x) => x.same > 0).sort((a, b) => b.same - a.same || a.shared - b.shared || a.seat - b.seat);
}
const okCheck = (c) => c.target && c.result;
// 有自稱、報查驗或警徽流的人
export const claimLines = (data, seats) => seats.map((s) => [s, data.seats[s] || {}]).filter(([, n]) => n.claim || n.checks?.some(okCheck) || n.badge)
  .map(([s, n]) => ({ seat: s, claim: n.claim, text: [(n.checks || []).filter(okCheck).map((c) => `第 ${c.night} 夜 ${c.target} 號${c.result}`).join('、'), n.badge && `警徽流 ${n.badge}`].filter(Boolean).join('；') }));
// 別人報給這個號碼的查驗，例如「3 號報金水」
export const reportsOn = (data, seat, seats) => seats.flatMap((s) => (data.seats[s]?.checks || []).filter((c) => okCheck(c) && c.target === seat).map((c) => `${s} 號報${c.result}`));
export const wolfPit = (data, seats, custom) => seats.filter((s) => { const r = data.seats[s]?.role; return r && (r === '狼' || (!VAGUE.some((v) => v[0] === r) && campOf(r, custom) === 'wolf')); });
export const roundText = (r) => { const to = {}; Object.entries(r.ballots).forEach(([v, t]) => { (to[t] ||= []).push(v); }); return `${r.label}：${Object.entries(to).map(([t, v]) => `${t} 號 ${v.length} 票（${v.join('、')}）`).join('；')}`; };

export function notesText({ data, seats, me, isOut, boardName, rounds, custom }) {
  const run = (k) => seats.filter((s) => data.seats[s]?.run === k).join('、');
  const pit = wolfPit(data, seats, custom);
  const block = (title, lines) => (lines.length ? [`【${title}】`, ...lines, ''] : []);
  return [
    `狼人殺筆記\u3000${boardName || '自訂配置'}（${seats.length} 人）${me ? `\u3000我是 ${me} 號` : ''}`, '',
    ...block('身分', seats.filter((s) => { const n = data.seats[s]; return n?.role || n?.tags?.length || isOut(s); }).map((s) => { const n = data.seats[s] || {}; return `${s} 號：${[n.role, ...(n.tags || []), isOut(s) && '已出局'].filter(Boolean).join('・')}`; })),
    ...block('狼坑', pit.length ? [pit.join('、')] : []),
    ...block('警上', [run('up') && `上警：${run('up')}`, run('quit') && `退水：${run('quit')}`].filter(Boolean)),
    ...block('起跳與查驗', claimLines(data, seats).map((c) => `${c.seat} 號${c.claim ? `跳${c.claim}` : ''}${c.text ? `：${c.text}` : ''}`)),
    ...daysOf(data.last).flatMap((d) => block(dayLabel(d), [...seats.filter((s) => data.seats[s]?.text?.[d]).map((s) => `${s} 號：${data.seats[s].text[d]}`), ...(data.free[d] ? [`整體：${data.free[d]}`] : [])])),
    ...block('票型', rounds.map(roundText))
  ].join('\n').trim();
}
