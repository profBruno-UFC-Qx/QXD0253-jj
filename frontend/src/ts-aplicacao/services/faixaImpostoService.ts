import * as api from '../api';
import type {
  FaixaImposto,
  FaixaImpostoInput,
  Result,
  StrapiCollectionResponse,
  StrapiSingleResponse,
} from '../types';

export async function getAll(): Promise<
  Result<StrapiCollectionResponse<FaixaImposto>>
> {
  return api.getAll<FaixaImposto>('/faixa-impostos?populate=tipos_imposto');
}

export async function getByTipoImposto(
  tipoDocumentId: string,
): Promise<Result<StrapiCollectionResponse<FaixaImposto>>> {
  const query = new URLSearchParams({
    populate: 'tipos_imposto',
    'filters[tipos_imposto][documentId][$eq]': tipoDocumentId,
    'sort[0]': 'faixaInicio:asc',
  });
  return api.getAll<FaixaImposto>(`/faixa-impostos?${query.toString()}`);
}

export async function create(
  data: FaixaImpostoInput,
): Promise<Result<StrapiSingleResponse<FaixaImposto>>> {
  return api.create<FaixaImpostoInput, FaixaImposto>(
    '/faixa-impostos?populate=tipos_imposto',
    data,
  );
}

export async function update(
  documentId: string,
  data: Partial<FaixaImpostoInput>,
): Promise<Result<StrapiSingleResponse<FaixaImposto>>> {
  return api.update<Partial<FaixaImpostoInput>, FaixaImposto>(
    `/faixa-impostos/${documentId}?populate=tipos_imposto`,
    data,
  );
}

export async function remove(documentId: string): Promise<Result<null>> {
  return api.remove(`/faixa-impostos/${documentId}`);
}
