import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { StudioShell } from '../studio/react.jsx';
import App from './App.jsx';
import './styles.css';
import './suite.css';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <StudioShell app="finance">
      <App />
    </StudioShell>
  </StrictMode>,
);
