import { ListChecks } from 'lucide-react';
import { Modal, RoleGroups, HandbookLink } from './ui';
import { boardLink, interactions, useHandbook } from '../lib/handbook';

// 本局版型：配置、注意事項、夜間順序、角色互動
export default function BoardInfoModal({ state, onClose, onRole }) {
  const book = useHandbook();
  const board = book.boards.find((b) => b.name === state.boardName);
  const pool = state.poolConfig;
  const custom = state.roleCamps;
  const rules = interactions(state.boardConfig);
  return (
    <Modal title={state.boardName || '本局版型'} icon={<ListChecks size={20} />} onClose={onClose} z={200} footer={<button type="button" className="btn" onClick={onClose}>關閉</button>}>
      <p className="muted small">點角色名稱可以看技能。</p>
      {pool ? (
        <>
          {pool.guaranteedRoles.length > 0 && <div className="inset stack"><span className="bold ok">一定會發出（{pool.guaranteedRoles.length} 張）</span><RoleGroups roles={pool.guaranteedRoles} custom={custom} onRole={onRole} /></div>}
          <div className="inset stack"><span className="bold warn">從 {pool.totalPoolCount} 張中隨機抽 {pool.neededFromPool} 張</span><RoleGroups roles={pool.poolRoles} custom={custom} onRole={onRole} /></div>
        </>
      ) : <div className="inset stack"><RoleGroups roles={state.boardConfig} custom={custom} onRole={onRole} /></div>}
      {board?.notices.length > 0 && <div className="inset stack"><span className="bold">注意事項</span><ul className="list">{board.notices.map((n) => <li key={n}>{n}</li>)}</ul></div>}
      {board?.night.map((n) => <div key={n.label} className="inset stack"><span className="bold">{n.label || '夜間'}順序</span><span className="small">{n.steps.join(' → ')}</span></div>)}
      {rules.length > 0 && <details className="inset"><summary>角色互動判定（{rules.length}）</summary><ul className="list">{rules.map((r) => <li key={r.text}><span className="muted">{r.role}與{r.with.join('、')}：</span>{r.text}</li>)}</ul></details>}
      {board && <HandbookLink href={boardLink(board.name)}>在社團手冊開啟這個版型</HandbookLink>}
    </Modal>
  );
}
