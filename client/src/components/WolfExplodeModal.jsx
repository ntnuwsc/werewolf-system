import { Flame, Ban, Unlock, X } from 'lucide-react';

export default function WolfExplodeModal({
  isOpen,
  onClose,
  aliveWolves,
  aliveNonWolves,
  draftRoles,
  forceExplodeOverride,
  setForceExplodeOverride,
  onExecuteExplode
}) {
  if (!isOpen) return null;

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.85)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1.5rem', zIndex: 120 }}>
      <div style={{ background: 'var(--bg-card)', padding: '1.5rem', borderRadius: '16px', width: '100%', maxWidth: '440px', border: '1px solid #ef4444', position: 'relative', maxHeight: '90vh', overflowY: 'auto' }}>
        <button onClick={onClose} style={{ position: 'absolute', top: '1rem', right: '1rem', background: 'transparent', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}><X size={20} /></button>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: '#ef4444', marginBottom: '0.4rem' }}>
          <Flame size={24} />
          <h3 style={{ fontSize: '1.2rem' }}>突發插播：狼人自爆引擎</h3>
        </div>
        <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '1.2rem' }}>系統已自動鎖定非狼人角色，防止法官誤觸：</p>

        <div style={{ marginBottom: '1.2rem' }}>
          <div style={{ fontSize: '0.85rem', fontWeight: 'bold', color: '#ef4444', marginBottom: '0.5rem' }}>🐺 可自爆的狼人陣營（{aliveWolves.length} 席）</div>
          {aliveWolves.length > 0 ? (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.5rem' }}>
              {aliveWolves.map((seatNum) => (
                <button key={seatNum} onClick={() => onExecuteExplode(seatNum)} style={{ padding: '0.8rem 0.4rem', borderRadius: '8px', border: '1px solid #ef4444', background: 'rgba(239, 68, 68, 0.15)', color: 'var(--text-main)', fontWeight: 'bold', cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.2rem' }}>
                  <span style={{ fontSize: '1.1rem', color: '#ef4444' }}>{seatNum} 號</span>
                  <span style={{ fontSize: '0.75rem' }}>{draftRoles[seatNum]}</span>
                  <span style={{ fontSize: '0.7rem', color: '#ef4444' }}>自爆</span>
                </button>
              ))}
            </div>
          ) : (
            <div style={{ padding: '0.8rem', background: 'var(--bg-primary)', borderRadius: '8px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.85rem' }}>目前存活名單中無任何狼人牌</div>
          )}
        </div>

        <div style={{ marginBottom: '1.2rem' }}>
          <div style={{ fontSize: '0.85rem', fontWeight: 'bold', color: 'var(--text-muted)', marginBottom: '0.5rem', display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
            <Ban size={14} />
            <span>非狼人身分（防呆保護中・無法自爆）</span>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.5rem' }}>
            {aliveNonWolves.map((seatNum) => (
              <button
                key={seatNum}
                disabled={!forceExplodeOverride}
                onClick={() => onExecuteExplode(seatNum)}
                style={{
                  padding: '0.7rem 0.4rem',
                  borderRadius: '8px',
                  border: forceExplodeOverride ? '1px dashed #eab308' : '1px solid var(--border-color)',
                  background: forceExplodeOverride ? 'rgba(234, 179, 8, 0.1)' : 'var(--bg-primary)',
                  color: forceExplodeOverride ? 'var(--text-main)' : 'var(--text-muted)',
                  opacity: forceExplodeOverride ? 1 : 0.45,
                  cursor: forceExplodeOverride ? 'pointer' : 'not-allowed',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: '0.2rem'
                }}
              >
                <span style={{ fontSize: '0.95rem', fontWeight: 'bold' }}>{seatNum} 號</span>
                <span style={{ fontSize: '0.75rem' }}>{draftRoles[seatNum]}</span>
                <span style={{ fontSize: '0.65rem' }}>{forceExplodeOverride ? '⚠️ 強制可點' : '無法自爆'}</span>
              </button>
            ))}
          </div>
        </div>

        <div style={{ borderTop: '1px solid var(--border-color)', paddingTop: '0.8rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
            <input type="checkbox" checked={forceExplodeOverride} onChange={(e) => setForceExplodeOverride(e.target.checked)} />
            啟用特殊村規解鎖（允許非狼人強制自爆）
          </label>
          {forceExplodeOverride && <span style={{ fontSize: '0.75rem', color: '#eab308', fontWeight: 'bold', display: 'flex', alignItems: 'center', gap: '0.2rem' }}><Unlock size={12} /> 已解鎖</span>}
        </div>
      </div>
    </div>
  );
}