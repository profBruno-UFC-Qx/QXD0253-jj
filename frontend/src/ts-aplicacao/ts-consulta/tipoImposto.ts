import { tipoCalculoSelect } from '../dom';
import * as tipoImpostoService from '../services/tipoImpostoService';

const TIPOS_FALLBACK = [
  { descricao: 'INSS', documentId: 'inss' },
  { descricao: 'IRPF', documentId: 'irpf' },
];

function createTipoImpostoOption(
  descricao: string,
  id: string,
): HTMLOptionElement {
  const newOption = document.createElement('option');
  newOption.textContent = descricao;
  newOption.value = id;
  return newOption;
}

export async function loadTiposImposto(): Promise<void> {
  if (!tipoCalculoSelect) return;

  const result = await tipoImpostoService.getAll();
  const tiposImposto =
    result.success && result.data.data.length > 0
      ? result.data.data
      : TIPOS_FALLBACK;

  if (!result.success) {
    console.error(
      `Erro ao carregar tipos de imposto do Strapi (usando fallback local): ${result.error.message}`,
    );
  }

  tipoCalculoSelect.replaceChildren();

  for (const tipo of tiposImposto) {
    const option = createTipoImpostoOption(tipo.descricao, tipo.documentId);
    tipoCalculoSelect.appendChild(option);
  }
}
