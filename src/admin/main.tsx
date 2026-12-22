import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { registerServiceWorker } from './lib/appUpdate';
import { listenForInstall } from './lib/install';
import { followDeviceTheme } from './theme';

listenForInstall();
followDeviceTheme();
registerServiceWorker();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
