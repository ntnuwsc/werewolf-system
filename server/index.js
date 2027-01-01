const crypto = require('crypto');
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');

const app = express();
const server = http.createServer(app);
app.use(cors());
app.get('/', (_req, res) => res.send('狼人殺輔助程式伺服器運作中'));
app.get('/health', (_req, res) => res.json({ ok: true, rooms: Object.keys(rooms).length }));

const io = new Server(server, {
  cors: { origin: '*', methods: ['GET', 'POST'] },
  pingInterval: 10000, // 約 18 秒內就能發現玩家斷線
  pingTimeout: 8000,
  maxHttpBufferSize: 300000
});

const rooms = Object.create(null);
const ROOM_IDLE_MS = 12 * 60 * 60 * 1000;
const DUAL_ORDER_SECONDS = 30;
const MAX_ROOMS = 300;
const ADMIN_KEY = (process.env.ADMIN_KEY || '').trim().length >= 8 ? process.env.ADMIN_KEY.trim() : null; // 主控端密碼，沒設定就停用
const CAMPS = ['wolf', 'god', 'villager', 'variable', 'third'];

/* ---------- 小工具 ---------- */
class UserError extends Error {
  constructor(message, code = 'error') { super(message); this.code = code; }
}
const token = () => crypto.randomBytes(18).toString('base64url');
const text = (v, max = 20) => String(v ?? '').trim().slice(0, max);
const newPin = () => String(crypto.randomInt(100000, 1000000));
const sameToken = (a, b) => typeof a === 'string' && typeof b === 'string' && a.length > 0 && a === b;

function newRoomCode() {
  let code;
  do { code = String(crypto.randomInt(100000, 1000000)); } while (rooms[code]);
  return code;
}

