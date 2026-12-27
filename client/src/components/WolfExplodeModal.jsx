import { useState } from 'react';
import { Flame } from 'lucide-react';
import { Modal, SeatGrid } from './ui';
import { canExplode } from '../lib/handbook';

export default function WolfExplodeModal({ onClose, alive, roleOf, isWolf, onExplode }) {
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
      <SeatGrid seats={force ? alive : wolves} selected={null} onPick={go} disabled={why} sub={roleOf} />
      <label className="check small"><input type="checkbox" checked={force} onChange={(e) => setForce(e.target.checked)} />特殊規則：解除限制，任何人都能自爆</label>
    </Modal>
  );
}
