// 主控端的統計：全部由對局紀錄算出，不另外存一份
export const DEFAULT_POINTS = { play: 1, win: 2, hit: 0, host: 1 };

// 同名視為同一人；選「學期」以 2 月和 8 月為界
export function inRange(at, range, now = new Date()) {
  if (range === 'all') return true;
  const d = new Date(at);
  if (range === 'today') return d.toDateString() === now.toDateString();
  if (range === 'month') return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
  const start = now.getMonth() >= 7 ? new Date(now.getFullYear(), 7, 1) : now.getMonth() >= 1 ? new Date(now.getFullYear(), 1, 1) : new Date(now.getFullYear() - 1, 7, 1);
  return d >= start;
}

// 社員：帳號在試算表勾了「社員」或「幹部」，或名字在「名冊」。同意的非社員：勾了「同意的非社員」。
// people 由伺服器給，改勾選後舊紀錄也會跟著重算
export const hasMembers = (people) => Boolean(people?.ids?.length || people?.names?.length || people?.guestIds?.length);
export function memberCheck(people, withGuests = false) {
  const ids = new Set(people?.ids || []);
  const names = new Set(people?.names || []);
  const guestIds = new Set(people?.guestIds || []);
  const guestNames = new Set(people?.guestNames || []);
  const member = (p) => (p.account ? ids.has(p.account) : names.has(p.name));
  const guest = (p) => !member(p) && (p.account ? guestIds.has(p.account) : guestNames.has(p.name));
  const player = (p) => member(p) || (withGuests && guest(p));
  return { player, guest, name: (name) => player({ name }) };
}

// only 有給時，只算名單上的人
export function playerStats(games, points = DEFAULT_POINTS, only = null) {
  const map = new Map();
  const get = (name) => { if (!map.has(name)) map.set(name, { name, played: 0, judged: 0, won: 0, wolf: 0, wolfWon: 0, good: 0, goodWon: 0, votes: 0, hits: 0, speech: 0, spoke: 0, hosted: 0, last: null, guest: false }); return map.get(name); };
  // 登入過的社員以帳號認人，用最近一次的名字；沒登入的以名字認人
  const latest = new Map();
  [...games].sort((a, b) => new Date(a.at) - new Date(b.at)).forEach((g) => g.players.forEach((p) => { if (p.account) latest.set(p.account, p.name); }));
  games.forEach((g) => {
    if (g.host && (!only || only.name(g.host))) { const x = get(g.host); x.hosted += 1; if (only?.guest({ name: g.host })) x.guest = true; }
    g.players.forEach((p) => {
      if (only && !only.player(p)) return;
      const x = get(latest.get(p.account) || p.name);
      x.played += 1;
      if (only?.guest(p)) x.guest = true;
      if (!x.last || new Date(g.at) > new Date(x.last)) x.last = g.at;
      if (p.win !== null && p.win !== undefined && p.win !== '') {
        const side = p.camp === 'wolf' ? 'wolf' : p.camp === 'third' ? null : 'good';
        x.judged += 1;
        if (p.win) x.won += 1;
        if (side) { x[side] += 1; if (p.win) x[`${side}Won`] += 1; }
        // 投票命中只看好人陣營，狼人投隊友不算本事
        if (side === 'good') { x.votes += Number(p.votes) || 0; x.hits += Number(p.votesOnWolf) || 0; }
      }
      if (p.speech > 0) { x.speech += Number(p.speech); x.spoke += 1; }
    });
  });
  return [...map.values()].map((x) => ({ ...x, points: x.played * points.play + x.won * points.win + x.hits * points.hit + x.hosted * points.host }));
}

export function boardStats(games) {
  const map = new Map();
  games.forEach((g) => {
    if (!map.has(g.board)) map.set(g.board, { board: g.board, total: 0, good: 0, wolves: 0, third: 0, days: 0, minutes: 0, timed: 0 });
    const x = map.get(g.board);
    x.total += 1;
    if (g.winner in x) x[g.winner] += 1;
    x.days += Number(g.days) || 0;
    if (g.minutes) { x.minutes += Number(g.minutes); x.timed += 1; }
  });
  return [...map.values()].sort((a, b) => b.total - a.total);
}

// 開頭是 = + - @ 的名字加單引號，避免在試算表被當成公式
export const toCsv = (rows) => `\ufeff${rows.map((r) => r.map((v) => { const s = String(v ?? ''); return `"${(/^[=+\-@]/.test(s) && Number.isNaN(Number(s)) ? `'${s}` : s).replace(/"/g, '""')}"`; }).join(',')).join('\r\n')}`;
