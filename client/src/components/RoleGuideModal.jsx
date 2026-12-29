import { useState } from 'react';
import { BookOpen } from 'lucide-react';
import { Modal, HandbookLink, RoleText } from './ui';
import { CAMP, campOf, canonRole, roleInfo, roleLink, useHandbook, handbookSource } from '../lib/handbook';

// 角色技能：內容全部來自社團手冊
export default function RoleGuideModal({ onClose, boardRoles = [], custom = {}, initialRole }) {
  const book = useHandbook();
  const mine = [...new Set(boardRoles.map(canonRole))];
  const [role, setRole] = useState(canonRole(initialRole || mine[0] || '預言家'));
  const [showAll, setShowAll] = useState(mine.length === 0);
  const [query, setQuery] = useState('');
  const q = query.trim();
  const match = (r) => !q || r.includes(q) || (roleInfo(r)?.aliases || []).some((a) => a.includes(q));
  const list = (showAll || q ? Object.keys(book.roles) : mine).filter(match);
  const info = roleInfo(role);
  const camp = campOf(role, custom);
  // 本局有的互動判定排前面
  const present = new Set(mine);
  const rules = info ? info.rules.filter((r) => !mine.length || r.with.every((w) => (Array.isArray(w) ? w.some((x) => present.has(x)) : present.has(w)))) : [];

  return (
    <Modal title="角色技能" icon={<BookOpen size={20} />} onClose={onClose} z={220} footer={<button type="button" className="btn" onClick={onClose}>關閉</button>}>
      <input className="field" placeholder="搜尋全部角色（也可以打別名）" value={query} onChange={(e) => setQuery(e.target.value)} />
      <div className="row wrap" style={{ gap: '.35rem', maxHeight: 132, overflowY: 'auto' }}>
        {list.map((r) => <button key={r} type="button" className={`chip ${r === role ? 'on' : ''}`} style={{ color: CAMP[campOf(r, custom)].color }} onClick={() => setRole(r)}>{r}</button>)}
        {!list.length && <span className="muted small">找不到「{q}」</span>}
      </div>
      {mine.length > 0 && !q && (
        <button type="button" className="btn sm" onClick={() => setShowAll(!showAll)}>{showAll ? '只看本局角色' : `看全部 ${Object.keys(book.roles).length} 個角色`}</button>
      )}
      <div className="inset stack">
        <div className="row between wrap">
          <span className="bold" style={{ fontSize: '1.25rem', color: CAMP[camp].color }}>{role}</span>
          <span className="chip" style={{ color: CAMP[camp].color }}>{CAMP[camp].label}</span>
        </div>
        {info?.aliases.length > 0 && <div className="muted small">又稱：{info.aliases.join('、')}</div>}
        {info ? <RoleText text={info.text || '無特殊能力'} /> : <p className="role-text muted">這是自訂角色，社團手冊沒有收錄，請依法官說明。</p>}
        {info?.notes.length > 0 && <ul className="list">{info.notes.map((n) => (typeof n === 'string' ? <li key={n}>{n}</li> : <li key={n.t}>{n.t}<ul className="list">{(n.sub || []).map((x) => <li key={x}>{x}</li>)}</ul></li>))}</ul>}
      </div>
      {rules.length > 0 && (
        <div className="inset stack">
          <span className="bold warn">{mine.length ? '本局會用到的互動判定' : '角色互動判定'}</span>
          <ul className="list">{rules.map((r) => <li key={r.text}>{r.with.length > 0 && <span className="muted">與{r.with.flat().join('、')}：</span>}{r.text}</li>)}</ul>
        </div>
      )}
      {info?.variants.length > 0 && <details className="inset"><summary>其他規則下的判定</summary><ul className="list">{info.variants.map((n) => <li key={n}>{n}</li>)}</ul></details>}
      {info?.versions.map((v) => <details key={v.label} className="inset"><summary>其他版本：{v.title || v.label}</summary><RoleText text={v.text} />{v.notes?.length > 0 && <ul className="list">{v.notes.map((n) => <li key={n}>{n}</li>)}</ul>}</details>)}
      <div className="row between wrap">
        <span className="muted small">資料：{handbookSource()}</span>
        {info && <HandbookLink href={roleLink(role)}>在社團手冊開啟</HandbookLink>}
      </div>
    </Modal>
  );
}
