import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { HomePage } from './pages/HomePage';
import { NotePage } from './pages/NotePage';
import { AdminPage } from './pages/AdminPage';
import { SiteGate } from './components/SiteGate';

export function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route
          path="/"
          element={
            <SiteGate>
              <HomePage />
            </SiteGate>
          }
        />
        <Route path="/admin" element={<AdminPage />} />
        <Route
          path="/:slug"
          element={
            <SiteGate>
              <NotePage />
            </SiteGate>
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
