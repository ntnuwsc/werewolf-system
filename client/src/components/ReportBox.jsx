import { useRef, useState } from 'react';
import { Copy, Share2 } from 'lucide-react';
import { buildReport } from '../lib/report';

// 賽後紀錄：只有法官看得到，回到大廳後就會清空
export default function ReportBox({ state }) {
  const report = buildReport(state);
  const box = useRef(null);
  const [done, setDone] = useState('');
  const copy = async () => {
    try { await navigator.clipboard.writeText(report); setDone('已複製'); } catch {
      // 非 https 的試玩網址不能直接寫入剪貼簿，改用選取文字的方式
      box.current.focus();
      box.current.select();
      let ok = false;
      try { ok = document.execCommand('copy'); } catch { /* 下面會提示手動複製 */ }
      setDone(ok ? '已複製' : '請長按下面的文字手動複製');
    }
  };
  const share = async () => { try { await navigator.share({ text: report }); } catch { /* 使用者取消 */ } };
  return (
    <div className="inset stack">
      <span className="bold">賽後紀錄</span>
      <p className="muted small">包含每晚行動和誰投誰。回到大廳後就會清空，要保存請先複製。</p>
      <div className="row">
        <button type="button" className="btn grow" onClick={copy}><Copy size={16} />{done || '複製文字'}</button>
        {navigator.share && <button type="button" className="btn grow" onClick={share}><Share2 size={16} />分享</button>}
      </div>
      <textarea ref={box} className="field" readOnly rows={6} value={report} aria-label="賽後紀錄" style={{ fontSize: '.85rem', lineHeight: 1.6, resize: 'vertical' }} />
    </div>
  );
}
