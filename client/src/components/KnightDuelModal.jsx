import { useState, useEffect } from 'react';
import { Swords, X, Check } from 'lucide-react';

export default function KnightDuelModal({
  isOpen,
  onClose,
  aliveSeats,
  draftRoles,
  onExecuteDuel
}) {
  const [selectedKnight, setSelectedKnight] = useState(null);
  const [selectedTarget, setSelectedTarget] = useState(null);

  // ⭐️ 找出目前全場存活的騎士號碼
  const aliveKnights = aliveSeats.filter((seat) => draftRoles[seat] === '騎士');

  // ⭐️ 彈窗開啟時，若全場只有一位騎士存活，自動鎖定該號碼
  useEffect(() => {
    if (isOpen) {
      setSelectedTarget(null);
      if (aliveKnights.length === 1) {
        setSelectedKnight(aliveKnights[0]);
      } else {
        setSelectedKnight(null);
      }
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleConfirmDuel = () => {
    if (!selectedKnight || !selectedTarget) return;
    if (String(selectedKnight) === String(selectedTarget)) {
      alert('騎士不可決鬥自己！');
      return;
    }
    const kRole = draftRoles[selectedKnight] || '';
    const tRole = draftRoles[selectedTarget] || '';

    if (window.confirm(`確定發動決鬥嗎？\n由【 ${selectedKnight} 號（${kRole}）】決鬥【 ${selectedTarget} 號（${tRole}）】`)) {
      onExecuteDuel(selectedKnight, selectedTarget);
      setSelectedKnight(null);
      setSelectedTarget(null);
      onClose();
    }
  };

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.85)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1.2rem', zIndex: 125 }}>
      <div style={{ background: 'var(--bg-card)', padding: '1.5rem', borderRadius: '16px', width: '100%', maxWidth: '460px', border: '1px solid #38bdf8', position: 'relative', maxHeight: '90vh', overflowY: 'auto' }}>
        <button onClick={onClose} style={{ position: 'absolute', top: '1rem', right: '1rem', background: 'transparent', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}><X size={20} /></button>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: '#38bdf8', marginBottom: '0.4rem' }}>
          <Swords size={24} />
          <h3 style={{ fontSize: '1.2rem' }}>突發插播：騎士翻牌決鬥</h3>
        </div>
        <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '1rem' }}>
          目標為狼人則狼人倒牌出局；目標為好人則騎士自戕（身分自動判定）：
        </p>

        {/* 1. 騎士發動者確認／選擇 */}
        <div style={{ marginBottom: '1rem' }}>
          {aliveKnights.length === 1 ? (
            <div style={{ background: 'rgba(56, 189, 248, 0.12)', border: '1px solid #38bdf8', borderRadius: '8px', padding: '0.6rem 0.8rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span style={{ fontSize: '0.85rem', fontWeight: 'bold', color: '#38bdf8' }}>
                🛡️ 發動騎士：【 {selectedKnight} 號 】（已自動選定唯一騎士）
              </span>
              <Check size={16} color="#38bdf8" />
            </div>
          ) : (
            <div>
              <div style={{ fontSize: '0.85rem', fontWeight: 'bold', color: '#38bdf8', marginBottom: '0.4rem' }}>
                🛡️ 1. 發動決鬥之騎士玩家（場上有多名騎士，請點選）：
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '0.4rem' }}>
                {/* ⭐️ 關鍵修改：僅遍歷存活的騎士 (aliveKnights)，排除平民、狼人與其他神職 */}
                {aliveKnights.map((seat) => {
                  const isSelected = String(selectedKnight) === String(seat);
                  return (
                    <button
                      key={seat}
                      type="button"
                      onClick={() => setSelectedKnight(isSelected ? null : seat)}
                      style={{
                        padding: '0.5rem 0.2rem',
                        borderRadius: '6px',
                        border: isSelected ? '2px solid #38bdf8' : '1px solid #38bdf880',
                        background: isSelected ? 'rgba(56, 189, 248, 0.3)' : 'var(--bg-primary)',
                        color: isSelected ? '#38bdf8' : 'var(--text-main)',
                        fontWeight: 'bold',
                        cursor: 'pointer',
                        fontSize: '0.85rem'
                      }}
                    >
                      <div>{seat} 號</div>
                      <div style={{ fontSize: '0.65rem', color: '#38bdf8' }}>騎士</div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* 2. 選擇決鬥目標 */}
        <div style={{ marginBottom: '1.2rem' }}>
          <div style={{ fontSize: '0.85rem', fontWeight: 'bold', color: '#ef4444', marginBottom: '0.4rem' }}>
            🎯 2. 被決鬥之挑戰目標：
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '0.4rem' }}>
            {aliveSeats.map((seat) => {
              const isSelected = String(selectedTarget) === String(seat);
              const isSelf = String(selectedKnight) === String(seat);
              return (
                <button
                  key={seat}
                  type="button"
                  disabled={isSelf}
                  onClick={() => setSelectedTarget(isSelected ? null : seat)}
                  style={{
                    padding: '0.5rem 0.2rem',
                    borderRadius: '6px',
                    border: isSelected ? '2px solid #ef4444' : '1px solid var(--border-color)',
                    background: isSelected ? 'rgba(239, 68, 68, 0.25)' : 'var(--bg-primary)',
                    color: isSelf ? 'var(--text-muted)' : isSelected ? '#ef4444' : 'var(--text-main)',
                    opacity: isSelf ? 0.35 : 1,
                    cursor: isSelf ? 'not-allowed' : 'pointer',
                    fontWeight: 'bold',
                    fontSize: '0.85rem'
                  }}
                >
                  <div>{seat} 號</div>
                  <div style={{ fontSize: '0.65rem', color: 'var(--text-muted)' }}>{draftRoles[seat]}</div>
                </button>
              );
            })}
          </div>
        </div>

        <button
          type="button"
          disabled={!selectedKnight || !selectedTarget}
          onClick={handleConfirmDuel}
          style={{
            width: '100%',
            padding: '0.85rem',
            borderRadius: '8px',
            border: 'none',
            background: (!selectedKnight || !selectedTarget) ? 'var(--border-color)' : '#38bdf8',
            color: '#000',
            fontWeight: 'bold',
            fontSize: '0.95rem',
            cursor: (!selectedKnight || !selectedTarget) ? 'not-allowed' : 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '0.4rem'
          }}
        >
          <Swords size={18} />
          {selectedKnight && selectedTarget ? `執行決鬥（${selectedKnight}號 ⚔️ ${selectedTarget}號）` : '請點選發動者與目標'}
        </button>
      </div>
    </div>
  );
}