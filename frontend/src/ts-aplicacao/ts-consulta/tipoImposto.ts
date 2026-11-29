import { tipoCalculoSelect } from '../dom';
import * as tipoImpostoService from '../services/tipoImpostoService';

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
  if (result.success) {
    const tiposImposto = result.data.data;
    tipoCalculoSelect.replaceChildren();

    for (const tipo of tiposImposto) {
      const option = createTipoImpostoOption(tipo.descricao, tipo.documentId);
      tipoCalculoSelect.appendChild(option);
    }
  } else {
    console.error(
      `Erro ao carregar tipos de imposto: ${result.error.message}`,
    );
  }
}
