import { History, Award, Vote, FileText, X } from 'lucide-react';

export default function VoteHistoryModal({ isOpen, onClose, voteHistory = [] }) {
  if (!isOpen) return null;

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.85)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem', zIndex: 150 }}>
      <div style={{ background: 'var(--bg-card)', padding: '1.5rem', borderRadius: '16px', width: '100%', maxWidth: '580px', border: '1px solid var(--border-color)', position: 'relative', maxHeight: '90vh', overflowY: 'auto' }}>
        <button onClick={onClose} style={{ position: 'absolute', top: '1rem', right: '1rem', background: 'transparent', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}><X size={20} /></button>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.5rem' }}>
          <History size={22} color="var(--accent)" />
          <h3 style={{ fontSize: '1.3rem' }}>對局投票歷史紀錄簿</h3>
        </div>
        <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '1.2rem' }}>歷史歸檔票型（得 0 票者已自動過濾不予列出）：</p>

        {voteHistory.length === 0 ? (
          <div style={{ padding: '3rem 1rem', textAlign: 'center', color: 'var(--text-muted)', background: 'var(--bg-primary)', borderRadius: '12px', border: '1px dashed var(--border-color)' }}>
            <FileText size={36} style={{ margin: '0 auto 0.5rem', opacity: 0.5 }} />
            <p>目前尚無任何儲存的投票紀錄</p>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            {[...voteHistory].reverse().map((record) => (
              <div key={record.id} style={{ background: 'var(--bg-primary)', border: '1px solid var(--border-color)', borderRadius: '12px', padding: '1rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.5rem', marginBottom: '0.8rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontWeight: 'bold', fontSize: '1rem' }}>
                    {record.type === 'sheriff' ? <Award size={16} color="#eab308" /> : <Vote size={16} color="var(--accent)" />}
                    <span>{record.title}</span>
                  </div>
                  <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{record.time}</span>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', marginBottom: '0.6rem' }}>
                  {record.records && record.records.length > 0 ? (
                    record.records.map((item) => (
                      <div key={item.target} style={{ background: 'var(--bg-card)', padding: '0.6rem 0.8rem', borderRadius: '8px', border: '1px solid var(--border-color)', display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <span style={{ fontWeight: 'bold', fontSize: '0.95rem' }}>🎯 【 {item.target} 號 】</span>
                          <span style={{ fontWeight: 'bold', color: 'var(--accent)', fontSize: '1.05rem' }}>共 {item.totalScore} 票</span>
                        </div>
                        <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                          投他名單：{item.voters && item.voters.length > 0 ? item.voters.map((v) => `${typeof v === 'object' ? v.seat : v}號${typeof v === 'object' && v.isSheriff ? '(★警長1.5)' : ''}`).join(', ') : '無玩家投他（僅額外票）'}
                        </div>
                        {item.extra > 0 && <div style={{ fontSize: '0.75rem', color: '#38bdf8' }}>額外加票：+{item.extra} 票</div>}
                      </div>
                    ))
                  ) : (
                    <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontStyle: 'italic' }}>（無人獲得任何票數）</div>
                  )}
                </div>

                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', borderTop: '1px dashed var(--border-color)', paddingTop: '0.4rem' }}>
                  未投票 / 棄票者：{record.abstains && record.abstains.length > 0 ? record.abstains.map((s) => `${s}號`).join(', ') : '無'}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}