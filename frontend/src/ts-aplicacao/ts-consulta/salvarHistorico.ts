import { btnSalvarExtrato, feedbackExtrato } from '../dom';
import * as consultaService from '../services/consultaService';
import {
  obterUsuarioLogado,
  resolverTipoImpostoId,
} from './atributosConsultas';

export interface DadosHistoricoConsulta {
  tipoSelecionado: string;
  tipoImpostoId: string;
  salarioBruto: number;
  numeroDependentes: number;
  valorImposto: number;
  outrosDescontos: number;
  salarioLiquido: number;
}

type MostrarFeedbackFn = (mensagem: string, tipo?: 'sucesso' | 'erro') => void;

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

export async function salvarCalculoNoHistorico(
  calculo: DadosHistoricoConsulta,
  mostrarFeedback: MostrarFeedbackFn = mostrarFeedbackPadrao,
): Promise<boolean> {
  mostrarFeedback('Salvando no histórico...');

  const usuario = await obterUsuarioLogado();
  if (!usuario) {
    mostrarFeedback(
      'Sessão inválida. Faça login novamente para salvar no histórico.',
      'erro',
    );
    return false;
  }

  const tiposImpostoId = await resolverTipoImpostoId(
    calculo.tipoImpostoId,
    calculo.tipoSelecionado,
  );

  const resultado = await consultaService.create({
    salarioBruto: calculo.salarioBruto,
    resultado_consulta: calculo.salarioLiquido,
    valorDependentes: calculo.numeroDependentes,
    outrasDeducoes: calculo.outrosDescontos,
    valorImposto: calculo.valorImposto,
    tipos_imposto: tiposImpostoId,
    usuario: usuario.documentId ?? usuario.id,
  });

  if (resultado.success) {
    mostrarFeedback(
      'Cálculo adicionado ao histórico com sucesso!',
      'sucesso',
    );
    return true;
  }

  mostrarFeedback(
    `Erro ao adicionar ao histórico: ${resultado.error.message}`,
    'erro',
  );
  return false;
}

export function setupSalvarHistorico(
  obterCalculo: () => DadosHistoricoConsulta | null,
  mostrarFeedback: MostrarFeedbackFn = mostrarFeedbackPadrao,
): void {
  if (!btnSalvarExtrato) return;

  const botaoSalvar = btnSalvarExtrato;
  botaoSalvar.addEventListener('click', async () => {
    if (!localStorage.getItem('token')) {
      mostrarFeedback('Faça login para adicionar ao histórico.', 'erro');
      return;
    }

    const calculo = obterCalculo();
    if (!calculo) {
      mostrarFeedback(
        'Realize um cálculo antes de adicionar ao histórico.',
        'erro',
      );
      return;
    }

    botaoSalvar.disabled = true;
    try {
      await salvarCalculoNoHistorico(calculo, mostrarFeedback);
    } finally {
      botaoSalvar.disabled = false;
    }
  });
}
