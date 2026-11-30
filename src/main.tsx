import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import {applyDynamicBrandIcons} from './utils/brandIcon.ts';

void applyDynamicBrandIcons();

createRoot(document.getElementById('root')!).render(<App />);

if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => {
      // Service worker registration optional in preview/sandboxed iframes
    });
  });
}
