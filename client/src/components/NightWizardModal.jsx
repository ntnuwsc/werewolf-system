import { useState, useEffect } from 'react';
import { Sunrise, ChevronRight, Award, X } from 'lucide-react';

export default function NightWizardModal({
  isOpen,
  onClose,
  draftRoles,
  allSeats,
  playerStatus = {},
  hasGuard,
  hasWitch,
  hasSeer,
  lastGuardedSeat,
  guardTarget,
  setGuardTarget,
  wolfKillTarget,
  setWolfKillTarget,
  witchSaved,
  setWitchSaved,
  witchPoisonTarget,
  setWitchPoisonTarget,
  witchAntidoteUsed,
  witchPoisonUsed,
  seerCheckTarget,
  setSeerCheckTarget,
  enableSheriff,
  sheriffElectionDone,
  onProceed
}) {
  const [stepIndex, setStepIndex] = useState(0);
  const [showLog, setShowLog] = useState(false);

  // 彈窗開啟時強制將步驟歸 0，防跳結算
  useEffect(() => {
    if (isOpen) {
      setStepIndex(0);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const isSeatAlive = (seat) => playerStatus[seat]?.isAlive !== false;

  const nightSteps = [];
  if (hasGuard) nightSteps.push('guard');
  nightSteps.push('wolves');
  if (hasWitch) nightSteps.push('witch');
  if (hasSeer) nightSteps.push('seer');
  nightSteps.push('summary');

  const deadSet = new Set();
  if (wolfKillTarget) {
    const isGuarded = String(guardTarget) === String(wolfKillTarget);
    const isSaved = witchSaved;
    if (isGuarded && isSaved) deadSet.add(wolfKillTarget);
    else if (!isGuarded && !isSaved) deadSet.add(wolfKillTarget);
  }
  if (witchPoisonTarget) deadSet.add(witchPoisonTarget);
  const casualties = Array.from(deadSet);

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.88)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem', zIndex: 130 }}>
      <div style={{ background: 'var(--bg-card)', padding: '1.5rem', borderRadius: '16px', width: '100%', maxWidth: '480px', border: '1px solid #3b82f6', position: 'relative', maxHeight: '90vh', overflowY: 'auto' }}>
        <div style={{ position: 'absolute', top: '1rem', right: '1rem', display: 'flex', gap: '0.4rem', alignItems: 'center' }}>
          <button
            type="button"
            onClick={() => setShowLog(!showLog)}
            style={{ background: 'transparent', border: '1px solid var(--border-color)', color: showLog ? 'var(--accent)' : 'var(--text-muted)', borderRadius: '6px', padding: '0.2rem 0.5rem', fontSize: '0.75rem', cursor: 'pointer', fontWeight: 'bold' }}
          >
            📜 軌跡
          </button>
          <button onClick={onClose} style={{ background: 'transparent', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}><X size={20} /></button>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', marginBottom: '1.2rem', overflowX: 'auto', paddingBottom: '0.3rem' }}>
          {nightSteps.map((step, idx) => (
            <span
              key={step}
              style={{
                padding: '0.25rem 0.5rem',
                borderRadius: '6px',
                fontSize: '0.75rem',
                fontWeight: 'bold',
                background: idx === stepIndex ? 'var(--accent)' : 'var(--bg-primary)',
                color: idx === stepIndex ? '#fff' : 'var(--text-muted)',
                whiteSpace: 'nowrap'
              }}
            >
              {step === 'guard' && '1. 守衛'}
              {step === 'wolves' && (hasGuard ? '2. 狼人' : '1. 狼人')}
              {step === 'witch' && '3. 女巫'}
              {step === 'seer' && '4. 預言家'}
              {step === 'summary' && '☀️ 結算'}
            </span>
          ))}
        </div>

        {/* ⭐️ 即時夜間軌跡 Log 面板 */}
        {showLog && (
          <div style={{ background: 'var(--bg-primary)', border: '1px dashed var(--accent)', borderRadius: '8px', padding: '0.6rem 0.8rem', marginBottom: '1rem', fontSize: '0.8rem' }}>
            <div style={{ fontWeight: 'bold', color: 'var(--accent)', marginBottom: '0.3rem' }}>📜 今晚夜間操作軌跡：</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem', color: 'var(--text-muted)' }}>
              {hasGuard && <div>• 守衛行動：{guardTarget ? <strong style={{ color: '#38bdf8' }}>守護 {guardTarget} 號</strong> : '空守'}</div>}
              <div>• 狼人行動：{wolfKillTarget ? <strong style={{ color: '#ef4444' }}>襲擊 {wolfKillTarget} 號</strong> : '空刀'}</div>
              {hasWitch && <div>• 女巫解藥：{witchSaved ? <strong style={{ color: '#22c55e' }}>使用（救起 {wolfKillTarget} 號）</strong> : '未用'}</div>}
              {hasWitch && <div>• 女巫毒藥：{witchPoisonTarget ? <strong style={{ color: '#a855f7' }}>毒殺 {witchPoisonTarget} 號</strong> : '未用'}</div>}
              {hasSeer && <div>• 預言家查驗：{seerCheckTarget ? <strong style={{ color: '#eab308' }}>查驗 {seerCheckTarget} 號（{draftRoles[seerCheckTarget]}）</strong> : '未查驗'}</div>}
            </div>
          </div>
        )}

        {/* 1. 守衛 */}
        {nightSteps[stepIndex] === 'guard' && (
          <div>
            <h3 style={{ fontSize: '1.2rem', color: '#38bdf8', marginBottom: '0.3rem' }}>🛡️ 守衛請睜眼</h3>
            <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '1rem' }}>選擇今晚守護的號碼（不可連續兩晚守同一人；死亡玩家不可選）：</p>
            {lastGuardedSeat && <div style={{ fontSize: '0.8rem', color: '#eab308', marginBottom: '0.8rem' }}>⚠️ 上晚已守【 {lastGuardedSeat} 號 】，今晚無法再守此號碼！</div>}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '0.5rem', marginBottom: '1.2rem' }}>
              {allSeats.map((seat) => {
                const alive = isSeatAlive(seat);
                const isContinuousBanned = seat === String(lastGuardedSeat);
                const isBanned = !alive || isContinuousBanned;
                const isSelected = String(guardTarget) === String(seat);

                return (
                  <button
                    key={seat}
                    disabled={isBanned}
                    onClick={() => setGuardTarget(isSelected ? null : seat)}
                    style={{
                      padding: '0.6rem 0.3rem',
                      borderRadius: '8px',
                      border: isSelected ? '2px solid #38bdf8' : '1px solid var(--border-color)',
                      background: isSelected ? 'rgba(56, 189, 248, 0.2)' : 'var(--bg-primary)',
                      color: isBanned ? 'var(--text-muted)' : 'var(--text-main)',
                      opacity: isBanned ? 0.35 : 1,
                      cursor: isBanned ? 'not-allowed' : 'pointer',
                      fontWeight: 'bold',
                      fontSize: '0.9rem'
                    }}
                  >
                    <div>{seat} 號</div>
                    {!alive && <div style={{ fontSize: '0.65rem', color: '#ef4444' }}>已倒牌</div>}
                    {alive && isContinuousBanned && <div style={{ fontSize: '0.65rem', color: '#eab308' }}>連守禁</div>}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* 2. 狼人 */}
        {nightSteps[stepIndex] === 'wolves' && (
          <div>
            <h3 style={{ fontSize: '1.2rem', color: '#ef4444', marginBottom: '0.3rem' }}>🐺 狼人請睜眼</h3>
            <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '1rem' }}>選擇今晚狼人襲擊目標（已死亡玩家不可選；點選已選號碼可轉為空刀）：</p>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '0.5rem', marginBottom: '1.2rem' }}>
              {allSeats.map((seat) => {
                const alive = isSeatAlive(seat);
                const isSelected = String(wolfKillTarget) === String(seat);

                return (
                  <button
                    key={seat}
                    disabled={!alive}
                    onClick={() => setWolfKillTarget(isSelected ? null : seat)}
                    style={{
                      padding: '0.6rem 0.3rem',
                      borderRadius: '8px',
                      border: isSelected ? '2px solid #ef4444' : '1px solid var(--border-color)',
                      background: isSelected ? 'rgba(239, 68, 68, 0.25)' : 'var(--bg-primary)',
                      color: !alive ? 'var(--text-muted)' : (isSelected ? '#ef4444' : 'var(--text-main)'),
                      opacity: !alive ? 0.35 : 1,
                      cursor: !alive ? 'not-allowed' : 'pointer',
                      fontWeight: 'bold',
                      fontSize: '0.9rem'
                    }}
                  >
                    <div>{seat} 號</div>
                    {!alive && <div style={{ fontSize: '0.65rem', color: '#ef4444' }}>已倒牌</div>}
                  </button>
                );
              })}
            </div>
            <div style={{ fontSize: '0.85rem', color: wolfKillTarget ? '#ef4444' : 'var(--text-muted)', fontWeight: 'bold' }}>今晚刀口：{wolfKillTarget ? `${wolfKillTarget} 號` : '（空刀）'}</div>
          </div>
        )}

        {/* 3. 女巫 */}
        {nightSteps[stepIndex] === 'witch' && (() => {
          // ⭐️ 解藥禁用條件：歷史已用過、今晚無人被刀、或【今晚已選用毒藥】
          const isAntidoteDisabled = witchAntidoteUsed || !wolfKillTarget || Boolean(witchPoisonTarget);
          // ⭐️ 毒藥禁用條件：歷史已用過、或【今晚已勾選使用解藥】
          const isPoisonDisabled = witchPoisonUsed || witchSaved;

          return (
            <div>
              <h3 style={{ fontSize: '1.2rem', color: '#a855f7', marginBottom: '0.3rem' }}>🧙‍♀️ 女巫請睜眼</h3>
              <div style={{ background: 'var(--bg-primary)', padding: '0.8rem', borderRadius: '8px', marginBottom: '1rem', border: '1px solid var(--border-color)' }}>
                <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>今晚狼刀死亡號碼為：</div>
                <div style={{ fontSize: '1.2rem', fontWeight: 'bold', color: '#ef4444', marginTop: '0.2rem' }}>{wolfKillTarget ? `${wolfKillTarget} 號 玩家` : '無人被刀（空刀）'}</div>
              </div>

              {/* 解藥區塊 */}
              <div style={{ marginBottom: '1rem' }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', cursor: isAntidoteDisabled ? 'not-allowed' : 'pointer', opacity: isAntidoteDisabled ? 0.45 : 1 }}>
                  <input
                    type="checkbox"
                    disabled={isAntidoteDisabled}
                    checked={witchSaved}
                    onChange={(e) => {
                      setWitchSaved(e.target.checked);
                      if (e.target.checked) setWitchPoisonTarget(null); // 防呆互斥：勾選解藥時清空毒藥
                    }}
                    style={{ width: '18px', height: '18px' }}
                  />
                  <span style={{ fontWeight: 'bold', fontSize: '0.95rem' }}>
                    使用解藥救人 
                    {witchAntidoteUsed ? '（解藥已用過）' : witchPoisonTarget ? '（今晚已使用毒藥，無法同晚開解藥）' : ''}
                  </span>
                </label>
              </div>

              {/* 毒藥區塊 */}
              <div style={{ borderTop: '1px solid var(--border-color)', paddingTop: '0.8rem' }}>
                <div style={{ fontSize: '0.85rem', fontWeight: 'bold', marginBottom: '0.5rem', color: isPoisonDisabled ? 'var(--text-muted)' : 'var(--text-main)' }}>
                  使用毒藥毒人：
                  {witchPoisonUsed ? <span style={{ color: '#ef4444', marginLeft: '0.3rem' }}>（毒藥已用過）</span> : witchSaved ? <span style={{ color: '#eab308', marginLeft: '0.3rem' }}>（今晚已使用解藥，無法同晚開毒）</span> : ''}
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '0.4rem' }}>
                  {allSeats.map((seat) => {
                    const alive = isSeatAlive(seat);
                    const isSelected = String(witchPoisonTarget) === String(seat);
                    // ⭐️ 若整局已用毒、今晚已救人、或該玩家已倒牌，按鈕全面禁用
                    const isBanned = isPoisonDisabled || !alive;

                    return (
                      <button
                        key={seat}
                        disabled={isBanned}
                        onClick={() => {
                          const nextTarget = isSelected ? null : seat;
                          setWitchPoisonTarget(nextTarget);
                          if (nextTarget) setWitchSaved(false); // 防呆互斥：選用毒藥時清空解藥
                        }}
                        style={{
                          padding: '0.5rem 0.2rem',
                          borderRadius: '6px',
                          border: isSelected ? '2px solid #a855f7' : '1px solid var(--border-color)',
                          background: isSelected ? 'rgba(168, 85, 247, 0.25)' : 'var(--bg-primary)',
                          color: isBanned ? 'var(--text-muted)' : (isSelected ? '#a855f7' : 'var(--text-main)'),
                          opacity: isBanned ? 0.35 : 1,
                          cursor: isBanned ? 'not-allowed' : 'pointer',
                          fontSize: '0.85rem',
                          fontWeight: 'bold'
                        }}
                      >
                        <div>{seat} 號</div>
                        {!alive && <div style={{ fontSize: '0.6rem', color: '#ef4444' }}>已倒牌</div>}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          );
        })()}

        {/* 4. 預言家 */}
        {nightSteps[stepIndex] === 'seer' && (
          <div>
            <h3 style={{ fontSize: '1.2rem', color: '#22c55e', marginBottom: '0.3rem' }}>🔮 預言家請睜眼</h3>
            <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '0.8rem' }}>點擊查驗目標（已死亡玩家不可查驗）：</p>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '0.4rem', marginBottom: '1rem' }}>
              {allSeats.map((seat) => {
                const alive = isSeatAlive(seat);
                const isSelected = String(seerCheckTarget) === String(seat);

                return (
                  <button
                    key={seat}
                    disabled={!alive}
                    onClick={() => setSeerCheckTarget(seat)}
                    style={{
                      padding: '0.5rem 0.2rem',
                      borderRadius: '6px',
                      border: isSelected ? '2px solid #22c55e' : '1px solid var(--border-color)',
                      background: isSelected ? 'rgba(34, 197, 94, 0.25)' : 'var(--bg-primary)',
                      color: !alive ? 'var(--text-muted)' : (isSelected ? '#22c55e' : 'var(--text-main)'),
                      opacity: !alive ? 0.35 : 1,
                      cursor: !alive ? 'not-allowed' : 'pointer',
                      fontSize: '0.85rem',
                      fontWeight: 'bold'
                    }}
                  >
                    <div>{seat} 號</div>
                    {!alive && <div style={{ fontSize: '0.6rem', color: '#ef4444' }}>已倒牌</div>}
                  </button>
                );
              })}
            </div>
            {seerCheckTarget && (
              <div style={{ background: 'var(--bg-primary)', padding: '1rem', borderRadius: '10px', border: '1px solid var(--border-color)', textAlign: 'center' }}>
                <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>{seerCheckTarget} 號 查驗結果：</div>
                <div style={{ fontSize: '1.6rem', fontWeight: 'bold', margin: '0.3rem 0', color: (draftRoles[seerCheckTarget] || '').includes('狼') ? '#ef4444' : '#22c55e' }}>
                  {(draftRoles[seerCheckTarget] || '').includes('狼') ? '🐺 查殺（狼人）' : '🟢 金水（好人）'}
                </div>
                <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>真實身分：{draftRoles[seerCheckTarget]}</span>
              </div>
            )}
          </div>
        )}

        {/* 5. 晨報結算摘要 */}
        {nightSteps[stepIndex] === 'summary' && (
          <div>
            <h3 style={{ fontSize: '1.2rem', color: '#eab308', marginBottom: '0.4rem' }}>☀️ 晨報結算摘要</h3>
            <div style={{ background: 'var(--bg-primary)', padding: '1rem', borderRadius: '10px', border: '1px solid var(--border-color)', marginBottom: '1.2rem' }}>
              <ul style={{ fontSize: '0.85rem', paddingLeft: '1.2rem', color: 'var(--text-main)', lineHeight: '1.6' }}>
                {hasGuard && <li>守衛：{guardTarget ? `守護 ${guardTarget} 號` : '空守'}</li>}
                <li>狼人刀口：{wolfKillTarget ? `${wolfKillTarget} 號` : '空刀'}</li>
                {hasWitch && <li>女巫：{witchSaved ? '用解藥救起' : '未救'} / {witchPoisonTarget ? `毒殺 ${witchPoisonTarget} 號` : '未用毒'}</li>}
              </ul>
              <div style={{ borderTop: '1px solid var(--border-color)', marginTop: '0.6rem', paddingTop: '0.6rem', fontWeight: 'bold', fontSize: '1.05rem', color: casualties.length === 0 ? '#22c55e' : '#ef4444' }}>
                結算死訊：{casualties.length === 0 ? '【平安夜】' : `【 ${casualties.join(' 號、 ')} 號 倒牌 】`}
              </div>
            </div>

            <button
              onClick={() => onProceed(casualties)}
              style={{
                width: '100%',
                padding: '0.9rem',
                borderRadius: '10px',
                border: 'none',
                background: (enableSheriff && !sheriffElectionDone) ? '#eab308' : '#22c55e',
                color: (enableSheriff && !sheriffElectionDone) ? '#000' : '#fff',
                fontWeight: 'bold',
                fontSize: '1rem',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '0.4rem'
              }}
            >
              {(enableSheriff && !sheriffElectionDone) ? (
                <><Award size={18} /> 天亮！進入【第一天・警長競選】環節</>
              ) : (
                <><Sunrise size={18} /> 天亮！公佈死訊並更新存活狀態</>
              )}
            </button>
          </div>
        )}

        {nightSteps[stepIndex] !== 'summary' && (
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '1.2rem' }}>
            {/* ⭐️ 上一步（Undo / 悔棋按鍵） */}
            {stepIndex > 0 ? (
              <button
                type="button"
                onClick={() => setStepIndex((prev) => Math.max(0, prev - 1))}
                style={{
                  padding: '0.65rem 1rem',
                  borderRadius: '8px',
                  border: '1px solid var(--border-color)',
                  background: 'transparent',
                  color: 'var(--text-main)',
                  fontWeight: 'bold',
                  cursor: 'pointer',
                  fontSize: '0.85rem'
                }}
              >
                上一步
              </button>
            ) : <div />}

            <button
              type="button"
              onClick={() => setStepIndex((prev) => prev + 1)}
              style={{
                padding: '0.65rem 1.2rem',
                borderRadius: '8px',
                border: 'none',
                background: 'var(--accent)',
                color: '#fff',
                fontWeight: 'bold',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '0.3rem',
                fontSize: '0.85rem'
              }}
            >
              <span>下一步</span>
              <ChevronRight size={16} />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}