import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { DemoStoreProvider } from '../context/DemoStoreContext';
import { AppShell } from '../components/layout/AppShell';
import { OverviewPage } from '../pages/OverviewPage';
import { LedgerPage } from '../pages/LedgerPage';
import { ESOPPage } from '../pages/ESOPPage';
import { ImportsPage } from '../pages/ImportsPage';
import { AuditPage } from '../pages/AuditPage';
import { SettingsPage } from '../pages/SettingsPage';

export const App: React.FC = () => (
  <DemoStoreProvider>
    <BrowserRouter basename={import.meta.env.BASE_URL}>
      <AppShell>
        <Routes>
          <Route path="/" element={<Navigate to="/ledger" replace />} />
          <Route path="/overview" element={<OverviewPage />} />
          <Route path="/ledger" element={<LedgerPage />} />
          <Route path="/esop" element={<ESOPPage />} />
          <Route path="/imports" element={<ImportsPage />} />
          <Route path="/audit" element={<AuditPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="*" element={<Navigate to="/ledger" replace />} />
        </Routes>
      </AppShell>
    </BrowserRouter>
  </DemoStoreProvider>
);

export default App;
