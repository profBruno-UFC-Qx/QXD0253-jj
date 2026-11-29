import {
  deducaoPensaoInput,
  deducaoSaudeInput,
  formCalculadora,
  numeroDependentesInput,
  outrasDeducoesInput,
  salarioBrutoInput,
} from '../dom';
import type { ResultadoInss } from './impostoINSS';
import type { ResultadoIrpf } from './impostoIPRF';
import {
  atualizarAcoesUsuarioLogado,
  atualizarResumo,
  lerNumero,
  mostrarFeedback,
  obterTipoSelecionado,
  renderizarTabelaFaixas,
  type FaixaTabela,
} from './atributosConsultas';
import { consulta } from './consulta';
import { buscarTodasFaixasImposto } from './faixasImposto';
import { setupExportarPdf, type DadosExtratoPdf } from './pdf';
import {
  setupSalvarHistorico,
  type DadosHistoricoConsulta,
} from './salvarHistorico';

interface UltimoCalculo extends DadosExtratoPdf, DadosHistoricoConsulta {}

function arredondar(valor: number): number {
  return Math.round((valor + Number.EPSILON) * 100) / 100;
}

export function setupCalculadora(): void {
  const form = formCalculadora;
  if (!form) return;

  let ultimoCalculo: UltimoCalculo | null = null;

  atualizarAcoesUsuarioLogado(Boolean(localStorage.getItem('token')));

  form.addEventListener('submit', async (e) => {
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

    const submitButton = form.querySelector<HTMLButtonElement>(
      'button[type="submit"]',
    );
    if (submitButton) submitButton.disabled = true;

    try {
      const faixasImposto = await buscarTodasFaixasImposto();

      let valorInss = 0;
      let valorIrpf = 0;
      let valorImposto = 0;
      const faixas: FaixaTabela[] = [];

      if (tipoNormalizado.includes('inss')) {
        const resInss = (await consulta({
          tipoConsulta: tipoSelecionado,
          salarioBruto,
          faixas: faixasImposto,
        })) as ResultadoInss;

        valorInss = resInss.total;
        valorImposto = resInss.total;
        if (resInss.faixaAplicada) {
          faixas.push(resInss.faixaAplicada);
        }
      } else if (
        tipoNormalizado.includes('irpf') ||
        tipoNormalizado.includes('renda')
      ) {
        const resInss = (await consulta({
          tipoConsulta: 'INSS',
          salarioBruto,
          faixas: faixasImposto,
        })) as ResultadoInss;

        const resIrpf = (await consulta({
          tipoConsulta: tipoSelecionado,
          salarioBruto,
          valorInss: resInss.total,
          numeroDependentes,
          deducaoPensao,
          faixas: faixasImposto,
        })) as ResultadoIrpf;

        valorInss = resInss.total;
        valorIrpf = resIrpf.total;
        valorImposto = resIrpf.total;
        if (resIrpf.faixaAplicada) {
          faixas.push(resIrpf.faixaAplicada);
        }
      } else {
        const resInss = (await consulta({
          tipoConsulta: 'INSS',
          salarioBruto,
          faixas: faixasImposto,
        })) as ResultadoInss;

        const resIrpf = (await consulta({
          tipoConsulta: 'IRPF',
          salarioBruto,
          valorInss: resInss.total,
          numeroDependentes,
          deducaoPensao,
          faixas: faixasImposto,
        })) as ResultadoIrpf;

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
    } catch (error) {
      const mensagem =
        error instanceof Error
          ? error.message
          : 'Erro ao calcular imposto com a tabela FaixaImposto.';
      mostrarFeedback(mensagem, 'erro');
    } finally {
      if (submitButton) submitButton.disabled = false;
    }
  });

  form.addEventListener('reset', () => {
    ultimoCalculo = null;
    mostrarFeedback('');
    atualizarResumo(0, 0, 0, 0, 0);
    renderizarTabelaFaixas([]);
  });

  setupSalvarHistorico(() => ultimoCalculo, mostrarFeedback);
  setupExportarPdf(() => ultimoCalculo, mostrarFeedback);
}
