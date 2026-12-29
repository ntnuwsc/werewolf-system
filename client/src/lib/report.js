import { CAMP, campOf } from './handbook';
import { clock } from './format';

const WINNER = { good: '好人陣營獲勝', wolves: '狼人陣營獲勝', third: '第三方陣營獲勝' };

// 把整局整理成文字：身分、每晚行動、出局、票型
export function buildReport(state) {
  const { gameResult: g, seats, playerStatus, seatCamps, roleCamps } = state;
  const lines = [`狼人殺對局紀錄 ${new Date(state.log?.[0]?.at || Date.now()).toLocaleDateString('zh-TW')}`,
    `版型：${state.boardName || '自訂配置'}（${state.totalSeats} 人${state.isDualRole ? '・雙身分' : ''}・${state.winRule === 'all_kill' ? '屠城' : '屠邊'}）`,
    ...(state.hostName ? [`法官：${state.hostName}`] : []),
    `結果：${WINNER[g.winner]}${g.reason ? `（${g.reason}）` : ''}`, '', '【身分】'];
  Object.entries(g.allRoles).forEach(([s, role]) => {
    // 陣營中途改變過（混血兒、野孩子等）才另外註明
    const camp = seatCamps?.[s] && seatCamps[s] !== campOf(role, roleCamps) ? `（最後是${CAMP[seatCamps[s]].short}陣營）` : '';
    lines.push(`${s} 號 ${seats[s]?.nickname || '（空位）'}：${role}${camp}・${playerStatus[s]?.isAlive ? '存活' : '出局'}`);
  });
  const spoken = Object.entries(state.speech || {}).filter(([, v]) => v > 0);
  if (spoken.length) lines.push(`發言總時間：${spoken.map(([s, v]) => `${s} 號 ${clock(v)}`).join('、')}`);
  if (state.undrawnRoles?.length) lines.push(`沒發出的底牌：${state.undrawnRoles.join('、')}`);

  const events = (state.log || []).map((e) => ({ at: e.at, group: e.phase === 'night' ? `第 ${e.day} 夜` : e.day ? `第 ${e.day} 天` : '開局', text: e.text }));
  state.voteHistory.forEach((v) => {
    const [, day, name] = /^(第 \d+ 天) (.*)$/.exec(v.title) || [null, '投票', v.title];
    const rows = v.records.map((r) => `${r.target} 號 ${r.totalScore} 票${r.voters.length ? `（${r.voters.map((x) => x.seat).join('、')}）` : ''}`);
    events.push({ at: v.at, group: day, text: `${name}：${v.call ? `警長歸票 ${v.call} 號；` : ''}${rows.join('；') || '沒有人得票'}${v.abstains.length ? `；未投票 ${v.abstains.join('、')}` : ''}${v.anonymous ? '（匿名投票）' : ''}` });
  });
  let group = '';
  events.sort((a, b) => a.at - b.at).forEach((e) => {
    if (e.text === '開局') return;
    if (e.group !== group) { group = e.group; lines.push('', `【${group}】`); }
    lines.push(e.text);
  });
  return lines.join('\n');
}
