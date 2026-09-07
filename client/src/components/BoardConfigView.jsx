import { useState, useEffect } from 'react';
import { ArrowLeft, CheckCircle, Plus, Minus, Trash2, BookmarkPlus, Sparkles, BookOpen, Layers, Edit3, Shuffle } from 'lucide-react';

export const COMMON_BOARDS = {
  6: [{ name: '標準六人局 (預女雙民雙狼)', roles: ['狼人', '狼人', '預言家', '女巫', '平民', '平民'] }],
  7: [{ name: '標準七人局 (預女獵雙民雙狼)', roles: ['狼人', '狼人', '預言家', '女巫', '獵人', '平民', '平民'] }],
  8: [
    { name: '狼王守衛 (預女守雙民雙狼狼王)', roles: ['狼人', '狼人', '狼王', '預言家', '女巫', '守衛', '平民', '平民'] },
    { name: '狼王獵人 (預女獵雙民雙狼狼王)', roles: ['狼人', '狼人', '狼王', '預言家', '女巫', '獵人', '平民', '平民'] }
  ],
  9: [
    { name: '標準九人局 (預女獵三民三狼)', roles: ['狼人', '狼人', '狼人', '預言家', '女巫', '獵人', '平民', '平民', '平民'] },
    { name: '九人純白夜影 (純白巫獵三民三狼)', roles: ['狼人', '狼人', '狼巫', '純白之夜', '女巫', '獵人', '平民', '平民', '平民'] }
  ],
  10: [
    { name: '速推騎士局 (預女獵騎三民三狼)', roles: ['狼人', '狼人', '狼人', '預言家', '女巫', '獵人', '騎士', '平民', '平民', '平民'] },
    { name: '白狼王守衛局 (預女獵守三民雙狼白狼)', roles: ['狼人', '狼人', '白狼王', '預言家', '女巫', '獵人', '守衛', '平民', '平民', '平民'] }
  ],
  11: [{ name: '十一人狼王守衛', roles: ['狼人', '狼人', '狼人', '狼王', '預言家', '女巫', '獵人', '守衛', '平民', '平民', '平民'] }],
  12: [
    { name: '狼王守衛 (預設)', roles: ['狼人', '狼人', '狼人', '狼王', '預言家', '女巫', '獵人', '守衛', '平民', '平民', '平民', '平民'] },
    { name: '白狼王守衛', roles: ['狼人', '狼人', '狼人', '白狼王', '預言家', '女巫', '獵人', '守衛', '平民', '平民', '平民', '平民'] },
    { name: '狼美人騎士', roles: ['狼人', '狼人', '狼人', '狼美人', '預言家', '女巫', '守衛', '騎士', '平民', '平民', '平民', '平民'] },
    { name: '攝夢人黑商', roles: ['狼人', '狼人', '狼人', '狼王', '預言家', '女巫', '黑市商人', '攝夢人', '平民', '平民', '平民', '平民'] },
    { name: '預女獵白 (白痴)', roles: ['狼人', '狼人', '狼人', '白狼王', '預言家', '女巫', '獵人', '白痴', '平民', '平民', '平民', '平民'] }
  ]
};

const QUICK_ROLES = {
  wolf: ['狼人', '狼王', '白狼王', '狼美人', '惡魔', '石像鬼', '機械狼', '隱狼', '血月使徒'],
  god: ['預言家', '女巫', '獵人', '守衛', '騎士', '白痴', '攝夢人', '魔術師', '純白之夜', '黑市商人', '守墓人'],
  villager: ['平民']
};

