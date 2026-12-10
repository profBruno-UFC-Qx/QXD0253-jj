import { renderNavbar } from '../../components/navbar';
import { request } from '../api';
import {
  emailInput,
  feedbackAlert,
  formCadastro,
  nomeInput,
  senhaInput,
} from '../dom';
import type { StrapiLogin } from '../types';

export type ResultadoVerificacao =
  | { valido: true }
  | { valido: false; mensagem: string };

export function verificarCamposCadastro(
  nome: string,
  email: string,
  senha: string,
): ResultadoVerificacao {
  const nomeLimpo = nome.trim();
  const emailLimpo = email.trim();
  const senhaLimpa = senha.trim();

  if (nomeLimpo.length === 0) {
    return { valido: false, mensagem: 'O campo nome não pode estar vazio.' };
  }

  if (emailLimpo.length === 0) {
    return { valido: false, mensagem: 'O campo e-mail não pode estar vazio.' };
  }

  if (!emailLimpo.includes('@')) {
    return { valido: false, mensagem: 'O e-mail deve conter "@".' };
  }

  if (senhaLimpa.length === 0) {
    return { valido: false, mensagem: 'O campo senha não pode estar vazio.' };
  }

  return { valido: true };
}

export function verificarFormularioCadastro(): ResultadoVerificacao {
  return verificarCamposCadastro(
    nomeInput.value,
    emailInput.value,
    senhaInput.value,
  );
}

function mostrarErro(mensagem: string): void {
  if (!feedbackAlert) return;

  feedbackAlert.textContent = mensagem;
  feedbackAlert.classList.remove('hidden', 'success');
  feedbackAlert.classList.add('error');
}

renderNavbar();

formCadastro.addEventListener('submit', async (e) => {
  e.preventDefault();

  const resultado = verificarFormularioCadastro();

  if (!resultado.valido) {
    mostrarErro(resultado.mensagem);
    return;
  } else {
    const resposta = await request<StrapiLogin>('/auth/local/register', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        username: nomeInput.value.trim(),
        email: emailInput.value.trim(),
        password: senhaInput.value,
      }),
    });

    if (resposta.success && resposta.status === 200) {
      window.location.replace('/login.html');
    } else if (!resposta.success) {
      mostrarErro(`Erro ao criar conta: tente novamente mais tarde`);
    } else {
      mostrarErro(
        `Resposta inesperada do servidor, tente novamente mais tarde).`,
      );
    }
  }
});
