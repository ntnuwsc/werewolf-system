// 夜間結算：只算規則單純、手冊寫明的角色，其他角色由法官在「結算」調整
// 交換：狼術師先、魔術師後（手冊「魔幻對決」）。回傳「選擇的號碼 → 實際作用的號碼」
export function swapMap(swaps = {}) {
  const one = (pair, x) => (pair?.length === 2 ? (x === pair[0] ? pair[1] : x === pair[1] ? pair[0] : x) : x);
  return (x) => (x ? one(swaps['魔術師'], one(swaps['狼術師'], x)) : null);
}

// 回傳 { causes: { 座位: 'wolf' | 'poison' | 'dream' }, dreamed, notes }
export function resolveNight(night, { dreamers = [], lastDreamed = null } = {}) {
  const to = swapMap(night.swaps);
  const kill = to(night.kill);
  const guard = to(night.guard);
  const poison = to(night.poison);
  const dreamed = to(night.dream);
  const causes = {};
  const notes = [];

  if (kill) {
    const guarded = guard === kill;
    if (guarded === Boolean(night.saved)) causes[kill] = 'wolf'; // 都沒有 → 出局；同守同救 → 出局
    if (guarded && night.saved) notes.push(`同守同救：${kill} 號仍會出局。`);
  }
  if (poison) causes[poison] = 'poison';

  if (dreamed) {
    // 夢遊者免疫所有夜間傷害
    if (causes[dreamed]) { delete causes[dreamed]; notes.push(`${dreamed} 號是夢遊者，免疫今晚的傷害。`); }
    const fallen = dreamers.find((s) => causes[s]);
    if (dreamed === lastDreamed) { causes[dreamed] = 'dream'; notes.push(`${dreamed} 號連續兩晚被攝夢，被夢遊出局。`); }
    else if (fallen) { causes[dreamed] = 'dream'; notes.push(`攝夢人 ${fallen} 號出局，${dreamed} 號被夢遊出局。`); }
  }
  return { causes, dreamed, notes };
}
