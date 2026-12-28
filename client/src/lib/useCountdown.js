import { useEffect, useState } from 'react';

// 依伺服器給的剩餘時間倒數。法官和玩家共用，所以秒數一致
export function useCountdown(timer, onTick) {
  const [left, setLeft] = useState(() => Math.ceil(timer.msLeft / 1000));
  useEffect(() => {
    const endAt = Date.now() + timer.msLeft;
    let last = Math.ceil(timer.msLeft / 1000);
    const read = () => {
      const s = timer.running ? Math.max(0, Math.ceil((endAt - Date.now()) / 1000)) : Math.ceil(timer.msLeft / 1000);
      setLeft(s);
      if (timer.running && s < last) onTick?.(s);
      last = s;
    };
    read();
    if (!timer.running) return undefined;
    const t = setInterval(read, 200);
    return () => clearInterval(t);
  }, [timer]); // eslint-disable-line react-hooks/exhaustive-deps
  return left;
}
