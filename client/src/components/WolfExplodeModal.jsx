import { useState } from 'react';
import { Flame } from 'lucide-react';
import { Modal, SeatGrid } from './ui';
import { canExplode } from '../lib/handbook';

export default function WolfExplodeModal({ onClose, alive, roleOf, isWolf, isDualRole, onExplode }) {
  const [force, setForce] = useState(false);
  const why = (s) => (force ? '' : !isWolf(s) ? '不是狼人' : !canExplode(roleOf(s)) ? '不能自爆' : '');
  const wolves = alive.filter(isWolf);
  const go = async (s) => {
    if (!window.confirm(`確定 ${s} 號（${roleOf(s)}）自爆嗎？`)) return;
    if (await onExplode(s, force)) onClose();
  };
  return (
    <Modal title="狼人自爆" icon={<Flame size={20} className="danger" />} onClose={onClose}>
      <p className="muted small">玩家手機只會顯示「幾號自爆」，不會顯示是哪一種狼。</p>
      {isDualRole && <p className="small">當時的身分是狼人才能自爆。自爆後狼人身分出局；還有第二張的話，換成第二張。</p>}
      {!force && wolves.length === 0 && <p className="muted small">目前沒有可以自爆的人。</p>}
      <SeatGrid seats={force ? alive : wolves} selected={null} onPick={go} disabled={why} sub={roleOf} />
      <label className="check small"><input type="checkbox" checked={force} onChange={(e) => setForce(e.target.checked)} />特殊規則：解除限制，任何人都能自爆</label>
    </Modal>
  );
}
