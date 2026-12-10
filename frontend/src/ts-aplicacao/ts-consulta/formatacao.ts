export function formatarMoeda(valor: number): string {
  return valor.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  });
}

export function formatarAliquota(aliquota: number): string {
  if (aliquota === 0) return 'Isento (0%)';
  return `${(aliquota * 100).toFixed(1).replace('.', ',')}%`;
}

export function formatarFaixaSalarial(
  inicio: number,
  fim: number | null,
): string {
  if (fim === null) {
    return `Acima de ${formatarMoeda(inicio)}`;
  }
  return `${formatarMoeda(inicio)} — ${formatarMoeda(fim)}`;
}

export function criarElementoFaixaSalarial(
  inicio: number,
  fim: number | null,
): HTMLDivElement {
  const container = document.createElement('div');
  container.className = 'faixa-salarial-stack';

  const linhaInicio = document.createElement('span');
  linhaInicio.className = 'faixa-salarial-inicio';
  linhaInicio.textContent = `De ${formatarMoeda(inicio)}`;

  const linhaFim = document.createElement('span');
  linhaFim.className = 'faixa-salarial-fim';
  linhaFim.textContent =
    fim === null ? 'Em diante' : `Até ${formatarMoeda(fim)}`;

  container.append(linhaInicio, linhaFim);
  return container;
}
