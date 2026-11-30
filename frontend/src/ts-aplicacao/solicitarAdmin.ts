type UsuarioArmazenado = {
  id?: number;
  documentId?: string;
  email?: string;
  username?: string;
  role?: {
    type?: string;
    name?: string;
  };
};

function obterUsuarioAtual(): UsuarioArmazenado | null {
  const raw = localStorage.getItem("user");
  if (!raw) return null;

  try {
    return JSON.parse(raw) as UsuarioArmazenado;
  } catch {
    return null;
  }
}

function chaveSolicitacao(user: UsuarioArmazenado): string {
  const identificador = user.documentId ?? user.id ?? user.email ?? "padrao";
  return `solicitacao_admin_${identificador}`;
}

function ehAdministrador(user: UsuarioArmazenado | null): boolean {
  const roleType = user?.role?.type?.toLowerCase();
  return roleType === "admin" || roleType === "administrador";
}

function exibirMensagem(
  el: HTMLElement | null,
  texto: string,
  tipo: "success" | "error" | "info",
): void {
  if (!el) return;
  el.textContent = texto;
  el.classList.remove("hidden", "success", "error", "info");
  el.classList.add(tipo);
}

export function atualizarBotaoSolicitarAdmin(): void {
  const btn = document.getElementById(
    "btn-solicitar-admin",
  ) as HTMLButtonElement | null;
  const feedback = document.getElementById("feedback-solicitar-admin");
  if (!btn) return;

  const token = localStorage.getItem("token");
  const user = obterUsuarioAtual();

  if (token && ehAdministrador(user)) {
    btn.hidden = true;
    feedback?.classList.add("hidden");
    return;
  }

  btn.hidden = false;

  if (
    token &&
    user &&
    localStorage.getItem(chaveSolicitacao(user)) === "pendente"
  ) {
    btn.disabled = true;
    btn.textContent = "Solicitação enviada";
    exibirMensagem(
      feedback,
      "Sua solicitação de acesso administrador já foi enviada e aguarda aprovação.",
      "info",
    );
  } else {
    btn.disabled = false;
  }
}

export function configurarSolicitarAdmin(): void {
  const btn = document.getElementById(
    "btn-solicitar-admin",
  ) as HTMLButtonElement | null;
  const feedback = document.getElementById("feedback-solicitar-admin");
  if (!btn) return;

  atualizarBotaoSolicitarAdmin();

  btn.addEventListener("click", () => {
    const token = localStorage.getItem("token");
    const user = obterUsuarioAtual();

    if (!token || !user) {
      exibirMensagem(
        feedback,
        "Faça login ou crie uma conta para solicitar acesso de administrador.",
        "error",
      );
      return;
    }

    if (ehAdministrador(user)) {
      btn.hidden = true;
      return;
    }

    localStorage.setItem(chaveSolicitacao(user), "pendente");
    btn.disabled = true;
    btn.textContent = "Solicitação enviada";
    exibirMensagem(
      feedback,
      "Solicitação enviada com sucesso! Aguarde a aprovação de um administrador.",
      "success",
    );
  });
}
