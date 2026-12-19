import {createRoot} from 'react-dom/client';
import {WeglotProvider} from '@weglot/translate-react/react';
import App from './App.tsx';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <WeglotProvider>
    <App />
  </WeglotProvider>,
);
