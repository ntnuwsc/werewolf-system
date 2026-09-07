import { Trophy, Skull, Crown, RotateCcw, X } from 'lucide-react';

export default function GameOverModal({
  isOpen,
  onClose,
  gameResult,
  allRoles,
  seats,
  playerStatus,
  sheriffSeat,
  isHost,
  onResetToLobby
}) {
  if (!isOpen || !gameResult) return null;

  const isWolvesWin = gameResult.winner === 'wolves';

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.92)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem', zIndex: 200 }}>
      <div style={{ background: 'var(--bg-card)', padding: '1.8rem', borderRadius: '16px', width: '100%', maxWidth: '560px', border: isWolvesWin ? '2px solid #ef4444' : '2px solid #22c55e', position: 'relative', maxHeight: '90vh', overflowY: 'auto', textAlign: 'center' }}>
        
        <button onClick={onClose} style={{ position: 'absolute', top: '1rem', right: '1rem', background: 'transparent', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}>
          <X size={22} />
        </button>

        {isWolvesWin ? (
          <Skull size={60} color="#ef4444" style={{ margin: '0 auto 0.5rem', animation: 'bounce 1s infinite' }} />
        ) : (
          <Trophy size={60} color="#eab308" style={{ margin: '0 auto 0.5rem', animation: 'bounce 1s infinite' }} />
        )}

        <h2 style={{ fontSize: '1.8rem', color: isWolvesWin ? '#ef4444' : '#22c55e', marginBottom: '0.4rem' }}>
          {isWolvesWin ? '🐺 狼人陣營 獲勝！' : '🛡️ 好人陣營 獲勝！'}
        </h2>
        <p style={{ color: 'var(--text-muted)', fontSize: '0.95rem', marginBottom: '1.5rem' }}>
          {gameResult.reason}
        </p>

        <div style={{ textAlign: 'left', background: 'var(--bg-primary)', padding: '1rem', borderRadius: '12px', border: '1px solid var(--border-color)', marginBottom: '1.5rem' }}>
          <div style={{ fontSize: '0.9rem', fontWeight: 'bold', marginBottom: '0.8rem', color: 'var(--text-muted)' }}>
            📜 全場真實身分復盤總表：
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '0.5rem' }}>
            {Object.entries(allRoles).map(([seatNum, role]) => {
              const isAlive = playerStatus[seatNum]?.isAlive;
              const isSheriff = Number(seatNum) === Number(sheriffSeat);
              const isWolf = role.includes('狼');

              return (
                <div
                  key={seatNum}
                  style={{
                    padding: '0.6rem',
                    borderRadius: '8px',
                    background: 'var(--bg-card)',
                    border: isAlive ? '1px solid var(--border-color)' : '1px solid #ef444450',
                    opacity: isAlive ? 1 : 0.65
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                    <span>{seatNum} 號 {seats[seatNum] ? `(${seats[seatNum].nickname})` : ''}</span>
                    {isSheriff && <Crown size={12} color="#eab308" />}
                  </div>
                  <div style={{ fontWeight: 'bold', fontSize: '1rem', color: isWolf ? '#ef4444' : 'var(--accent)', margin: '0.2rem 0' }}>
                    {role}
                  </div>
                  <div style={{ fontSize: '0.7rem', color: isAlive ? '#22c55e' : '#ef4444', fontWeight: 'bold' }}>
                    {isAlive ? '✓ 存活至局終' : '✗ 已倒牌出局'}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {isHost && (
          <button
            onClick={onResetToLobby}
            style={{
              width: '100%',
              padding: '0.9rem',
              borderRadius: '10px',
              border: 'none',
              background: 'var(--accent)',
              color: '#fff',
              fontSize: '1rem',
              fontWeight: 'bold',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.4rem'
            }}
          >
            <RotateCcw size={18} /> 結束對局並返回大廳
          </button>
        )}
      </div>
    </div>
  );
}