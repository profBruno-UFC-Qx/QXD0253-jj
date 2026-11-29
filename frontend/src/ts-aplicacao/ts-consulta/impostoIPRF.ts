import {
  buscarFaixasImposto,
  type FaixaTabelaImposto,
} from './faixasImposto';

export type FaixaIrpf = FaixaTabelaImposto;

export interface FaixaIrpfAplicada {
  imposto: 'IRPF';
  faixaInicio: number;
  faixaFim: number | null;
  aliquota: number;
  parcelaDeduzir: number;
  valorAplicado: number;
}

export interface DadosCalculoIrpf {
  salarioBruto: number;
  valorInss?: number;
  numeroDependentes?: number;
  deducaoPensao?: number;
}

export interface ResultadoIrpf {
  salarioBruto: number;
  baseCalculo: number;
  total: number;
  faixaAplicada: FaixaIrpfAplicada | null;
}

export const DEDUCAO_POR_DEPENDENTE = 189.59;
export const DESCONTO_SIMPLIFICADO_IRPF = 607.2;

const positivo = (v?: number) => (Number.isFinite(v) && v! > 0 ? v! : 0);
const arredondar = (v: number) => Math.round((v + Number.EPSILON) * 100) / 100;

export async function calcularIrpf(
  dados: DadosCalculoIrpf,
  faixas?: FaixaIrpf[],
): Promise<ResultadoIrpf> {
  const salario = positivo(dados.salarioBruto);
  if (salario === 0) {
    return { salarioBruto: 0, baseCalculo: 0, total: 0, faixaAplicada: null };
  }

  const faixasAtivas = faixas ?? (await buscarFaixasImposto('irpf'));
  if (faixasAtivas.length === 0) {
    throw new Error(
      'Nenhuma faixa ativa de IRPF cadastrada na tabela FaixaImposto.',
    );
  }

  const deducaoLegal =
    positivo(dados.valorInss) +
    Math.floor(positivo(dados.numeroDependentes)) * DEDUCAO_POR_DEPENDENTE +
    positivo(dados.deducaoPensao);

  const baseCalculo = arredondar(
    Math.max(0, salario - Math.max(deducaoLegal, DESCONTO_SIMPLIFICADO_IRPF)),
  );
  const faixa =
    faixasAtivas.find((f) => f.fim === null || baseCalculo <= f.fim) ??
    faixasAtivas[faixasAtivas.length - 1];

  const irrfTabela = arredondar(
    Math.max(0, baseCalculo * faixa.aliquota - faixa.parcelaDeduzir),
  );

  // Redução 2026: isento até R$ 5.000 e redução gradual até R$ 7.350
  let reducao = 0;
  if (salario <= 5000) {
    reducao = Math.min(irrfTabela, 312.89);
  } else if (salario <= 7350) {
    reducao = Math.min(irrfTabela, Math.max(0, 978.62 - 0.133145 * salario));
  }

  const total = arredondar(Math.max(0, irrfTabela - arredondar(reducao)));

  return {
    salarioBruto: salario,
    baseCalculo,
    total,
    faixaAplicada: {
      imposto: 'IRPF',
      faixaInicio: faixa.inicio,
      faixaFim: faixa.fim,
      aliquota: faixa.aliquota,
      parcelaDeduzir: faixa.parcelaDeduzir,
      valorAplicado: total,
    },
  };
}
