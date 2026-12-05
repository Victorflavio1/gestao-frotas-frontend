import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';

import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Veiculos from './pages/Veiculos';
import Abastecimentos from './pages/Abastecimentos';
import Motoristas from './pages/Motoristas';
import ProtectedRoute from './components/ProtectedRoute';
import Layout from './components/Layout';
import Checklists from './pages/Checklists';
import Manutencoes from './pages/Manutencoes';
import Avarias from './pages/Avarias';
import Multas from './pages/Multas';
import Pneus from './pages/Pneus';
import Documentos from './pages/Documentos';
import CriarUsuario from './pages/CriarUsuario';
import Relatorios from './pages/Relatorios';

const TODOS_PERFIS = ['MOTORISTA', 'GESTOR', 'ADMIN'];
const GESTAO_PERFIS = ['GESTOR', 'ADMIN'];

export default function App() {
  const nivelAtual = (localStorage.getItem('nivel_acesso') || '')
    .toUpperCase()
    .trim();
  const rotaInicial = nivelAtual === 'MOTORISTA' ? '/checklists' : '/dashboard';

  return (
    <BrowserRouter>
      <Routes>
        {/* Rota Pública */}
        <Route path="/login" element={<Login />} />

        {/* Rotas operacionais: MOTORISTA, GESTOR e ADMIN */}
        <Route
          path="/abastecimentos"
          element={
            <ProtectedRoute niveisPermitidos={TODOS_PERFIS}>
              <Layout>
                <Abastecimentos />
              </Layout>
            </ProtectedRoute>
          }
        />
        <Route
          path="/checklists"
          element={
            <ProtectedRoute niveisPermitidos={TODOS_PERFIS}>
              <Layout>
                <Checklists />
              </Layout>
            </ProtectedRoute>
          }
        />
        <Route
          path="/manutencoes"
          element={
            <ProtectedRoute niveisPermitidos={TODOS_PERFIS}>
              <Layout>
                <Manutencoes />
              </Layout>
            </ProtectedRoute>
          }
        />
        <Route
          path="/avarias"
          element={
            <ProtectedRoute niveisPermitidos={TODOS_PERFIS}>
              <Layout>
                <Avarias />
              </Layout>
            </ProtectedRoute>
          }
        />

        {/* Rotas administrativas e de gestão: GESTOR e ADMIN */}
        <Route
          path="/dashboard"
          element={
            <ProtectedRoute niveisPermitidos={GESTAO_PERFIS}>
              <Layout>
                <Dashboard />
              </Layout>
            </ProtectedRoute>
          }
        />
        <Route
          path="/veiculos"
          element={
            <ProtectedRoute niveisPermitidos={GESTAO_PERFIS}>
              <Layout>
                <Veiculos />
              </Layout>
            </ProtectedRoute>
          }
        />
        <Route
          path="/motoristas"
          element={
            <ProtectedRoute niveisPermitidos={GESTAO_PERFIS}>
              <Layout>
                <Motoristas />
              </Layout>
            </ProtectedRoute>
          }
        />
        <Route
          path="/pneus"
          element={
            <ProtectedRoute niveisPermitidos={GESTAO_PERFIS}>
              <Layout>
                <Pneus />
              </Layout>
            </ProtectedRoute>
          }
        />
        <Route
          path="/multas"
          element={
            <ProtectedRoute niveisPermitidos={GESTAO_PERFIS}>
              <Layout>
                <Multas />
              </Layout>
            </ProtectedRoute>
          }
        />
        <Route
          path="/documentos"
          element={
            <ProtectedRoute niveisPermitidos={GESTAO_PERFIS}>
              <Layout>
                <Documentos />
              </Layout>
            </ProtectedRoute>
          }
        />
        <Route
          path="/criar-usuario"
          element={
            <ProtectedRoute niveisPermitidos={GESTAO_PERFIS}>
              <Layout>
                <CriarUsuario />
              </Layout>
            </ProtectedRoute>
          }
        />

        <Route
          path="/relatorios"
          element={
            <ProtectedRoute niveisPermitidos={GESTAO_PERFIS}>
              <Layout>
                <Relatorios />
              </Layout>
            </ProtectedRoute>
          }
        />

        <Route path="/" element={<Navigate to={rotaInicial} replace />} />
        <Route path="*" element={<Navigate to={rotaInicial} replace />} />
      </Routes>
    </BrowserRouter>
  );
}
