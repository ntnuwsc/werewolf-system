import { ScrollText } from 'lucide-react';
import { Modal } from './ui';
import { BEFORE, UPDATES } from '../data/changelog';

// 更新日誌：內容只存在 data/changelog.js 一份，專案文件由 scripts/changelog-md.mjs 產生
export default function ChangelogModal({ onClose }) {
  return (
    <Modal title="更新日誌" icon={<ScrollText size={20} />} onClose={onClose} z={180}>
      {UPDATES.map((u, i) => (
        <details key={u.version} className="inset" open={i === 0}><summary><span><b>{u.version}</b> {u.title}<span className="muted small" style={{ display: 'block', fontWeight: 400 }}>{u.date}</span></span></summary>
          {[['新增', u.added], ['修改', u.changed], ['修正', u.fixed]].filter(([, l]) => l?.length).map(([h, l]) => <div key={h} style={{ marginTop: '.6rem' }}><span className="bold small accent">{h}</span><ul className="list small">{l.map((t) => <li key={t}>{t}</li>)}</ul></div>)}
        </details>
      ))}
      <details className="inset"><summary><b>轉移帳號之前的功能</b></summary>{BEFORE.map((g) => <div key={g.group} style={{ marginTop: '.6rem' }}><span className="bold small accent">{g.group}</span><ul className="list small">{g.items.map((t) => <li key={t}>{t}</li>)}</ul></div>)}</details>
    </Modal>
  );
}
