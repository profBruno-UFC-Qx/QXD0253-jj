import {
  acoesUsuarioLogado,
  avisoVisitante,
  btnSalvarExtrato,
  deducaoPensaoInput,
  deducaoSaudeInput,
  feedbackExtrato,
  formCalculadora,
  numeroDependentesInput,
  outrasDeducoesInput,
  resultInss,
  resultIrpf,
  resultOutrosDescontos,
  resultSalarioBruto,
  resultSalarioLiquido,
  salarioBrutoInput,
  tbodyFaixas,
  tipoCalculoSelect,
} from '../dom';
import { request } from '../api';
import * as consultaService from '../services/consultaService';
import * as tipoImpostoService from '../services/tipoImpostoService';
import type { StrapiLogin } from '../types';
import type { ResultadoInss } from './impostoINSS';
import type { ResultadoIrpf } from './impostoIPRF';
import { consulta } from './consulta';
import {
  formatarAliquota,
  formatarFaixaSalarial,
  formatarMoeda,
} from './formatacao';
import {
  setupExportarPdf,
  type DadosExtratoPdf,
  type FaixaPdf,
} from './pdf';

type FaixaTabela = FaixaPdf;

interface UltimoCalculo extends DadosExtratoPdf {
  tipoImpostoId: string;
  numeroDependentes: number;
  valorImposto: number;
}

function lerNumero(input: HTMLInputElement | null): number {
  if (!input || input.value.trim() === '') return 0;
  const valor = Number(input.value);
  return Number.isNaN(valor) || valor < 0 ? 0 : valor;
}

function arredondar(valor: number): number {
  return Math.round((valor + Number.EPSILON) * 100) / 100;
}

function mostrarFeedback(
  mensagem: string,
  tipo?: 'sucesso' | 'erro',
): void {
  if (!feedbackExtrato) return;
  feedbackExtrato.textContent = mensagem;
  feedbackExtrato.className = tipo
    ? `feedback-extrato ${tipo}`
    : 'feedback-extrato';
}

export function atualizarAcoesUsuarioLogado(logado: boolean): void {
  if (avisoVisitante) {
    avisoVisitante.hidden = logado;
  }
  if (acoesUsuarioLogado) {
    acoesUsuarioLogado.hidden = !logado;
  }
  if (!logado) {
    mostrarFeedback('');
  }
}

function renderizarTabelaFaixas(faixas: FaixaTabela[]): void {
  if (!tbodyFaixas) return;

  tbodyFaixas.replaceChildren();

  if (faixas.length === 0) {
    const tr = document.createElement('tr');
    const td = document.createElement('td');
    td.colSpan = 5;
    td.textContent =
      'Preencha com seu salário bruto e clique em calcular para ver os detalhes.';
    tr.appendChild(td);
    tbodyFaixas.appendChild(tr);
    return;
  }

  for (const faixa of faixas) {
    const tr = document.createElement('tr');

    const tdImposto = document.createElement('td');
    tdImposto.textContent = faixa.imposto;

    const tdFaixa = document.createElement('td');
    tdFaixa.textContent = formatarFaixaSalarial(
      faixa.faixaInicio,
      faixa.faixaFim,
    );

    const tdAliquota = document.createElement('td');
    tdAliquota.textContent = formatarAliquota(faixa.aliquota);

    const tdParcela = document.createElement('td');
    tdParcela.textContent = formatarMoeda(faixa.parcelaDeduzir);

    const tdValor = document.createElement('td');
    tdValor.textContent = formatarMoeda(faixa.valorAplicado);

    tr.append(tdImposto, tdFaixa, tdAliquota, tdParcela, tdValor);
    tbodyFaixas.appendChild(tr);
  }
}

