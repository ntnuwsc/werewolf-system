import { useState } from 'react';
import { Swords } from 'lucide-react';
import { Modal, SeatGrid } from './ui';

export default function KnightDuelModal({ onClose, alive, roleOf, isWolf, onDuel }) {
  const knights = alive.filter((s) => roleOf(s) === '騎士');
  const [knight, setKnight] = useState(knights.length === 1 ? knights[0] : null);
  const [target, setTarget] = useState(null);
  const ready = knight && target;
  return (
    <Modal title="騎士決鬥" icon={<Swords size={20} className="god" />} onClose={onClose}
      footer={<button type="button" className="btn primary" disabled={!ready} onClick={async () => { if (await onDuel(knight, target)) onClose(); }}>{ready ? `${knight} 號決鬥 ${target} 號` : '請選擇決鬥對象'}</button>}>
      <p className="muted small">對方是狼人，狼人出局並直接入夜；對方是好人，騎士出局，白天繼續。</p>
      {knights.length > 1 && <><span className="bold">發動的騎士</span><SeatGrid seats={knights} selected={knight} onPick={setKnight} /></>}
      <span className="bold">決鬥對象</span>
      <SeatGrid seats={alive.filter((s) => s !== knight)} selected={target} tone="red" onPick={setTarget} sub={roleOf} />
      {ready && <p className={`inset bold ${isWolf(target) ? 'danger' : 'warn'}`}>結果：{isWolf(target) ? `${target} 號出局，接著入夜` : `${knight} 號騎士出局，白天繼續`}</p>}
    </Modal>
  );
}
