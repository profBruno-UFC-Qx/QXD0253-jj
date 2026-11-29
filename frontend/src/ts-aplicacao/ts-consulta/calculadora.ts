import {
  deducaoPensaoInput,
  deducaoSaudeInput,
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
import type { FaixaInssAplicada, ResultadoInss } from './impostoINSS';
import type { FaixaIrpfAplicada, ResultadoIrpf } from './impostoIPRF';
import { consulta } from './consulta';

type FaixaTabela = FaixaInssAplicada | FaixaIrpfAplicada;

function formatarMoeda(valor: number): string {
  return valor.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  });
}

function formatarAliquota(aliquota: number): string {
  if (aliquota === 0) return 'Isento (0%)';
  return `${(aliquota * 100).toFixed(1).replace('.', ',')}%`;
}

function formatarFaixaSalarial(inicio: number, fim: number | null): string {
  if (fim === null) {
    return `Acima de ${formatarMoeda(inicio)}`;
  }
  return `${formatarMoeda(inicio)} — ${formatarMoeda(fim)}`;
}

function lerNumero(input: HTMLInputElement | null): number {
  if (!input || input.value.trim() === '') return 0;
  const valor = Number(input.value);
  return Number.isNaN(valor) || valor < 0 ? 0 : valor;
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

function obterTipoSelecionado(): string {
  if (!tipoCalculoSelect) return 'INSS';
  const opcao = tipoCalculoSelect.options[tipoCalculoSelect.selectedIndex];
  return (opcao?.textContent ?? tipoCalculoSelect.value ?? 'INSS').trim();
}

export function setupCalculadora(): void {
  const form = formCalculadora;
  if (!form) return;

  form.addEventListener('submit', (e) => {
    e.preventDefault();

    const tipoSelecionado = obterTipoSelecionado();
    const tipoNormalizado = tipoSelecionado
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');

    const salarioBruto = lerNumero(salarioBrutoInput);
    const numeroDependentes = Math.floor(lerNumero(numeroDependentesInput));
    const deducaoPensao = lerNumero(deducaoPensaoInput);
    const deducaoSaude = lerNumero(deducaoSaudeInput);
    const outrasDeducoes = lerNumero(outrasDeducoesInput);
    const outrosDescontos = deducaoPensao + deducaoSaude + outrasDeducoes;

    let valorInss = 0;
    let valorIrpf = 0;
    const faixas: FaixaTabela[] = [];

    if (tipoNormalizado.includes('inss')) {
      const resInss = consulta({
        tipoConsulta: tipoSelecionado,
        salarioBruto,
      }) as ResultadoInss;

      valorInss = resInss.total;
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
      if (resInss.faixaAplicada) faixas.push(resInss.faixaAplicada);
      if (resIrpf.faixaAplicada) faixas.push(resIrpf.faixaAplicada);
    }

    const salarioLiquido = Math.max(
      0,
      salarioBruto - valorInss - valorIrpf - outrosDescontos,
    );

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
    atualizarResumo(0, 0, 0, 0, 0);
    renderizarTabelaFaixas([]);
  });
}
