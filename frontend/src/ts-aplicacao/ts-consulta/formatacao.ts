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
