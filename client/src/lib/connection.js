import { io } from 'socket.io-client';
import { load, save, drop } from './storage';

export const SERVER_URL = import.meta.env.VITE_SERVER_URL || `http://${window.location.hostname}:3001`;
export const socket = io(SERVER_URL, { reconnectionDelay: 800, reconnectionDelayMax: 4000 });
// 免費伺服器閒置後要約 1 分鐘才醒。這段時間重試太快會被主機當成要求太多而擋住（429），反而叫不醒，
// 所以還沒連上過，或斷線後連試幾次都失敗時，改成等久一點、隔久一點。連上後恢復快速重連
const pace = (slow) => { socket.io.timeout(slow ? 75000 : 20000); socket.io.reconnectionDelay(slow ? 8000 : 800); socket.io.reconnectionDelayMax(slow ? 20000 : 4000); };
if (SERVER_URL.startsWith('https:')) {
  pace(true);
  socket.on('connect', () => pace(false));
  socket.io.on('reconnect_attempt', (n) => { if (n >= 4) pace(true); });
}

// 連得上卻不回覆，通常是舊版伺服器還開著（新版才有 /health）
async function timeoutReason() {
  try {
    const r = await fetch(`${SERVER_URL}/health`, { cache: 'no-store' });
    if (r.status === 404) return ['localhost', '127.0.0.1'].includes(window.location.hostname) ? '連到舊版的伺服器了。請關掉所有黑色視窗，再重新雙擊 start.bat' : '伺服器還是舊版，請稍後再試';
  } catch { /* 用一般訊息 */ }
  return '伺服器沒有回應，請再按一次';
}

// 送出操作並等伺服器回覆。一定會回傳 { ok, message }，不會默默失敗
export function send(event, data = {}, limit = 7000) {
  return new Promise((resolve) => {
    if (!socket.connected) { resolve({ ok: false, code: 'offline', message: '連線中斷，恢復後請再按一次' }); return; }
    socket.timeout(limit).emit(event, data, async (err, res) => {
      resolve(err ? { ok: false, code: 'timeout', message: await timeoutReason() } : res);
    });
  });
}

const KEY = 'f2f_session';
const MAX_AGE = 12 * 60 * 60 * 1000;
export const saveSession = (s) => save(KEY, { ...s, at: Date.now() });
export const clearSession = () => { [KEY, 'f2f_backup', 'f2f_scratch', 'f2f_role_type', 'f2f_room_code', 'f2f_host_token', 'f2f_player_token'].forEach(drop); };
export function loadSession() {
  const s = load(KEY);
  if (!s?.roomCode || !s.token || Date.now() - s.at > MAX_AGE) return null;
  return { role: s.role, roomCode: s.roomCode, token: s.token };
}

// 網址帶 ?room= 代表剛掃了 QR 碼：以新房間為準，不被上一局的紀錄蓋掉
export const boot = (() => {
  const params = new URLSearchParams(window.location.search);
  const room = (params.get('room') || '').replace(/\D/g, '').slice(0, 6);
  const pwd = (params.get('pwd') || '').replace(/\D/g, '').slice(0, 4);
  const board = (params.get('board') || '').trim().slice(0, 30) || null; // 手冊的「用這個版型開局」
  const takeover = (params.get('takeover') || '').replace(/\D/g, '').slice(0, 6); // 主控端開好桌，法官掃碼來接手
  let session = loadSession();
  if (takeover.length === 6 && session?.roomCode !== takeover) {
    try { window.history.replaceState(null, '', window.location.pathname); } catch { /* 不影響使用 */ }
    if (session?.role === 'host' && !window.confirm(`你正在主持房間 #${session.roomCode}。要離開並接手 #${takeover} 嗎？`)) return { session, invite: null, board: null };
    clearSession();
    return { session: null, invite: null, board: null, takeover };
  }
  if (room.length !== 6 && !board) return { session, invite: null, board: null };
  try { window.history.replaceState(null, '', window.location.pathname); } catch { /* 不影響使用 */ }
  if (room.length !== 6) {
    if (session?.role === 'host' && !window.confirm(`你正在主持房間 #${session.roomCode}。要離開並用「${board}」開新房間嗎？`)) return { session, invite: null, board: null };
    clearSession();
    return { session: null, invite: null, board };
  }
  if (session && session.roomCode !== room) {
    const keep = session.role === 'host' && !window.confirm(`你正在主持房間 #${session.roomCode}。要離開並加入 #${room} 嗎？`);
    if (keep) return { session, invite: null, board: null };
    clearSession();
    session = null;
  }
  return { session, invite: { roomCode: room, password: pwd }, board: null };
})();
