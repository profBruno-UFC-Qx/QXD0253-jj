import {
  feedbackHistorico,
  historicoVazio,
  tabelaHistoricoWrapper,
  tbodyHistorico,
} from '../dom';
import * as consultaService from '../services/consultaService';
import type { Consulta } from '../types';
import {
  buscarTodasFaixasImposto,
  type FaixasPorImposto,
} from './faixasImposto';
import { formatarMoeda } from './formatacao';
import { calcularInss } from './impostoINSS';
import { calcularIrpf } from './impostoIPRF';
import { exportarExtratoParaPdf, type FaixaPdf } from './pdf';

const HIDE_AFTER_MS = 5000;
let hideTimer: ReturnType<typeof setTimeout> | undefined;

function showFeedback(message: string, type: 'error' | 'success'): void {
  const feedbackEl = feedbackHistorico;
  if (!feedbackEl) return;

  feedbackEl.textContent = message;
  feedbackEl.hidden = false;
  feedbackEl.classList.remove('error', 'success');
  feedbackEl.classList.add(type);

  clearTimeout(hideTimer);
  hideTimer = setTimeout(() => {
    feedbackEl.hidden = true;
  }, HIDE_AFTER_MS);
}

function showError(message: string): void {
  showFeedback(message, 'error');
}

function showSuccess(message: string): void {
  showFeedback(message, 'success');
}

function formatarData(isoDate?: string): string {
  if (!isoDate) return '-';
  const data = new Date(isoDate);
  if (Number.isNaN(data.getTime())) return '-';
  return data.toLocaleDateString('pt-BR');
}

function arredondar(valor: number): number {
  return Math.round((valor + Number.EPSILON) * 100) / 100;
}

async function extrairValoresImpostos(
  item: Consulta,
  faixasImposto?: FaixasPorImposto,
): Promise<{
  tipoSelecionado: string;
  valorInss: number;
  valorIrpf: number;
  faixas: FaixaPdf[];
}> {
  const salarioBruto = Number(item.salarioBruto ?? 0);
  const salarioLiquido = Number(item.resultado_consulta ?? 0);
  const outrasDeducoes = Number(item.outrasDeducoes ?? 0);
  const valorImposto = Number(item.valorImposto ?? 0);
  const numeroDependentes = Number(item.valorDependentes ?? 0);

  const tipoSelecionado = item.tipos_imposto?.descricao ?? 'Consulta';
  const tipoNormalizado = tipoSelecionado
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  const faixas: FaixaPdf[] = [];

  if (tipoNormalizado.includes('inss')) {
    if (faixasImposto && faixasImposto.inss.length > 0) {
      const resInss = await calcularInss(salarioBruto, faixasImposto.inss);
      if (resInss.faixaAplicada) faixas.push(resInss.faixaAplicada);
    }
    return {
      tipoSelecionado,
      valorInss: valorImposto,
      valorIrpf: 0,
      faixas,
    };
  }

  if (tipoNormalizado.includes('irpf') || tipoNormalizado.includes('renda')) {
    const valorInss = arredondar(
      Math.max(0, salarioBruto - salarioLiquido - outrasDeducoes - valorImposto),
    );
    if (faixasImposto && faixasImposto.irpf.length > 0) {
      const resIrpf = await calcularIrpf(
        {
          salarioBruto,
          valorInss,
          numeroDependentes,
        },
        faixasImposto.irpf,
      );
      if (resIrpf.faixaAplicada) faixas.push(resIrpf.faixaAplicada);
    }
    return {
      tipoSelecionado,
      valorInss,
      valorIrpf: valorImposto,
      faixas,
    };
  }

  return {
    tipoSelecionado,
    valorInss: 0,
    valorIrpf: valorImposto,
    faixas,
  };
}

function atualizarEstadoVazio(): void {
  const temItens = Boolean(tbodyHistorico && tbodyHistorico.children.length > 0);
  if (historicoVazio) {
    historicoVazio.hidden = temItens;
  }
  if (tabelaHistoricoWrapper) {
    tabelaHistoricoWrapper.hidden = !temItens;
  }
}

