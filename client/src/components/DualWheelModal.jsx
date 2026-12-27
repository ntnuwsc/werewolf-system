import { useState } from 'react';
import { Compass, Dices, Zap, X, ListOrdered } from 'lucide-react';

export default function DualWheelModal({
  isOpen,
  onClose,
  wheelNumberMode,
  setWheelNumberMode,
  customWheelSeats,
  aliveSeats,
  allSeats,
  playSound,
  onApplySpeechQueue
}) {
  const [isSpinningNum, setIsSpinningNum] = useState(false);
  const [rotNum, setRotNum] = useState(0);
  const [resultNum, setResultNum] = useState('');
  const [isSpinningDir, setIsSpinningDir] = useState(false);
  const [rotDir, setRotDir] = useState(0);
  const [resultDir, setResultDir] = useState('');

  if (!isOpen) return null;

  let currentWheelSeats = allSeats;
  if (wheelNumberMode === 'alive') currentWheelSeats = aliveSeats;
  else if (wheelNumberMode === 'tied' && customWheelSeats) currentWheelSeats = customWheelSeats;
  else if (wheelNumberMode === 'sheriff' && customWheelSeats) currentWheelSeats = customWheelSeats;

  const spinNumberWheel = () => {
    if (isSpinningNum || currentWheelSeats.length === 0) return;
    setIsSpinningNum(true);
    setResultNum('');
    const targetIndex = Math.floor(Math.random() * currentWheelSeats.length);
    const sliceAngle = 360 / currentWheelSeats.length;
    const stopAngle = 360 - (targetIndex * sliceAngle + sliceAngle / 2);
    const finalDegree = rotNum + (5 * 360) + ((stopAngle - (rotNum % 360) + 360) % 360);
    setRotNum(finalDegree);
    setTimeout(() => {
      setIsSpinningNum(false);
      setResultNum(String(currentWheelSeats[targetIndex]));
      playSound(780, 'triangle', 0.25);
    }, 3200);
  };

  const spinDirectionWheel = () => {
    if (isSpinningDir) return;
    setIsSpinningDir(true);
    setResultDir('');
    const options = ['順時針 ↻', '逆時針 ↺'];
    const targetIndex = Math.floor(Math.random() * 2);
    const stopAngle = targetIndex * 180; // 指針停在該半圓正中間，不會停在分界線上
    const finalDegree = rotDir + (5 * 360) + ((stopAngle - (rotDir % 360) + 360) % 360);
    setRotDir(finalDegree);
    setTimeout(() => {
      setIsSpinningDir(false);
      setResultDir(options[targetIndex]);
      playSound(840, 'triangle', 0.25);
    }, 3200);
  };

  const spinBothWheels = () => {
    if (isSpinningNum || isSpinningDir || currentWheelSeats.length === 0) return;
    spinNumberWheel();
    spinDirectionWheel();
  };

  const handleConfirmQueue = () => {
    if (!resultNum || !resultDir) return;
    const dir = resultDir.includes('順時針') ? 'clockwise' : 'counterclockwise';
    // ⭐️ 確保轉出純數字型別並呼叫外層套用
    if (onApplySpeechQueue) {
      onApplySpeechQueue(Number(resultNum), dir);
    }
    onClose();
  };

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.85)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem', zIndex: 140 }}>
      <div style={{ background: 'var(--bg-card)', padding: '1.5rem', borderRadius: '16px', width: '100%', maxWidth: '640px', border: '1px solid var(--border-color)', position: 'relative', maxHeight: '90vh', overflowY: 'auto' }}>
        <button onClick={onClose} style={{ position: 'absolute', top: '1rem', right: '1rem', background: 'transparent', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}><X size={22} /></button>
        
        <div style={{ textAlign: 'center', marginBottom: '1.2rem' }}>
          <h3 style={{ fontSize: '1.3rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem' }}>
            <Compass size={22} color="var(--accent)" /> 雙軌命運轉盤
          </h3>
        </div>

        {/* 左右對齊網格 */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '1.2rem', marginBottom: '1.5rem' }}>
          
          {/* 左欄：號碼轉盤 */}
          <div style={{ background: 'var(--bg-primary)', padding: '1rem', borderRadius: '12px', border: '1px solid var(--border-color)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
              <div style={{ fontWeight: 'bold', marginBottom: '0.5rem', display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                <Dices size={16} color="var(--accent)" /> 號碼轉盤
              </div>
              
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.3rem', minHeight: '28px', marginBottom: '0.8rem', justifyContent: 'center', alignItems: 'center' }}>
                <button disabled={isSpinningNum} onClick={() => { setWheelNumberMode('all'); setResultNum(''); }} style={{ padding: '0.25rem 0.5rem', borderRadius: '6px', border: 'none', background: wheelNumberMode === 'all' ? 'var(--accent)' : 'transparent', color: wheelNumberMode === 'all' ? '#fff' : 'var(--text-muted)', fontSize: '0.8rem', fontWeight: 'bold', cursor: 'pointer' }}>全號碼</button>
                <button disabled={isSpinningNum} onClick={() => { setWheelNumberMode('alive'); setResultNum(''); }} style={{ padding: '0.25rem 0.5rem', borderRadius: '6px', border: 'none', background: wheelNumberMode === 'alive' ? 'var(--accent)' : 'transparent', color: wheelNumberMode === 'alive' ? '#fff' : 'var(--text-muted)', fontSize: '0.8rem', fontWeight: 'bold', cursor: 'pointer' }}>僅存活</button>
                {customWheelSeats && wheelNumberMode === 'tied' && <span style={{ padding: '0.25rem 0.5rem', borderRadius: '6px', background: '#eab308', color: '#000', fontSize: '0.8rem', fontWeight: 'bold' }}>平票組({customWheelSeats.length})</span>}
                {customWheelSeats && wheelNumberMode === 'sheriff' && <span style={{ padding: '0.25rem 0.5rem', borderRadius: '6px', background: '#eab308', color: '#000', fontSize: '0.8rem', fontWeight: 'bold' }}>僅警上({customWheelSeats.length})</span>}
              </div>

              <div style={{ position: 'relative', width: '180px', height: '180px', margin: '0.5rem 0' }}>
                <div style={{ position: 'absolute', top: '-10px', left: '50%', transform: 'translateX(-50%)', zIndex: 10, width: 0, height: 0, borderLeft: '8px solid transparent', borderRight: '8px solid transparent', borderTop: '14px solid var(--accent)' }} />
                <div style={{ width: '100%', height: '100%', borderRadius: '50%', border: '4px solid var(--border-color)', position: 'relative', overflow: 'hidden', transform: `rotate(${rotNum}deg)`, transition: isSpinningNum ? 'transform 3.2s cubic-bezier(0.15, 0.9, 0.2, 1)' : 'none', background: 'var(--bg-card)' }}>
                  {currentWheelSeats.map((seat, index) => (
                    <div key={seat} style={{ position: 'absolute', top: 0, left: '50%', width: '2px', height: '50%', transformOrigin: 'bottom center', transform: `translateX(-50%) rotate(${(360 / currentWheelSeats.length) * index}deg)` }}>
                      <span style={{ position: 'absolute', top: '8px', left: '50%', transform: 'translateX(-50%)', fontSize: '0.8rem', fontWeight: 'bold' }}>{seat}號</span>
                    </div>
                  ))}
                </div>
              </div>

              <div style={{ minHeight: '28px', margin: '0.4rem 0', fontWeight: 'bold', color: 'var(--accent-text)', fontSize: '1.1rem', textAlign: 'center' }}>
                {resultNum ? `抽中：${resultNum} 號` : isSpinningNum ? '轉動中...' : `共 ${currentWheelSeats.length} 席`}
              </div>
            </div>

            <button disabled={isSpinningNum || currentWheelSeats.length === 0} onClick={spinNumberWheel} style={{ width: '100%', padding: '0.6rem', borderRadius: '8px', border: '1px solid var(--border-color)', background: 'var(--bg-card)', color: 'var(--text-main)', fontWeight: 'bold', fontSize: '0.85rem', cursor: 'pointer' }}>單獨轉號碼</button>
          </div>

          {/* 右欄：方向轉盤 */}
          <div style={{ background: 'var(--bg-primary)', padding: '1rem', borderRadius: '12px', border: '1px solid var(--border-color)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
              <div style={{ fontWeight: 'bold', marginBottom: '0.5rem', display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                <Compass size={16} color="var(--accent)" /> 方向轉盤
              </div>

              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '28px', marginBottom: '0.8rem', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                發言順時針／逆時針判定
              </div>

              <div style={{ position: 'relative', width: '180px', height: '180px', margin: '0.5rem 0' }}>
                <div style={{ position: 'absolute', top: '-10px', left: '50%', transform: 'translateX(-50%)', zIndex: 10, width: 0, height: 0, borderLeft: '8px solid transparent', borderRight: '8px solid transparent', borderTop: '14px solid var(--accent)' }} />
                <div style={{ width: '100%', height: '100%', borderRadius: '50%', border: '4px solid var(--border-color)', position: 'relative', overflow: 'hidden', transform: `rotate(${rotDir}deg)`, transition: isSpinningDir ? 'transform 3.2s cubic-bezier(0.15, 0.9, 0.2, 1)' : 'none', background: 'var(--bg-card)' }}>
                  <div style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '50%', background: 'rgba(37, 99, 235, 0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><span style={{ fontWeight: 'bold', color: 'var(--accent-text)' }}>順時針 ↻</span></div>
                  <div style={{ position: 'absolute', bottom: 0, left: 0, width: '100%', height: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><span style={{ fontWeight: 'bold' }}>逆時針 ↺</span></div>
                </div>
              </div>

              <div style={{ minHeight: '28px', margin: '0.4rem 0', fontWeight: 'bold', color: 'var(--accent-text)', fontSize: '1.1rem', textAlign: 'center' }}>
                {resultDir ? `抽中：${resultDir}` : isSpinningDir ? '轉動中...' : '等待旋轉'}
              </div>
            </div>

            <button disabled={isSpinningDir} onClick={spinDirectionWheel} style={{ width: '100%', padding: '0.6rem', borderRadius: '8px', border: '1px solid var(--border-color)', background: 'var(--bg-card)', color: 'var(--text-main)', fontWeight: 'bold', fontSize: '0.85rem', cursor: 'pointer' }}>單獨轉方向</button>
          </div>
        </div>

        {/* 底部按鈕區 */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
          <button disabled={isSpinningNum || isSpinningDir || currentWheelSeats.length === 0} onClick={spinBothWheels} style={{ width: '100%', padding: '0.9rem', borderRadius: '10px', border: 'none', background: 'var(--accent)', color: '#fff', fontSize: '1rem', fontWeight: 'bold', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem' }}>
            <Zap size={18} /> 一鍵雙轉
          </button>

          {resultNum && resultDir && onApplySpeechQueue && (
            <button onClick={handleConfirmQueue} style={{ width: '100%', padding: '0.8rem', borderRadius: '10px', border: 'none', background: '#22c55e', color: '#fff', fontSize: '0.95rem', fontWeight: 'bold', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.4rem', boxShadow: '0 2px 8px rgba(34, 197, 94, 0.3)' }}>
              <ListOrdered size={16} /> 套用此結果為【白天發言麥序】
            </button>
          )}
        </div>
      </div>
    </div>
  );
}