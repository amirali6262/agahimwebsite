import {createRoot} from 'react-dom/client';
import {WeglotProvider} from '@weglot/translate-react/react';
import {ErrorBoundary} from './components/common/ErrorBoundary';
import App from './App.tsx';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <WeglotProvider>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </WeglotProvider>,
);
