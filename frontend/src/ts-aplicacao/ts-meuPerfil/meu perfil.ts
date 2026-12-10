import { renderNavbar } from "../../components/navbar";
import { request } from "../api";
import {
  btnAlterarSenha,
  btnSair,
  confirmarSenhaInput,
  feedbackPerfil,
  formAlterarSenha,
  novaSenhaInput,
  perfilEmail,
  perfilTipoUsuario,
  perfilUsuario,
  senhaAtualInput,
} from "../dom";
import {
  atualizarBotaoSolicitarAdmin,
  configurarSolicitarAdmin,
} from "../solicitarAdmin";
import type { StrapiLogin } from "../types";

type UsuarioPerfil = StrapiLogin["user"] & {
  role?: {
    id: number;
    name: string;
    type: string;
  };
};

function formatarTipoConta(user: UsuarioPerfil): string {
  const roleType = user.role?.type?.toLowerCase();
  const roleName = user.role?.name;

  if (roleType === "admin" || roleType === "administrador") {
    return "Administrador";
  }

  if (roleType === "authenticated" || !roleName) {
    return "Usuário Padrão";
  }

  return roleName;
}

function preencherDadosPerfil(user: UsuarioPerfil): void {
  if (perfilUsuario) {
    perfilUsuario.textContent = user.username || "-";
  }

  if (perfilEmail) {
    perfilEmail.textContent = user.email || "-";
  }

  if (perfilTipoUsuario) {
    perfilTipoUsuario.textContent = formatarTipoConta(user);
  }

  atualizarBotaoSolicitarAdmin();
}

function mostrarFeedback(mensagem: string, tipo: "error" | "success"): void {
  if (!feedbackPerfil) return;

  feedbackPerfil.textContent = mensagem;
  feedbackPerfil.classList.remove("hidden", "error", "success");
  feedbackPerfil.classList.add(tipo);
}

async function carregarPerfil(token: string): Promise<void> {
  const userSalvo = localStorage.getItem("user");
  if (userSalvo) {
    try {
      preencherDadosPerfil(JSON.parse(userSalvo) as UsuarioPerfil);
    } catch {
      localStorage.removeItem("user");
    }
  }

  const resposta = await request<UsuarioPerfil>("/users/me?populate=role", {
    method: "GET",
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  if (resposta.success && resposta.status === 200) {
    localStorage.setItem("user", JSON.stringify(resposta.data));
    renderNavbar();
    preencherDadosPerfil(resposta.data);
  } else if (!resposta.success && resposta.error.status === 401) {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    window.location.replace("/login.html");
  }
}

function configurarAlterarSenha(token: string): void {
  const form = formAlterarSenha;
  const senhaAtualEl = senhaAtualInput;
  const novaSenhaEl = novaSenhaInput;
  const confirmarSenhaEl = confirmarSenhaInput;
  const btn = btnAlterarSenha;

  if (!form || !senhaAtualEl || !novaSenhaEl || !confirmarSenhaEl || !btn) {
    return;
  }

  form.addEventListener("submit", async (e) => {
    e.preventDefault();

    const currentPassword = senhaAtualEl.value;
    const password = novaSenhaEl.value;
    const passwordConfirmation = confirmarSenhaEl.value;

    if (
      currentPassword.trim().length === 0 ||
      password.trim().length === 0 ||
      passwordConfirmation.trim().length === 0
    ) {
      mostrarFeedback("Preencha todos os campos de senha.", "error");
      return;
    }

    if (password !== passwordConfirmation) {
      mostrarFeedback("A nova senha e a confirmação não coincidem.", "error");
      return;
    }

    btn.disabled = true;

    const resposta = await request<StrapiLogin>("/auth/change-password", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        currentPassword,
        password,
        passwordConfirmation,
      }),
    });

    if (resposta.success && resposta.status === 200) {
      if (resposta.data?.jwt) {
        localStorage.setItem("token", resposta.data.jwt);
      }
      form.reset();
      mostrarFeedback("Senha alterada com sucesso!", "success");
    } else if (!resposta.success && resposta.error.status === 401) {
      localStorage.removeItem("token");
      localStorage.removeItem("user");
      window.location.replace("/login.html");
      return;
    } else if (!resposta.success) {
      mostrarFeedback(
        `Erro ao alterar senha: senha anterior incorreta`,
        "error",
      );
    }

    btn.disabled = false;
  });
}

function configurarLogout(): void {
  btnSair?.addEventListener("click", () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    localStorage.removeItem("tributo_facil_token");
    localStorage.removeItem("tributo_facil_user");
    window.location.replace("/login.html");
  });
}

// Guard de acesso: sem token, não pode acessar a página de perfil.
const token = localStorage.getItem("token");

if (!token) {
  window.location.replace("/login.html");
} else {
  configurarLogout();
  configurarSolicitarAdmin();
  void carregarPerfil(token);
  configurarAlterarSenha(token);
}
