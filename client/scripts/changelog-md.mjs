// 把 src/data/changelog.js 轉成文件用的 Markdown：node scripts/changelog-md.mjs
import { BEFORE, UPDATES } from '../src/data/changelog.js';
const list = (l) => l.map((x) => `- ${x}`).join('\n');
const out = ['# 狼人殺輔助程式更新日誌', '', '最新的在最上面。程式首頁的「更新日誌」和這份內容相同，都由 `client/src/data/changelog.js` 產生。', '', '## 轉移帳號之後', ''];
UPDATES.forEach((u) => {
  out.push(`### ${u.version}　${u.title}（${u.date}）`, '');
  [['新增', u.added], ['修改', u.changed], ['修正', u.fixed]].forEach(([h, l]) => { if (l?.length) out.push(`**${h}**`, '', list(l), ''); });
});
out.push('## 轉移帳號之前的功能', '', '2026-09-07 的初次完整版本，加上 2026-12-27 備份的平票 PK 與雙身分。', '');
BEFORE.forEach((g) => out.push(`**${g.group}**`, '', list(g.items), ''));
console.log(out.join('\n'));