function atualizarResumo(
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

function obterTipoSelecionado(): { descricao: string; id: string } {
  if (!tipoCalculoSelect) return { descricao: 'INSS', id: 'inss' };
  const opcao = tipoCalculoSelect.options[tipoCalculoSelect.selectedIndex];
  return {
    descricao: (opcao?.textContent ?? tipoCalculoSelect.value ?? 'INSS').trim(),
    id: (opcao?.value ?? tipoCalculoSelect.value ?? 'inss').trim(),
  };
}

async function obterUsuarioLogado(): Promise<StrapiLogin['user'] | null> {
  const userSalvo = localStorage.getItem('user');
  if (userSalvo) {
    try {
      const user = JSON.parse(userSalvo) as StrapiLogin['user'];
      if (user?.documentId || user?.id) return user;
    } catch {
      localStorage.removeItem('user');
    }
  }

  const token = localStorage.getItem('token');
  if (!token) return null;

  const resposta = await request<StrapiLogin['user']>('/users/me', {
    method: 'GET',
    headers: { Authorization: `Bearer ${token}` },
  });

  if (resposta.success && resposta.status === 200) {
    localStorage.setItem('user', JSON.stringify(resposta.data));
    return resposta.data;
  }

  return null;
}

async function resolverTipoImpostoId(
  idAtual: string,
  descricao: string,
): Promise<string> {
  if (idAtual && idAtual !== 'inss' && idAtual !== 'irpf') {
    return idAtual;
  }

  const res = await tipoImpostoService.getAll();
  if (!res.success) return idAtual;

  const alvo = descricao
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  const encontrado = res.data.data.find((tipo) => {
    const desc = tipo.descricao
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
    return desc === alvo || desc.includes(alvo) || alvo.includes(desc);
  });

  return encontrado?.documentId ?? idAtual;
}

export function setupCalculadora(): void {
  const form = formCalculadora;
  if (!form) return;

  let ultimoCalculo: UltimoCalculo | null = null;

  atualizarAcoesUsuarioLogado(Boolean(localStorage.getItem('token')));

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    mostrarFeedback('');

    const { descricao: tipoSelecionado, id: tipoImpostoId } =
      obterTipoSelecionado();
    const tipoNormalizado = tipoSelecionado
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');

    const salarioBruto = lerNumero(salarioBrutoInput);
    const numeroDependentes = Math.floor(lerNumero(numeroDependentesInput));
    const deducaoPensao = lerNumero(deducaoPensaoInput);
    const deducaoSaude = lerNumero(deducaoSaudeInput);
    const outrasDeducoes = lerNumero(outrasDeducoesInput);
    const outrosDescontos = arredondar(
      deducaoPensao + deducaoSaude + outrasDeducoes,
    );

    let valorInss = 0;
    let valorIrpf = 0;
    let valorImposto = 0;
    const faixas: FaixaTabela[] = [];

    if (tipoNormalizado.includes('inss')) {
      const resInss = consulta({
        tipoConsulta: tipoSelecionado,
        salarioBruto,
      }) as ResultadoInss;

      valorInss = resInss.total;
      valorImposto = resInss.total;
      if (resInss.faixaAplicada) {
        faixas.push(resInss.faixaAplicada);
      }
    } else if (
      tipoNormalizado.includes('irpf') ||
      tipoNormalizado.includes('renda')
    ) {
      const resInss = consulta({
        tipoConsulta: 'INSS',
        salarioBruto,
      }) as ResultadoInss;

      const resIrpf = consulta({
        tipoConsulta: tipoSelecionado,
        salarioBruto,
        valorInss: resInss.total,
        numeroDependentes,
        deducaoPensao,
      }) as ResultadoIrpf;

      valorInss = resInss.total;
      valorIrpf = resIrpf.total;
      valorImposto = resIrpf.total;
      if (resIrpf.faixaAplicada) {
        faixas.push(resIrpf.faixaAplicada);
      }
    } else {
      const resInss = consulta({
        tipoConsulta: 'INSS',
        salarioBruto,
      }) as ResultadoInss;

      const resIrpf = consulta({
        tipoConsulta: 'IRPF',
        salarioBruto,
        valorInss: resInss.total,
        numeroDependentes,
        deducaoPensao,
      }) as ResultadoIrpf;

      valorInss = resInss.total;
      valorIrpf = resIrpf.total;
      valorImposto = arredondar(valorInss + valorIrpf);
      if (resInss.faixaAplicada) faixas.push(resInss.faixaAplicada);
      if (resIrpf.faixaAplicada) faixas.push(resIrpf.faixaAplicada);
    }

    const salarioLiquido = arredondar(
      Math.max(0, salarioBruto - valorInss - valorIrpf - outrosDescontos),
    );

    ultimoCalculo = {
      tipoSelecionado,
      tipoImpostoId,
      salarioBruto,
      numeroDependentes,
      valorInss,
      valorIrpf,
      valorImposto,
      outrosDescontos,
      salarioLiquido,
      faixas,
    };

    atualizarResumo(
      salarioBruto,
      valorInss,
      valorIrpf,
      outrosDescontos,
      salarioLiquido,
    );
    renderizarTabelaFaixas(faixas);
  });

  form.addEventListener('reset', () => {
    ultimoCalculo = null;
    mostrarFeedback('');
    atualizarResumo(0, 0, 0, 0, 0);
    renderizarTabelaFaixas([]);
  });

  if (btnSalvarExtrato) {
    const botaoSalvar = btnSalvarExtrato;
    botaoSalvar.addEventListener('click', async () => {
      if (!localStorage.getItem('token')) {
        mostrarFeedback('Faça login para adicionar ao histórico.', 'erro');
        return;
      }

      if (!ultimoCalculo) {
        mostrarFeedback(
          'Realize um cálculo antes de adicionar ao histórico.',
          'erro',
        );
        return;
      }

      botaoSalvar.disabled = true;
      mostrarFeedback('Salvando no histórico...');

      const usuario = await obterUsuarioLogado();
      if (!usuario) {
        botaoSalvar.disabled = false;
        mostrarFeedback(
          'Sessão inválida. Faça login novamente para salvar no histórico.',
          'erro',
        );
        return;
      }

      const tiposImpostoId = await resolverTipoImpostoId(
        ultimoCalculo.tipoImpostoId,
        ultimoCalculo.tipoSelecionado,
      );

      const resultado = await consultaService.create({
        salarioBruto: ultimoCalculo.salarioBruto,
        resultado_consulta: ultimoCalculo.salarioLiquido,
        valorDependentes: ultimoCalculo.numeroDependentes,
        outrasDeducoes: ultimoCalculo.outrosDescontos,
        valorImposto: ultimoCalculo.valorImposto,
        tipos_imposto: tiposImpostoId,
        usuario: usuario.documentId ?? usuario.id,
      });

      botaoSalvar.disabled = false;

      if (resultado.success) {
        mostrarFeedback(
          'Cálculo adicionado ao histórico com sucesso!',
          'sucesso',
        );
      } else {
        mostrarFeedback(
          `Erro ao adicionar ao histórico: ${resultado.error.message}`,
          'erro',
        );
      }
    });
  }

  setupExportarPdf(() => ultimoCalculo, mostrarFeedback);
}
