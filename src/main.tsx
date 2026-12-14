import { render } from 'preact';
import App from './App';
import { ErrorBoundary } from './components/ErrorBoundary';
import './index.css';

render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>,
  document.getElementById('root')!
);

// Mark the shell ready only after the first synchronous render succeeds.
// If the module fails to load or render, the HTML fallback remains visible.
document.documentElement.classList.add('qengine-app-ready');

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  const baseUrl = import.meta.env.BASE_URL;
  window.addEventListener('load', () => {
    void navigator.serviceWorker.register(`${baseUrl}sw.js`, { scope: baseUrl }).catch((error) => {
      // Offline support is optional; its failure must never block the app.
      console.warn('QEngine offline support could not be enabled.', error);
    });
  }, { once: true });
}
