import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import ErrorBoundary from './components/ErrorBoundary.tsx';
import './index.css';

const container = document.getElementById('root')!;

// The server renders the page's facts into this container for crawlers and for
// browsers without JavaScript. React owns the container from here, so its
// server-rendered children are cleared first: without this, the app mounted into
// the same element and both copies stayed in the document, which put a second H1
// and a second body below the footer on every page.
container.replaceChildren();

createRoot(container).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
);
