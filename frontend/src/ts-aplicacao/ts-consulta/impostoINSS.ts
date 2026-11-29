export interface FaixaInss {
  inicio: number;
  fim: number;
  aliquota: number;
  parcelaDeduzir: number;
}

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

export const TETO_INSS_2026 = 8475.55;

// Tabela Progressiva Mensal INSS 2026 (CLT)
export const FAIXAS_INSS: FaixaInss[] = [
  { inicio: 0, fim: 1621.0, aliquota: 0.075, parcelaDeduzir: 0 },
  { inicio: 1621.01, fim: 2902.84, aliquota: 0.09, parcelaDeduzir: 24.32 },
  { inicio: 2902.85, fim: 4354.27, aliquota: 0.12, parcelaDeduzir: 111.4 },
  { inicio: 4354.28, fim: 8475.55, aliquota: 0.14, parcelaDeduzir: 198.49 },
];

export function calcularInss(
  salarioBruto: number,
  faixas: FaixaInss[] = FAIXAS_INSS,
): ResultadoInss {
  const salario =
    Number.isFinite(salarioBruto) && salarioBruto > 0 ? salarioBruto : 0;

  if (salario === 0) {
    return { salarioBruto: 0, total: 0, faixaAplicada: null };
  }

  const base = Math.min(salario, TETO_INSS_2026);
  const faixa = faixas.find((f) => base <= f.fim) ?? faixas[faixas.length - 1];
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
