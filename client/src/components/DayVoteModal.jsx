import { useState } from 'react';
import { Vote, Crown, Bird, X } from 'lucide-react';

export default function DayVoteModal({
  isOpen,
  onClose,
  aliveSeats,
  sheriffSeat,
  dayBallots,
  dayExtraVotes,
  onAssignVote,
  onAdjustExtra,
  onResetVotes,
  onSaveRecord,
  onSendTiedToWheel,
  onOpenHistory
}) {
  const [activeTarget, setActiveTarget] = useState(null);

  if (!isOpen) return null;

  // 計算分數
  const tally = {};
  aliveSeats.forEach((target) => {
    const voters = aliveSeats.filter((v) => String(dayBallots[v]) === String(target));
    let score = 0;
    voters.forEach((v) => {
      score += (String(v) === String(sheriffSeat)) ? 1.5 : 1;
    });
    const extra = dayExtraVotes[target] || 0;
    tally[target] = { voters, extra, totalScore: score + extra };
  });

  const abstains = aliveSeats.filter((v) => !dayBallots[v]);
  const sortedTargets = [...aliveSeats].sort((a, b) => tally[b].totalScore - tally[a].totalScore);
  const maxScore = sortedTargets.length > 0 ? tally[sortedTargets[0]].totalScore : 0;
  const winners = maxScore > 0 ? sortedTargets.filter((t) => tally[t].totalScore === maxScore) : [];
  const isTied = winners.length > 1;

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.85)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem', zIndex: 120 }}>
      <div style={{ background: 'var(--bg-card)', padding: '1.5rem', borderRadius: '16px', width: '100%', maxWidth: '620px', border: '1px solid var(--border-color)', position: 'relative', maxHeight: '90vh', overflowY: 'auto' }}>
        <button onClick={onClose} style={{ position: 'absolute', top: '1rem', right: '1rem', background: 'transparent', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}><X size={20} /></button>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.4rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Vote size={22} color="var(--accent)" />
            <h3 style={{ fontSize: '1.2rem' }}>白天放逐投票簿</h3>
            {sheriffSeat && <span style={{ fontSize: '0.75rem', background: '#eab30825', color: '#eab308', border: '1px solid #eab308', padding: '0.1rem 0.4rem', borderRadius: '4px' }}>警長({sheriffSeat}號) 擁 1.5 票</span>}
          </div>
          <button type="button" onClick={onOpenHistory} style={{ padding: '0.3rem 0.6rem', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'transparent', color: 'var(--text-main)', fontSize: '0.8rem', cursor: 'pointer' }}>📜 歷史票型</button>
        </div>

        <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginBottom: '1.2rem' }}>點選被投目標，再點選舉手玩家；一人一票，支援烏鴉加票另計（儲存時 0 票者自動排除）：</p>

        {maxScore > 0 && (
          <div style={{ background: isTied ? 'rgba(234, 179, 8, 0.15)' : 'rgba(37, 99, 235, 0.15)', border: `1px solid ${isTied ? '#eab308' : 'var(--accent)'}`, padding: '0.8rem', borderRadius: '10px', marginBottom: '1.2rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <span style={{ fontSize: '0.85rem', fontWeight: 'bold', color: isTied ? '#eab308' : 'var(--accent)' }}>{isTied ? '⚠️ 出現同票 PK 局面' : '🏆 目前最高票者'}</span>
              <div style={{ fontSize: '1.1rem', fontWeight: 'bold', marginTop: '0.2rem' }}>{winners.join(' 號、 ')} 號（各 {maxScore} 票）</div>
            </div>
            {isTied && <button onClick={() => onSendTiedToWheel(winners)} style={{ padding: '0.4rem 0.8rem', borderRadius: '6px', border: 'none', background: '#eab308', color: '#000', fontWeight: 'bold', cursor: 'pointer', fontSize: '0.8rem' }}>平票入轉盤</button>}
          </div>
        )}

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '0.6rem', marginBottom: '1rem' }}>
          {aliveSeats.map((seatNum) => {
            const item = tally[seatNum] || { voters: [], extra: 0, totalScore: 0 };
            const isSelected = String(activeTarget) === String(seatNum);
            const isWinner = winners.includes(seatNum) && item.totalScore > 0;
            const isSheriff = Number(sheriffSeat) === Number(seatNum);

            return (
              <div
                key={seatNum}
                onClick={() => setActiveTarget(isSelected ? null : seatNum)}
                style={{
                  background: isSelected ? 'rgba(37, 99, 235, 0.2)' : 'var(--bg-primary)',
                  border: isSelected ? '2px solid var(--accent)' : isWinner ? '1px solid #22c55e' : '1px solid var(--border-color)',
                  borderRadius: '10px',
                  padding: '0.7rem',
                  cursor: 'pointer',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between'
                }}
              >
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontWeight: 'bold', fontSize: '1rem', display: 'flex', alignItems: 'center', gap: '0.2rem' }}>
                      <span>{seatNum} 號</span>
                      {isSheriff && <Crown size={12} color="#eab308" />}
                    </span>
                    <span style={{ fontSize: '1.25rem', fontWeight: 'bold', color: item.totalScore > 0 ? 'var(--accent)' : 'var(--text-muted)' }}>{item.totalScore} 票</span>
                  </div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '0.3rem', minHeight: '18px' }}>
                    投他：{item.voters.length > 0 ? item.voters.map((v) => `${v}號${Number(v) === Number(sheriffSeat) ? '(★1.5)' : ''}`).join(', ') : '無'}
                  </div>
                  {item.extra > 0 && <div style={{ fontSize: '0.7rem', color: '#38bdf8', marginTop: '0.15rem' }}>(含烏鴉/額外加票 +{item.extra})</div>}
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.3rem', marginTop: '0.5rem' }}>
                  <button type="button" onClick={(e) => { e.stopPropagation(); onAdjustExtra(seatNum, 1); }} style={{ padding: '0.2rem 0.5rem', borderRadius: '4px', border: '1px solid #38bdf8', background: 'transparent', color: '#38bdf8', fontSize: '0.7rem', fontWeight: 'bold', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.2rem' }}>
                    <Bird size={12} /> 烏鴉/加票 +1
                  </button>
                  {item.extra > 0 && <button type="button" onClick={(e) => { e.stopPropagation(); onAdjustExtra(seatNum, -1); }} style={{ padding: '0.2rem 0.4rem', borderRadius: '4px', border: '1px solid var(--border-color)', background: 'transparent', color: 'var(--text-muted)', fontSize: '0.7rem', cursor: 'pointer' }}>-1</button>}
                </div>
              </div>
            );
          })}
        </div>

        {activeTarget && (
          <div style={{ background: 'var(--bg-primary)', padding: '0.9rem', borderRadius: '10px', border: '1px dashed var(--accent)', marginBottom: '1rem' }}>
            <div style={{ fontSize: '0.85rem', fontWeight: 'bold', color: 'var(--accent)', marginBottom: '0.5rem' }}>👉 請點選投給【 {activeTarget} 號 】的舉手玩家（再次點擊取消）：</div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem' }}>
              {aliveSeats.map((voter) => {
                const isVotingThis = String(dayBallots[voter]) === String(activeTarget);
                const isVotingOther = dayBallots[voter] && !isVotingThis;
                const isSheriffVoter = Number(voter) === Number(sheriffSeat);

                return (
                  <button
                    key={voter}
                    type="button"
                    onClick={() => onAssignVote(voter, activeTarget)}
                    style={{
                      padding: '0.4rem 0.7rem',
                      borderRadius: '6px',
                      border: isVotingThis ? '2px solid var(--accent)' : '1px solid var(--border-color)',
                      background: isVotingThis ? 'var(--accent)' : isVotingOther ? 'rgba(255,255,255,0.05)' : 'var(--bg-card)',
                      color: isVotingThis ? '#fff' : isVotingOther ? 'var(--text-muted)' : 'var(--text-main)',
                      fontWeight: 'bold',
                      fontSize: '0.85rem',
                      cursor: 'pointer'
                    }}
                  >
                    {voter} 號 {isSheriffVoter && '⭐️(1.5)'} {isVotingOther && `(投${dayBallots[voter]})`}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '1rem' }}>
          未投票 / 棄票者：{abstains.length > 0 ? abstains.map((s) => `${s}號`).join(', ') : '無（全場已投票）'}
        </div>

        <div style={{ display: 'flex', gap: '0.8rem' }}>
          <button type="button" onClick={() => { onResetVotes(); setActiveTarget(null); }} style={{ flex: 1, padding: '0.75rem', borderRadius: '8px', border: '1px solid var(--border-color)', background: 'transparent', color: 'var(--text-muted)', cursor: 'pointer', fontSize: '0.85rem' }}>清空票箱重新指票</button>
          <button type="button" onClick={onSaveRecord} style={{ flex: 2, padding: '0.75rem', borderRadius: '8px', border: 'none', background: 'var(--accent)', color: '#fff', fontWeight: 'bold', cursor: 'pointer', fontSize: '0.9rem' }}>💾 儲存放逐票型紀錄（過濾 0 票）</button>
        </div>
      </div>
    </div>
  );
}