export default function BoardConfigView({
  totalSeats,
  roleInputs,
  setRoleInputs,
  onBack,
  onGenerateDraft
}) {
  // ⭐️ 預設設定為「常見板型選擇」
  const [activeTab, setActiveTab] = useState('common');
  const [customRoleInput, setCustomRoleInput] = useState('');
  const [savedCustomBoards, setSavedCustomBoards] = useState([]);
  const [customBoardName, setCustomBoardName] = useState('');

  // 雙軌角色陣列：[{ name: '平民', guaranteed: 3, pool: 2 }]
  const [roleConfigs, setRoleConfigs] = useState([]);
  const [isPoolModeEnabled, setIsPoolModeEnabled] = useState(false);

  useEffect(() => {
    const map = new Map();
    roleInputs.forEach((r) => {
      const name = (r || '').trim();
      if (!name) return;
      map.set(name, (map.get(name) || 0) + 1);
    });
    const initial = Array.from(map.entries()).map(([name, count]) => ({
      name,
      guaranteed: count,
      pool: 0
    }));
    setRoleConfigs(initial);
  }, []);

  useEffect(() => {
    try {
      const data = localStorage.getItem('f2f_saved_custom_boards');
      if (data) setSavedCustomBoards(JSON.parse(data));
    } catch (e) {}
  }, []);

  // ⭐️ 判定目前配置是否與某個板型一致
  const isRolesMatching = (presetRoles) => {
    if (!presetRoles || presetRoles.length !== roleInputs.length) return false;
    const sortedA = [...presetRoles].sort().join(',');
    const sortedB = [...roleInputs].sort().join(',');
    return sortedA === sortedB;
  };

  const totalGuaranteed = roleConfigs.reduce((acc, cur) => acc + (cur.guaranteed || 0), 0);
  const totalPool = roleConfigs.reduce((acc, cur) => acc + (cur.pool || 0), 0);
  const totalCards = totalGuaranteed + totalPool;
  const neededFromPool = Math.max(0, totalSeats - totalGuaranteed);

  const isConfigValid = isPoolModeEnabled
    ? totalGuaranteed <= totalSeats && totalCards >= totalSeats && neededFromPool <= totalPool
    : totalCards === totalSeats;

  const handleAddRole = (roleName) => {
    const name = roleName.trim();
    if (!name) return;

    setRoleConfigs((prev) => {
      const idx = prev.findIndex((r) => r.name === name);
      if (idx >= 0) {
        const next = [...prev];
        if (totalGuaranteed < totalSeats && !isPoolModeEnabled) {
          next[idx] = { ...next[idx], guaranteed: next[idx].guaranteed + 1 };
        } else {
          next[idx] = { ...next[idx], pool: next[idx].pool + 1 };
        }
        return next;
      } else {
        const shouldBePool = isPoolModeEnabled || totalGuaranteed >= totalSeats;
        return [...prev, { name, guaranteed: shouldBePool ? 0 : 1, pool: shouldBePool ? 1 : 0 }];
      }
    });
  };

  const handleUpdateRoleCount = (index, field, delta) => {
    setRoleConfigs((prev) => {
      const next = [...prev];
      const cur = next[index];
      const newVal = Math.max(0, (cur[field] || 0) + delta);
      next[index] = { ...cur, [field]: newVal };
      if (next[index].guaranteed === 0 && next[index].pool === 0) {
        next.splice(index, 1);
      }
      return next;
    });
  };

  // 套用板型並同步更新 roleInputs
  const handleApplyPreset = (roles) => {
    setRoleInputs([...roles]);
    const map = new Map();
    roles.forEach((r) => map.set(r, (map.get(r) || 0) + 1));
    const next = Array.from(map.entries()).map(([name, count]) => ({
      name,
      guaranteed: count,
      pool: 0
    }));
    setRoleConfigs(next);
    setIsPoolModeEnabled(false);
  };

  const handleProceedDraft = () => {
    if (!isConfigValid) return;

    const guaranteedRoles = [];
    const poolRoles = [];
    const allCandidateRoles = [];

    roleConfigs.forEach((r) => {
      for (let i = 0; i < r.guaranteed; i++) {
        guaranteedRoles.push(r.name);
        allCandidateRoles.push(r.name);
      }
      for (let i = 0; i < r.pool; i++) {
        poolRoles.push(r.name);
        allCandidateRoles.push(r.name);
      }
    });

    setRoleInputs(allCandidateRoles);

    onGenerateDraft({
      roles: allCandidateRoles,
      poolConfig: isPoolModeEnabled ? {
        isPoolMode: true,
        guaranteedRoles,
        poolRoles
      } : null
    });
  };

  const handleSaveToLocalStorage = () => {
    if (!isConfigValid) {
      alert('請先確保卡牌配置合規後再儲存！');
      return;
    }
    const name = customBoardName.trim() || `自訂 ${totalSeats} 人局 (${new Date().toLocaleDateString()})`;
    const updated = [...savedCustomBoards, { id: Date.now(), name, totalSeats, roleConfigs, isPoolModeEnabled, roles: [...roleInputs] }];
    setSavedCustomBoards(updated);
    localStorage.setItem('f2f_saved_custom_boards', JSON.stringify(updated));
    setCustomBoardName('');
    alert(`成功儲存板型【${name}】！`);
  };

  return (
    <div style={{ maxWidth: '640px', margin: '0 auto', width: '100%' }}>
      {/* 頂部標題 */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
        <div>
          <h2>配置本局身分板型</h2>
          <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
            對局人數：<strong>{totalSeats} 人局</strong>
          </span>
        </div>
      </div>

      {/* 頁籤切換（常見板型置於首位） */}
      <div style={{ display: 'flex', gap: '0.4rem', marginBottom: '1rem', background: 'var(--bg-card)', padding: '0.3rem', borderRadius: '10px', border: '1px solid var(--border-color)' }}>
        <button
          type="button"
          onClick={() => setActiveTab('common')}
          style={{
            flex: 1,
            padding: '0.6rem',
            borderRadius: '8px',
            border: 'none',
            background: activeTab === 'common' ? 'var(--accent)' : 'transparent',
            color: activeTab === 'common' ? '#fff' : 'var(--text-muted)',
            fontWeight: 'bold',
            fontSize: '0.85rem',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '0.3rem'
          }}
        >
          <BookOpen size={15} /> 常見推薦板型
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('builder')}
          style={{
            flex: 1,
            padding: '0.6rem',
            borderRadius: '8px',
            border: 'none',
            background: activeTab === 'builder' ? 'var(--accent)' : 'transparent',
            color: activeTab === 'builder' ? '#fff' : 'var(--text-muted)',
            fontWeight: 'bold',
            fontSize: '0.85rem',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '0.3rem'
          }}
        >
          <Layers size={15} /> 自訂卡池與數量
        </button>
      </div>

      {/* 1. 常見推薦板型（支援選中高亮不同顏色框） */}
      {activeTab === 'common' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.8rem', marginBottom: '1.5rem' }}>
          {(COMMON_BOARDS[totalSeats] || []).map((preset, idx) => {
            const isSelected = isRolesMatching(preset.roles);
            return (
              <div
                key={idx}
                onClick={() => handleApplyPreset(preset.roles)}
                style={{
                  background: isSelected ? 'rgba(56, 189, 248, 0.08)' : 'var(--bg-card)',
                  padding: '1rem',
                  borderRadius: '10px',
                  border: isSelected ? '2px solid #38bdf8' : '1px solid var(--border-color)',
                  boxShadow: isSelected ? '0 0 10px rgba(56, 189, 248, 0.25)' : 'none',
                  cursor: 'pointer',
                  transition: 'all 0.2s ease',
                  position: 'relative'
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.4rem' }}>
                  <div style={{ fontWeight: 'bold', fontSize: '1rem', color: isSelected ? '#38bdf8' : 'var(--accent)', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                    <Sparkles size={16} /> {preset.name}
                  </div>
                  {isSelected && (
                    <span style={{ fontSize: '0.75rem', fontWeight: 'bold', color: '#38bdf8', background: 'rgba(56, 189, 248, 0.15)', padding: '0.15rem 0.5rem', borderRadius: '4px', border: '1px solid #38bdf8' }}>
                      ✓ 使用中
                    </span>
                  )}
                </div>

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.3rem' }}>
                  {preset.roles.map((r, rIdx) => (
                    <span
                      key={rIdx}
                      style={{
                        fontSize: '0.75rem',
                        padding: '0.2rem 0.5rem',
                        borderRadius: '4px',
                        background: r.includes('狼') ? 'rgba(239, 68, 68, 0.15)' : 'var(--bg-primary)',
                        color: r.includes('狼') ? '#ef4444' : 'var(--text-main)',
                        border: '1px solid var(--border-color)'
                      }}
                    >
                      {r}
                    </span>
                  ))}
                </div>
              </div>
            );
          })}

          {/* 我的自訂存檔板型 */}
          {savedCustomBoards.filter((b) => b.totalSeats === totalSeats).length > 0 && (
            <div style={{ marginTop: '0.8rem' }}>
              <div style={{ fontSize: '0.85rem', fontWeight: 'bold', color: '#eab308', marginBottom: '0.5rem' }}>
                ⭐ 我的常用自訂板型：
              </div>
              {savedCustomBoards.filter((b) => b.totalSeats === totalSeats).map((b) => {
                const isSelected = isRolesMatching(b.roles);
                return (
                  <div
                    key={b.id}
                    style={{
                      background: isSelected ? 'rgba(234, 179, 8, 0.12)' : 'var(--bg-card)',
                      padding: '0.8rem 1rem',
                      borderRadius: '8px',
                      border: isSelected ? '2px solid #eab308' : '1px solid #eab30850',
                      boxShadow: isSelected ? '0 0 10px rgba(234, 179, 8, 0.25)' : 'none',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      marginBottom: '0.4rem',
                      transition: 'all 0.2s ease'
                    }}
                  >
                    <div onClick={() => handleApplyPreset(b.roles)} style={{ cursor: 'pointer', flex: 1 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                        <span style={{ fontWeight: 'bold', color: '#eab308', fontSize: '0.95rem' }}>{b.name}</span>
                        {isSelected && (
                          <span style={{ fontSize: '0.7rem', fontWeight: 'bold', color: '#eab308', background: 'rgba(234, 179, 8, 0.2)', padding: '0.1rem 0.4rem', borderRadius: '4px', border: '1px solid #eab308' }}>
                            ✓ 使用中
                          </span>
                        )}
                      </div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '0.2rem' }}>
                        {b.roles.join(', ')}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const u = savedCustomBoards.filter((x) => x.id !== b.id);
                        setSavedCustomBoards(u);
                        localStorage.setItem('f2f_saved_custom_boards', JSON.stringify(u));
                      }}
                      style={{ background: 'transparent', border: 'none', color: '#ef4444', cursor: 'pointer' }}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* 2. 自訂板型組裝 */}
      {activeTab === 'builder' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', marginBottom: '1.2rem' }}>
          {/* 特殊開關：啟用固定／非固定模式 */}
          <div style={{ background: isPoolModeEnabled ? 'rgba(234, 179, 8, 0.12)' : 'var(--bg-card)', padding: '0.9rem 1rem', borderRadius: '10px', border: isPoolModeEnabled ? '2px solid #eab308' : '1px solid var(--border-color)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <div style={{ fontWeight: 'bold', fontSize: '0.95rem', display: 'flex', alignItems: 'center', gap: '0.4rem', color: isPoolModeEnabled ? '#eab308' : 'var(--text-main)' }}>
                <Shuffle size={18} />
                <span>特殊模式：啟用「固定身分 vs 非固定備選卡池」抽取</span>
              </div>
              <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '0.2rem' }}>
                當總卡牌數大於玩家人數時，固定身分必發，非固定身分隨機盲抽補齊剩餘席位！
              </p>
            </div>
            <label style={{ position: 'relative', display: 'inline-block', width: '44px', height: '24px', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={isPoolModeEnabled}
                onChange={(e) => setIsPoolModeEnabled(e.target.checked)}
                style={{ opacity: 0, width: 0, height: 0 }}
              />
              <span style={{ position: 'absolute', inset: 0, background: isPoolModeEnabled ? '#eab308' : 'var(--border-color)', borderRadius: '24px', transition: '0.2s' }}>
                <span style={{ position: 'absolute', height: '18px', width: '18px', left: isPoolModeEnabled ? '23px' : '3px', bottom: '3px', background: '#fff', borderRadius: '50%', transition: '0.2s' }} />
              </span>
            </label>
          </div>

          {/* 快捷加入卡牌區 */}
          <div style={{ background: 'var(--bg-card)', padding: '1rem', borderRadius: '10px', border: '1px solid var(--border-color)' }}>
            <div style={{ fontSize: '0.85rem', fontWeight: 'bold', marginBottom: '0.6rem' }}>點擊身分卡加入配置清單：</div>

            <div style={{ marginBottom: '0.6rem' }}>
              <span style={{ fontSize: '0.75rem', color: '#ef4444', fontWeight: 'bold' }}>🐺 狼人陣營：</span>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem', marginTop: '0.2rem' }}>
                {QUICK_ROLES.wolf.map((r) => (
                  <button key={r} type="button" onClick={() => handleAddRole(r)} style={{ padding: '0.3rem 0.6rem', borderRadius: '6px', border: '1px solid #ef444460', background: 'rgba(239, 68, 68, 0.1)', color: '#ef4444', fontSize: '0.8rem', fontWeight: 'bold', cursor: 'pointer' }}>
                    + {r}
                  </button>
                ))}
              </div>
            </div>

            <div style={{ marginBottom: '0.6rem' }}>
              <span style={{ fontSize: '0.75rem', color: '#38bdf8', fontWeight: 'bold' }}>🛡️ 神職陣營：</span>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem', marginTop: '0.2rem' }}>
                {QUICK_ROLES.god.map((r) => (
                  <button key={r} type="button" onClick={() => handleAddRole(r)} style={{ padding: '0.3rem 0.6rem', borderRadius: '6px', border: '1px solid #38bdf860', background: 'rgba(56, 189, 248, 0.1)', color: '#38bdf8', fontSize: '0.8rem', fontWeight: 'bold', cursor: 'pointer' }}>
                    + {r}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 'bold' }}>👤 平民陣營：</span>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem', marginTop: '0.2rem' }}>
                {QUICK_ROLES.villager.map((r) => (
                  <button key={r} type="button" onClick={() => handleAddRole(r)} style={{ padding: '0.3rem 0.6rem', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-primary)', color: 'var(--text-main)', fontSize: '0.8rem', cursor: 'pointer' }}>
                    + {r}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* 打字加入任意特殊身分 */}
          <div style={{ background: 'var(--bg-card)', padding: '0.8rem 1rem', borderRadius: '10px', border: '1px solid var(--border-color)' }}>
            <form onSubmit={(e) => { e.preventDefault(); if (customRoleInput.trim()) { handleAddRole(customRoleInput.trim()); setCustomRoleInput(''); } }} style={{ display: 'flex', gap: '0.5rem' }}>
              <input
                type="text"
                placeholder="輸入任意特殊自創身分（如：炸彈人、影子、攝夢人）"
                value={customRoleInput}
                onChange={(e) => setCustomRoleInput(e.target.value)}
                style={{ flex: 1, padding: '0.6rem', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-primary)', color: 'var(--text-main)', fontSize: '0.85rem' }}
              />
              <button type="submit" style={{ padding: '0.6rem 1rem', borderRadius: '6px', border: 'none', background: 'var(--accent)', color: '#fff', fontWeight: 'bold', fontSize: '0.85rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.2rem' }}>
                <Plus size={15} /> 加入
              </button>
            </form>
          </div>
        </div>
      )}

      {/* 即時運算儀表板 */}
      <div style={{ background: isConfigValid ? 'rgba(34, 197, 94, 0.1)' : 'rgba(239, 68, 68, 0.1)', padding: '0.9rem 1rem', borderRadius: '10px', border: `1px solid ${isConfigValid ? '#22c55e' : '#ef4444'}`, marginBottom: '1.2rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.3rem' }}>
          <span style={{ fontWeight: 'bold', fontSize: '0.95rem', color: isConfigValid ? '#22c55e' : '#ef4444' }}>
            {isPoolModeEnabled ? '🔀 備選卡池抽卡模式運算中：' : '常規固定發牌模式：'}
          </span>
          <span style={{ fontSize: '0.85rem', fontWeight: 'bold' }}>
            候選卡牌總計：{totalCards} 張（對局 {totalSeats} 人）
          </span>
        </div>

        {isPoolModeEnabled ? (
          <div style={{ fontSize: '0.8rem', color: 'var(--text-main)', lineHeight: '1.6' }}>
            <div>📌 <strong>固定必發</strong>：{totalGuaranteed} 席 {totalGuaranteed > totalSeats ? '（❌ 超過對局人數，無法發放！）' : `（還需從備選池盲抽 ${neededFromPool} 席）`}</div>
            <div>🎲 <strong>非固定備選池</strong>：共 {totalPool} 張中盲抽 <strong>{neededFromPool}</strong> 張 {totalPool < neededFromPool ? '（❌ 備選池卡牌數量不足！）' : '（✅ 數量充足）'}</div>
          </div>
        ) : (
          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
            {totalCards === totalSeats
              ? '✅ 卡牌總數剛好等於人數，點擊下方按鈕即可隨機洗牌開局！'
              : totalCards > totalSeats
              ? `💡 卡牌總數 (${totalCards}) 超過人數 (${totalSeats})！請勾選上方「特殊模式」啟用固定／非固定抽取，或減少卡牌。`
              : `⚠️ 卡牌總數 (${totalCards}) 尚不足人數 (${totalSeats})，請繼續加入身分！`}
          </div>
        )}
      </div>

      {/* 各身分數量調整清單 */}
      <div style={{ background: 'var(--bg-primary)', padding: '1rem', borderRadius: '12px', border: '1px solid var(--border-color)', marginBottom: '1.5rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.8rem' }}>
          <span style={{ fontSize: '0.9rem', fontWeight: 'bold' }}>身分配置清單：</span>
          {roleConfigs.length > 0 && (
            <button type="button" onClick={() => setRoleConfigs([])} style={{ background: 'transparent', border: 'none', color: '#ef4444', fontSize: '0.8rem', cursor: 'pointer' }}>
              清空清單
            </button>
          )}
        </div>

        {roleConfigs.length > 0 ? (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: '0.7rem' }}>
            {roleConfigs.map((item, idx) => {
              const isWolf = item.name.includes('狼');
              return (
                <div
                  key={item.name}
                  style={{
                    background: 'var(--bg-card)',
                    padding: '0.8rem',
                    borderRadius: '8px',
                    border: isWolf ? '1px solid #ef444450' : '1px solid var(--border-color)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.5rem'
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontWeight: 'bold', fontSize: '1rem', color: isWolf ? '#ef4444' : 'var(--text-main)' }}>
                      {item.name}
                    </span>
                    <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                      合計：<strong>{item.guaranteed + item.pool}</strong> 張
                    </span>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'var(--bg-primary)', padding: '0.3rem 0.5rem', borderRadius: '6px' }}>
                      <span style={{ fontSize: '0.8rem', fontWeight: 'bold', color: '#22c55e' }}>📌 固定必發：</span>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                        <button type="button" onClick={() => handleUpdateRoleCount(idx, 'guaranteed', -1)} style={{ width: '24px', height: '24px', borderRadius: '4px', border: '1px solid var(--border-color)', background: 'var(--bg-card)', color: 'var(--text-main)', cursor: 'pointer' }}>-</button>
                        <span style={{ minWidth: '24px', textAlign: 'center', fontWeight: 'bold', fontSize: '0.9rem' }}>{item.guaranteed}</span>
                        <button type="button" onClick={() => handleUpdateRoleCount(idx, 'guaranteed', 1)} style={{ width: '24px', height: '24px', borderRadius: '4px', border: '1px solid var(--border-color)', background: 'var(--bg-card)', color: 'var(--text-main)', cursor: 'pointer' }}>+</button>
                      </div>
                    </div>

                    {isPoolModeEnabled && (
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'var(--bg-primary)', padding: '0.3rem 0.5rem', borderRadius: '6px' }}>
                        <span style={{ fontSize: '0.8rem', fontWeight: 'bold', color: '#eab308' }}>🎲 非固定備選：</span>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                          <button type="button" onClick={() => handleUpdateRoleCount(idx, 'pool', -1)} style={{ width: '24px', height: '24px', borderRadius: '4px', border: '1px solid var(--border-color)', background: 'var(--bg-card)', color: 'var(--text-main)', cursor: 'pointer' }}>-</button>
                          <span style={{ minWidth: '24px', textAlign: 'center', fontWeight: 'bold', fontSize: '0.9rem' }}>{item.pool}</span>
                          <button type="button" onClick={() => handleUpdateRoleCount(idx, 'pool', 1)} style={{ width: '24px', height: '24px', borderRadius: '4px', border: '1px solid var(--border-color)', background: 'var(--bg-card)', color: 'var(--text-main)', cursor: 'pointer' }}>+</button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div style={{ textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.85rem', padding: '1.5rem 0' }}>
            尚未添加任何身分卡牌，請在上方點擊「常見推薦板型」或點選快捷身分！
          </div>
        )}
      </div>

      {/* 儲存自訂板型 */}
      <div style={{ background: 'var(--bg-card)', padding: '0.8rem 1rem', borderRadius: '10px', border: '1px solid #eab30850', display: 'flex', gap: '0.5rem', alignItems: 'center', marginBottom: '1.5rem' }}>
        <input
          type="text"
          placeholder="為這套板型命名（儲存後方便下次直接套用）"
          value={customBoardName}
          onChange={(e) => setCustomBoardName(e.target.value)}
          style={{ flex: 1, padding: '0.55rem 0.8rem', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-primary)', color: 'var(--text-main)', fontSize: '0.85rem' }}
        />
        <button
          type="button"
          onClick={handleSaveToLocalStorage}
          style={{ padding: '0.55rem 0.9rem', borderRadius: '6px', border: '1px solid #eab308', background: 'rgba(234, 179, 8, 0.15)', color: '#eab308', fontWeight: 'bold', fontSize: '0.85rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.3rem', whiteSpace: 'nowrap' }}
        >
          <BookmarkPlus size={15} /> 儲存為我的常用板型
        </button>
      </div>

      {/* 底部導航按鈕 */}
      <div style={{ display: 'flex', gap: '0.8rem' }}>
        <button
          type="button"
          onClick={onBack}
          style={{ flex: 1, padding: '0.9rem', borderRadius: '8px', border: '1px solid var(--border-color)', background: 'transparent', color: 'var(--text-main)', cursor: 'pointer' }}
        >
          返回大廳
        </button>
        <button
          type="button"
          disabled={!isConfigValid}
          onClick={handleProceedDraft}
          style={{
            flex: 2,
            padding: '0.9rem',
            borderRadius: '8px',
            border: 'none',
            background: isConfigValid ? 'var(--accent)' : 'var(--border-color)',
            color: '#fff',
            fontWeight: 'bold',
            fontSize: '1rem',
            cursor: isConfigValid ? 'pointer' : 'not-allowed',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '0.4rem'
          }}
        >
          <CheckCircle size={18} />
          {isConfigValid
            ? (isPoolModeEnabled ? '抽取備選並隨機發放草稿' : '隨機洗牌並生成預覽草稿')
            : '配置條件尚未滿足'}
        </button>
      </div>
    </div>
  );
}