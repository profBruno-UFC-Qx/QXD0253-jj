import {
  buscarTodasFaixasImposto,
  type FaixasPorImposto,
} from './faixasImposto';
import { calcularInss, type ResultadoInss } from './impostoINSS';
import {
  calcularIrpf,
  type DadosCalculoIrpf,
  type ResultadoIrpf,
} from './impostoIPRF';

export interface DadosConsulta extends DadosCalculoIrpf {
  tipoConsulta: string;
  faixas?: FaixasPorImposto;
}

export type ResultadoCalculoConsulta = ResultadoInss | ResultadoIrpf;

function normalizarTipoConsulta(tipoConsulta: string): string {
  return tipoConsulta
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

export async function consulta(
  dados: DadosConsulta,
): Promise<ResultadoCalculoConsulta> {
  const tipo = normalizarTipoConsulta(dados.tipoConsulta);
  const faixas = dados.faixas ?? (await buscarTodasFaixasImposto());

  if (tipo.includes('inss')) {
    return calcularInss(dados.salarioBruto, faixas.inss);
  }

  if (tipo.includes('irpf') || tipo.includes('renda')) {
    const valorInss =
      dados.valorInss ??
      (await calcularInss(dados.salarioBruto, faixas.inss)).total;

    return calcularIrpf(
      {
        salarioBruto: dados.salarioBruto,
        valorInss,
        numeroDependentes: dados.numeroDependentes,
        deducaoPensao: dados.deducaoPensao,
      },
      faixas.irpf,
    );
  }

  throw new Error(`Tipo de consulta não suportado: ${dados.tipoConsulta}`);
}
