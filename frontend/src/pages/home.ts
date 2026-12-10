import "../styles/global.css";
import "../styles/components/tabela.css";
import "../styles/pages/home.css";
import { renderNavbar } from "../components/navbar";
import { request } from "../ts-aplicacao/api";
import {
  atualizarBotaoSolicitarAdmin,
  configurarSolicitarAdmin,
} from "../ts-aplicacao/solicitarAdmin";
import { atualizarAcoesUsuarioLogado } from "../ts-aplicacao/ts-consulta/atributosConsultas";
import { setupCalculadora } from "../ts-aplicacao/ts-consulta/calculadora";
import { loadTiposImposto } from "../ts-aplicacao/ts-consulta/tipoImposto";
import type { StrapiLogin } from "../ts-aplicacao/types";

type UsuarioLogado = StrapiLogin["user"];

async function atualizarUsuarioHeader(): Promise<void> {
  const statusUsuario = document.getElementById("status-usuario");
  if (!statusUsuario) return;

  const token = localStorage.getItem("token");
  if (!token) {
    statusUsuario.textContent = "Usuário: Visitante (não logado)";
    statusUsuario.classList.remove("logado");
    atualizarAcoesUsuarioLogado(false);
    atualizarBotaoSolicitarAdmin();
    return;
  }

  atualizarAcoesUsuarioLogado(true);

  const userSalvo = localStorage.getItem("user");
  if (userSalvo) {
    try {
      const user = JSON.parse(userSalvo) as UsuarioLogado;
      if (user?.username) {
        statusUsuario.textContent = `Usuário: ${user.username}`;
        statusUsuario.classList.add("logado");
      }
    } catch {
      localStorage.removeItem("user");
    }
  }

  const resposta = await request<UsuarioLogado>("/users/me?populate=role", {
    method: "GET",
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  if (resposta.success && resposta.status === 200) {
    localStorage.setItem("user", JSON.stringify(resposta.data));
    statusUsuario.textContent = `Usuário: ${resposta.data.username}`;
    statusUsuario.classList.add("logado");
    renderNavbar();
    atualizarAcoesUsuarioLogado(true);
    atualizarBotaoSolicitarAdmin();
  } else if (!resposta.success && resposta.error.status === 401) {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    statusUsuario.textContent = "Usuário: Visitante (não logado)";
    statusUsuario.classList.remove("logado");
    renderNavbar();
    atualizarAcoesUsuarioLogado(false);
    atualizarBotaoSolicitarAdmin();
  }
}

renderNavbar();
configurarSolicitarAdmin();
void atualizarUsuarioHeader();
void loadTiposImposto();
setupCalculadora();
