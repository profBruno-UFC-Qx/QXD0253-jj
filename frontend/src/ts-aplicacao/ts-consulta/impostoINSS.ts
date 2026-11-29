import {
  buscarFaixasImposto,
  type FaixaTabelaImposto,
} from './faixasImposto';

export type FaixaInss = FaixaTabelaImposto;

export interface FaixaInssAplicada {
  imposto: 'INSS';
  faixaInicio: number;
  faixaFim: number | null;
  aliquota: number;
  parcelaDeduzir: number;
  valorAplicado: number;
}

export interface ResultadoInss {
  salarioBruto: number;
  total: number;
  faixaAplicada: FaixaInssAplicada | null;
}

export async function calcularInss(
  salarioBruto: number,
  faixas?: FaixaInss[],
): Promise<ResultadoInss> {
  const salario =
    Number.isFinite(salarioBruto) && salarioBruto > 0 ? salarioBruto : 0;

  if (salario === 0) {
    return { salarioBruto: 0, total: 0, faixaAplicada: null };
  }

  const faixasAtivas = faixas ?? (await buscarFaixasImposto('inss'));
  if (faixasAtivas.length === 0) {
    throw new Error(
      'Nenhuma faixa ativa de INSS cadastrada na tabela FaixaImposto.',
    );
  }

  const ultimaFaixa = faixasAtivas[faixasAtivas.length - 1];
  const base =
    ultimaFaixa.fim !== null ? Math.min(salario, ultimaFaixa.fim) : salario;
  const faixa =
    faixasAtivas.find((f) => f.fim === null || base <= f.fim) ?? ultimaFaixa;
  const bruto = Math.max(0, base * faixa.aliquota - faixa.parcelaDeduzir);
  const total = Math.round((bruto + Number.EPSILON) * 100) / 100;

  return {
    salarioBruto: salario,
    total,
    faixaAplicada: {
      imposto: 'INSS',
      faixaInicio: faixa.inicio,
      faixaFim: faixa.fim,
      aliquota: faixa.aliquota,
      parcelaDeduzir: faixa.parcelaDeduzir,
      valorAplicado: total,
    },
  };
}
