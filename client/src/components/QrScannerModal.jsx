import React, { useEffect, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import { Camera, X } from 'lucide-react';

export default function QrScannerModal({ isOpen, onClose, onScanSuccess }) {
  const [errorText, setErrorText] = useState('');
  const scannerRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return;

    const html5QrCode = new Html5Qrcode('qr-reader-container');
    scannerRef.current = html5QrCode;

    const config = {
      fps: 10,
      qrbox: { width: 220, height: 220 },
      aspectRatio: 1.0
    };

    html5QrCode
      .start(
        { facingMode: 'environment' }, // 優先調用手機後置鏡頭
        config,
        (decodedText) => {
          // 掃描成功回調
          try {
            html5QrCode.stop().then(() => {
              html5QrCode.clear();
              onScanSuccess(decodedText);
            }).catch(() => {
              onScanSuccess(decodedText);
            });
          } catch (e) {
            onScanSuccess(decodedText);
          }
        },
        () => {
          // 逐幀掃描未匹配時靜默忽略
        }
      )
      .catch((err) => {
        setErrorText('無法啟動相機，請確認已允許瀏覽器相機使用權限。');
      });

    return () => {
      if (scannerRef.current) {
        try {
          scannerRef.current.stop().then(() => scannerRef.current.clear()).catch(() => {});
        } catch (e) {}
      }
    };
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.85)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem', zIndex: 200 }}>
      <div style={{ background: 'var(--bg-card)', padding: '1.2rem', borderRadius: '16px', width: '100%', maxWidth: '360px', border: '1px solid var(--border-color)', textAlign: 'center', position: 'relative' }}>
        
        <button
          onClick={onClose}
          style={{ position: 'absolute', top: '1rem', right: '1rem', background: 'transparent', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}
        >
          <X size={20} />
        </button>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.4rem', marginBottom: '0.8rem' }}>
          <Camera size={20} color="var(--accent)" />
          <h3 style={{ fontSize: '1.1rem' }}>對準法官端 QR Code</h3>
        </div>

        {errorText ? (
          <div style={{ padding: '1.5rem 1rem', color: '#ef4444', fontSize: '0.85rem', lineHeight: '1.5' }}>
            {errorText}
          </div>
        ) : (
          <div style={{ overflow: 'hidden', borderRadius: '12px', background: '#000', margin: '0 auto', maxWidth: '280px' }}>
            <div id="qr-reader-container" style={{ width: '100%' }} />
          </div>
        )}

        <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '0.8rem' }}>
          掃描成功後將自動填入房號與密碼進房
        </p>

        <button
          type="button"
          onClick={onClose}
          style={{ marginTop: '0.8rem', width: '100%', padding: '0.65rem', borderRadius: '8px', border: '1px solid var(--border-color)', background: 'transparent', color: 'var(--text-main)', cursor: 'pointer', fontWeight: 'bold' }}
        >
          取消
        </button>
      </div>
    </div>
  );
}