import {
  calcularIrpf,
  type DadosCalculoIrpf,
  type ResultadoIrpf,
} from './alicotaIPRF';

export interface DadosConsulta extends DadosCalculoIrpf {
  tipoConsulta: string;
}

export type ResultadoCalculoConsulta = ResultadoIrpf;

function normalizarTipoConsulta(tipoConsulta: string): string {
  return tipoConsulta
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

export function consulta(dados: DadosConsulta): ResultadoCalculoConsulta {
  const tipo = normalizarTipoConsulta(dados.tipoConsulta);

  switch (tipo) {
    case 'irpf':
    case 'imposto de renda':
    case 'imposto de renda (irpf)':
      return calcularIrpf({
        salarioBruto: dados.salarioBruto,
        valorInss: dados.valorInss,
        numeroDependentes: dados.numeroDependentes,
        deducaoPensao: dados.deducaoPensao,
        usarDescontoSimplificado: dados.usarDescontoSimplificado,
      });

    default:
      throw new Error(`Tipo de consulta não suportado: ${dados.tipoConsulta}`);
  }
}
