import React, { useState } from 'react';
import { BookOpen, Shield, Award, HelpCircle, X } from 'lucide-react';

// 社團標準角色技能與經典判例庫
export const ROLE_DICTIONARY = {
  '預言家': {
    camp: '神職',
    desc: '每晚可查驗一名玩家的真實身分是好人或狼人。',
    cases: [
      '查驗結果為「好人陣營」或「狼人陣營」，無法得知具體神職或狼人種類。',
      '若場上有隱狼等特殊角色，查驗結果依該角色規則顯示為好人。'
    ]
  },
  '女巫': {
    camp: '神職',
    desc: '擁有一瓶解藥與一瓶毒藥。解藥可救起當晚被狼人殺害的玩家；毒藥可在夜間毒殺任意一名存活玩家。',
    cases: [
      '兩瓶藥不可在同一晚使用（同晚用解藥則無法開毒，反之亦然）。',
      '守衛與女巫同晚守護與解救同一人時，判定為「同守同救（奶穿）」，該玩家死亡。',
      '女巫使用解藥時通常無法自救（依板型與村規而定，首夜除外）。'
    ]
  },
  '獵人': {
    camp: '神職',
    desc: '當倒牌出局（被狼人殺害或被白天放逐）時，可翻牌並開槍帶走任意一名存活玩家。',
    cases: [
      '被女巫毒殺時屬於「毒死悶槍」，不可翻牌或開槍。',
      '狼人自爆導致白天中斷時，若此前有遺言或技能，依發言順序決定，自爆當下不可開槍。'
    ]
  },
  '守衛': {
    camp: '神職',
    desc: '每晚可守護一名玩家免受狼人襲擊傷害。可守自己或空守。',
    cases: [
      '不可連續兩晚守護同一名玩家（防連守）。',
      '守衛只能抵擋狼人夜間刀口傷害，無法抵擋女巫的毒藥。',
      '與女巫同時作用於狼刀目標時，判定為「同守同救（奶穿）」，目標死亡。'
    ]
  },
  '騎士': {
    camp: '神職',
    desc: '在白天自由發言階段，可翻牌發動決鬥並指定一名玩家。',
    cases: [
      '若決鬥目標為狼人，目標立刻倒牌出局，並直接中斷白天發言進入黑夜。',
      '若決鬥目標為好人，騎士以死謝罪立即自戕倒牌出局，白天發言繼續。',
      '決鬥技能整局遊戲僅限使用一次。'
    ]
  },
  '白痴': {
    camp: '神職',
    desc: '在白天放逐投票被票出時，可翻開身分牌免除死亡。',
    cases: [
      '翻牌後繼續存活留在場上，但失去日間投票權與被投票權，亦不可競選警長。',
      '翻牌後仍可行使發言權；夜間仍會被狼刀或女巫毒殺。'
    ]
  },
  '狼人': {
    camp: '狼人',
    desc: '每晚夜間睜眼與隊友商討，並共同決定襲擊一名存活玩家（可選擇空刀）。',
    cases: [
      '白天發言階段隨時可發動「自爆」，立即中斷白天發言並強制進夜。',
      '夜間狼人陣營票數平票時若無法達成共識，視為空刀。'
    ]
  },
  '狼王': {
    camp: '狼人',
    desc: '具備一般狼人能力。倒牌出局（被放逐或夜間倒牌）時可開槍帶走一人。',
    cases: [
      '被女巫毒殺時屬於「被毒死」，無法開槍發動技能。',
      '主動自爆時屬於自絕出局，不可開槍。'
    ]
  },
  '白狼王': {
    camp: '狼人',
    desc: '白天發言階段可選擇自爆並翻牌，直接帶走場上任意一名存活玩家。',
    cases: [
      '發動自爆帶人後，白天發言立即終止，全場直接進入黑夜。',
      '在投票階段若已被判定放逐，則不可再自爆帶人。'
    ]
  },
  '平民': {
    camp: '好人',
    desc: '無特殊夜間技能，依靠白天發言、分析投票與邏輯推演協助好人陣營獲勝。',
    cases: [
      '夜間無睜眼行動，需閉眼等待天亮。',
      '擁有白天競選警長、發言與投票放逐權力。'
    ]
  }
};

