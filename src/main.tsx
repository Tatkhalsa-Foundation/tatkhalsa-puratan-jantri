import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import {scheduleIdle} from './utils/scheduleIdle';

createRoot(document.getElementById('root')!).render(<App />);

// Offline-first by default: defer workbox-window import & SW registration until after first paint
// to trim ~5.7 KB from the initial bundle and keep Total Blocking Time minimal.
let hasCheckedStartupUpdate = false;
scheduleIdle(() => {
  import('virtual:pwa-register')
    .then(({registerSW}) => {
      registerSW({
        immediate: true,
        onRegisteredSW(_swUrl, registration) {
          if (!registration || hasCheckedStartupUpdate) return;
          hasCheckedStartupUpdate = true;
          if (typeof navigator !== 'undefined' && navigator.onLine) {
            registration.update().catch(() => {
              // Silently stay on cached offline build if network is unreachable
            });
          }
        },
      });
    })
    .catch(() => {
      // Silently ignore if SW registration is unavailable
    });
}, 2500);
