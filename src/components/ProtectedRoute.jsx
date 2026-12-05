import React from 'react';
import { Navigate } from 'react-router-dom';

export default function ProtectedRoute({ children, niveisPermitidos = [] }) {
  const token = localStorage.getItem('token');
  if (!token) {
    return <Navigate to="/login" replace />;
  }

  let nivelAtual = (localStorage.getItem('nivel_acesso') || '')
    .toUpperCase()
    .trim();
  if (!nivelAtual) {
    try {
      const usuario = JSON.parse(localStorage.getItem('usuario') || '{}');
      nivelAtual = (usuario.nivel_acesso || usuario.nivel || 'MOTORISTA')
        .toUpperCase()
        .trim();
    } catch {
      nivelAtual = 'MOTORISTA';
    }
  }

  const permitidos = niveisPermitidos.map((n) => n.toUpperCase().trim());
  if (permitidos.length > 0 && !permitidos.includes(nivelAtual)) {
    return (
      <Navigate
        to={nivelAtual === 'MOTORISTA' ? '/checklists' : '/dashboard'}
        replace
      />
    );
  }

  return children;
}
