import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import Layout from './components/layout/Layout';
import Dashboard from './pages/Dashboard';
import PredictionNew from './pages/PredictionNew';
import History from './pages/History';
import DigitalTwin from './pages/DigitalTwin';
import BlackoutController from './components/BlackoutController';

function App() {
  return (
    <BrowserRouter>
      <Layout>
        <BlackoutController />
        <Routes>
          <Route path="/" element={<Navigate to="/dashboard" replace />} />
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/prediction/new" element={<PredictionNew />} />
          <Route path="/history" element={<History />} />
          <Route path="/digital-twin" element={<DigitalTwin />} />
        </Routes>
      </Layout>
    </BrowserRouter>
  );
}

export default App;
