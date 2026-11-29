export interface FaixaIrpf {
  inicio: number;
  fim: number | null;
  aliquota: number;
  parcelaDeduzir: number;
}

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
  usarDescontoSimplificado?: boolean;
  aplicarReducao2026?: boolean;
}

export interface ResultadoIrpf {
  salarioBruto: number;
  deducaoLegal: number;
  deducaoAplicada: number;
  usouDescontoSimplificado: boolean;
  baseCalculo: number;
  aliquotaNominal: number;
  parcelaDeduzir: number;
  irrfTabela: number;
  reducao2026: number;
  aliquotaEfetiva: number;
  total: number;
  faixaAplicada: FaixaIrpfAplicada | null;
}

export const DEDUCAO_POR_DEPENDENTE = 189.59;
export const DESCONTO_SIMPLIFICADO_IRPF = 607.2;

export const LIMITE_ISENCAO_2026 = 5000.0;
export const LIMITE_REDUCAO_2026 = 7350.0;
export const REDUCAO_MAXIMA_2026 = 312.89;

// Etapa A — Tabela Progressiva Mensal 2026 (Receita Federal — Lei 15.270/2025)
export const FAIXAS_IRPF: FaixaIrpf[] = [
  { inicio: 0, fim: 2428.8, aliquota: 0, parcelaDeduzir: 0 },
  { inicio: 2428.81, fim: 2826.65, aliquota: 0.075, parcelaDeduzir: 182.16 },
  { inicio: 2826.66, fim: 3751.05, aliquota: 0.15, parcelaDeduzir: 394.16 },
  { inicio: 3751.06, fim: 4664.68, aliquota: 0.225, parcelaDeduzir: 675.49 },
  { inicio: 4664.69, fim: null, aliquota: 0.275, parcelaDeduzir: 908.73 },
];

function arredondar(valor: number): number {
  return Math.round((valor + Number.EPSILON) * 100) / 100;
}

function sanitizarValor(valor?: number): number {
  if (typeof valor !== 'number' || Number.isNaN(valor) || valor < 0) {
    return 0;
  }
  return valor;
}

export function calcularDeducaoDependentes(numeroDependentes: number): number {
  const dependentes = Math.floor(sanitizarValor(numeroDependentes));
  return arredondar(dependentes * DEDUCAO_POR_DEPENDENTE);
}

/**
 * Calcula a Base de Cálculo do IRRF mensal:
 * Base = Salário Bruto - max(INSS + Dependentes * 189,59 + Pensão, 607,20)
 * (Obs.: plano de saúde/despesas médicas entram apenas no ajuste anual.)
 */
export function calcularBaseCalculoIrpf(dados: DadosCalculoIrpf): {
  baseCalculo: number;
  deducaoLegal: number;
  deducaoAplicada: number;
  usouDescontoSimplificado: boolean;
} {
  const salarioBruto = sanitizarValor(dados.salarioBruto);
  const valorInss = sanitizarValor(dados.valorInss);
  const deducaoDependentes = calcularDeducaoDependentes(
    dados.numeroDependentes ?? 0,
  );
  const deducaoPensao = sanitizarValor(dados.deducaoPensao);
  const usarSimplificado = dados.usarDescontoSimplificado ?? true;

  const deducaoLegal = arredondar(
    valorInss + deducaoDependentes + deducaoPensao,
  );
  const usouDescontoSimplificado =
    usarSimplificado && DESCONTO_SIMPLIFICADO_IRPF > deducaoLegal;
  const deducaoAplicada = usouDescontoSimplificado
    ? DESCONTO_SIMPLIFICADO_IRPF
    : deducaoLegal;
  const baseCalculo = arredondar(Math.max(0, salarioBruto - deducaoAplicada));

  return {
    baseCalculo,
    deducaoLegal,
    deducaoAplicada,
    usouDescontoSimplificado,
  };
}

export function encontrarFaixaIrpf(
  baseCalculo: number,
  faixas: FaixaIrpf[] = FAIXAS_IRPF,
): FaixaIrpf {
  const base = sanitizarValor(baseCalculo);
  return (
    faixas.find((faixa) => faixa.fim === null || base <= faixa.fim) ??
    faixas[faixas.length - 1]
  );
}

/**
 * Etapa B — Redução do IRRF vigente em 2026 (Lei 15.270/2025):
 * - Até R$ 5.000,00: isenção (redução até zerar o imposto da Etapa A, limite R$ 312,89).
 * - De R$ 5.000,01 até R$ 7.350,00: redução gradual = 978,62 - (0,133145 * Salário Bruto).
 * - Acima de R$ 7.350,00: sem redução adicional.
 */
export function calcularReducaoIrpf2026(
  salarioBruto: number,
  irrfTabela: number,
): number {
  const salario = sanitizarValor(salarioBruto);
  const imposto = sanitizarValor(irrfTabela);

  if (imposto === 0 || salario > LIMITE_REDUCAO_2026) {
    return 0;
  }

  if (salario <= LIMITE_ISENCAO_2026) {
    return arredondar(Math.min(imposto, REDUCAO_MAXIMA_2026));
  }

  const reducaoGradual = Math.max(0, 978.62 - 0.133145 * salario);
  return arredondar(Math.min(imposto, reducaoGradual));
}

export function calcularIrpf(
  dados: DadosCalculoIrpf,
  faixas: FaixaIrpf[] = FAIXAS_IRPF,
): ResultadoIrpf {
  const salarioBruto = sanitizarValor(dados.salarioBruto);

  if (salarioBruto === 0 || faixas.length === 0) {
    return {
      salarioBruto: 0,
      deducaoLegal: 0,
      deducaoAplicada: 0,
      usouDescontoSimplificado: false,
      baseCalculo: 0,
      aliquotaNominal: 0,
      parcelaDeduzir: 0,
      irrfTabela: 0,
      reducao2026: 0,
      aliquotaEfetiva: 0,
      total: 0,
      faixaAplicada: null,
    };
  }

  const {
    baseCalculo,
    deducaoLegal,
    deducaoAplicada,
    usouDescontoSimplificado,
  } = calcularBaseCalculoIrpf(dados);

  const faixa = encontrarFaixaIrpf(baseCalculo, faixas);

  const irrfTabela = arredondar(
    Math.max(0, baseCalculo * faixa.aliquota - faixa.parcelaDeduzir),
  );

 
  const aplicarReducao = dados.aplicarReducao2026 ?? true;
  const reducao2026 = aplicarReducao
    ? calcularReducaoIrpf2026(salarioBruto, irrfTabela)
    : 0;

  const total = arredondar(Math.max(0, irrfTabela - reducao2026));
  const aliquotaEfetiva = salarioBruto > 0 ? total / salarioBruto : 0;

  return {
    salarioBruto,
    deducaoLegal,
    deducaoAplicada,
    usouDescontoSimplificado,
    baseCalculo,
    aliquotaNominal: faixa.aliquota,
    parcelaDeduzir: faixa.parcelaDeduzir,
    irrfTabela,
    reducao2026,
    aliquotaEfetiva,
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
