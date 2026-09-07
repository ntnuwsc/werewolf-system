import { useState } from 'react';
import { Crown, Compass, X, Swords, ArrowLeft, AlertTriangle, UserMinus } from 'lucide-react';

export default function SheriffElectionModal({
  isOpen,
  aliveSeats,
  sheriffCandidates,
  withdrawnCandidates,
  onToggleCandidate,
  onToggleWithdraw,
  sheriffVoters,
  sheriffBallots,
  sheriffExtraVotes,
  onAssignSheriffVote,
  onAdjustSheriffExtra,
  onSaveRecord,
  onFinalize,
  onOpenWheel,
  onSendTiedToWheel,
  onOpenHistory
}) {
  // 首輪選中目標
  const [activeTarget, setActiveTarget] = useState(null);

  // ⭐️ PK 階段專屬狀態
  const [isPkMode, setIsPkMode] = useState(false);
  const [pkCandidates, setPkCandidates] = useState([]);
  const [pkBallots, setPkBallots] = useState({}); // { [voter]: target }
  const [pkExtraVotes, setPkExtraVotes] = useState({}); // { [target]: number }
  const [activePkTarget, setActivePkTarget] = useState(null);

  if (!isOpen) return null;

  // --- 首輪計票運算 ---
  const activeCandidates = sheriffCandidates.filter((s) => !withdrawnCandidates.includes(s));
  const round1Tally = {};
  activeCandidates.forEach((target) => {
    const voters = sheriffVoters.filter((v) => String(sheriffBallots[v]) === String(target));
    const extra = sheriffExtraVotes[target] || 0;
    round1Tally[target] = { voters, extra, totalScore: voters.length + extra };
  });
  const round1Abstains = sheriffVoters.filter((v) => !sheriffBallots[v]);
  const round1Sorted = [...activeCandidates].sort((a, b) => round1Tally[b].totalScore - round1Tally[a].totalScore);
  const round1Max = round1Sorted.length > 0 ? round1Tally[round1Sorted[0]].totalScore : 0;
  const round1Winners = round1Max > 0 ? round1Sorted.filter((t) => round1Tally[t].totalScore === round1Max) : [];
  const isRound1Tied = round1Winners.length > 1;

  // --- ⭐️ PK 輪計票運算 ---
  // 非 PK 台上的所有存活玩家皆具備投票權（包含警下玩家與未進 PK 的上警玩家）
  const pkEligibleVoters = aliveSeats.filter((s) => !pkCandidates.includes(String(s)));

  const pkTally = {};
  pkCandidates.forEach((target) => {
    const voters = pkEligibleVoters.filter((v) => String(pkBallots[v]) === String(target));
    const extra = pkExtraVotes[target] || 0;
    pkTally[target] = { voters, extra, totalScore: voters.length + extra };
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

  // 退出 PK 輪回首輪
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

  // PK 輪額外加票（如特殊技能）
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

  // PK 台選手主動認輸退水
  const handlePkConcede = (concedingSeat) => {
    const remaining = pkCandidates.filter((s) => s !== concedingSeat);
    if (remaining.length === 1) {
      if (window.confirm(`確定 ${concedingSeat} 號選手退水認輸嗎？\n【 ${remaining[0]} 號 】將直接當選警長！`)) {
        onFinalize(remaining[0]);
      }
    } else {
      setPkCandidates(remaining);
    }
  };

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.92)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem', zIndex: 135 }}>
      <div style={{ background: 'var(--bg-card)', padding: '1.5rem', borderRadius: '16px', width: '100%', maxWidth: '620px', border: isPkMode ? '2px solid #ef4444' : '1px solid #eab308', position: 'relative', maxHeight: '90vh', overflowY: 'auto' }}>
        
        {/* 頂部功能條 */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.4rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: isPkMode ? '#ef4444' : '#eab308' }}>
            {isPkMode ? <Swords size={24} /> : <Crown size={24} />}
            <h3 style={{ fontSize: '1.3rem' }}>
              {isPkMode ? '第一天・警長平票 PK 決選台' : '第一天・警長競選主持台'}
            </h3>
          </div>
          <div style={{ display: 'flex', gap: '0.3rem' }}>
            <button onClick={onOpenHistory} style={{ padding: '0.35rem 0.6rem', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'transparent', color: 'var(--text-main)', fontSize: '0.8rem', cursor: 'pointer' }}>
              📜 歷史票型
            </button>
            <button
              onClick={() => isPkMode ? onSendTiedToWheel(pkCandidates) : onOpenWheel()}
              style={{
                padding: '0.35rem 0.6rem',
                borderRadius: '6px',
                border: isPkMode ? '1px solid #ef4444' : '1px solid #eab308',
                background: isPkMode ? 'rgba(239, 68, 68, 0.15)' : 'rgba(234, 179, 8, 0.15)',
                color: isPkMode ? '#ef4444' : '#eab308',
                fontSize: '0.8rem',
                fontWeight: 'bold',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '0.2rem'
              }}
            >
              <Compass size={14} /> {isPkMode ? '抽 PK 發言順序' : '警上轉盤'}
            </button>
          </div>
        </div>

        {/* ----------------- ⭐️ 模式 A：首輪常規警長競選 ----------------- */}
        {!isPkMode ? (
          <>
            <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '1rem' }}>
              已暫扣首夜死訊。點選號碼登記上警；若出現平票可一鍵開啟 PK 決選輪：
            </p>

            {/* 1. 上警與退水點名 */}
            <div style={{ background: 'var(--bg-primary)', padding: '0.8rem', borderRadius: '10px', marginBottom: '1rem', border: '1px solid var(--border-color)' }}>
              <div style={{ fontSize: '0.85rem', fontWeight: 'bold', marginBottom: '0.6rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span>1. 上警與退水點名</span>
                <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                  競選中：<strong style={{ color: '#eab308' }}>{activeCandidates.length}</strong> 人 ｜ 警下投票團：<strong style={{ color: '#38bdf8' }}>{sheriffVoters.length}</strong> 人
                </span>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '0.45rem' }}>
                {aliveSeats.map((seat) => {
                  const isCandidate = sheriffCandidates.includes(seat);
                  const isWithdrawn = withdrawnCandidates.includes(seat);
                  return (
                    <div
                      key={seat}
                      onClick={() => onToggleCandidate(seat)}
                      style={{
                        padding: '0.4rem 0.2rem',
                        borderRadius: '8px',
                        border: isWithdrawn ? '1px dashed #64748b' : isCandidate ? '2px solid #eab308' : '1px solid var(--border-color)',
                        background: isWithdrawn ? 'rgba(100, 116, 139, 0.15)' : isCandidate ? 'rgba(234, 179, 8, 0.15)' : 'var(--bg-card)',
                        textAlign: 'center',
                        cursor: 'pointer',
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'space-between',
                        minHeight: '52px'
                      }}
                    >
                      <div style={{ fontSize: '0.85rem', fontWeight: 'bold', color: isWithdrawn ? '#94a3b8' : isCandidate ? '#eab308' : 'var(--text-muted)' }}>{seat} 號</div>
                      {isCandidate && (
                        <div style={{ marginTop: '0.2rem' }}>
                          {!isWithdrawn ? (
                            <button type="button" onClick={(e) => onToggleWithdraw(seat, e)} style={{ width: '90%', padding: '0.15rem 0', borderRadius: '4px', border: '1px solid #ef444460', background: 'rgba(239, 68, 68, 0.2)', color: '#ef4444', fontSize: '0.65rem', fontWeight: 'bold', cursor: 'pointer' }}>退水</button>
                          ) : (
                            <button type="button" onClick={(e) => onToggleWithdraw(seat, e)} style={{ width: '90%', padding: '0.15rem 0', borderRadius: '4px', border: '1px solid #94a3b8', background: 'transparent', color: '#94a3b8', fontSize: '0.65rem', cursor: 'pointer' }}>復原</button>
                          )}
                        </div>
                      )}
                      {!isCandidate && <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)' }}>警下投票團</span>}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* 2. 警下投票記票區 */}
            <div style={{ background: 'var(--bg-primary)', padding: '0.8rem', borderRadius: '10px', marginBottom: '1.2rem', border: '1px solid var(--border-color)' }}>
              <div style={{ fontSize: '0.85rem', fontWeight: 'bold', marginBottom: '0.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span>2. 警下指名投票簿</span>
                <div style={{ display: 'flex', gap: '0.3rem' }}>
                  <button type="button" onClick={() => onSaveRecord(round1Tally, round1Abstains)} style={{ background: 'rgba(34, 197, 94, 0.2)', border: '1px solid #22c55e', color: '#22c55e', padding: '0.2rem 0.5rem', borderRadius: '4px', fontSize: '0.75rem', fontWeight: 'bold', cursor: 'pointer' }}>
                    💾 儲存票型
                  </button>
                </div>
              </div>

              {/* 首輪同票警告與進入 PK 輪引導按鈕 */}
              {isRound1Tied && (
                <div style={{ background: 'rgba(234, 179, 8, 0.15)', border: '1px solid #eab308', padding: '0.7rem 0.9rem', borderRadius: '8px', marginBottom: '0.8rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                    <div style={{ fontWeight: 'bold', color: '#eab308', fontSize: '0.9rem' }}>
                      ⚠️ 出現首輪同票（{round1Winners.join(' 號、 ')} 號 各 {round1Max} 票）
                    </div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '0.1rem' }}>
                      依面殺規則，需由同票選手進行 PK 重新發言與投票
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleStartPkRound}
                    style={{
                      padding: '0.45rem 0.8rem',
                      borderRadius: '6px',
                      border: 'none',
                      background: '#eab308',
                      color: '#000',
                      fontWeight: 'bold',
                      fontSize: '0.85rem',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.3rem',
                      boxShadow: '0 2px 8px rgba(234,179,8,0.3)'
                    }}
                  >
                    <Swords size={15} /> 開啟平票 PK 輪
                  </button>
                </div>
              )}

              {activeCandidates.length > 0 ? (
                <>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '0.6rem', marginBottom: '0.8rem' }}>
                    {activeCandidates.map((seat) => {
                      const item = round1Tally[seat] || { voters: [], extra: 0, totalScore: 0 };
                      const isSelectedTarget = String(activeTarget) === String(seat);
                      const isWinner = round1Winners.includes(seat) && item.totalScore > 0;
                      return (
                        <div
                          key={seat}
                          onClick={() => setActiveTarget(isSelectedTarget ? null : seat)}
                          style={{
                            background: isSelectedTarget ? 'rgba(234, 179, 8, 0.2)' : 'var(--bg-card)',
                            border: isSelectedTarget ? '2px solid #eab308' : isWinner ? '1px solid #22c55e' : '1px solid var(--border-color)',
                            borderRadius: '8px',
                            padding: '0.6rem',
                            cursor: 'pointer',
                            display: 'flex',
                            flexDirection: 'column',
                            justifyContent: 'space-between'
                          }}
                        >
                          <div>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                              <span style={{ fontWeight: 'bold', fontSize: '1rem', color: isSelectedTarget ? '#eab308' : 'var(--text-main)' }}>{seat} 號</span>
                              <span style={{ fontSize: '1.2rem', fontWeight: 'bold', color: item.totalScore > 0 ? '#eab308' : 'var(--text-muted)' }}>{item.totalScore} 票</span>
                            </div>
                            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '0.3rem', minHeight: '18px' }}>
                              投他：{item.voters.length > 0 ? item.voters.map((v) => `${v}號`).join(', ') : '無人投票'}
                            </div>
                            {item.extra > 0 && <div style={{ fontSize: '0.7rem', color: '#38bdf8', marginTop: '0.1rem' }}>(含額外加票 +{item.extra})</div>}
                          </div>
                          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.3rem', marginTop: '0.5rem' }}>
                            <button type="button" onClick={(e) => { e.stopPropagation(); onAdjustSheriffExtra(seat, 1); }} style={{ padding: '0.15rem 0.4rem', borderRadius: '4px', border: '1px solid #38bdf8', background: 'transparent', color: '#38bdf8', fontSize: '0.7rem', cursor: 'pointer' }}>+1 加票</button>
                            {item.extra > 0 && <button type="button" onClick={(e) => { e.stopPropagation(); onAdjustSheriffExtra(seat, -1); }} style={{ padding: '0.15rem 0.4rem', borderRadius: '4px', border: '1px solid var(--border-color)', background: 'transparent', color: 'var(--text-muted)', fontSize: '0.7rem', cursor: 'pointer' }}>-1</button>}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {activeTarget && (
                    <div style={{ background: 'var(--bg-card)', padding: '0.7rem', borderRadius: '8px', border: '1px dashed #eab308' }}>
                      <div style={{ fontSize: '0.8rem', fontWeight: 'bold', color: '#eab308', marginBottom: '0.4rem' }}>👉 請點選投給【 {activeTarget} 號 】的警下舉手者（點擊切換）：</div>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
                        {sheriffVoters.map((voter) => {
                          const isVotingThis = String(sheriffBallots[voter]) === String(activeTarget);
                          const isVotingOther = sheriffBallots[voter] && !isVotingThis;
                          return (
                            <button
                              key={voter}
                              type="button"
                              onClick={() => onAssignSheriffVote(voter, activeTarget)}
                              style={{
                                padding: '0.35rem 0.6rem',
                                borderRadius: '6px',
                                border: isVotingThis ? '2px solid #eab308' : '1px solid var(--border-color)',
                                background: isVotingThis ? '#eab308' : isVotingOther ? 'rgba(255,255,255,0.05)' : 'transparent',
                                color: isVotingThis ? '#000' : isVotingOther ? 'var(--text-muted)' : 'var(--text-main)',
                                fontWeight: 'bold',
                                fontSize: '0.8rem',
                                cursor: 'pointer'
                              }}
                            >
                              {voter} 號 {isVotingOther && `(投${sheriffBallots[voter]})`}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '0.6rem' }}>
                    未投票 / 棄票：{round1Abstains.length > 0 ? round1Abstains.map((s) => `${s}號`).join(', ') : '無'}
                  </div>
                </>
              ) : (
                <div style={{ textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.85rem', padding: '0.6rem 0' }}>請先在上方點擊號碼登記上警選手</div>
              )}
            </div>

            {/* 3. 確定當選並揭曉死訊 */}
            <div style={{ display: 'flex', gap: '0.8rem' }}>
              <button onClick={() => onFinalize(null)} style={{ flex: 1, padding: '0.9rem', borderRadius: '8px', border: '1px solid #ef4444', background: 'transparent', color: '#ef4444', fontWeight: 'bold', cursor: 'pointer' }}>
                無人當選／撕徽
              </button>
              <button
                disabled={isRound1Tied}
                onClick={() => onFinalize(round1Winners.length === 1 ? round1Winners[0] : null)}
                style={{
                  flex: 2,
                  padding: '0.9rem',
                  borderRadius: '8px',
                  border: 'none',
                  background: isRound1Tied ? 'var(--border-color)' : '#22c55e',
                  color: '#fff',
                  fontWeight: 'bold',
                  cursor: isRound1Tied ? 'not-allowed' : 'pointer'
                }}
              >
                {isRound1Tied ? '平票中（請點上方開啟 PK 輪）' : `確認警長 (${round1Winners[0] ? `${round1Winners[0]}號` : '無'}) ➔ 公佈死訊`}
              </button>
            </div>
          </>
        ) : (
          /* ----------------- ⭐️ 模式 B：平票 PK 決選台 ----------------- */
          <>
            {/* PK 狀態資訊橫幅 */}
            <div style={{ background: 'rgba(239, 68, 68, 0.15)', border: '1px solid #ef4444', padding: '0.8rem 1rem', borderRadius: '10px', marginBottom: '1rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontWeight: 'bold', color: '#ef4444', fontSize: '0.95rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                  <Swords size={16} /> PK 台上選手：【 {pkCandidates.join(' 號、 ')} 號 】
                </span>
                <button
                  type="button"
                  onClick={handleExitPkRound}
                  style={{ background: 'transparent', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', fontSize: '0.75rem', display: 'flex', alignItems: 'center', gap: '0.2rem' }}
                >
                  <ArrowLeft size={13} /> 返回首輪
                </button>
              </div>
              <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '0.3rem' }}>
                規則提醒：PK 選手依序重新發言後，<strong>除 PK 選手互不投票外，其餘全場存活玩家皆擁有投票權</strong>。
              </p>
            </div>

            {/* 1. PK 投票區 */}
            <div style={{ background: 'var(--bg-primary)', padding: '0.8rem', borderRadius: '10px', marginBottom: '1.2rem', border: '1px solid var(--border-color)' }}>
              <div style={{ fontSize: '0.85rem', fontWeight: 'bold', marginBottom: '0.6rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span>PK 決選指名投票簿（僅顯示 PK 台上選手）</span>
                <button
                  type="button"
                  onClick={() => onSaveRecord(pkTally, pkAbstains)}
                  style={{ background: 'rgba(34, 197, 94, 0.2)', border: '1px solid #22c55e', color: '#22c55e', padding: '0.2rem 0.5rem', borderRadius: '4px', fontSize: '0.75rem', fontWeight: 'bold', cursor: 'pointer' }}
                >
                  💾 儲存 PK 票型
                </button>
              </div>

              {/* 二次平票警報 */}
              {isPkTied && (
                <div style={{ background: 'rgba(239, 68, 68, 0.2)', border: '1px solid #ef4444', color: '#ef4444', padding: '0.6rem 0.8rem', borderRadius: '6px', fontSize: '0.8rem', fontWeight: 'bold', marginBottom: '0.8rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                  <AlertTriangle size={16} />
                  <span>二度平票！依標準面殺賽制，警徽將直接撕毀流失（本局無警長）。</span>
                </div>
              )}

              {/* PK 選手目標卡 */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '0.6rem', marginBottom: '0.8rem' }}>
                {pkCandidates.map((seat) => {
                  const item = pkTally[seat] || { voters: [], extra: 0, totalScore: 0 };
                  const isSelected = String(activePkTarget) === String(seat);
                  const isWinner = pkWinners.includes(seat) && item.totalScore > 0 && !isPkTied;

                  return (
                    <div
                      key={seat}
                      onClick={() => setActivePkTarget(isSelected ? null : seat)}
                      style={{
                        background: isSelected ? 'rgba(239, 68, 68, 0.2)' : 'var(--bg-card)',
                        border: isSelected ? '2px solid #ef4444' : isWinner ? '2px solid #22c55e' : '1px solid var(--border-color)',
                        borderRadius: '8px',
                        padding: '0.7rem',
                        cursor: 'pointer',
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'space-between'
                      }}
                    >
                      <div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <span style={{ fontWeight: 'bold', fontSize: '1.05rem', color: isSelected ? '#ef4444' : 'var(--text-main)' }}>
                            {seat} 號 (PK)
                          </span>
                          <span style={{ fontSize: '1.25rem', fontWeight: 'bold', color: item.totalScore > 0 ? '#ef4444' : 'var(--text-muted)' }}>
                            {item.totalScore} 票
                          </span>
                        </div>
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '0.3rem', minHeight: '18px' }}>
                          投他：{item.voters.length > 0 ? item.voters.map((v) => `${v}號`).join(', ') : '無人投票'}
                        </div>
                        {item.extra > 0 && <div style={{ fontSize: '0.7rem', color: '#38bdf8', marginTop: '0.1rem' }}>(含加票 +{item.extra})</div>}
                      </div>

                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '0.6rem' }}>
                        <button
                          type="button"
                          onClick={(e) => { e.stopPropagation(); handlePkConcede(seat); }}
                          style={{ padding: '0.15rem 0.4rem', borderRadius: '4px', border: '1px solid #64748b', background: 'transparent', color: '#94a3b8', fontSize: '0.65rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.2rem' }}
                          title="選手認輸退水，另一人直接當選"
                        >
                          <UserMinus size={11} /> 退水/認輸
                        </button>
                        <div style={{ display: 'flex', gap: '0.2rem' }}>
                          <button type="button" onClick={(e) => { e.stopPropagation(); handleAdjustPkExtra(seat, 1); }} style={{ padding: '0.15rem 0.4rem', borderRadius: '4px', border: '1px solid #38bdf8', background: 'transparent', color: '#38bdf8', fontSize: '0.7rem', cursor: 'pointer' }}>+1</button>
                          {item.extra > 0 && <button type="button" onClick={(e) => { e.stopPropagation(); handleAdjustPkExtra(seat, -1); }} style={{ padding: '0.15rem 0.4rem', borderRadius: '4px', border: '1px solid var(--border-color)', background: 'transparent', color: 'var(--text-muted)', fontSize: '0.7rem', cursor: 'pointer' }}>-1</button>}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* 展開全體非 PK 選手的點名盤 */}
              {activePkTarget && (
                <div style={{ background: 'var(--bg-card)', padding: '0.7rem', borderRadius: '8px', border: '1px dashed #ef4444' }}>
                  <div style={{ fontSize: '0.8rem', fontWeight: 'bold', color: '#ef4444', marginBottom: '0.4rem' }}>
                    👉 請點選投給【 {activePkTarget} 號 】的舉手玩家（非 PK 選手全體皆可投）：
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
                    {pkEligibleVoters.map((voter) => {
                      const isVotingThis = String(pkBallots[voter]) === String(activePkTarget);
                      const isVotingOther = pkBallots[voter] && !isVotingThis;
                      return (
                        <button
                          key={voter}
                          type="button"
                          onClick={() => handleAssignPkVote(voter, activePkTarget)}
                          style={{
                            padding: '0.35rem 0.6rem',
                            borderRadius: '6px',
                            border: isVotingThis ? '2px solid #ef4444' : '1px solid var(--border-color)',
                            background: isVotingThis ? '#ef4444' : isVotingOther ? 'rgba(255,255,255,0.05)' : 'transparent',
                            color: isVotingThis ? '#fff' : isVotingOther ? 'var(--text-muted)' : 'var(--text-main)',
                            fontWeight: 'bold',
                            fontSize: '0.8rem',
                            cursor: 'pointer'
                          }}
                        >
                          {voter} 號 {isVotingOther && `(投${pkBallots[voter]})`}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '0.6rem' }}>
                PK 棄票 / 未舉手：{pkAbstains.length > 0 ? pkAbstains.map((s) => `${s}號`).join(', ') : '無'}
              </div>
            </div>

            {/* 2. PK 終局按鈕 */}
            <div style={{ display: 'flex', gap: '0.8rem' }}>
              <button
                type="button"
                onClick={() => onFinalize(null)}
                style={{ flex: 1, padding: '0.9rem', borderRadius: '8px', border: '1px solid #ef4444', background: 'transparent', color: '#ef4444', fontWeight: 'bold', cursor: 'pointer' }}
              >
                {isPkTied ? '二度平票・撕毀警徽' : '撕毀警徽（無警長）'}
              </button>
              <button
                type="button"
                disabled={isPkTied}
                onClick={() => onFinalize(pkWinners[0])}
                style={{
                  flex: 2,
                  padding: '0.9rem',
                  borderRadius: '8px',
                  border: 'none',
                  background: isPkTied ? 'var(--border-color)' : '#22c55e',
                  color: '#fff',
                  fontWeight: 'bold',
                  cursor: isPkTied ? 'not-allowed' : 'pointer'
                }}
              >
                {isPkTied ? '平票中（無法產生警長）' : `確認 PK 警長 (${pkWinners[0]} 號) ➔ 公佈死訊`}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}