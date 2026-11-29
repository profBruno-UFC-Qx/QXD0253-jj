import { calcularInss, type ResultadoInss } from './impostoINSS';
import {
  calcularIrpf,
  type DadosCalculoIrpf,
  type ResultadoIrpf,
} from './impostoIPRF';

export interface DadosConsulta extends DadosCalculoIrpf {
  tipoConsulta: string;
}

export type ResultadoCalculoConsulta = ResultadoInss | ResultadoIrpf;

function normalizarTipoConsulta(tipoConsulta: string): string {
  return tipoConsulta
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

export function consulta(dados: DadosConsulta): ResultadoCalculoConsulta {
  const tipo = normalizarTipoConsulta(dados.tipoConsulta);

  if (tipo.includes('inss')) {
    return calcularInss(dados.salarioBruto);
  }

  if (tipo.includes('irpf') || tipo.includes('renda')) {
    const valorInss = dados.valorInss ?? calcularInss(dados.salarioBruto).total;

    return calcularIrpf({
      salarioBruto: dados.salarioBruto,
      valorInss,
      numeroDependentes: dados.numeroDependentes,
      deducaoPensao: dados.deducaoPensao,
    });
  }

  throw new Error(`Tipo de consulta não suportado: ${dados.tipoConsulta}`);
}
