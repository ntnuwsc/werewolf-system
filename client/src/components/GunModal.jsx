import { useState } from 'react';
import { Crosshair } from 'lucide-react';
import { Modal, SeatGrid } from './ui';

// 選擇開槍要帶走誰
export default function GunModal({ gun, alive, onClose, onShoot }) {
  const [targets, setTargets] = useState([]);
  const pick = (s) => setTargets((t) => (t.includes(s) ? t.filter((x) => x !== s) : gun.shots === 1 ? [s] : t.length < gun.shots ? [...t, s] : t));
  const shoot = async () => { if (await onShoot(targets)) onClose(); };
  return (
    <Modal title={`${gun.seat} 號（${gun.role}）要帶走誰？`} icon={<Crosshair size={20} className="danger" />} onClose={onClose}
      footer={<button type="button" className="btn solid-danger" disabled={!targets.length} onClick={shoot}>{targets.length ? `帶走 ${targets.join('、')} 號` : '請選擇玩家'}</button>}>
      <p className="muted small">{gun.shots > 1 && `最多選 ${gun.shots} 人（有 ${gun.shots} 個狼王爪時）。`}按下後，所有玩家會看到誰被帶走。</p>
      <SeatGrid seats={alive.filter((s) => s !== gun.seat)} selected={targets} tone="red" onPick={pick} />
    </Modal>
  );
}
