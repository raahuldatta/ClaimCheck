import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import './index.css';
import { App } from './App';
import { AuthProvider } from './context/AuthContext';
import gsap from 'gsap';

// The app's GSAP layer is capped at a deliberate 30 fps ceiling; the
// runtime stays responsive while never dropping below the 24 fps floor.
gsap.ticker.fps(30);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <App />
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>,
);
