import { useState } from 'react';
import { Vote, Crown, Bird, Swords, ArrowLeft, AlertTriangle, Compass, X } from 'lucide-react';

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

  // ⭐️ 放逐 PK 階段專屬狀態
  const [isPkMode, setIsPkMode] = useState(false);
  const [pkCandidates, setPkCandidates] = useState([]);
  const [pkBallots, setPkBallots] = useState({}); // { [voter]: target }
  const [pkExtraVotes, setPkExtraVotes] = useState({}); // { [target]: number }
  const [activePkTarget, setActivePkTarget] = useState(null);

  if (!isOpen) return null;

  // --- 首輪計票運算 ---
  const round1Tally = {};
  aliveSeats.forEach((target) => {
    const voters = aliveSeats.filter((v) => String(dayBallots[v]) === String(target));
    let score = 0;
    voters.forEach((v) => {
      score += (String(v) === String(sheriffSeat)) ? 1.5 : 1;
    });
    const extra = dayExtraVotes[target] || 0;
    round1Tally[target] = { voters, extra, totalScore: score + extra };
  });

  const round1Abstains = aliveSeats.filter((v) => !dayBallots[v]);
  const round1Sorted = [...aliveSeats].sort((a, b) => round1Tally[b].totalScore - round1Tally[a].totalScore);
  const round1Max = round1Sorted.length > 0 ? round1Tally[round1Sorted[0]].totalScore : 0;
  const round1Winners = round1Max > 0 ? round1Sorted.filter((t) => round1Tally[t].totalScore === round1Max) : [];
  const isRound1Tied = round1Winners.length > 1;

  // --- ⭐️ 放逐 PK 輪計票運算 ---
  // 規則：除 PK 台上的選手互不投票外，其餘存活玩家皆擁有投票權（警長依然保有 1.5 票加權）
  const pkEligibleVoters = aliveSeats.filter((s) => !pkCandidates.includes(String(s)));

  const pkTally = {};
  pkCandidates.forEach((target) => {
    const voters = pkEligibleVoters.filter((v) => String(pkBallots[v]) === String(target));
    let score = 0;
    voters.forEach((v) => {
      score += (String(v) === String(sheriffSeat)) ? 1.5 : 1;
    });
    const extra = pkExtraVotes[target] || 0;
    pkTally[target] = { voters, extra, totalScore: score + extra };
  });

  const pkAbstains = pkEligibleVoters.filter((v) => !pkBallots[v]);
  const pkSorted = [...pkCandidates].sort((a, b) => pkTally[b].totalScore - pkTally[a].totalScore);
  const pkMax = pkSorted.length > 0 ? pkTally[pkSorted[0]].totalScore : 0;
  const pkWinners = pkMax > 0 ? pkSorted.filter((t) => pkTally[t].totalScore === pkMax) : [];
  const isPkTied = pkWinners.length > 1 || (pkCandidates.length > 0 && pkMax === 0);

  // 進入 PK 輪
  const handleStartPkRound = () => {
    setIsPkMode(true);
    setPkCandidates([...round1Winners]);
    setPkBallots({});
    setPkExtraVotes({});
    setActivePkTarget(null);
  };

  // 返回首輪
  const handleExitPkRound = () => {
    setIsPkMode(false);
    setPkCandidates([]);
    setPkBallots({});
    setPkExtraVotes({});
    setActivePkTarget(null);
  };

  // PK 輪指票
  const handleAssignPkVote = (voterSeat, targetSeat) => {
    setPkBallots((prev) => {
      if (String(prev[voterSeat]) === String(targetSeat)) {
        const copy = { ...prev };
        delete copy[voterSeat];
        return copy;
      }
      return { ...prev, [voterSeat]: targetSeat };
    });
  };

  // PK 輪加票（烏鴉加票等）
  const handleAdjustPkExtra = (targetSeat, delta) => {
    setPkExtraVotes((prev) => {
      const next = Math.max(0, (prev[targetSeat] || 0) + delta);
      if (next === 0) {
        const copy = { ...prev };
        delete copy[targetSeat];
        return copy;
      }
      return { ...prev, [targetSeat]: next };
    });
  };

  // 儲存 PK 票型紀錄
  const handleSavePkRecord = () => {
    const nonZeroTargets = pkCandidates.filter((seat) => pkTally[seat].totalScore > 0);
    if (nonZeroTargets.length === 0 && Object.keys(pkBallots).length === 0 && Object.keys(pkExtraVotes).length === 0) {
      alert('目前尚無任何有效 PK 投票！');
      return;
    }
    const records = nonZeroTargets.map((seat) => ({
      target: seat,
      totalScore: pkTally[seat].totalScore,
      voters: pkTally[seat].voters.map((v) => ({ seat: v, isSheriff: Number(v) === Number(sheriffSeat) })),
      extra: pkTally[seat].extra
    }));
    // 呼叫父層傳入的存檔邏輯
    if (onSaveRecord) {
      onSaveRecord({ isPk: true, records, abstains: pkAbstains });
    }
    alert('已成功儲存放逐 PK 票型紀錄（得 0 票者已排除）！');
  };

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.85)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem', zIndex: 120 }}>
      <div style={{ background: 'var(--bg-card)', padding: '1.5rem', borderRadius: '16px', width: '100%', maxWidth: '640px', border: isPkMode ? '2px solid #ef4444' : '1px solid var(--border-color)', position: 'relative', maxHeight: '90vh', overflowY: 'auto' }}>
        <button onClick={onClose} style={{ position: 'absolute', top: '1rem', right: '1rem', background: 'transparent', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}><X size={20} /></button>

        {/* 頂部標題與工具 */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.4rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: isPkMode ? '#ef4444' : 'var(--accent)' }}>
            {isPkMode ? <Swords size={22} /> : <Vote size={22} />}
            <h3 style={{ fontSize: '1.25rem' }}>
              {isPkMode ? '白天放逐・平票 PK 決選台' : '白天放逐投票簿'}
            </h3>
            {sheriffSeat && <span style={{ fontSize: '0.75rem', background: '#eab30825', color: '#eab308', border: '1px solid #eab308', padding: '0.1rem 0.4rem', borderRadius: '4px' }}>警長({sheriffSeat}號) 擁 1.5 票</span>}
          </div>
          <div style={{ display: 'flex', gap: '0.3rem' }}>
            <button type="button" onClick={onOpenHistory} style={{ padding: '0.3rem 0.6rem', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'transparent', color: 'var(--text-main)', fontSize: '0.8rem', cursor: 'pointer' }}>📜 歷史票型</button>
            {isPkMode && (
              <button
                type="button"
                onClick={() => onSendTiedToWheel(pkCandidates)}
                style={{
                  padding: '0.3rem 0.6rem',
                  borderRadius: '6px',
                  border: '1px solid #ef4444',
                  background: 'rgba(239, 68, 68, 0.15)',
                  color: '#ef4444',
                  fontSize: '0.8rem',
                  fontWeight: 'bold',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.2rem'
                }}
              >
                <Compass size={14} /> 抽 PK 發言順序
              </button>
            )}
          </div>
        </div>

        {/* ---------------- 模式 A：首輪常規投票 ---------------- */}
        {!isPkMode ? (
          <>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginBottom: '1.2rem' }}>點選被投目標，再點選舉手玩家；一人一票，支援烏鴉加票另計：</p>

            {round1Max > 0 && (
              <div style={{ background: isRound1Tied ? 'rgba(234, 179, 8, 0.15)' : 'rgba(37, 99, 235, 0.15)', border: `1px solid ${isRound1Tied ? '#eab308' : 'var(--accent)'}`, padding: '0.8rem', borderRadius: '10px', marginBottom: '1.2rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <span style={{ fontSize: '0.85rem', fontWeight: 'bold', color: isRound1Tied ? '#eab308' : 'var(--accent)' }}>{isRound1Tied ? '⚠️ 出現同票 PK 局面' : '🏆 目前最高票者'}</span>
                  <div style={{ fontSize: '1.1rem', fontWeight: 'bold', marginTop: '0.2rem' }}>{round1Winners.join(' 號、 ')} 號（各 {round1Max} 票）</div>
                </div>
                {isRound1Tied && (
                  <div style={{ display: 'flex', gap: '0.4rem' }}>
                    <button type="button" onClick={() => onSendTiedToWheel(round1Winners)} style={{ padding: '0.4rem 0.6rem', borderRadius: '6px', border: '1px solid #eab308', background: 'transparent', color: '#eab308', fontWeight: 'bold', cursor: 'pointer', fontSize: '0.8rem' }}>轉盤抽起點</button>
                    <button type="button" onClick={handleStartPkRound} style={{ padding: '0.4rem 0.8rem', borderRadius: '6px', border: 'none', background: '#eab308', color: '#000', fontWeight: 'bold', cursor: 'pointer', fontSize: '0.8rem', display: 'flex', alignItems: 'center', gap: '0.2rem' }}>
                      <Swords size={14} /> 開啟平票 PK 輪
                    </button>
                  </div>
                )}
              </div>
            )}

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '0.6rem', marginBottom: '1rem' }}>
              {aliveSeats.map((seatNum) => {
                const item = round1Tally[seatNum] || { voters: [], extra: 0, totalScore: 0 };
                const isSelected = String(activeTarget) === String(seatNum);
                const isWinner = round1Winners.includes(seatNum) && item.totalScore > 0;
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
              未投票 / 棄票者：{round1Abstains.length > 0 ? round1Abstains.map((s) => `${s}號`).join(', ') : '無（全場已投票）'}
            </div>

            <div style={{ display: 'flex', gap: '0.8rem' }}>
              <button type="button" onClick={() => { onResetVotes(); setActiveTarget(null); }} style={{ flex: 1, padding: '0.75rem', borderRadius: '8px', border: '1px solid var(--border-color)', background: 'transparent', color: 'var(--text-muted)', cursor: 'pointer', fontSize: '0.85rem' }}>清空票箱重新指票</button>
              <button type="button" onClick={onSaveRecord} style={{ flex: 2, padding: '0.75rem', borderRadius: '8px', border: 'none', background: 'var(--accent)', color: '#fff', fontWeight: 'bold', cursor: 'pointer', fontSize: '0.9rem' }}>💾 儲存放逐票型紀錄（過濾 0 票）</button>
            </div>
          </>
        ) : (
          /* ---------------- ⭐️ 模式 B：放逐平票 PK 決選台 ---------------- */
          <>
            <div style={{ background: 'rgba(239, 68, 68, 0.15)', border: '1px solid #ef4444', padding: '0.8rem 1rem', borderRadius: '10px', marginBottom: '1rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontWeight: 'bold', color: '#ef4444', fontSize: '0.95rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                  <Swords size={16} /> PK 台上候選人：【 {pkCandidates.join(' 號、 ')} 號 】
                </span>
                <button
                  type="button"
                  onClick={handleExitPkRound}
                  style={{ background: 'transparent', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', fontSize: '0.75rem', display: 'flex', alignItems: 'center', gap: '0.2rem' }}
                >
                  <ArrowLeft size={13} /> 返回首輪投票
                </button>
              </div>
              <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '0.3rem' }}>
                規則提醒：PK 選手依序重新發言。<strong>除 PK 台選手互不投票外，其餘全場存活玩家皆擁有投票權</strong>。
              </p>
            </div>

            {/* 二次平票警告 */}
            {isPkTied && (
              <div style={{ background: 'rgba(239, 68, 68, 0.2)', border: '1px solid #ef4444', color: '#ef4444', padding: '0.6rem 0.8rem', borderRadius: '6px', fontSize: '0.85rem', fontWeight: 'bold', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <AlertTriangle size={16} />
                <span>二度平票！依標準面殺規則，本日為【平安日】無人出局，直接進入黑夜。</span>
              </div>
            )}

            {/* PK 候選人卡片 */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '0.6rem', marginBottom: '1rem' }}>
              {pkCandidates.map((seat) => {
                const item = pkTally[seat] || { voters: [], extra: 0, totalScore: 0 };
                const isSelected = String(activePkTarget) === String(seat);
                const isWinner = pkWinners.includes(seat) && item.totalScore > 0 && !isPkTied;
                const isSheriff = Number(sheriffSeat) === Number(seat);

                return (
                  <div
                    key={seat}
                    onClick={() => setActivePkTarget(isSelected ? null : seat)}
                    style={{
                      background: isSelected ? 'rgba(239, 68, 68, 0.2)' : 'var(--bg-card)',
                      border: isSelected ? '2px solid #ef4444' : isWinner ? '2px solid #22c55e' : '1px solid var(--border-color)',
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
                        <span style={{ fontWeight: 'bold', fontSize: '1.05rem', color: isSelected ? '#ef4444' : 'var(--text-main)', display: 'flex', alignItems: 'center', gap: '0.2rem' }}>
                          <span>{seat} 號 (PK)</span>
                          {isSheriff && <Crown size={12} color="#eab308" />}
                        </span>
                        <span style={{ fontSize: '1.25rem', fontWeight: 'bold', color: item.totalScore > 0 ? '#ef4444' : 'var(--text-muted)' }}>{item.totalScore} 票</span>
                      </div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '0.3rem', minHeight: '18px' }}>
                        投他：{item.voters.length > 0 ? item.voters.map((v) => `${v}號${Number(v) === Number(sheriffSeat) ? '(★1.5)' : ''}`).join(', ') : '無人投票'}
                      </div>
                      {item.extra > 0 && <div style={{ fontSize: '0.7rem', color: '#38bdf8', marginTop: '0.1rem' }}>(含加票 +{item.extra})</div>}
                    </div>

                    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.3rem', marginTop: '0.5rem' }}>
                      <button type="button" onClick={(e) => { e.stopPropagation(); handleAdjustPkExtra(seat, 1); }} style={{ padding: '0.2rem 0.5rem', borderRadius: '4px', border: '1px solid #38bdf8', background: 'transparent', color: '#38bdf8', fontSize: '0.7rem', fontWeight: 'bold', cursor: 'pointer' }}>+1 加票</button>
                      {item.extra > 0 && <button type="button" onClick={(e) => { e.stopPropagation(); handleAdjustPkExtra(seat, -1); }} style={{ padding: '0.2rem 0.4rem', borderRadius: '4px', border: '1px solid var(--border-color)', background: 'transparent', color: 'var(--text-muted)', fontSize: '0.7rem', cursor: 'pointer' }}>-1</button>}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* 展開全體具投票權玩家的點名盤 */}
            {activePkTarget && (
              <div style={{ background: 'var(--bg-primary)', padding: '0.9rem', borderRadius: '10px', border: '1px dashed #ef4444', marginBottom: '1rem' }}>
                <div style={{ fontSize: '0.85rem', fontWeight: 'bold', color: '#ef4444', marginBottom: '0.5rem' }}>
                  👉 請點選投給【 {activePkTarget} 號 】的舉手玩家（非 PK 選手全體皆可投）：
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem' }}>
                  {pkEligibleVoters.map((voter) => {
                    const isVotingThis = String(pkBallots[voter]) === String(activePkTarget);
                    const isVotingOther = pkBallots[voter] && !isVotingThis;
                    const isSheriffVoter = Number(voter) === Number(sheriffSeat);

                    return (
                      <button
                        key={voter}
                        type="button"
                        onClick={() => handleAssignPkVote(voter, activePkTarget)}
                        style={{
                          padding: '0.4rem 0.7rem',
                          borderRadius: '6px',
                          border: isVotingThis ? '2px solid #ef4444' : '1px solid var(--border-color)',
                          background: isVotingThis ? '#ef4444' : isVotingOther ? 'rgba(255,255,255,0.05)' : 'var(--bg-card)',
                          color: isVotingThis ? '#fff' : isVotingOther ? 'var(--text-muted)' : 'var(--text-main)',
                          fontWeight: 'bold',
                          fontSize: '0.85rem',
                          cursor: 'pointer'
                        }}
                      >
                        {voter} 號 {isSheriffVoter && '⭐️(1.5)'} {isVotingOther && `(投${pkBallots[voter]})`}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '1rem' }}>
              PK 棄票 / 未舉手者：{pkAbstains.length > 0 ? pkAbstains.map((s) => `${s}號`).join(', ') : '無（全場已投票）'}
            </div>

            {/* PK 輪操作按鈕 */}
            <div style={{ display: 'flex', gap: '0.8rem' }}>
              <button
                type="button"
                onClick={() => { setPkBallots({}); setPkExtraVotes({}); setActivePkTarget(null); }}
                style={{ flex: 1, padding: '0.75rem', borderRadius: '8px', border: '1px solid var(--border-color)', background: 'transparent', color: 'var(--text-muted)', cursor: 'pointer', fontSize: '0.85rem' }}
              >
                重置 PK 票箱
              </button>
              <button
                type="button"
                onClick={handleSavePkRecord}
                style={{ flex: 2, padding: '0.75rem', borderRadius: '8px', border: 'none', background: '#ef4444', color: '#fff', fontWeight: 'bold', cursor: 'pointer', fontSize: '0.9rem' }}
              >
                💾 儲存 PK 票型紀錄
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}