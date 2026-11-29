import * as api from '../api';
import type {
  Consulta,
  ConsultaInput,
  Result,
  StrapiCollectionResponse,
  StrapiSingleResponse,
} from '../types';

export async function getAll(): Promise<
  Result<StrapiCollectionResponse<Consulta>>
> {
  return api.getAll<Consulta>('/consutas?populate=*');
}

export async function create(
  data: ConsultaInput,
): Promise<Result<StrapiSingleResponse<Consulta>>> {
  return api.create<ConsultaInput, Consulta>('/consutas?populate=*', data);
}

export async function remove(documentId: string): Promise<Result<null>> {
  return api.remove(`/consutas/${documentId}`);
}