function shuffle(list) {
  const arr = [...list];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = crypto.randomInt(i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

const seatList = (room) => Array.from({ length: room.totalSeats }, (_, i) => i + 1);
const perSeat = (room) => (room.isDualRole ? 2 : 1);
const cardsNeeded = (room) => room.totalSeats * perSeat(room);
const isAlive = (room, seat) => Boolean(room.playerStatus[seat]?.isAlive);
const playerAtSeat = (room, seat) => room.players[room.seats[seat]?.playerToken] || null;

function requireSeat(room, seat) {
  const n = Number(seat);
  if (!Number.isInteger(n) || n < 1 || n > room.totalSeats) throw new UserError('座位號碼不正確');
  return n;
}
function requireInGame(room) {
  if (room.status !== 'in-game') throw new UserError('對局還沒開始');
}
// 公布結果後局面就固定，避免賽後誤觸
function requirePlaying(room) {
  requireInGame(room);
  if (room.gameResult) throw new UserError('對局已經結束。要修改請先按「復原」');
}

/* ---------- 陣營與勝負 ---------- */
// 陣營由法官端依社團手冊帶入；手冊沒有的自訂角色才用名稱推測
function campOf(room, role) {
  if (!role) return 'god';
  if (Object.hasOwn(room.roleCamps, role)) return room.roleCamps[role];
  if (role.includes('狼')) return 'wolf';
  return role === '平民' ? 'villager' : 'god';
}

// 混血兒、野孩子、被感染的玩家等陣營會改變，法官可以單獨調整某個座位的陣營
const seatCamp = (room, seat, role) => room.seatCamps[seat] || campOf(room, role);

// 某個座位「還在場上」的身分牌（雙身分時，還沒翻到的第二張也算）
// 翻牌的白痴仍在場，但手冊規定視為死亡，狼人不必追刀
function remainingCards(room, seat) {
  if (!isAlive(room, seat) || room.revealed[seat]) return [];
  const dual = room.playerDualRoles[seat];
  if (dual) return dual.roles.slice(dual.activeIndex);
  return [room.draftRoles[seat]];
}

// 目前生效的身分：序位扣命只有一張，雙能並存是手上剩下的全部
const activeCards = (room, seat) => (room.isDualRole && room.dualMode === 'both' ? remainingCards(room, seat) : [room.draftRoles[seat]]);

function countCamps(room) {
  const c = { wolves: 0, gods: 0, villagers: 0, others: 0 };
  seatList(room).forEach((seat) => remainingCards(room, seat).forEach((role) => {
    const camp = seatCamp(room, seat, role);
    if (camp === 'wolf') c.wolves++;
    else if (camp === 'god') c.gods++;
    else if (camp === 'villager') c.villagers++;
    else c.others++;
  }));
  return c;
}

// 只給法官「建議」，由法官確認後才會公布勝負與全場身分
function updateSuggestion(room) {
  room.suggestion = null;
  if (room.status !== 'in-game' || room.gameResult) return;
  const now = countCamps(room);
  const start = room.initialCounts;
  const goodWins = start.wolves > 0 && now.wolves === 0;
  let wolfReason = '';
  if (room.winRule === 'all_kill') {
    if (now.gods + now.villagers === 0) wolfReason = '好人全部出局（屠城）';
  } else if (start.gods > 0 && now.gods === 0) wolfReason = '神職全部出局（屠邊）';
  else if (start.villagers > 0 && now.villagers === 0) wolfReason = '平民全部出局（屠邊）';
  if (!goodWins && !wolfReason) { room.dismissedKey = null; return; }

  const key = JSON.stringify(now);
  if (room.dismissedKey === key) return;
  const notes = [];
  if (goodWins && wolfReason) notes.push('雙方同時達成條件，請依「狼刀在先」等規則判斷。');
  if (room.guns.some((g) => g.can !== false)) notes.push('還有開槍沒處理，請先處理再判斷。');
  if (now.others > 0) notes.push('場上還有第三方或變動陣營，請依版型的獲勝條件判斷。');
  room.suggestion = {
    key,
    winner: goodWins && wolfReason ? null : goodWins ? 'good' : 'wolves',
    reason: [goodWins && '狼人全部出局', wolfReason].filter(Boolean).join('；'),
    notes
  };
}

/* ---------- 發牌 ---------- */
// 雙身分發牌：至少一人拿到兩張平民；雙能並存時，狼人不能同時拿到神職或第三方
function dealPairs(room, cards) {
  const seats = room.totalSeats;
  const wantVillagers = cards.filter((c) => c === '平民').length >= 2;
  const good = (d) => {
    let twin = !wantVillagers;
    for (let i = 0; i < seats; i++) {
      const [x, y] = [d[i * 2], d[i * 2 + 1]];
      if (x === '平民' && y === '平民') twin = true;
      if (room.dualMode === 'both') {
        const c = [campOf(room, x), campOf(room, y)];
        if (c.includes('wolf') && c.some((k) => !['wolf', 'villager'].includes(k))) return false;
      }
    }
    return twin;
  };
  for (let i = 0; i < 3000; i++) { const d = shuffle(cards); if (good(d)) return d; }
  // 隨機抽不到就直接配：先留一組雙平民，狼人優先配平民
  const by = (f) => shuffle(cards.filter(f));
  const wolves = by((c) => campOf(room, c) === 'wolf');
  const plain = by((c) => campOf(room, c) === 'villager');
  const rest = by((c) => !['wolf', 'villager'].includes(campOf(room, c)));
  const pairs = [];
  if (wantVillagers) { for (let k = 0; k < 2; k++) plain.splice(plain.indexOf('平民'), 1); pairs.push(['平民', '平民']); }
  while (wolves.length) pairs.push(shuffle([wolves.pop(), plain.pop() ?? wolves.pop() ?? rest.pop()]));
  const left = shuffle([...plain, ...rest]);
  while (left.length) pairs.push([left.pop(), left.pop()]);
  const d = shuffle(pairs).flat();
  if (d.length !== cards.length || d.includes(undefined) || !good(d)) throw new UserError('這個配置沒辦法避開「狼人＋神職」，請增加平民或改用序位扣命');
  return d;
}

function deal(room, config) {
  const need = cardsNeeded(room);
  const clean = (list) => (Array.isArray(list) ? list : []).slice(0, 80).map((r) => text(r)).filter(Boolean);
  const pool = config.poolConfig?.isPoolMode ? config.poolConfig : null;
  let cards;
  let undrawn = [];
  let guaranteed = [];
  let poolRoles = [];

  if (pool) {
    guaranteed = clean(pool.guaranteedRoles);
    poolRoles = clean(pool.poolRoles);
    const fromPool = need - guaranteed.length;
    if (fromPool < 0) throw new UserError(`固定身分超過 ${need} 張`);
    if (poolRoles.length < fromPool) throw new UserError('備選身分的張數不夠');
    const mixed = shuffle(poolRoles);
    cards = [...guaranteed, ...mixed.slice(0, fromPool)];
    undrawn = mixed.slice(fromPool);
  } else {
    cards = clean(config.roles);
    if (cards.length !== need) throw new UserError(`這局需要 ${need} 張身分牌，目前是 ${cards.length} 張`);
  }

  room.deal = room.isDualRole ? dealPairs(room, cards) : shuffle(cards);
  room.undrawnRoles = undrawn;
  room.boardConfig = pool ? [...guaranteed, ...poolRoles] : [...cards];
  room.poolConfig = pool ? { isPoolMode: true, guaranteedRoles: guaranteed, poolRoles, totalPoolCount: poolRoles.length, neededFromPool: need - guaranteed.length } : null;
  room.status = 'draft';
}

/* ---------- 發言計時 ---------- */
// 只傳剩餘毫秒，各手機自己倒數；手機時鐘不準也不影響
const timerLeft = (room) => (room.timer.endAt ? Math.max(0, room.timer.endAt - Date.now()) : room.timer.left * 1000);
const timerView = (room) => ({ length: room.timer.length, msLeft: timerLeft(room), running: Boolean(room.timer.endAt) && timerLeft(room) > 0 });
// 計時器跑的時間算進目前發言的人；忘記按下一位時，最多多算 2 分鐘
function bankSpeech(room) {
  const t = room.timer;
  if (t.since && t.speaker) {
    const ms = Math.min(Date.now() - t.since, (t.budget || 0) + 120000);
    room.speech[t.speaker] = (room.speech[t.speaker] || 0) + Math.max(0, Math.round(ms / 1000));
  }
  t.since = null;
}
function startTimer(room, seconds) {
  bankSpeech(room);
  const now = Date.now();
  Object.assign(room.timer, { endAt: now + seconds * 1000, since: now, budget: seconds * 1000, speaker: room.enableSpeechQueue ? room.speechQueue[room.currentSpeakerIndex] ?? null : null });
}
const stopTimer = (room) => { bankSpeech(room); room.timer.left = room.timer.length; room.timer.endAt = null; };

/* ---------- 復原 ---------- */
const UNDO_FIELDS = ['phase', 'stage', 'dayNumber', 'sheriffSeat', 'sheriffElectionDone', 'playerStatus', 'playerDualRoles', 'draftRoles', 'seatCamps',
  'voteHistory', 'log', 'used', 'pendingCasualties', 'nightInfo', 'guns', 'dismissedKey', 'gameResult', 'scratch', 'revealed'];
const snapshot = (room) => structuredClone(Object.fromEntries(UNDO_FIELDS.map((k) => [k, room[k]])));

/* ---------- 開槍 ---------- */
// 依社團手冊：獵人、狼王只有被狼刀或放逐出局才能開槍；白狼王在自爆時發動
function gunCheck(room, seat, role, cause) {
  const king = ['狼王', '覺醒狼王'].includes(role);
  // 機械狼學到獵人後，開槍條件和獵人相同
  if (role === '機械狼' && room.used.learned?.['機械狼'] === '獵人') role = '獵人';
  if (role === '白狼王') return cause === 'explode' ? { can: true, why: '自爆時可以帶走一名玩家' } : null;
  if (role !== '獵人' && !king) return null;
  if (cause === 'dream' && role === '獵人') return { can: false, why: '被夢遊出局，不能開槍' };
  if (cause === 'poison') return { can: false, why: '被毒出局，不能開槍' };
  if (cause === 'fear') return { can: false, why: '當晚被夢魘恐懼，失去技能，不能開槍' };
  if (cause === 'follow') return { can: false, why: '跟隨出局，不能開槍' };
  if (cause === 'explode') return null; // 自爆不能開槍，不用另外提醒
  // 手冊：殉情的獵人或狼王無法開槍（沒有寫到覺醒狼王）
  if (cause === 'charm') return role === '覺醒狼王' ? { can: null, why: '殉情出局，請依角色互動判定決定' } : { can: false, why: '殉情出局，不能開槍' };
  if (king && countCamps(room).wolves === 0) return { can: false, why: '是場上最後一名狼人，不能開槍' };
  // 社長確認（2027-01-01）：獵人代替小紅帽出局、被潛行者暗殺可以開槍；被黑蝙蝠反彈不能
  if (role === '獵人' && cause === 'hood') return { can: true, why: '代替小紅帽出局，可以開槍' };
  if (role === '獵人' && cause === 'stalk') return { can: true, why: '被潛行者暗殺出局，可以開槍' };
  if (role === '獵人' && cause === 'bounce') return { can: false, why: '被黑蝙蝠反彈出局，不能開槍' };
  if (cause === 'wolf') return { can: true, why: '被狼人擊殺出局，可以開槍' };
  if (cause === 'exile') return { can: true, why: '被放逐出局，可以開槍' };
  return { can: null, why: '不是狼刀或放逐造成的出局，請依角色互動判定決定' };
}
function flagGun(room, seat, role, cause) {
  const { bound, idols } = room.used;
  // 尋香魅影：到下一晚前，綁定的一方出局，另一方跟隨出局
  if (bound?.includes(seat)) {
    const other = bound.find((s) => s !== seat);
    room.used.bound = null;
    room.used.once = { ...room.used.once, 尋香魅影: true };
    if (isAlive(room, other)) room.guns.push({ seat, role, kind: 'bind', target: other, shots: 1, can: true, why: `和 ${other} 號被尋香魅影綁定，${other} 號會跟隨出局` });
  }
  // 覺醒孤獨少女：偶像被放逐就轉為狼人，其他原因出局就繼承身分
  const girl = seatList(room).find((s) => room.draftRoles[s] === '覺醒孤獨少女');
  if (girl && !room.isDualRole && idols?.['覺醒孤獨少女'] === seat && isAlive(room, girl) && !room.used.once?.['孤獨少女轉變']) {
    room.guns.push({ seat, role, kind: 'heir', target: girl, turn: cause === 'exile', shots: 1, can: true, why: cause === 'exile' ? `偶像被放逐，${girl} 號覺醒孤獨少女轉變為狼人陣營` : `偶像出局，${girl} 號覺醒孤獨少女繼承「${role}」` });
  }
  // 狼美人出局，被魅惑的玩家殉情；騎士決鬥除外
  const charmed = room.used.charmed;
  if (role === '狼美人' && charmed && charmed !== seat && isAlive(room, charmed)) {
    room.guns.push({ seat, role, kind: 'charm', target: charmed, shots: 1, can: cause !== 'duel', why: cause === 'duel' ? `被騎士決鬥，${charmed} 號不會殉情` : `${charmed} 號被魅惑，會殉情出局` });
    return;
  }
  const check = gunCheck(room, seat, role, cause);
  if (check) room.guns.push({ seat, role, shots: role === '覺醒狼王' ? 2 : 1, ...check });
}
// 記住誰在第幾天、因為什麼出局。狼外婆的隱身和遺志要用
const noteOut = (room, seat, cause) => { room.used.outs = { ...room.used.outs, [seat]: { day: room.dayNumber, cause } }; };
// 出局並檢查能不能開槍
function knock(room, seat, cause) {
  const role = room.draftRoles[seat];
  const result = knockOut(room, seat);
  if (result === 'out') noteOut(room, seat, cause);
  if (result) flagGun(room, seat, role, cause);
  return result;
}

/* ---------- 傳給每個人的畫面資料 ---------- */
// 玩家只會收到公開資訊；身分、金鑰、密碼都不會出現在這裡
function publicView(room) {
  const started = room.status === 'in-game';
  const seats = {};
  seatList(room).forEach((s) => {
    const seat = room.seats[s];
    seats[s] = seat ? { nickname: seat.nickname, online: Boolean(playerAtSeat(room, s)?.socketId), waiting: !seat.playerToken } : null;
  });
  return {
    roomCode: room.roomCode,
    status: started ? 'in-game' : 'lobby',
    phase: room.phase,
    stage: room.stage,
    dayNumber: room.dayNumber,
    totalSeats: room.totalSeats,
    winRule: room.winRule,
    enableSheriff: room.enableSheriff,
    sheriffSeat: room.sheriffSeat,
    sheriffElectionDone: room.sheriffElectionDone,
    enableSpeechQueue: room.enableSpeechQueue,
    speechQueue: room.speechQueue,
    currentSpeaker: room.speechQueue[room.currentSpeakerIndex] ?? null,
    isDualRole: room.isDualRole,
    dualMode: room.dualMode,
    label: room.label,
    revealed: room.revealed,
    seats,
    playerStatus: room.playerStatus,
    // 匿名投票只公開票數，不公開誰投誰
    voteHistory: room.voteHistory.map((v) => (v.anonymous
      ? { ...v, records: v.records.map((x) => ({ ...x, voters: [] })), abstains: [], abstainCount: v.abstains.length } : v)),
    ballot: room.ballot ? { id: room.ballot.id, type: room.ballot.type, isPk: room.ballot.isPk, anonymous: room.ballot.anonymous, call: room.ballot.call, targets: room.ballot.targets } : null,
    boardName: started ? room.boardName : '',
    boardConfig: started ? room.boardConfig : [],
    poolConfig: started ? room.poolConfig : null,
    roleCamps: started ? room.roleCamps : {},
    gameResult: room.gameResult,
    round: started ? crypto.createHash('sha256').update(String(room.gameId)).digest('hex').slice(0, 12) : null, // 私人筆記用來分辨是不是同一局；不直接給紀錄編號
    timer: timerView(room)
  };
}

function playerView(room, player) {
  const seat = player.seatNumber;
  const started = room.status === 'in-game';
  const dual = started && seat ? room.playerDualRoles[seat] : null;
  const out = started && seat && !isAlive(room, seat);
  return {
    ...publicView(room),
    nickname: player.nickname,
    mySeat: seat || null,
    myRole: started && seat ? room.draftRoles[seat] || null : null,
    myVote: room.ballot && seat ? { canVote: room.ballot.voters.includes(seat), sent: Object.hasOwn(room.ballot.votes, seat) } : null,
    myDual: dual ? { ...dual, secondsLeft: Math.max(0, Math.ceil((room.dualDeadline - Date.now()) / 1000)) } : null,
    ghostRoles: out ? fullRoles(room) : null,
    log: out || room.gameResult ? room.log : null, // 出局後可以看夜間軌跡
    // 公布結果後，玩家也能看完整復盤
    ...(room.gameResult ? { undrawnRoles: room.undrawnRoles, seatCamps: room.seatCamps, speech: room.speech, hostName: room.hostName } : {})
  };
}

function hostView(room) {
  return {
    ...publicView(room),
    status: room.status,
    password: room.password,
    hostPin: room.hostPin,
    voteHistory: room.voteHistory,
    ballot: room.ballot ? { ...room.ballot, votes: undefined, sent: Object.keys(room.ballot.votes).map(Number) } : null,
    log: room.log,
    speech: room.speech,
    hostName: room.hostName,
    boardName: room.boardName,
    boardConfig: room.boardConfig,
    poolConfig: room.poolConfig,
    roleCamps: room.roleCamps,
    rawConfig: room.rawConfig,
    enableSubstitute: room.enableSubstitute,
    isSimpleMode: room.isSimpleMode,
    deal: room.deal,
    undrawnRoles: room.undrawnRoles,
    draftRoles: room.draftRoles,
    playerDualRoles: room.playerDualRoles,
    seatCamps: room.seatCamps,
    counts: room.status === 'in-game' ? countCamps(room) : null,
    used: room.used,
    guns: room.guns,
    undoLabel: room.undo.at(-1)?.label || null,
    pendingCasualties: room.pendingCasualties,
    suggestion: room.suggestion,
    scratch: room.scratch,
    scratchSeq: room.scratchSeq,
    recordOn: Boolean(RECORD_URL || ADMIN_KEY),
    recordStatus: room.recordStatus
  };
}

function fullRoles(room) {
  const all = {};
  seatList(room).forEach((s) => { all[s] = room.playerDualRoles[s] ? room.playerDualRoles[s].roles.join('＋') : room.draftRoles[s]; });
  return all;
}

// 房間有任何變動就呼叫這裡，所有人的畫面都由同一份資料產生
function push(room) {
  room.lastActive = Date.now();
  if (room.hostSocketId) {
    io.to(room.hostSocketId).emit('host:state', { state: hostView(room), backup: makeBackup(room) });
  }
  Object.values(room.players).forEach((p) => {
    if (p.socketId) io.to(p.socketId).emit('player:state', playerView(room, p));
  });
  const watching = screens.get(room.roomCode);
  if (watching?.size) { const view = publicView(room); watching.forEach((id) => io.to(id).emit('screen:state', view)); }
  touchAdmin();
}
function removeRoom(room, message) {
  if (message) io.to(room.roomCode).emit('room:closed', message);
  io.in(room.roomCode).socketsLeave(room.roomCode);
  delete rooms[room.roomCode];
  touchAdmin();
}

/* ---------- 大螢幕：只有公開資訊 ---------- */
const screens = new Map(); // 房號 → 連線編號

/* ---------- 主控端 ----------
   只看得到公開進度，看不到任何人的身分，社長自己也能下場玩 */
const adminSockets = new Map(); // 連線編號 → 登入憑證
let adminTimer = null;
function touchAdmin() {
  if (!adminSockets.size || adminTimer) return;
  adminTimer = setTimeout(() => { adminTimer = null; const view = adminView(); adminSockets.forEach((t, id) => { if (isAdmin(t)) io.to(id).emit('admin:state', view); else adminSockets.delete(id); }); }, 300);
}
const adminView = () => ({
  now: Date.now(),
  recordOn: Boolean(RECORD_URL),
  rooms: Object.values(rooms).sort((a, b) => a.createdAt - b.createdAt || a.label.localeCompare(b.label)).map((r) => ({
    roomCode: r.roomCode, label: r.label, hostName: r.hostName, hostOnline: Boolean(r.hostSocketId), hasHost: r.hasHost, hasPassword: Boolean(r.password),
    status: r.status, phase: r.phase, stage: r.stage, dayNumber: r.dayNumber, boardName: r.status === 'in-game' ? r.boardName || '自訂配置' : '',
    totalSeats: r.totalSeats, isDualRole: r.isDualRole, createdAt: r.createdAt, startedAt: r.status === 'in-game' ? r.log[0]?.at || null : null, lastActive: r.lastActive,
    winner: r.gameResult?.winner || null, sheriffSeat: r.sheriffSeat, speaker: r.enableSpeechQueue ? r.speechQueue[r.currentSpeakerIndex] ?? null : null, timer: timerView(r),
    seats: seatList(r).map((n) => (r.seats[n] ? { n, name: r.seats[n].nickname, online: Boolean(playerAtSeat(r, n)?.socketId), alive: r.status === 'in-game' ? isAlive(r, n) : null } : { n, name: null, alive: r.status === 'in-game' ? isAlive(r, n) : null }))
  }))
});
// 憑證＝到期時間.簽章；用幹部帳號登入時，中間多一段帳號代碼
const adminSign = (body) => crypto.createHmac('sha256', ADMIN_KEY).update(`admin.${body}`).digest('base64url');
const adminToken = (id) => { const exp = Date.now() + 12 * 60 * 60 * 1000; const body = id ? `${exp}.${id}` : `${exp}`; return `${body}.${adminSign(body)}`; };
function isAdmin(t) {
  if (!ADMIN_KEY) return false;
  const part = text(t, 200).split('.');
  const sign = part.pop();
  if (part.length < 1 || part.length > 2 || !(Number(part[0]) > Date.now()) || !sign) return false;
  const a = Buffer.from(sign);
  const b = Buffer.from(adminSign(part.join('.')));
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return false;
  if (!part[1]) return true;
  // 幹部帳號：在主控端取消會立刻失效；直接改試算表的話，最慢 5 分鐘失效
  refreshClub();
  return club.officers.has(part[1]);
}
// 社長：用共用密碼登入的人。幹部帳號不能指定或移除幹部
const isHead = (t) => isAdmin(t) && text(t, 200).split('.').length === 2;
const adminGuard = { fails: 0, until: 0 };
// 最近的對局留在記憶體，沒有試算表也能看當天的統計；伺服器重新啟動就會清空
const recent = [];
const remember = (game) => { forget(game.id); recent.push(game); if (recent.length > 300) recent.shift(); };
const forget = (id) => { const i = recent.findIndex((g) => g.id === id); if (i >= 0) recent.splice(i, 1); };
let pastGames = { at: 0, games: [] };
async function allGames() {
  if (RECORD_URL && Date.now() - pastGames.at > 60 * 1000) {
    const r = await callSheet({ type: 'history' });
    pastGames = { at: Date.now(), games: Array.isArray(r.games) ? r.games : [] };
  }
  const map = new Map(pastGames.games.map((g) => [g.id, g]));
  recent.forEach((g) => map.set(g.id, g));
  return [...map.values()].sort((a, b) => new Date(b.at) - new Date(a.at));
}
// 對局紀錄只給法官看
const note = (room, content) => room.log.push({ at: Date.now(), day: room.dayNumber, phase: room.phase, text: content });
const outText = (seat, result) => `${seat} 號${result === 'life' ? '第一身分' : ''}出局`;
const effect = (room, type, data = {}) => io.to(room.roomCode).emit('effect', { type, ...data });

/* ---------- 社團試算表：對局紀錄與名冊 ----------
   網址放在環境變數 RECORD_URL，沒有設定就整個停用。對應的試算表程式在 sheet/Code.gs */
const RECORD_URL = /^https?:\/\//.test(process.env.RECORD_URL || '') ? process.env.RECORD_URL : null;
const RETRY_MS = process.env.RECORD_RETRY_MS ? [Number(process.env.RECORD_RETRY_MS)] : [4000, 20000];
const wait = (ms) => new Promise((r) => { setTimeout(r, ms); });
async function callSheet(payload) {
  const res = await fetch(RECORD_URL, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload), signal: AbortSignal.timeout(25000) });
  const body = await res.text();
  let json;
  try { json = JSON.parse(body); } catch { throw new Error(sheetProblem(res.status)); }
  if (!json.ok) throw new Error(json.error || '試算表沒有接受');
  return json;
}
// Google 回傳網頁而不是資料時，說明最可能的原因。不寫出網址，因為網址等於寫入權限
function sheetProblem(status) {
  if (/\/macros\/library\//.test(RECORD_URL)) return 'RECORD_URL 貼成「資料庫」的網址了，要用「網頁應用程式」那個（/exec 結尾）';
  if (!/\/exec$/.test(RECORD_URL)) return 'RECORD_URL 不是 /exec 結尾，請重新複製「網頁應用程式」的網址';
  return `Google 沒有執行試算表程式（${status}），通常是還沒授權：請在 Apps Script 執行一次 setup 並允許`;
}

/* ---------- 社員帳號 ----------
   用 Google 或 LINE 登入，只向對方確認「是同一個人」，不存信箱。
   名字存在試算表，所以要有 RECORD_URL 才會啟用。兩個 ID 都是公開資料，不是密碼 */
const GOOGLE_CLIENT_ID = /^[\w-]+\.apps\.googleusercontent\.com$/.test(process.env.GOOGLE_CLIENT_ID || '') ? process.env.GOOGLE_CLIENT_ID : null;
const LINE_LIFF_ID = /^\d+-\w+$/.test(process.env.LINE_LIFF_ID || '') ? process.env.LINE_LIFF_ID : null;
const GOOGLE_VERIFY_URL = process.env.GOOGLE_VERIFY_URL || 'https://oauth2.googleapis.com/tokeninfo';
const LINE_VERIFY_URL = process.env.LINE_VERIFY_URL || 'https://api.line.me/oauth2/v2.1/verify';
const MEMBER_DAYS = 90;
const memberKey = RECORD_URL ? crypto.createHash('sha256').update(`member|${RECORD_URL}`).digest() : null;
const memberSign = (id, exp) => crypto.createHmac('sha256', memberKey).update(`${id}.${exp}`).digest('base64url');
const memberToken = (id) => { const exp = Date.now() + MEMBER_DAYS * 24 * 60 * 60 * 1000; return `${id}.${exp}.${memberSign(id, exp)}`; };
function memberId(t) {
  if (!memberKey) return null;
  const [id, exp, sign] = text(t, 200).split('.');
  if (!/^A[0-9a-f]{20}$/.test(id || '') || !(Number(exp) > Date.now()) || !sign) return null;
  const a = Buffer.from(sign);
  const b = Buffer.from(memberSign(id, exp));
  return a.length === b.length && crypto.timingSafeEqual(a, b) ? id : null;
}
async function verifyLogin(provider, idToken) {
  const signal = AbortSignal.timeout(15000);
  if (!idToken) throw new UserError('登入沒有完成，請再試一次');
  let res;
  if (provider === 'google' && GOOGLE_CLIENT_ID) res = await fetch(`${GOOGLE_VERIFY_URL}?id_token=${encodeURIComponent(idToken)}`, { signal });
  else if (provider === 'line' && LINE_LIFF_ID) res = await fetch(LINE_VERIFY_URL, { method: 'POST', signal, body: new URLSearchParams({ id_token: idToken, client_id: LINE_LIFF_ID.split('-')[0] }) });
  else throw new UserError('這個登入方式還沒啟用');
  const p = await res.json().catch(() => null);
  const want = provider === 'google' ? { aud: GOOGLE_CLIENT_ID, iss: ['https://accounts.google.com', 'accounts.google.com'] } : { aud: LINE_LIFF_ID.split('-')[0], iss: ['https://access.line.me'] };
  if (!res.ok || !p?.sub || p.aud !== want.aud || !want.iss.includes(p.iss) || !(Number(p.exp) * 1000 > Date.now())) throw new UserError('登入已過期或無效，請再登入一次', 'denied');
  return { id: `A${crypto.createHash('sha256').update(`${provider}|${p.sub}`).digest('hex').slice(0, 20)}`, hint: text(p.name, 16) };
}
// 同一局的「存檔」和「作廢」要照順序送，避免復原後又被舊的蓋回去
const sheetQueue = new Map();
function queueSheet(id, job) {
  const next = (sheetQueue.get(id) || Promise.resolve()).then(job, job);
  sheetQueue.set(id, next);
  next.finally(() => { if (sheetQueue.get(id) === next) sheetQueue.delete(id); }).catch(() => {});
  return next;
}
async function sendWithRetry(payload) {
  for (let i = 0; ; i++) {
    try { return await callSheet(payload); } catch (e) {
      console.warn('[試算表]', payload.type, e.message);
      if (i >= RETRY_MS.length) throw e;
      await wait(RETRY_MS[i]);
    }
  }
}
function buildRecord(room, camps) {
  const g = room.gameResult;
  const wins = { good: ['god', 'villager'], wolves: ['wolf'], third: ['third'] }[g.winner];
  const campAt = (s) => (CAMPS.includes(camps?.[s]) ? camps[s] : null);
  // 放逐票投中狼人的次數；匿名投票不列入
  const votes = {};
  room.voteHistory.filter((v) => v.type === 'exile' && !v.anonymous).forEach((v) => v.records.forEach((x) => x.voters.forEach(({ seat }) => {
    votes[seat] = votes[seat] || { total: 0, wolf: 0 };
    votes[seat].total += 1;
    if (campAt(x.target) === 'wolf') votes[seat].wolf += 1;
  })));
  return {
    type: 'game', id: room.gameId, at: new Date().toISOString(), board: room.boardName || '自訂配置', seats: room.totalSeats,
    dual: room.isDualRole, winRule: room.winRule, days: room.dayNumber, winner: g.winner, reason: g.reason,
    label: room.label, host: room.hostName, minutes: room.log[0] ? Math.max(1, Math.round((Date.now() - room.log[0].at) / 60000)) : null,
    players: seatList(room).filter((s) => room.seats[s]).map((s) => {
      const camp = campAt(s);
      // 雙身分，或還沒確定倒向哪一邊的變動陣營，不算輸贏
      return { seat: s, name: room.seats[s].nickname, role: g.allRoles[s], camp, alive: isAlive(room, s), win: camp && camp !== 'variable' ? wins.includes(camp) : null,
        account: Object.values(room.players).find((p) => p.seatNumber === s)?.account || '', speech: room.speech[s] || 0, votes: votes[s]?.total || 0, votesOnWolf: votes[s]?.wolf || 0 };
    })
  };
}
function saveRecord(room) {
  const payload = room.record;
  room.recordStatus = 'saving';
  const done = (status) => { if (room.record === payload) { room.recordStatus = status; push(room); } };
  queueSheet(payload.id, () => sendWithRetry(payload)).then(() => done('saved'), () => done('failed'));
}
function voidRecord(room) {
  const { id } = room.record;
  room.record = null;
  room.recordStatus = null;
  forget(id);
  pastGames = { at: 0, games: pastGames.games.filter((x) => x.id !== id) };
  if (RECORD_URL) queueSheet(id, () => sendWithRetry({ type: 'void', id })).catch(() => {});
}
// 誰是社員、同意的非社員、幹部：在主控端或試算表的「帳號」分頁勾選，「名冊」分頁的名字也算社員
const club = { at: 0, rev: 0, loading: null, all: [], accounts: [], members: new Set(), guests: new Set(), officers: new Set(), names: [] };
function applyClub(r) {
  club.all = (Array.isArray(r.accounts) ? r.accounts : []).filter((a) => /^A[0-9a-f]{20}$/.test(a?.id || ''));
  club.accounts = club.all.filter((a) => a.member === true || a.guest === true);
  club.members = new Set(club.accounts.filter((a) => a.member === true).map((a) => a.id));
  club.guests = new Set(club.accounts.filter((a) => a.member !== true).map((a) => a.id));
  club.officers = new Set(club.accounts.filter((a) => a.member === true && a.officer === true).map((a) => a.id));
  club.names = (Array.isArray(r.names) ? r.names : []).map((n) => text(n, 16)).filter(Boolean);
  club.failed = null;
}
function refreshClub(force) {
  if (!RECORD_URL) return Promise.resolve();
  if (!club.loading && (force || Date.now() - club.at > 5 * 60 * 1000)) {
    const rev = club.rev;
    // 讀取途中剛好有人改了勾選，就不要用讀到的舊名單蓋回去
    club.loading = callSheet({ type: 'members' }).then((r) => { if (rev === club.rev) applyClub(r); }, (e) => { club.failed = e; console.warn('[試算表] 社員名單', e.message); }).finally(() => { club.at = Date.now(); club.loading = null; });
  }
  return club.loading || Promise.resolve();
}
let roster = { at: 0, names: [], loading: null };
async function rosterNames() {
  if (!RECORD_URL) return [];
  if (Date.now() - roster.at > 10 * 60 * 1000 && !roster.loading) {
    roster.loading = callSheet({ type: 'roster' })
      .then((r) => { roster.names = (Array.isArray(r.names) ? r.names : []).map((n) => text(n, 16)).filter(Boolean); }, (e) => console.warn('[試算表] 名冊', e.message))
      .finally(() => { roster.at = Date.now(); roster.loading = null; });
  }
  if (!roster.at) await roster.loading;
  return roster.names;
}

/* ---------- 備份與還原（伺服器重新啟動時，由法官的手機把房間送回來） ---------- */
function makeBackup(room) {
  const { hostSocketId, scratch, players, undo, ...rest } = room;
  const cleanPlayers = {};
  Object.entries(players).forEach(([k, p]) => { cleanPlayers[k] = { ...p, socketId: null }; });
  return { ...rest, players: cleanPlayers };
}

function restoreRoom(backup) {
  const b = backup && typeof backup === 'object' ? backup : null;
  const total = Number(b?.totalSeats);
  if (!b || !/^\d{6}$/.test(b.roomCode) || text(b.hostToken, 100).length < 10 || !(total >= 4 && total <= 20)
    || !['lobby', 'draft', 'in-game'].includes(b.status) || typeof b.players !== 'object' || typeof b.seats !== 'object') {
    throw new UserError('房間備份已損壞，請重新開房', 'not_found');
  }
  const room = { ...blankRoom(b.roomCode, total), ...b, recordStatus: b.recordStatus === 'saving' ? 'failed' : b.recordStatus || null, hostSocketId: null, scratch: b.scratch || {}, lastActive: Date.now() };
  Object.values(room.players).forEach((p) => { p.socketId = null; });
  // 備份來自網頁，先試著產生所有畫面；內容不正常就不收，才不會讓整台伺服器停掉
  try {
    updateSuggestion(room);
    JSON.stringify([hostView(room), ...Object.values(room.players).map((p) => playerView(room, p)), snapshot(room)]);
    if (Object.keys(rooms).length >= MAX_ROOMS) throw new Error('房間數已達上限');
  } catch (e) {
    console.warn('[還原房間] 備份不正常：', e.message);
    throw new UserError('房間備份已損壞，請重新開房', 'not_found');
  }
  if (room.isDualRole && room.status === 'in-game') lockWhenDue(room);
  rooms[room.roomCode] = room;
  console.log(`[還原房間] #${room.roomCode}`);
  return room;
}

function blankGame() {
  return {
    phase: 'day', // day | night
    stage: null, // sheriff：首日警長競選中，死訊尚未公布
    dayNumber: 0, // 第幾夜／第幾天，第一次入夜變成 1
    sheriffSeat: null,
    sheriffElectionDone: false,
    enableSpeechQueue: false,
    speechQueue: [],
    currentSpeakerIndex: 0,
    playerStatus: {},
    playerDualRoles: {},
    seatCamps: {},
    dualDeadline: 0,
    initialCounts: null,
    voteHistory: [],
    ballot: null, // 進行中的手機投票
    log: [], // 法官的對局紀錄，賽後可以匯出
    used: { antidote: false, poison: false, lastGuarded: null, lastDreamed: null, swapped: {}, last: {}, once: {}, idols: {}, learned: {}, charmed: null, cursed: null, silenced: null },
    gameId: null,
    record: null, // 存到試算表的內容與狀態
    recordStatus: null, // saving | saved | failed
    pendingCasualties: null,
    nightInfo: null, // 昨晚的狼刀與毒藥，用來判斷能不能開槍
    guns: [], // 等法官處理的開槍、殉情
    revealed: {}, // 翻牌的白痴：還在場，不能投票
    speech: {}, // 每個座位的發言總秒數
    undo: [], // 復原用的局面，只留在伺服器
    suggestion: null,
    dismissedKey: null,
    gameResult: null,
    scratch: {},
    pendingSubstitutes: {}
  };
}

function blankRoom(roomCode, totalSeats) {
  const seats = {};
  for (let i = 1; i <= totalSeats; i++) seats[i] = null;
  return {
    roomCode,
    hostSocketId: null,
    hostToken: token(),
    hostPin: newPin(), // 接管碼：法官換裝置時使用，只有法官看得到
    pinFails: 0,
    pinLockUntil: 0,
    status: 'lobby',
    totalSeats,
    winRule: 'side_kill',
    password: null,
    enableSheriff: true,
    enableSubstitute: false,
    isSimpleMode: true,
    isDualRole: false,
    dualMode: 'order', // order：序位扣命；both：雙能並存
    label: '', // 桌名，例如 A 桌
    hostName: '',
    hasHost: false,
    createdAt: Date.now(),
    seats,
    players: {},
    boardName: '',
    boardConfig: [],
    roleCamps: {},
    poolConfig: null,
    rawConfig: null,
    deal: [],
    undrawnRoles: [],
    draftRoles: {},
    scratchSeq: 0,
    timer: { length: 90, left: 90, endAt: null },
    lastActive: Date.now(),
    ...blankGame()
  };
}

// 法官開房和主控端開桌共用
function makeRoom(d) {
  const total = Number(d.totalSeats);
  if (!Number.isInteger(total) || total < 4 || total > 20) throw new UserError('人數不正確');
  if (Object.keys(rooms).length >= MAX_ROOMS) throw new UserError('目前房間太多，請稍後再試');
  const room = blankRoom(newRoomCode(), total);
  const pwd = text(d.password, 4);
  Object.assign(room, {
    password: /^\d{4}$/.test(pwd) ? pwd : null,
    winRule: d.winRule === 'all_kill' ? 'all_kill' : 'side_kill',
    enableSheriff: Boolean(d.enableSheriff),
    enableSubstitute: Boolean(d.enableSubstitute),
    isSimpleMode: d.isSimpleMode !== false,
    isDualRole: Boolean(d.isDualRole),
    dualMode: d.dualMode === 'both' ? 'both' : 'order',
    label: text(d.label, 20),
    hostName: text(d.hostName, 16)
  });
  if (d.timerLength >= 5 && d.timerLength <= 600) { room.timer.length = Math.round(d.timerLength); stopTimer(room); }
  rooms[room.roomCode] = room;
  return room;
}

/* ---------- 出局與扣命 ---------- */
// 回傳 'out'（出局）、'life'（雙身分扣一命）、null（本來就出局）
function knockOut(room, seat) {
  if (!isAlive(room, seat)) return null;
  const dual = room.playerDualRoles[seat];
  if (dual && dual.lives === 2) {
    dual.lives = 1;
    dual.activeIndex = 1;
    dual.locked = true;
    room.draftRoles[seat] = dual.roles[1];
    return 'life';
  }
  if (dual) dual.lives = 0;
  room.playerStatus[seat] = { isAlive: false };
  return 'out';
}

function bringBack(room, seat) {
  const dual = room.playerDualRoles[seat];
  if (dual) {
    dual.lives = Math.min(2, dual.lives + 1);
    dual.activeIndex = dual.lives === 2 ? 0 : 1;
    room.draftRoles[seat] = dual.roles[dual.activeIndex];
  }
  room.playerStatus[seat] = { isAlive: true };
  room.guns = room.guns.filter((g) => g.seat !== seat);
}

function applyDawn(room, casualties) {
  const causes = room.nightInfo?.causes || {};
  const feared = room.nightInfo?.feared || null; // 被夢魘恐懼的人，當晚失去技能
  const twice = room.nightInfo?.twice || []; // 雙能並存：同一晚中兩次傷害，兩條命都沒了
  const results = casualties.map((seat) => {
    const roles = [room.draftRoles[seat]];
    let result = knockOut(room, seat);
    if (result === 'life' && twice.includes(seat)) { roles.push(room.draftRoles[seat]); result = knockOut(room, seat); }
    if (result === 'out') noteOut(room, seat, causes[seat] || 'other');
    return { seat, roles, result };
  }).filter((r) => r.result);
  const silenced = room.used.silenced && isAlive(room, room.used.silenced) ? room.used.silenced : null;
  // 全部出局後再判斷，才知道狼王是不是最後一狼
  results.forEach((r) => r.roles.forEach((role) => flagGun(room, r.seat, role, r.seat === feared && causes[r.seat] !== 'poison' ? 'fear' : causes[r.seat] || 'other')));
  room.nightInfo = null;
  room.pendingCasualties = null;
  room.stage = null;
  room.phase = 'day';
  room.scratch = {};
  if (silenced) note(room, `${silenced} 號今天被禁言`);
  note(room, results.length ? `公布死訊：${results.map((r) => outText(r.seat, r.result)).join('、')}` : '公布死訊：平安夜');
  effect(room, 'dawn', {
    casualties: results.filter((r) => r.result === 'out').map((r) => r.seat),
    lifeLost: results.filter((r) => r.result === 'life').map((r) => r.seat),
    silenced
  });
  updateSuggestion(room);
}

// 30 秒到就鎖定順序；伺服器重新啟動後也要重新計時
function lockWhenDue(room) {
  const deadline = room.dualDeadline;
  setTimeout(() => {
    if (rooms[room.roomCode] !== room || room.status !== 'in-game' || room.dualDeadline !== deadline) return;
    if (Object.values(room.playerDualRoles).every((d) => d.locked)) return;
    lockAllOrders(room);
    push(room);
  }, Math.max(0, deadline - Date.now()) + 1000).unref();
}
function lockAllOrders(room) {
  Object.values(room.playerDualRoles).forEach((d) => { d.locked = true; });
}

/* ---------- 連線事件 ---------- */
io.on('connection', (socket) => {
  // 每個操作都會回覆成功或失敗，畫面才知道有沒有真的送到
  const on = (event, handler) => socket.on(event, (data, ack) => {
    const reply = typeof ack === 'function' ? ack : () => {};
    try {
      reply({ ok: true, ...(handler(data && typeof data === 'object' ? data : {}) || {}) });
    } catch (e) {
      if (!(e instanceof UserError)) console.error(`[${event}]`, e);
      reply({ ok: false, code: e.code || 'error', message: e instanceof UserError ? e.message : '伺服器發生錯誤，請再試一次' });
    }
  });

  const attachHost = (room) => {
    room.hasHost = true;
    if (room.hostSocketId === socket.id) return;
    room.hostSocketId = socket.id;
    socket.join(room.roomCode);
  };
  // 法官操作：一律檢查法官金鑰，完成後把最新狀態送給所有人
  // undo：操作前先存一份局面，成功後才放進復原清單；處理函式回傳 false 代表沒有變動
  const onHost = (event, handler, { silent = false, undo = null } = {}) => on(event, (data) => {
    const room = rooms[data.roomCode];
    if (!room) throw new UserError('找不到房間，伺服器可能剛重新啟動', 'not_found');
    if (!sameToken(data.hostToken, room.hostToken)) throw new UserError('法官驗證失敗，無法操作', 'denied');
    attachHost(room);
    const before = undo && room.status === 'in-game' ? snapshot(room) : null;
    const result = handler(room, data);
    if (before && result !== false) {
      room.undo.push({ label: typeof undo === 'function' ? undo(data) : undo, data: before });
      if (room.undo.length > 15) room.undo.shift();
    }
    if (!silent && rooms[room.roomCode]) push(room);
    return result;
  });
  const getPlayer = (data) => {
    const room = rooms[data.roomCode];
    if (!room) throw new UserError('找不到房間', 'not_found');
    const player = Object.hasOwn(room.players, String(data.playerToken)) ? room.players[data.playerToken] : null;
    if (!player) throw new UserError('你已經不在這個房間了', 'removed');
    return { room, player };
  };
  const attachPlayer = (room, player) => {
    player.socketId = socket.id;
    socket.join(room.roomCode);
  };

  on('alive', () => {});

  /* ===== 法官：房間 ===== */
  on('host:create_room', (d) => {
    const total = Number(d.totalSeats);
    socket.data.created = (socket.data.created || 0) + 1;
    if (socket.data.created > 30) throw new UserError('開房次數太多，請重新整理後再試');
    const room = makeRoom(d);
    attachHost(room);
    push(room);
    console.log(`[建立房間] #${room.roomCode}（${total} 人${room.isDualRole ? '・雙身分' : ''}）`);
    return { roomCode: room.roomCode, hostToken: room.hostToken };
  });

  on('host:reconnect', (d) => {
    let room = rooms[d.roomCode];
    if (!room && d.backup && d.backup.roomCode === d.roomCode && sameToken(d.backup.hostToken, d.hostToken)) room = restoreRoom(d.backup);
    if (!room) throw new UserError('房間已經結束', 'not_found');
    if (!sameToken(d.hostToken, room.hostToken)) throw new UserError('法官驗證失敗', 'denied');
    attachHost(room);
    updateSuggestion(room);
    push(room);
  });

  // 換裝置接管：輸入房號和接管碼。成功後換新的金鑰與接管碼，舊裝置立刻失效
  on('host:takeover', (d) => {
    const room = rooms[text(d.roomCode, 6)];
    if (!room) throw new UserError('找不到這個房間，請確認 6 碼房號', 'not_found');
    if (Date.now() < room.pinLockUntil) throw new UserError('輸入錯誤太多次，請等 1 分鐘再試');
    if (!sameToken(text(d.pin, 6), room.hostPin)) {
      room.pinFails += 1;
      if (room.pinFails >= 5) { room.pinFails = 0; room.pinLockUntil = Date.now() + 60 * 1000; }
      throw new UserError('接管碼不正確', 'denied');
    }
    const old = room.hostSocketId && io.sockets.sockets.get(room.hostSocketId);
    if (old && old.id !== socket.id) {
      old.emit('room:closed', '其他裝置已經接管法官，這台裝置已退出');
      old.leave(room.roomCode);
    }
    Object.assign(room, { hostToken: token(), hostPin: newPin(), pinFails: 0, pinLockUntil: 0 });
    attachHost(room);
    push(room);
    return { roomCode: room.roomCode, hostToken: room.hostToken };
  });

  onHost('host:close_room', (room) => {
    socket.leave(room.roomCode);
    removeRoom(room, '法官已經解散房間');
  });

  onHost('host:set_options', (room, d) => {
    if (typeof d.isSimpleMode === 'boolean') room.isSimpleMode = d.isSimpleMode;
    if (typeof d.enableSubstitute === 'boolean') room.enableSubstitute = d.enableSubstitute;
    if (typeof d.hostName === 'string') room.hostName = text(d.hostName, 16);
  });

  onHost('host:clear_seat', (room, d) => {
    const seat = requireSeat(room, d.seat);
    if (room.status === 'in-game') throw new UserError('對局中請用「頂替」');
    const player = playerAtSeat(room, seat);
    if (player) player.seatNumber = null;
    room.seats[seat] = null;
  });

  // 開局前由法官調整座位：兩個座位互換，也可以換到空位
  onHost('host:move_seat', (room, d) => {
    if (room.status === 'in-game') throw new UserError('已經開局，不能換位子');
    const a = requireSeat(room, d.from);
    const b = requireSeat(room, d.to);
    const [pa, pb] = [playerAtSeat(room, a), playerAtSeat(room, b)];
    [room.seats[a], room.seats[b]] = [room.seats[b], room.seats[a]];
    if (pa) pa.seatNumber = b;
    if (pb) pb.seatNumber = a;
  });

  onHost('host:substitute_player', (room, d) => {
    requireInGame(room);
    if (!room.enableSubstitute) throw new UserError('請先開啟「允許換手機／頂替」');
    const seat = requireSeat(room, d.seat);
    const nickname = text(d.nickname, 16);
    if (!nickname) throw new UserError('請填寫接替玩家的暱稱');
    const taken = seatList(room).some((s) => s !== seat && room.seats[s]?.nickname === nickname);
    if (taken) throw new UserError('這個暱稱已經有人使用');
    const old = playerAtSeat(room, seat);
    if (old) {
      if (old.socketId) {
        io.to(old.socketId).emit('room:closed', '法官已安排其他裝置接手你的座位');
        io.sockets.sockets.get(old.socketId)?.leave(room.roomCode);
      }
      delete room.players[old.playerToken];
    }
    Object.keys(room.pendingSubstitutes).forEach((k) => { if (room.pendingSubstitutes[k] === seat) delete room.pendingSubstitutes[k]; });
    room.seats[seat] = { playerToken: null, nickname };
    room.pendingSubstitutes[nickname] = seat;
  });

  /* ===== 法官：發牌 ===== */
  onHost('host:generate_draft', (room, d) => {
    if (room.status === 'in-game') throw new UserError('對局進行中，不能重新發牌');
    const camps = {};
    Object.entries(d.roleCamps && typeof d.roleCamps === 'object' ? d.roleCamps : {}).slice(0, 80)
      .forEach(([role, camp]) => { if (CAMPS.includes(camp)) camps[text(role)] = camp; });
    const config = { roles: d.roles, poolConfig: d.poolConfig || null };
    room.roleCamps = camps; // 發牌要用陣營避開衝突，所以先設定
    deal(room, config);
    room.rawConfig = config;
    room.boardName = text(d.boardName, 40);
  });
  onHost('host:redraft', (room) => {
    if (room.status !== 'draft' || !room.rawConfig) throw new UserError('目前沒有可以重發的草稿');
    deal(room, room.rawConfig);
  });
  onHost('host:swap_cards', (room, d) => {
    if (room.status !== 'draft') throw new UserError('正式發牌後不能再對調');
    const list = { deal: room.deal, undrawn: room.undrawnRoles };
    const pick = (x) => (list[x?.from] && Number.isInteger(x.index) && x.index >= 0 && x.index < list[x.from].length ? x : null);
    const a = pick(d.a);
    const b = pick(d.b);
    if (!a || !b) throw new UserError('對調的牌不正確');
    const t = list[a.from][a.index];
    list[a.from][a.index] = list[b.from][b.index];
    list[b.from][b.index] = t;
  });
  onHost('host:launch_game', (room) => {
    if (room.status !== 'draft') throw new UserError('請先產生發牌草稿');
    Object.assign(room, blankGame());
    room.status = 'in-game';
    room.gameId = `G${crypto.randomBytes(8).toString('hex')}`; // 固定字母開頭，試算表才不會當成公式
    room.draftRoles = {};
    seatList(room).forEach((s) => {
      room.playerStatus[s] = { isAlive: true };
      const at = (s - 1) * perSeat(room);
      room.draftRoles[s] = room.deal[at];
      if (room.isDualRole) room.playerDualRoles[s] = { roles: [room.deal[at], room.deal[at + 1]], activeIndex: 0, lives: 2, locked: false };
    });
    room.initialCounts = countCamps(room);
    if (room.isDualRole) {
      room.dualDeadline = Date.now() + DUAL_ORDER_SECONDS * 1000;
      lockWhenDue(room);
    }
    note(room, '開局');
    effect(room, 'started');
  });

  /* ===== 法官：存活、自爆、決鬥 ===== */
  onHost('host:set_alive', (room, d) => {
    requirePlaying(room);
    const seat = requireSeat(room, d.seat);
    const dualNow = room.playerDualRoles[seat];
    if (d.alive && isAlive(room, seat) && dualNow?.lives !== 1) return false; // 本來就存活
    if (d.alive) { bringBack(room, seat); note(room, `${seat} 號${room.playerDualRoles[seat] ? '還一條命' : '恢復存活'}`); } else {
      const camp = seatCamp(room, seat, room.draftRoles[seat]);
      const result = knock(room, seat, d.reason === 'exile' ? 'exile' : 'other');
      if (!result) return false;
      if (d.reason === 'exile') room.used.exiled = { day: room.dayNumber, seat, camp }; // 守墓人要看
      note(room, `${d.reason === 'exile' ? '放逐：' : ''}${outText(seat, result)}`);
      if (result === 'life') effect(room, 'life', { seat });
    }
    updateSuggestion(room);
    return true;
  }, { undo: (d) => (d.alive ? `${d.seat} 號恢復存活` : d.reason === 'exile' ? `放逐 ${d.seat} 號` : `${d.seat} 號出局`) });

  onHost('host:set_camp', (room, d) => {
    requireInGame(room);
    const seat = requireSeat(room, d.seat);
    if (CAMPS.includes(d.camp)) room.seatCamps[seat] = d.camp;
    else delete room.seatCamps[seat];
    updateSuggestion(room);
  }, { undo: (d) => `調整 ${d.seat} 號陣營` });

  onHost('host:wolf_explode', (room, d) => {
    requirePlaying(room);
    const seat = requireSeat(room, d.seat);
    if (!isAlive(room, seat)) throw new UserError(`${seat} 號已經出局`);
    if (room.phase === 'night') throw new UserError('夜晚不能自爆');
    // 雙身分（社長規定）：目前的第一張是狼人才能自爆，自爆後失去狼人牌、換下一張
    if (!d.force && seatCamp(room, seat, room.draftRoles[seat]) !== 'wolf') {
      throw new UserError(`${seat} 號（${room.draftRoles[seat]}）不是狼人，不能自爆`);
    }
    const role = room.draftRoles[seat];
    const result = knock(room, seat, 'explode');
    room.ballot = null;
    stopTimer(room);
    room.used.exploded = { day: room.dayNumber, seat }; // 自爆後直接入夜的提醒
    note(room, `${seat} 號（${role}）自爆`);
    effect(room, 'explode', { seat, result }); // 不公布實際角色，避免洩漏是哪一種狼
    updateSuggestion(room);
  }, { undo: (d) => `${d.seat} 號自爆` });

  onHost('host:knight_duel', (room, d) => {
    requirePlaying(room);
    const knight = requireSeat(room, d.knight);
    const target = requireSeat(room, d.target);
    if (room.phase === 'night') throw new UserError('夜晚不能決鬥');
    if (knight === target) throw new UserError('騎士不能決鬥自己');
    if (!isAlive(room, knight) || !isAlive(room, target)) throw new UserError('決鬥雙方都必須存活');
    const hit = activeCards(room, target).some((x) => seatCamp(room, target, x) === 'wolf');
    const loser = hit ? target : knight;
    const result = knock(room, loser, 'duel');
    room.ballot = null;
    note(room, `騎士 ${knight} 號決鬥 ${target} 號，${outText(loser, result)}`);
    effect(room, 'duel', { knight, target, hit, loser, result });
    updateSuggestion(room);
  }, { undo: '騎士決鬥' });

  // 白痴被放逐時翻牌：免疫放逐，之後不能投票
  onHost('host:reveal_idiot', (room, d) => {
    requirePlaying(room);
    const seat = requireSeat(room, d.seat);
    if (!isAlive(room, seat) || !activeCards(room, seat).includes('白痴') || room.revealed[seat]) throw new UserError(`${seat} 號不能翻牌`);
    room.revealed[seat] = '白痴';
    note(room, `放逐：${seat} 號翻牌為白痴，免疫放逐`);
    effect(room, 'reveal', { seat, role: '白痴' });
    updateSuggestion(room);
  }, { undo: (d) => `${d.seat} 號翻牌` });

  // 開槍：targets 空的代表不開槍
  onHost('host:shoot', (room, d) => {
    requirePlaying(room);
    const seat = requireSeat(room, d.seat);
    const gun = room.guns.find((g) => g.seat === seat && (g.kind || '') === (d.kind || ''));
    if (!gun) throw new UserError(`${seat} 號目前沒有要處理的開槍`);
    const targets = [...new Set((Array.isArray(d.targets) ? d.targets : []).map((s) => requireSeat(room, s)))];
    if (targets.length > gun.shots) throw new UserError(`最多帶走 ${gun.shots} 名玩家`);
    if (targets.includes(seat) || (gun.kind !== 'heir' && targets.some((s) => !isAlive(room, s)))) throw new UserError('只能帶走其他存活的玩家');
    room.guns = room.guns.filter((g) => g !== gun);
    if (gun.kind === 'heir') {
      const girl = gun.target;
      if (targets.length && targets[0] !== girl) throw new UserError('對象不正確');
      if (targets.length && isAlive(room, girl)) {
        room.used.once = { ...room.used.once, 孤獨少女轉變: true };
        if (gun.turn) room.seatCamps[girl] = 'wolf';
        else {
          room.draftRoles[girl] = gun.role;
          delete room.seatCamps[girl];
          if (gun.role === '女巫') Object.assign(room.used, { antidote: false, poison: false }); // 繼承女巫會獲得兩瓶藥劑
          if (gun.role === '攝夢人') room.used.lastDreamed = null;
        }
        note(room, gun.turn ? `${girl} 號覺醒孤獨少女轉變為狼人陣營` : `${girl} 號覺醒孤獨少女繼承「${gun.role}」`);
      }
    } else if (gun.kind === 'bind') {
      if (targets.length && targets[0] !== gun.target) throw new UserError('跟隨出局的對象不正確');
      if (targets.length) {
        const result = knock(room, gun.target, 'follow');
        note(room, `${gun.target} 號跟隨 ${seat} 號出局`);
        effect(room, 'follow', { seat: gun.target, result });
      } else note(room, `${gun.target} 號沒有跟隨出局`);
    } else if (gun.kind === 'charm') {
      if (targets.length && targets[0] !== gun.target) throw new UserError('殉情的對象不正確');
      if (targets.length) {
        const result = knock(room, gun.target, 'charm');
        note(room, `${gun.target} 號殉情，${outText(gun.target, result)}`);
        effect(room, 'charm', { seat: gun.target, result });
      } else note(room, `${gun.target} 號沒有殉情`);
    } else if (targets.length) {
      const results = targets.map((s) => ({ seat: s, result: knock(room, s, 'shot') }));
      note(room, `${seat} 號（${gun.role}）發動技能，${results.map((r) => outText(r.seat, r.result)).join('、')}`);
      effect(room, 'shoot', { seat, results });
    } else note(room, `${seat} 號（${gun.role}）沒有開槍`);
    updateSuggestion(room);
  }, { undo: (d) => (d.targets?.length ? `${d.seat} 號開槍` : `${d.seat} 號不開槍`) });
  // 親傳、贈與獵槍等情況：由法官讓已出局的玩家開槍
  onHost('host:give_gun', (room, d) => {
    requirePlaying(room);
    const seat = requireSeat(room, d.seat);
    if (room.guns.some((g) => g.seat === seat)) return false;
    room.guns.push({ seat, role: room.draftRoles[seat], shots: 1, can: true, why: '由法官開啟' });
    updateSuggestion(room);
    return true;
  }, { undo: (d) => `讓 ${d.seat} 號開槍` });

  onHost('host:undo', (room) => {
    const last = room.undo.pop();
    if (!last) throw new UserError('沒有可以復原的操作');
    if (room.record && !last.data.gameResult) voidRecord(room);
    Object.assign(room, last.data);
    room.ballot = null;
    room.scratchSeq += 1;
    updateSuggestion(room);
    effect(room, 'undo');
  });

  /* ===== 法官：日夜 ===== */
  onHost('host:start_night', (room) => {
    requirePlaying(room);
    if (room.phase === 'night') return false;
    if (room.stage === 'sheriff') throw new UserError('昨晚的死訊還沒公布，請先結束警長競選');
    lockAllOrders(room);
    room.ballot = null;
    room.guns = [];
    stopTimer(room);
    room.phase = 'night';
    room.dayNumber += 1;
    room.scratch = {};
    effect(room, 'night');
    return true;
  }, { undo: '進入黑夜' });
  onHost('host:cancel_night', (room) => {
    if (room.phase !== 'night') return;
    if (room.undo.at(-1)?.label === '進入黑夜') room.undo.pop();
    room.phase = 'day';
    room.dayNumber = Math.max(0, room.dayNumber - 1);
    room.scratch = {};
  });
  onHost('host:finish_night', (room, d) => {
    requirePlaying(room);
    if (room.phase !== 'night') throw new UserError('現在不是夜晚');
    const casualties = [...new Set((Array.isArray(d.casualties) ? d.casualties : []).map((s) => requireSeat(room, s)))].filter((s) => isAlive(room, s));
    const night = room.scratch.night || {};
    (Array.isArray(d.log) ? d.log : []).slice(0, 40).map((x) => text(x, 120)).filter(Boolean).forEach((x) => note(room, x));
    if (night.saved) room.used.antidote = true;
    if (night.poison) room.used.poison = true;
    room.used.lastGuarded = night.guard ? Number(night.guard) : null;
    room.used.lastDreamed = d.dreamed ? requireSeat(room, d.dreamed) : null;
    ['魔術師', '狼術師'].forEach((r) => {
      const pair = night.swaps?.[r];
      if (Array.isArray(pair) && pair.length === 2) room.used.swapped = { ...room.used.swapped, [r]: [...(room.used.swapped?.[r] || []), ...pair.map((s) => requireSeat(room, s))] };
    });
    // 出局原因用來判斷能不能開槍；舊版網頁沒有傳，就從狼刀和毒藥推算
    const causes = {};
    if (d.causes && typeof d.causes === 'object') Object.entries(d.causes).forEach(([s, c]) => { if (['wolf', 'poison', 'dream', 'charm', 'follow', 'hood', 'stalk', 'bounce'].includes(c)) causes[requireSeat(room, s)] = c; });
    else { if (night.kill) causes[night.kill] = 'wolf'; if (night.poison) causes[night.poison] = 'poison'; }
    // 其他角色的記憶：不能連續的對象、用過的技能、榜樣、學習對象，以及今天生效的詛咒、禁言、魅惑
    const seatOrNull = (v) => (v ? requireSeat(room, v) : null);
    const memo = d.memo && typeof d.memo === 'object' ? d.memo : {};
    const table = (v, f) => Object.fromEntries(Object.entries(v && typeof v === 'object' ? v : {}).slice(0, 20).map(([k, x]) => [text(k), f(x)]));
    Object.assign(room.used, {
      last: table(memo.last, seatOrNull),
      once: { ...room.used.once, ...table(memo.once, Boolean) },
      idols: { ...room.used.idols, ...table(memo.idols, seatOrNull) },
      learned: { ...room.used.learned, ...table(memo.learned, (x) => text(x)) },
      charmed: seatOrNull(memo.charmed),
      cursed: seatOrNull(memo.cursed),
      silenced: seatOrNull(memo.silenced),
      bear: ['roar', 'quiet'].includes(memo.bear) ? memo.bear : null,
      bound: Array.isArray(memo.bound) && memo.bound.length === 2 ? memo.bound.map((s) => requireSeat(room, s)) : null, // 尋香魅影，到下一晚前有效
      lastBound: Array.isArray(memo.lastBound) && memo.lastBound.length === 2 ? memo.lastBound.map((s) => requireSeat(room, s)) : null
    });
    // 整場不能重複的對象（黑蝙蝠）
    Object.entries(table(memo.past, seatOrNull)).forEach(([k, s]) => { if (s) room.used.past = { ...room.used.past, [k]: [...(room.used.past?.[k] || []), s] }; });
    const twice = room.dualMode === 'both' && Array.isArray(d.twice) ? d.twice.slice(0, 20).map((x) => requireSeat(room, x)) : [];
    room.nightInfo = { causes, twice, feared: seatOrNull(d.feared) };
    if (room.enableSheriff && !room.sheriffElectionDone && !room.isSimpleMode) {
      room.pendingCasualties = casualties;
      room.stage = 'sheriff';
      room.phase = 'day';
      room.scratch = {};
      effect(room, 'election');
    } else applyDawn(room, casualties);
  }, { undo: '結束夜晚' });
  onHost('host:finish_election', (room, d) => {
    if (room.stage !== 'sheriff') throw new UserError('目前不在警長競選');
    room.sheriffSeat = d.sheriffSeat ? requireSeat(room, d.sheriffSeat) : null;
    room.sheriffElectionDone = true;
    room.ballot = null;
    note(room, room.sheriffSeat ? `${room.sheriffSeat} 號當選警長` : '沒有警長');
    applyDawn(room, room.pendingCasualties || []);
  }, { undo: '結束警長競選' });
  onHost('host:update_sheriff', (room, d) => {
    requirePlaying(room);
    room.sheriffSeat = d.seat ? requireSeat(room, d.seat) : null;
    if (!room.stage) room.sheriffElectionDone = true;
    note(room, room.sheriffSeat ? `警徽移交給 ${room.sheriffSeat} 號` : '撕毀警徽');
    effect(room, 'sheriff');
  }, { undo: '更改警長' });

  /* ===== 法官：投票、發言 ===== */
  onHost('host:save_vote', (room, d) => {
    requirePlaying(room);
    const r = d.record || {};
    const list = (Array.isArray(r.records) ? r.records : []).slice(0, 20).map((x) => ({
      target: requireSeat(room, x.target),
      totalScore: Number(x.totalScore) || 0,
      extra: Number(x.extra) || 0,
      voters: (Array.isArray(x.voters) ? x.voters : []).slice(0, 20).map((v) => ({ seat: requireSeat(room, v.seat), isSheriff: Boolean(v.isSheriff) }))
    }));
    const kind = { sheriff: '警長競選投票', exile: '放逐投票' }[r.type];
    if (!kind) throw new UserError('投票類型不正確');
    room.voteHistory.push({
      id: token(),
      at: Date.now(),
      type: r.type,
      anonymous: Boolean(r.anonymous),
      call: r.type === 'exile' && r.call !== null && r.call !== undefined ? (r.call ? requireSeat(room, r.call) : 0) : null, // 警長歸票
      title: `第 ${Math.max(1, room.dayNumber)} 天 ${kind}${r.isPk ? '（PK）' : ''}`,
      records: list,
      abstains: (Array.isArray(r.abstains) ? r.abstains : []).slice(0, 20).map((s) => requireSeat(room, s))
    });
  }, { undo: '投票存檔' });
  onHost('host:delete_vote', (room, d) => { room.voteHistory = room.voteHistory.filter((v) => v.id !== d.id); }, { undo: '刪除投票紀錄' });

  // 手機投票：玩家各自送出，法官開票後直接帶進原本的計票盤
  onHost('host:open_ballot', (room, d) => {
    requireInGame(room);
    if (room.phase === 'night' || room.gameResult) throw new UserError('現在不能投票');
    if (!['exile', 'sheriff'].includes(d.type)) throw new UserError('投票類型不正確');
    if (d.type === 'sheriff' && room.stage !== 'sheriff') throw new UserError('目前不在警長競選');
    const pick = (list) => [...new Set((Array.isArray(list) ? list : []).map((s) => requireSeat(room, s)))].filter((s) => isAlive(room, s)).sort((a, b) => a - b);
    const targets = pick(d.targets);
    const voters = pick(d.voters).filter((x) => !room.revealed[x]);
    if (!targets.length || !voters.length) throw new UserError('沒有可以投票的人或對象');
    room.ballot = { id: token(), type: d.type, isPk: Boolean(d.isPk), anonymous: d.anonymous === true, call: d.type === 'exile' && targets.includes(d.call) ? d.call : null, targets, voters, votes: {} };
    effect(room, 'ballot');
  });
  onHost('host:cancel_ballot', (room) => { room.ballot = null; });
  onHost('host:close_ballot', (room) => {
    const b = room.ballot;
    if (!b) throw new UserError('目前沒有進行中的手機投票');
    const ballots = {};
    Object.entries(b.votes).forEach(([seat, target]) => { if (target) ballots[seat] = target; });
    const key = b.type === 'sheriff' ? 'sheriff' : 'day';
    const box = room.scratch[key] || {};
    const result = { ballots, extras: {}, saved: false, anonymous: b.anonymous };
    room.scratch = { ...room.scratch, [key]: b.isPk ? { ...box, pk: { ...(box.pk || { seats: b.targets }), ...result } } : { ...box, ...result } };
    room.scratchSeq += 1;
    room.ballot = null;
  });

  const buildQueue = (room, start, direction) => {
    const alive = seatList(room).filter((s) => isAlive(room, s));
    if (direction === 'counterclockwise') alive.reverse();
    const i = alive.findIndex((s) => (direction === 'counterclockwise' ? s <= start : s >= start));
    return i <= 0 ? alive : [...alive.slice(i), ...alive.slice(0, i)];
  };
  onHost('host:set_speech_queue', (room, d) => {
    requireInGame(room);
    room.enableSpeechQueue = d.enabled !== false;
    if (!room.enableSpeechQueue) return;
    if (d.start || !room.speechQueue.length) {
      room.speechQueue = buildQueue(room, Number(d.start) || 1, d.direction);
      room.currentSpeakerIndex = 0;
      startTimer(room, room.timer.length);
    }
  });

  onHost('host:timer', (room, d) => {
    const t = room.timer;
    if (d.action === 'start') startTimer(room, timerLeft(room) / 1000 || t.length);
    else if (d.action === 'add') {
      const more = Math.min(300, Math.max(5, Math.round(Number(d.seconds)) || 30));
      if (t.endAt && timerLeft(room) > 0) { t.endAt += more * 1000; t.budget = (t.budget || 0) + more * 1000; } else startTimer(room, (t.endAt ? 0 : t.left === t.length ? 0 : t.left) + more);
    } else if (d.action === 'pause') { bankSpeech(room); t.left = Math.ceil(timerLeft(room) / 1000); t.endAt = null; } else if (d.action === 'reset') stopTimer(room);
    else if (d.action === 'set') {
      const n = Math.round(Number(d.seconds));
      if (!(n >= 5 && n <= 600)) throw new UserError('秒數要在 5 到 600 之間');
      t.length = n;
      stopTimer(room);
    }
  });
  onHost('host:move_speaker', (room, d) => {
    const step = d.step === -1 ? -1 : 1;
    let i = room.currentSpeakerIndex + step;
    while (i >= 0 && i < room.speechQueue.length && !isAlive(room, room.speechQueue[i])) i += step;
    if (i < 0) return;
    room.currentSpeakerIndex = Math.min(i, room.speechQueue.length);
    if (room.speechQueue[room.currentSpeakerIndex]) startTimer(room, room.timer.length); else stopTimer(room);
  });

  // 夜間選擇、計票等「進行到一半」的內容也存在伺服器，重新整理不會不見
  onHost('host:scratch', (room, d) => {
    const patch = d.patch && typeof d.patch === 'object' ? d.patch : {};
    room.scratch = d.replace ? patch : { ...room.scratch, ...patch };
    room.scratchSeq = Number(d.seq) || room.scratchSeq;
    room.lastActive = Date.now();
  }, { silent: true });

  /* ===== 法官：結束 ===== */
  onHost('host:end_game', (room, d) => {
    requireInGame(room);
    if (!['good', 'wolves', 'third'].includes(d.winner)) throw new UserError('請選擇獲勝陣營');
    room.ballot = null;
    room.gameResult = { winner: d.winner, reason: text(d.reason, 60), allRoles: fullRoles(room) };
    room.suggestion = null;
    room.stage = null;
    room.phase = 'day';
    stopTimer(room);
    effect(room, 'ended', { winner: d.winner });
    if (d.record !== false) {
      room.record = buildRecord(room, d.camps);
      remember(room.record);
      const report = text(d.report, 40000); // 復盤文字：身分、每晚行動、票型，存進試算表的「復盤」分頁
      if (report) room.record = { ...room.record, report };
      if (RECORD_URL) saveRecord(room);
    }
  }, { undo: '公布結果' });
  onHost('host:retry_record', (room) => {
    if (!RECORD_URL || !room.record) throw new UserError('沒有可以存的紀錄');
    if (room.recordStatus === 'failed') saveRecord(room);
  });
  onHost('host:dismiss_suggestion', (room) => {
    room.dismissedKey = room.suggestion?.key || null;
    room.suggestion = null;
  });
  onHost('host:reset_to_lobby', (room) => {
    Object.assign(room, blankGame());
    room.status = 'lobby';
    room.deal = [];
    room.undrawnRoles = [];
    room.draftRoles = {};
    // 還沒進來接手的替補座位清空，讓大家可以重新選位
    seatList(room).forEach((s) => { if (room.seats[s] && !room.seats[s].playerToken) room.seats[s] = null; });
  });

  /* ===== 大螢幕 ===== */
  on('screen:join', (d) => {
    if ((socket.data.badTries || 0) >= 10) throw new UserError('嘗試次數過多，請重新整理後再試');
    const room = rooms[text(d.roomCode, 6)];
    if (!room) { socket.data.badTries = (socket.data.badTries || 0) + 1; throw new UserError('找不到這個房間', 'not_found'); }
    if (room.password && text(d.password, 4) !== room.password) { socket.data.badTries = (socket.data.badTries || 0) + 1; throw new UserError('請輸入房間密碼', 'password'); }
    if (!screens.has(room.roomCode)) screens.set(room.roomCode, new Set());
    screens.get(room.roomCode).add(socket.id);
    socket.join(room.roomCode);
    socket.emit('screen:state', publicView(room));
  });

  /* ===== 主控端 ===== */
  on('admin:login', (d) => {
    if (!ADMIN_KEY) throw new UserError('主控端還沒啟用，請先在伺服器設定 ADMIN_KEY', 'disabled');
    if (Date.now() < adminGuard.until) throw new UserError('輸入錯誤太多次，請等 1 分鐘再試');
    const a = crypto.createHash('sha256').update(text(d.key, 100)).digest();
    const b = crypto.createHash('sha256').update(ADMIN_KEY).digest();
    if (!crypto.timingSafeEqual(a, b)) {
      adminGuard.fails += 1;
      if (adminGuard.fails >= 8) Object.assign(adminGuard, { fails: 0, until: Date.now() + 60 * 1000 });
      throw new UserError('密碼不正確', 'denied');
    }
    adminGuard.fails = 0;
    return { token: adminToken() };
  });
  // 幹部用自己的帳號登入主控端
  socket.on('admin:member_login', async (d, ack) => {
    if (typeof ack !== 'function') return;
    const no = (message, code = 'error') => ack({ ok: false, code, message });
    if (!ADMIN_KEY) { no('主控端還沒啟用，請先在伺服器設定 ADMIN_KEY', 'disabled'); return; }
    const id = memberId(d?.token);
    if (!id) { no('登入已過期，請重新登入', 'denied'); return; }
    socket.data.adminTries = (socket.data.adminTries || 0) + 1;
    if (socket.data.adminTries > 10) { no('嘗試次數過多，請重新整理後再試'); return; }
    await refreshClub(true);
    if (club.officers.has(id)) ack({ ok: true, token: adminToken(id) });
    else no(club.failed ? '暫時連不到社團試算表，請改用共用密碼登入' : '這個帳號還不是幹部。請社長在主控端的「名單」把你設為幹部', 'not_officer');
  });
  const onAdmin = (event, handler) => on(event, (d) => {
    if (!isAdmin(d.token)) throw new UserError('請重新登入主控端', 'denied');
    return handler(d);
  });
  const adminRoom = (d) => {
    const room = rooms[text(d.roomCode, 6)];
    if (!room) throw new UserError('這個房間已經結束', 'not_found');
    return room;
  };
  // 伺服器剛醒來還沒有幹部名單，先讀完再判斷，才不會把幹部登出
  socket.on('admin:watch', async (data, ack) => {
    const d = data && typeof data === 'object' ? data : {};
    const reply = typeof ack === 'function' ? ack : () => {};
    if (!club.at && text(d.token, 200).split('.').length === 3) await refreshClub();
    if (!isAdmin(d.token)) { reply({ ok: false, code: 'denied', message: '請重新登入主控端' }); return; }
    if (!socket.connected) return;
    adminSockets.set(socket.id, d.token);
    socket.emit('admin:state', adminView());
    reply({ ok: true });
  });
  // 開桌：先建立房間，法官再用房號和接管碼接手
  onAdmin('admin:create_rooms', (d) => {
    const list = (Array.isArray(d.rooms) ? d.rooms : []).slice(0, 10);
    if (!list.length) throw new UserError('請至少開一桌');
    const made = list.map((x) => makeRoom(x && typeof x === 'object' ? x : {}));
    touchAdmin();
    return { rooms: made.map((r) => ({ roomCode: r.roomCode, label: r.label, pin: r.hostPin })) };
  });
  onAdmin('admin:room_pin', (d) => {
    const room = adminRoom(d);
    if (room.hasHost) { note(room, '主控端查看了接管碼'); if (room.hostSocketId) io.to(room.hostSocketId).emit('effect', { type: 'pin_viewed' }); push(room); }
    return { pin: room.hostPin };
  });
  onAdmin('admin:announce', (d) => {
    const message = text(d.message, 80);
    if (!message) throw new UserError('請輸入公告內容');
    const list = d.roomCode ? [adminRoom(d)] : Object.values(rooms);
    list.forEach((room) => effect(room, 'announce', { message }));
    return { count: list.length };
  });
  onAdmin('admin:close_room', (d) => { removeRoom(adminRoom(d), '社長已經關閉這個房間'); });
  // 名單：誰是社員、同意的非社員、幹部。資料只存在試算表的「帳號」分頁
  const peopleView = (d) => ({ ok: true, head: isHead(d.token), people: club.all.map((a) => ({ id: a.id, name: text(a.name, 16), provider: text(a.provider, 10), role: a.member === true ? 'member' : a.guest === true ? 'guest' : 'none', officer: a.officer === true })) });
  const onPeople = (event, handler) => socket.on(event, async (data, ack) => {
    if (typeof ack !== 'function') return;
    const d = data && typeof data === 'object' ? data : {};
    if (!isAdmin(d.token)) { ack({ ok: false, code: 'denied', message: '請重新登入主控端' }); return; }
    if (!RECORD_URL) { ack({ ok: false, code: 'error', message: '還沒連到社團試算表' }); return; }
    try { await handler(d); ack(peopleView(d)); } catch (e) {
      if (!(e instanceof UserError)) console.warn(`[${event}]`, e.message);
      ack({ ok: false, code: 'error', message: e instanceof UserError ? e.message : '暫時連不到社團試算表，請稍後再試' });
    }
  });
  onPeople('admin:people', async () => { await refreshClub(true); if (club.failed) throw club.failed; });
  onPeople('admin:set_role', async (d) => {
    const who = club.all.find((a) => a.id === d.id);
    if (!who || !['member', 'guest', 'none'].includes(d.role)) throw new UserError('找不到這個帳號，請重新整理');
    const officer = d.officer === true;
    if ((officer || who.officer === true) && !isHead(d.token)) throw new UserError('只有用共用密碼登入的社長，才能指定、修改或移除幹部');
    club.rev += 1;
    const r = await queueSheet('roles', () => callSheet({ type: 'role', id: who.id, role: officer ? 'member' : d.role, officer }));
    club.rev += 1;
    applyClub(r);
  });
  socket.on('admin:games', async (d, ack) => {
    if (typeof ack !== 'function') return;
    if (!isAdmin(d?.token)) { ack({ ok: false, code: 'denied', message: '請重新登入主控端' }); return; }
    await refreshClub();
    const nameOf = (set) => club.accounts.filter((a) => set.has(a.id)).map((a) => a.name);
    const people = { ids: [...club.members], names: [...new Set([...club.names, ...nameOf(club.members)])], guestIds: [...club.guests], guestNames: nameOf(club.guests) };
    try { ack({ ok: true, games: await allGames(), saved: Boolean(RECORD_URL), people }); } catch (e) {
      console.warn('[試算表] 歷史', e.message);
      ack({ ok: true, games: [...recent].reverse(), saved: false, people, warning: `讀不到試算表，目前只有這次開機後的對局。原因：${e.message}` });
    }
  });

  /* ===== 社員帳號 ===== */
  const onMember = (event, handler) => socket.on(event, async (data, ack) => {
    if (typeof ack !== 'function') return;
    try { ack({ ok: true, ...(await handler(data && typeof data === 'object' ? data : {})) }); } catch (e) {
      if (!(e instanceof UserError)) console.warn(`[${event}]`, e.message);
      ack({ ok: false, code: e.code || 'error', message: e instanceof UserError ? e.message : '暫時連不到社團試算表，請稍後再試' });
    }
  });
  const needMember = (d) => { const id = memberId(d.token); if (!id) throw new UserError('請重新登入', 'denied'); return id; };
  onMember('member:config', () => ({ google: RECORD_URL ? GOOGLE_CLIENT_ID : null, line: RECORD_URL ? LINE_LIFF_ID : null }));
  onMember('member:login', async (d) => {
    if (!RECORD_URL) throw new UserError('帳號登入還沒啟用');
    socket.data.logins = (socket.data.logins || 0) + 1;
    if (socket.data.logins > 10) throw new UserError('登入次數過多，請重新整理後再試');
    const provider = text(d.provider, 10);
    const { id, hint } = await verifyLogin(provider, text(d.idToken, 6000));
    const r = await callSheet({ type: 'account', id });
    return { token: memberToken(id), provider, name: r.name || null, hint };
  });
  onMember('member:name', async (d) => {
    const id = needMember(d);
    const name = text(d.name, 16);
    if (!name) throw new UserError('請填寫名字');
    const r = await callSheet({ type: 'account', id, name, provider: { google: 'Google', line: 'LINE' }[d.provider] || '' });
    if (r.taken) throw new UserError('這個名字已經有人使用，請換一個，例如加上系級');
    return { name: r.name };
  });
  // 只給自己的紀錄，不會帶出其他人的身分和輸贏
  onMember('member:games', async (d) => {
    const id = needMember(d);
    const games = (await allGames()).flatMap((g) => {
      const p = g.players.find((x) => x.account === id);
      return p ? [{ id: g.id, at: g.at, board: g.board, winner: g.winner, seat: p.seat, role: p.role, camp: p.camp, alive: p.alive, win: p.win, votes: p.votes, votesOnWolf: p.votesOnWolf }] : [];
    });
    return { games };
  });

  /* ===== 玩家 ===== */
  // 名冊只給登入的社員和同意的非社員看，而且只回傳符合輸入文字的前 6 個
  socket.on('player:suggest', async (data, ack) => {
    if (typeof ack !== 'function') return;
    const q = text(data?.q, 16);
    if (!q || !rooms[text(data?.roomCode, 6)]) { ack({ ok: true, names: [] }); return; }
    const id = memberId(data?.member);
    if (id) await refreshClub();
    if (!id || !(club.members.has(id) || club.guests.has(id))) { ack({ ok: true, names: [] }); return; }
    const names = await rosterNames().catch(() => []);
    ack({ ok: true, names: names.filter((n) => n.includes(q)).slice(0, 6) });
  });
  on('player:join_room', (d) => {
    if ((socket.data.badTries || 0) >= 10) throw new UserError('嘗試次數過多，請重新整理後再試');
    const room = rooms[text(d.roomCode, 6)];
    if (!room) { socket.data.badTries = (socket.data.badTries || 0) + 1; throw new UserError('找不到這個房間，請確認 6 碼房號'); }
    if (room.password && text(d.password, 4) !== room.password) {
      socket.data.badTries = (socket.data.badTries || 0) + 1;
      throw new UserError('房間密碼錯誤');
    }
    const nickname = text(d.nickname, 16);
    if (!nickname) throw new UserError('請填寫暱稱');

    // 登入的社員換手機或重新整理後，直接回到自己的位子
    const account = memberId(d.member);
    const mine = account && Object.values(room.players).find((p) => p.account === account);
    if (mine) {
      attachPlayer(room, mine);
      push(room);
      return { roomCode: room.roomCode, playerToken: mine.playerToken };
    }

    const substituteSeat = Object.hasOwn(room.pendingSubstitutes, nickname) ? room.pendingSubstitutes[nickname] : null;
    if (room.status === 'in-game' && !substituteSeat) {
      throw new UserError('對局已經開始。如果你是換手機，請法官對你的座位按「頂替」');
    }
    const same = Object.values(room.players).find((p) => p.nickname === nickname);
    if (same) {
      if (same.socketId && same.socketId !== socket.id) throw new UserError('這個暱稱已經有人使用，請換一個');
      if (same.seatNumber) room.seats[same.seatNumber] = null;
      delete room.players[same.playerToken];
    }

    const player = { playerToken: token(), nickname, seatNumber: null, socketId: null, account };
    room.players[player.playerToken] = player;
    if (substituteSeat) {
      delete room.pendingSubstitutes[nickname];
      player.seatNumber = substituteSeat;
      room.seats[substituteSeat] = { playerToken: player.playerToken, nickname };
    }
    attachPlayer(room, player);
    push(room);
    return { roomCode: room.roomCode, playerToken: player.playerToken };
  });

  on('player:reconnect', (d) => {
    const { room, player } = getPlayer(d);
    attachPlayer(room, player);
    push(room);
  });

  on('player:select_seat', (d) => {
    const { room, player } = getPlayer(d);
    attachPlayer(room, player);
    if (room.status === 'in-game') throw new UserError('已經開局，不能換位子');
    const seat = requireSeat(room, d.seat);
    const owner = room.seats[seat];
    if (owner && owner.playerToken !== player.playerToken) throw new UserError('這個座位已經有人了');
    // 發牌預覽時牌已經照座位分好，已入座的人不能自己換；沒位子的人仍可補進空位
    if (room.status === 'draft' && player.seatNumber && player.seatNumber !== seat) throw new UserError('法官正在發牌，要換位子請跟法官說');
    if (player.seatNumber) room.seats[player.seatNumber] = null;
    room.seats[seat] = { playerToken: player.playerToken, nickname: player.nickname };
    player.seatNumber = seat;
    push(room);
  });

  on('player:lock_role_order', (d) => {
    const { room, player } = getPlayer(d);
    attachPlayer(room, player);
    const dual = room.playerDualRoles[player.seatNumber];
    if (!dual || room.status !== 'in-game') throw new UserError('目前不能排定順序');
    if (dual.locked) throw new UserError('順序已經鎖定');
    // 只接受「要不要對調」，玩家無法自己填身分
    if (d.swap) dual.roles.reverse();
    dual.locked = true;
    room.draftRoles[player.seatNumber] = dual.roles[0];
    push(room);
  });

  on('player:vote', (d) => {
    const { room, player } = getPlayer(d);
    attachPlayer(room, player);
    const b = room.ballot;
    if (!b || b.id !== d.ballotId) throw new UserError('這次投票已經結束');
    if (!b.voters.includes(player.seatNumber)) throw new UserError('你這次不能投票');
    if (Object.hasOwn(b.votes, player.seatNumber)) throw new UserError('你已經投過了');
    const target = d.target ? requireSeat(room, d.target) : 0; // 0＝棄票
    if (target && !b.targets.includes(target)) throw new UserError('不能投這位玩家');
    b.votes[player.seatNumber] = target;
    push(room);
  });

  on('player:leave_room', (d) => {
    const { room, player } = getPlayer(d);
    if (room.status === 'in-game') { player.socketId = null; } // 對局中保留座位，方便頂替
    else {
      if (player.seatNumber) room.seats[player.seatNumber] = null;
      delete room.players[player.playerToken];
    }
    socket.leave(room.roomCode);
    push(room);
  });

  socket.on('disconnect', () => {
    adminSockets.delete(socket.id);
    screens.forEach((set, code) => { if (set.delete(socket.id) && !set.size) screens.delete(code); });
    Object.values(rooms).forEach((room) => {
      try {
        let changed = false;
        if (room.hostSocketId === socket.id) { room.hostSocketId = null; touchAdmin(); }
        Object.values(room.players).forEach((p) => { if (p.socketId === socket.id) { p.socketId = null; changed = true; } });
        if (changed) { const t = room.lastActive; push(room); room.lastActive = t; }
      } catch (e) { console.error('[斷線處理]', room.roomCode, e); }
    });
  });
});

// 清掉超過 12 小時沒有動作的房間
setInterval(() => {
  Object.values(rooms).forEach((r) => { if (Date.now() - r.lastActive > ROOM_IDLE_MS) removeRoom(r, '房間太久沒有使用，已經自動關閉'); });
}, 30 * 60 * 1000).unref();

// 最後一道保險：單一錯誤只記錄下來，不讓所有桌一起斷線
process.on('uncaughtException', (e) => console.error('[未處理的錯誤]', e));
process.on('unhandledRejection', (e) => console.error('[未處理的錯誤]', e));

const PORT = process.env.PORT || 3001;
server.listen(PORT, () => console.log(`伺服器運行中：http://localhost:${PORT}`));
