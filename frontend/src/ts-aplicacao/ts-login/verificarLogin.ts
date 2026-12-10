import { renderNavbar } from '../../components/navbar';
import { request } from '../api';
import {
  btnEntrar,
  feedbackAlert,
  formLogin,
  loginSenhaInput,
  loginUsuarioInput,
} from '../dom';
import type { StrapiLogin } from '../types';

function mostrarErro(mensagem: string): void {
  if (!feedbackAlert) return;

  feedbackAlert.textContent = mensagem;
  feedbackAlert.classList.remove('hidden', 'success');
  feedbackAlert.classList.add('error');
}

renderNavbar();

formLogin.addEventListener('submit', async (e) => {
  e.preventDefault();

  const identifier = loginUsuarioInput.value.trim();
  const password = loginSenhaInput.value;

  if (identifier.length === 0 || password.trim().length === 0) {
    mostrarErro('Preencha o e-mail/usuário e a senha.');
    return;
  }

  btnEntrar.disabled = true;

  const resposta = await request<StrapiLogin>('/auth/local', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ identifier, password }),
  });

  if (resposta.success && resposta.status === 200) {
    localStorage.setItem('token', resposta.data.jwt);
    localStorage.setItem('user', JSON.stringify(resposta.data.user));

    const roleType = resposta.data.user.role?.type?.toLowerCase();
    window.location.replace(
      roleType === 'administrador' ? '/admin.html' : '/index.html',
    );
  } else if (!resposta.success) {
    mostrarErro(`Erro ao entrar: e-mail ou senha incorreta`);
    btnEntrar.disabled = false;
  } else {
    mostrarErro(
      `Resposta inesperada do servidor (status ${resposta.status}).`,
    );
    btnEntrar.disabled = false;
  }
});
