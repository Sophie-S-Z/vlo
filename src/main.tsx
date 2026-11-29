import '@/styles/index.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from '@/app/App';
import { warmTips } from '@/ui/tipWarmth';

const root = document.getElementById('root');
if (!root) throw new Error('Vlo could not find its root element.');
warmTips();

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
