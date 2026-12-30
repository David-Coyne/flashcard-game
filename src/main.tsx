import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { setupNativeAppShell } from './lib/nativeApp';
import './index.css';

setupNativeAppShell();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
