import {
  acoesUsuarioLogado,
  avisoVisitante,
  feedbackExtrato,
  resultInss,
  resultIrpf,
  resultOutrosDescontos,
  resultSalarioBruto,
  resultSalarioLiquido,
  tbodyFaixas,
  tipoCalculoSelect,
} from "../dom";
import { request } from "../api";
import * as tipoImpostoService from "../services/tipoImpostoService";
import type { StrapiLogin } from "../types";
import {
  criarElementoFaixaSalarial,
  formatarAliquota,
  formatarMoeda,
} from "./formatacao";
import type { FaixaPdf } from "./pdf";

export type FaixaTabela = FaixaPdf;

export function lerNumero(input: HTMLInputElement | null): number {
  if (!input || input.value.trim() === "") return 0;
  const valor = Number(input.value);
  return Number.isNaN(valor) || valor < 0 ? 0 : valor;
}

export function mostrarFeedback(
  mensagem: string,
  tipo?: "sucesso" | "erro",
): void {
  if (!feedbackExtrato) return;

  const texto = mensagem.trim();
  feedbackExtrato.textContent = texto;

  if (!texto) {
    feedbackExtrato.className = "alert hidden feedback-extrato";
    return;
  }

  const classeTipo =
    tipo === "sucesso" ? "success" : tipo === "erro" ? "error" : "";

  feedbackExtrato.className = classeTipo
    ? `alert feedback-extrato ${classeTipo}`
    : "alert feedback-extrato";
}

export function atualizarAcoesUsuarioLogado(logado: boolean): void {
  if (avisoVisitante) {
    avisoVisitante.hidden = logado;
  }
  if (acoesUsuarioLogado) {
    acoesUsuarioLogado.hidden = !logado;
  }
  if (!logado) {
    mostrarFeedback("");
  }
}

export function renderizarTabelaFaixas(faixas: FaixaTabela[]): void {
  if (!tbodyFaixas) return;

  tbodyFaixas.replaceChildren();

  if (faixas.length === 0) {
    const tr = document.createElement("tr");
    const td = document.createElement("td");
    td.colSpan = 5;
    td.textContent =
      "Preencha com seu salário bruto e clique em calcular para ver os detalhes.";
    tr.appendChild(td);
    tbodyFaixas.appendChild(tr);
    return;
  }

  for (const faixa of faixas) {
    const tr = document.createElement("tr");

    const tdImposto = document.createElement("td");
    tdImposto.textContent = faixa.imposto;

    const tdFaixa = document.createElement("td");
    tdFaixa.appendChild(
      criarElementoFaixaSalarial(faixa.faixaInicio, faixa.faixaFim),
    );

    const tdAliquota = document.createElement("td");
    tdAliquota.textContent = formatarAliquota(faixa.aliquota);

    const tdParcela = document.createElement("td");
    tdParcela.textContent = formatarMoeda(faixa.parcelaDeduzir);

    const tdValor = document.createElement("td");
    tdValor.textContent = formatarMoeda(faixa.valorAplicado);

    tr.append(tdImposto, tdFaixa, tdAliquota, tdParcela, tdValor);
    tbodyFaixas.appendChild(tr);
  }
}

export function atualizarResumo(
  salarioBruto: number,
  valorInss: number,
  valorIrpf: number,
  outrosDescontos: number,
  salarioLiquido: number,
): void {
  if (resultSalarioBruto) {
    resultSalarioBruto.textContent = formatarMoeda(salarioBruto);
  }
  if (resultInss) {
    resultInss.textContent = formatarMoeda(valorInss);
  }
  if (resultIrpf) {
    resultIrpf.textContent = formatarMoeda(valorIrpf);
  }
  if (resultOutrosDescontos) {
    resultOutrosDescontos.textContent = formatarMoeda(outrosDescontos);
  }
  if (resultSalarioLiquido) {
    resultSalarioLiquido.textContent = formatarMoeda(salarioLiquido);
  }
}

export function obterTipoSelecionado(): { descricao: string; id: string } {
  if (!tipoCalculoSelect) return { descricao: "INSS", id: "inss" };
  const opcao = tipoCalculoSelect.options[tipoCalculoSelect.selectedIndex];
  return {
    descricao: (opcao?.textContent ?? tipoCalculoSelect.value ?? "INSS").trim(),
    id: (opcao?.value ?? tipoCalculoSelect.value ?? "inss").trim(),
  };
}

export async function obterUsuarioLogado(): Promise<
  StrapiLogin["user"] | null
> {
  const userSalvo = localStorage.getItem("user");
  if (userSalvo) {
    try {
      const user = JSON.parse(userSalvo) as StrapiLogin["user"];
      if (user?.documentId || user?.id) return user;
    } catch {
      localStorage.removeItem("user");
    }
  }

  const token = localStorage.getItem("token");
  if (!token) return null;

  const resposta = await request<StrapiLogin["user"]>("/users/me", {
    method: "GET",
    headers: { Authorization: `Bearer ${token}` },
  });

  if (resposta.success && resposta.status === 200) {
    localStorage.setItem("user", JSON.stringify(resposta.data));
    return resposta.data;
  }

  return null;
}

export async function resolverTipoImpostoId(
  idAtual: string,
  descricao: string,
): Promise<string> {
  if (idAtual && idAtual !== "inss" && idAtual !== "irpf") {
    return idAtual;
  }

  const res = await tipoImpostoService.getAll();
  if (!res.success) return idAtual;

  const alvo = descricao
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

  const encontrado = res.data.data.find((tipo) => {
    const desc = tipo.descricao
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "");
    return desc === alvo || desc.includes(alvo) || alvo.includes(desc);
  });

  return encontrado?.documentId ?? idAtual;
}
