import { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useParams } from 'react-router-dom';
import './landing/landing.css';
import { ComingSoonPage } from './landing/ComingSoonPage';
import { LandingPage } from './landing/LandingPage';
import { NotFoundPage } from './landing/NotFoundPage';
import { categoryByRouteId, liveCategoryIds } from './landing/categories';
import { VisualizerPage } from './visualizer/VisualizerPage';

// Its own chunk: Pyodide is only fetched once the code lab is opened.
const CodeLabPage = lazy(() => import('./lab/CodeLabPage'));

function CodeLabRoute() {
  return (
    <Suspense fallback={<p style={{ padding: '2rem' }}>Loading code lab…</p>}>
      <CodeLabPage />
    </Suspense>
  );
}

function VisualizerRoute() {
  const { category: routeId } = useParams();
  const card = categoryByRouteId(routeId);

  if (!card) return <NotFoundPage />;
  if (!card.registryCategory) return <ComingSoonPage category={card} />;

  return <VisualizerPage key={card.registryCategory} category={card.registryCategory} />;
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/code" element={<CodeLabRoute />} />
        <Route path="/visualizer" element={<Navigate to={`/visualizer/${liveCategoryIds[0]}`} replace />} />
        <Route path="/visualizer/:category" element={<VisualizerRoute />} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </BrowserRouter>
  );
}
