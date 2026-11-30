import { btnExportarPdf, feedbackExtrato } from '../dom';
import {
  formatarAliquota,
  formatarFaixaSalarial,
  formatarMoeda,
} from './formatacao';
import type { FaixaInssAplicada } from './impostoINSS';
import type { FaixaIrpfAplicada } from './impostoIPRF';

export type FaixaPdf = FaixaInssAplicada | FaixaIrpfAplicada;

export interface DadosExtratoPdf {
  tipoSelecionado: string;
  salarioBruto: number;
  valorInss: number;
  valorIrpf: number;
  outrosDescontos: number;
  salarioLiquido: number;
  faixas: FaixaPdf[];
}

function escaparHtml(texto: string): string {
  return texto
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function mostrarFeedbackPadrao(
  mensagem: string,
  tipo?: 'sucesso' | 'erro',
): void {
  if (!feedbackExtrato) return;
  feedbackExtrato.textContent = mensagem;
  feedbackExtrato.className = tipo
    ? `feedback-extrato ${tipo}`
    : 'feedback-extrato';
}

export function exportarExtratoParaPdf(
  calculo: DadosExtratoPdf,
  mostrarFeedback: (
    mensagem: string,
    tipo?: 'sucesso' | 'erro',
  ) => void = mostrarFeedbackPadrao,
): void {
  const dataAtual = new Date().toLocaleString('pt-BR');
  const linhasFaixas = calculo.faixas
    .map(
      (f) => `
        <tr>
          <td>${escaparHtml(f.imposto)}</td>
          <td>${escaparHtml(formatarFaixaSalarial(f.faixaInicio, f.faixaFim))}</td>
          <td>${escaparHtml(formatarAliquota(f.aliquota))}</td>
          <td>${escaparHtml(formatarMoeda(f.parcelaDeduzir))}</td>
          <td>${escaparHtml(formatarMoeda(f.valorAplicado))}</td>
        </tr>`,
    )
    .join('');

  const html = `<!doctype html>
<html lang="pt-BR">
  <head>
    <meta charset="UTF-8" />
    <title>Extrato de Cálculo — Tributo Fácil</title>
    <style>
      body { font-family: Arial, sans-serif; color: #1f2937; padding: 32px; }
      h1 { margin: 0 0 4px; color: #1d4ed8; font-size: 22px; }
      .meta { margin: 0 0 24px; color: #6b7280; font-size: 13px; }
      .resumo { display: grid; grid-template-columns: repeat(2, 1fr); gap: 12px; margin-bottom: 24px; }
      .item { border: 1px solid #e5e7eb; border-radius: 6px; padding: 12px; }
      .item span { display: block; font-size: 12px; color: #6b7280; }
      .item strong { font-size: 16px; }
      h2 { font-size: 16px; margin: 0 0 10px; }
      table { width: 100%; border-collapse: collapse; font-size: 13px; }
      th, td { border: 1px solid #e5e7eb; padding: 8px 10px; text-align: left; }
      th { background: #f3f4f6; }
    </style>
  </head>
  <body>
    <h1>Tributo Fácil — Extrato de Cálculo</h1>
    <p class="meta">Tipo: ${escaparHtml(calculo.tipoSelecionado)} • Gerado em ${escaparHtml(dataAtual)}</p>
    <div class="resumo">
      <div class="item"><span>Salário Bruto</span><strong>${formatarMoeda(calculo.salarioBruto)}</strong></div>
      <div class="item"><span>Desconto INSS</span><strong>${formatarMoeda(calculo.valorInss)}</strong></div>
      <div class="item"><span>Desconto IRPF</span><strong>${formatarMoeda(calculo.valorIrpf)}</strong></div>
      <div class="item"><span>Outros Descontos</span><strong>${formatarMoeda(calculo.outrosDescontos)}</strong></div>
      <div class="item"><span>Salário Líquido</span><strong>${formatarMoeda(calculo.salarioLiquido)}</strong></div>
    </div>
    <h2>Faixas de Imposto Aplicadas</h2>
    <table>
      <thead>
        <tr>
          <th>Imposto</th>
          <th>Faixa Salarial</th>
          <th>Alíquota</th>
          <th>Parcela a Deduzir</th>
          <th>Valor Aplicado</th>
        </tr>
      </thead>
      <tbody>${linhasFaixas || '<tr><td colspan="5">Nenhuma faixa aplicada.</td></tr>'}</tbody>
    </table>
  </body>
</html>`;

  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  document.body.appendChild(iframe);

  const doc = iframe.contentDocument;
  const win = iframe.contentWindow;
  if (!doc || !win) {
    iframe.remove();
    mostrarFeedback('Não foi possível abrir a impressão para PDF.', 'erro');
    return;
  }

  doc.open();
  doc.write(html);
  doc.close();

  const limpar = () => iframe.remove();
  win.addEventListener('afterprint', limpar, { once: true });
  win.focus();
  win.print();
}

export function setupExportarPdf(
  obterCalculo: () => DadosExtratoPdf | null,
  mostrarFeedback: (
    mensagem: string,
    tipo?: 'sucesso' | 'erro',
  ) => void = mostrarFeedbackPadrao,
): void {
  btnExportarPdf?.addEventListener('click', () => {
    if (!localStorage.getItem('token')) {
      mostrarFeedback('Faça login para exportar em PDF.', 'erro');
      return;
    }

    const calculo = obterCalculo();
    if (!calculo) {
      mostrarFeedback('Realize um cálculo antes de exportar em PDF.', 'erro');
      return;
    }

    mostrarFeedback('');
    exportarExtratoParaPdf(calculo, mostrarFeedback);
  });
}
