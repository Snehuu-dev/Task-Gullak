import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';

// =========================================================================
// ANTI-INSPECT, ANTI-DEBUGGER & CODE PROTECTION
// =========================================================================
if (typeof window !== 'undefined') {
  // 1. Disable Right-Click Context Menu
  window.addEventListener('contextmenu', (e) => e.preventDefault());

  // 2. Disable DevTools Shortcuts (F12, Ctrl+Shift+I/J/C, Ctrl+U, Cmd+Opt+I/J/C/U)
  window.addEventListener('keydown', (e) => {
    if (
      e.keyCode === 123 ||
      (e.ctrlKey && e.shiftKey && (e.keyCode === 73 || e.keyCode === 74 || e.keyCode === 67)) ||
      (e.ctrlKey && e.keyCode === 85) ||
      (e.metaKey && e.altKey && (e.keyCode === 73 || e.keyCode === 74 || e.keyCode === 67 || e.keyCode === 85))
    ) {
      e.preventDefault();
      e.stopPropagation();
      return false;
    }
  });

  // 3. DevTools & Debugger Protection Loop
  const blockDevTools = () => {
    const startTime = performance.now();
    (function () {
      if (performance.now() - startTime > 100) {
        try {
          window.location.replace('/404.html');
        } catch (_) {}
      }
    })();
  };
  setInterval(blockDevTools, 1000);
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
