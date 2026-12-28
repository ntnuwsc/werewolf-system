import { StrictMode, Suspense, lazy } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'

// 網站剛更新時，舊畫面可能找不到新的程式檔：自動重新載入一次
window.addEventListener('vite:preloadError', (e) => {
  try {
    if (Date.now() - Number(sessionStorage.getItem('f2f_reload') || 0) < 20000) return;
    sessionStorage.setItem('f2f_reload', Date.now());
  } catch { return; }
  e.preventDefault();
  window.location.reload();
});

// 三個入口：?admin 主控端、?screen=房號 大螢幕，其餘是玩家與法官
const params = new URLSearchParams(window.location.search)
const View = params.has('admin') ? lazy(() => import('./admin/AdminApp.jsx'))
  : params.has('screen') ? lazy(() => import('./views/ScreenApp.jsx'))
    : lazy(() => import('./App.jsx'))

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <Suspense fallback={<p className="muted center-text" style={{ padding: '3rem 1rem' }}>載入中…</p>}><View /></Suspense>
  </StrictMode>,
)
