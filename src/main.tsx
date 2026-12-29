import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { isLive, LiveProvider } from './lib/live';
import { DemoProvider } from './lib/store';
import './index.css';

const Provider = isLive ? LiveProvider : DemoProvider;

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Provider>
      <App />
    </Provider>
  </StrictMode>,
);