export async function createConsultaRow(
  item: Consulta,
  faixasImposto?: FaixasPorImposto,
): Promise<HTMLTableRowElement> {
  const tr = document.createElement('tr');
  tr.id = item.documentId;

  const salarioBruto = Number(item.salarioBruto ?? 0);
  const outrasDeducoes = Number(item.outrasDeducoes ?? 0);
  const salarioLiquido = Number(item.resultado_consulta ?? 0);
  const { tipoSelecionado, valorInss, valorIrpf, faixas } =
    await extrairValoresImpostos(item, faixasImposto);

  const tdData = document.createElement('td');
  tdData.textContent = formatarData(item.createdAt);

  const tdBruto = document.createElement('td');
  tdBruto.textContent = formatarMoeda(salarioBruto);

  const tdInss = document.createElement('td');
  tdInss.textContent = formatarMoeda(valorInss);

  const tdIrpf = document.createElement('td');
  tdIrpf.textContent = formatarMoeda(valorIrpf);

  const tdOutros = document.createElement('td');
  tdOutros.textContent = formatarMoeda(outrasDeducoes);

  const tdLiquido = document.createElement('td');
  tdLiquido.textContent = formatarMoeda(salarioLiquido);

  const tdAcoes = document.createElement('td');
  tdAcoes.className = 'celula-acoes';

  const btnPdf = document.createElement('button');
  btnPdf.type = 'button';
  btnPdf.className = 'btn-secondary btn-pdf';
  btnPdf.title = 'Exportar em PDF';
  btnPdf.textContent = 'PDF';
  btnPdf.addEventListener('click', () => {
    exportarExtratoParaPdf(
      {
        tipoSelecionado,
        salarioBruto,
        valorInss,
        valorIrpf,
        outrosDescontos: outrasDeducoes,
        salarioLiquido,
        faixas,
      },
      (msg, tipo) => {
        if (!msg) return;
        showFeedback(msg, tipo === 'erro' ? 'error' : 'success');
      },
    );
  });

  const btnExcluir = document.createElement('button');
  btnExcluir.type = 'button';
  btnExcluir.className = 'btn-excluir';
  btnExcluir.setAttribute('aria-label', 'Apagar simulação do histórico');
  btnExcluir.title = 'Apagar do histórico';

  const iconeLixeira = document.createElement('img');
  iconeLixeira.src = '/icons/lixeira.svg';
  iconeLixeira.alt = '';
  iconeLixeira.width = 18;
  iconeLixeira.height = 18;
  iconeLixeira.className = 'icone-acao';
  btnExcluir.appendChild(iconeLixeira);

  btnExcluir.addEventListener('click', async () => {
    btnExcluir.disabled = true;
    const result = await consultaService.remove(item.documentId);
    if (result.success) {
      tr.remove();
      atualizarEstadoVazio();
      showSuccess('Consulta removida do histórico.');
    } else {
      btnExcluir.disabled = false;
      showError(`Erro ao apagar consulta: ${result.error.message}`);
    }
  });

  tdAcoes.append(btnPdf, btnExcluir);
  tr.append(tdData, tdBruto, tdInss, tdIrpf, tdOutros, tdLiquido, tdAcoes);

  return tr;
}

export async function loadConsultas(): Promise<void> {
  if (!tbodyHistorico) return;

  const [result, faixasImposto] = await Promise.all([
    consultaService.getAll(),
    buscarTodasFaixasImposto().catch(() => undefined),
  ]);

  if (result.success) {
    const consultas = result.data.data;
    tbodyHistorico.replaceChildren();

    for (const item of consultas) {
      const newRow = await createConsultaRow(item, faixasImposto);
      tbodyHistorico.appendChild(newRow);
    }

    atualizarEstadoVazio();
  } else {
    atualizarEstadoVazio();
    showError(`Erro ao carregar consultas: ${result.error.message}`);
  }
}

export function setupHistorico(): void {
  if (localStorage.getItem('token')) {
    void loadConsultas();
  } else {
    window.location.replace('/login.html');
  }
}
