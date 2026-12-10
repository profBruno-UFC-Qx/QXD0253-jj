import '../styles/global.css';
import '../styles/pages/admin.css';
import { renderNavbar } from '../components/navbar';
import { request } from '../ts-aplicacao/api';
import type { StrapiLogin } from '../ts-aplicacao/types';

type UsuarioAdmin = StrapiLogin['user'];

function redirecionarParaLogin(limparSessao = false): void {
  if (limparSessao) {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
  }
  window.location.replace('/login.html');
}

async function verificarAcessoAdmin(): Promise<void> {
  const token = localStorage.getItem('token');

  if (!token) {
    redirecionarParaLogin();
    return;
  }

  const resposta = await request<UsuarioAdmin>('/users/me?populate=role', {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  if (!resposta.success) {
    redirecionarParaLogin(resposta.error.status === 401);
    return;
  }

  const roleType = resposta.data.role?.type?.toLowerCase();
  if (roleType !== 'administrador') {
    redirecionarParaLogin();
    return;
  }

  localStorage.setItem('user', JSON.stringify(resposta.data));
  document.body.style.visibility = 'visible';
  renderNavbar();
}

void verificarAcessoAdmin();
