// 伺服器送來的事件 → 橫幅文字、音效、震動。玩家、法官、大螢幕共用
export function describe(e) {
  const list = (a) => a.map((s) => `${s} 號`).join('、');
  switch (e.type) {
    case 'night': return { sound: [260, 'sine', 0.4], buzz: [100, 80, 100] };
    case 'started': return { sound: [650, 'triangle', 0.15], buzz: 80 };
    case 'dawn': {
      const parts = [];
      if (e.casualties.length) parts.push(`昨晚出局：${list(e.casualties)}`);
      const mute = e.silenced ? `。${e.silenced} 號今天被禁言` : '';
      if (e.lifeLost.length) parts.push(`${list(e.lifeLost)}第一身分出局，仍在場上`);
      return { text: `天亮了。${parts.length ? parts.join('；') : '昨晚是平安夜'}${mute}`, tone: parts.length ? 'danger' : 'ok', sound: [580, 'sine', 0.4], buzz: [120, 80, 120] };
    }
    case 'election': return { text: '天亮了，開始警長競選。死訊稍後公布。', tone: 'warn', stay: true, sound: [520, 'triangle', 0.3], buzz: 80 };
    case 'explode': return { text: `${e.seat} 號自爆${e.result === 'life' ? '（第一身分出局）' : ''}，發言終止，準備入夜`, tone: 'danger', stay: true, sound: [220, 'sawtooth', 0.6], buzz: [200, 100, 200, 100, 300] };
    case 'duel': return e.hit
      ? { text: `騎士 ${e.knight} 號決鬥 ${e.target} 號：${e.target} 號是狼人，${e.result === 'life' ? '第一身分' : ''}出局，準備入夜`, tone: 'danger', stay: true, sound: [880, 'triangle', 0.5], buzz: [150, 100, 150] }
      : { text: `騎士 ${e.knight} 號決鬥 ${e.target} 號：${e.target} 號是好人，騎士${e.result === 'life' ? '第一身分' : ''}出局，白天繼續`, tone: 'warn', stay: true, sound: [220, 'sawtooth', 0.5], buzz: [150, 100, 150] };
    case 'ballot': return { sound: [700, 'triangle', 0.25], buzz: [120, 60, 120] };
    case 'shoot': {
      const names = (r) => list(e.results.filter((x) => x.result === r).map((x) => x.seat));
      const parts = [names('out') && `${names('out')}出局`, names('life') && `${names('life')}第一身分出局，仍在場上`].filter(Boolean);
      return { text: `${e.seat} 號發動技能，${parts.join('；')}`, tone: 'danger', stay: true, sound: [180, 'sawtooth', 0.4], buzz: [250, 100, 250] };
    }
    case 'reveal': return { text: `${e.seat} 號翻牌為${e.role}，免疫放逐`, tone: 'warn', stay: true, sound: [520, 'triangle', 0.3], buzz: [120, 80, 120] };
    case 'charm': return { text: `${e.seat} 號殉情，${e.result === 'life' ? '第一身分' : ''}出局`, tone: 'danger', stay: true, sound: [180, 'sawtooth', 0.4], buzz: [200, 100, 200] };
    case 'follow': return { text: `${e.seat} 號跟隨出局`, tone: 'danger', stay: true, sound: [180, 'sawtooth', 0.4], buzz: [200, 100, 200] };
    case 'announce': return { text: `社長公告：${e.message}`, tone: 'accent', stay: true, sound: [660, 'triangle', 0.3], buzz: [100, 60, 100] };
    case 'pin_viewed': return { text: '社長從主控端查看了這個房間的接管碼', tone: 'warn', stay: true };
    case 'undo': return { text: '法官更正了上一步，請以目前畫面為準', tone: 'warn', buzz: 80 };
    case 'life': return { text: `${e.seat} 號第一身分出局，仍在場上`, tone: 'warn', sound: [300, 'sawtooth', 0.2], buzz: 80 };
    case 'sheriff': return { sound: [520, 'triangle', 0.3] };
    case 'ended': return { sound: [e.winner === 'wolves' ? 300 : 880, 'triangle', 0.6], buzz: [120, 80, 120] };
    default: return {};
  }
}
