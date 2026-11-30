import * as faixaImpostoService from '../services/faixaImpostoService';
import type { FaixaImposto } from '../types';

export interface FaixaTabelaImposto {
  inicio: number;
  fim: number | null;
  aliquota: number;
  parcelaDeduzir: number;
}

export interface FaixasPorImposto {
  inss: FaixaTabelaImposto[];
  irpf: FaixaTabelaImposto[];
}

function normalizarTexto(texto: string): string {
  return texto
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function normalizarAliquota(valor: number): number {
  const num = Number(valor);
  if (!Number.isFinite(num) || num <= 0) return 0;
  // Permite cadastrar no Strapi tanto 0.075 quanto 7.5 (percentual)
  return num >= 1 ? num / 100 : num;
}

function converterFaixa(faixa: FaixaImposto): FaixaTabelaImposto {
  return {
    inicio: Number(faixa.faixaInicio),
    fim: faixa.faixaFim === null ? null : Number(faixa.faixaFim),
    aliquota: normalizarAliquota(faixa.aliquota),
    parcelaDeduzir: Number(faixa.parcelaDeduzir ?? 0),
  };
}

export async function buscarTodasFaixasImposto(): Promise<FaixasPorImposto> {
  const result = await faixaImpostoService.getAll();
  if (!result.success) {
    throw new Error(
      `Erro ao carregar faixas de imposto do Strapi: ${result.error.message}`,
    );
  }

  const ativas = result.data.data
    .filter((faixa) => faixa.ativo !== false)
    .sort((a, b) => Number(a.faixaInicio) - Number(b.faixaInicio));

  const inss: FaixaTabelaImposto[] = [];
  const irpf: FaixaTabelaImposto[] = [];

  for (const faixa of ativas) {
    const desc = normalizarTexto(faixa.tipos_imposto?.descricao ?? '');
    const convertida = converterFaixa(faixa);

    if (desc.includes('inss')) {
      inss.push(convertida);
    } else if (desc.includes('irpf') || desc.includes('renda')) {
      irpf.push(convertida);
    }
  }

  return { inss, irpf };
}

export async function buscarFaixasImposto(
  tipo: 'inss' | 'irpf',
): Promise<FaixaTabelaImposto[]> {
  const faixas = await buscarTodasFaixasImposto();
  return faixas[tipo];
}