export default function RoleGuideModal({ isOpen, onClose, currentBoardRoles = [] }) {
  // 取得本局包含的所有不重複角色名單
  const uniqueRoles = Array.from(new Set(currentBoardRoles)).filter(Boolean);
  const [selectedRole, setSelectedRole] = useState(uniqueRoles[0] || '預言家');

  if (!isOpen) return null;

  const currentRoleInfo = ROLE_DICTIONARY[selectedRole] || {
    camp: selectedRole.includes('狼') ? '狼人' : '自訂',
    desc: '此身分為自訂擴充角色，請參閱本社團自訂規則。',
    cases: ['此角色由法官手動引導或依特殊村規裁決。']
  };

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.85)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem', zIndex: 160 }}>
      <div style={{ background: 'var(--bg-card)', padding: '1.5rem', borderRadius: '16px', width: '100%', maxWidth: '520px', border: '1px solid var(--border-color)', position: 'relative', maxHeight: '85vh', display: 'flex', flexDirection: 'column' }}>
        
        <button onClick={onClose} style={{ position: 'absolute', top: '1rem', right: '1rem', background: 'transparent', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}>
          <X size={20} />
        </button>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1rem' }}>
          <BookOpen size={22} color="var(--accent)" />
          <h3 style={{ fontSize: '1.25rem' }}>本局角色技能與社團判例字典</h3>
        </div>

        {/* 角色切換標籤列 */}
        <div style={{ display: 'flex', gap: '0.35rem', overflowX: 'auto', paddingBottom: '0.6rem', marginBottom: '1rem', borderBottom: '1px solid var(--border-color)' }}>
          {uniqueRoles.map((role) => {
            const isSelected = selectedRole === role;
            const isWolf = role.includes('狼');
            return (
              <button
                key={role}
                type="button"
                onClick={() => setSelectedRole(role)}
                style={{
                  padding: '0.35rem 0.7rem',
                  borderRadius: '6px',
                  border: isSelected ? '1px solid var(--accent)' : '1px solid var(--border-color)',
                  background: isSelected ? 'var(--accent)' : 'var(--bg-primary)',
                  color: isSelected ? '#fff' : isWolf ? '#ef4444' : 'var(--text-main)',
                  fontWeight: 'bold',
                  fontSize: '0.85rem',
                  cursor: 'pointer',
                  whiteSpace: 'nowrap'
                }}
              >
                {role}
              </button>
            );
          })}
        </div>

        {/* 角色詳細資訊內容 */}
        <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '1rem', paddingRight: '0.2rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'var(--bg-primary)', padding: '0.8rem 1rem', borderRadius: '10px', border: '1px solid var(--border-color)' }}>
            <span style={{ fontSize: '1.3rem', fontWeight: 'bold', color: currentRoleInfo.camp === '狼人' ? '#ef4444' : 'var(--accent)' }}>
              {selectedRole}
            </span>
            <span style={{ fontSize: '0.8rem', padding: '0.2rem 0.5rem', borderRadius: '4px', background: currentRoleInfo.camp === '狼人' ? 'rgba(239, 68, 68, 0.2)' : 'rgba(37, 99, 235, 0.2)', color: currentRoleInfo.camp === '狼人' ? '#ef4444' : 'var(--accent)', fontWeight: 'bold' }}>
              {currentRoleInfo.camp}陣營
            </span>
          </div>

          {/* 技能描述 */}
          <div style={{ background: 'var(--bg-primary)', padding: '0.9rem 1rem', borderRadius: '10px', border: '1px solid var(--border-color)' }}>
            <div style={{ fontSize: '0.85rem', fontWeight: 'bold', color: 'var(--accent)', marginBottom: '0.3rem', display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
              <Shield size={15} /> 技能說明：
            </div>
            <p style={{ fontSize: '0.9rem', lineHeight: '1.6', color: 'var(--text-main)' }}>
              {currentRoleInfo.desc}
            </p>
          </div>

          {/* 社團常用判例 */}
          <div style={{ background: 'var(--bg-primary)', padding: '0.9rem 1rem', borderRadius: '10px', border: '1px solid var(--border-color)' }}>
            <div style={{ fontSize: '0.85rem', fontWeight: 'bold', color: '#eab308', marginBottom: '0.4rem', display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
              <HelpCircle size={15} /> 常見社團標準判例與疑難解答：
            </div>
            <ul style={{ paddingLeft: '1.2rem', fontSize: '0.85rem', lineHeight: '1.6', color: 'var(--text-muted)' }}>
              {currentRoleInfo.cases.map((c, i) => (
                <li key={i} style={{ marginBottom: '0.2rem' }}>{c}</li>
              ))}
            </ul>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          style={{ marginTop: '1rem', width: '100%', padding: '0.75rem', borderRadius: '8px', border: 'none', background: 'var(--accent)', color: '#fff', fontWeight: 'bold', cursor: 'pointer', fontSize: '0.95rem' }}
        >
          關閉知識庫
        </button>
      </div>
    </div>
  );
}