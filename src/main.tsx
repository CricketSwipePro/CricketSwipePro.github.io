import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

try {
  registerSW({
    immediate: true,
    onRegisterError() {
      // Fail silently if service worker is blocked in restricted preview contexts
    },
  });
} catch {
  // Ignore service worker registration failures so app always renders
}

createRoot(document.getElementById('root')!).render(<App />);
