let ctx;
export function playSound(freq = 440, type = 'sine', duration = 0.12) {
  try {
    ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.12, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + duration);
  } catch { /* 裝置不支援音效 */ }
}
export function vibrate(pattern = [80, 60, 80]) {
  try { navigator.vibrate?.(pattern); } catch { /* iPhone 不支援震動 */ }
}
