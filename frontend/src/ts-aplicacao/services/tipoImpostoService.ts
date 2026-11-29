import * as api from '../api';
import type {
  Result,
  StrapiCollectionResponse,
  TipoImposto,
} from '../types';

export async function getAll(): Promise<
  Result<StrapiCollectionResponse<TipoImposto>>
> {
  return api.getAll<TipoImposto>('/tipos-impostos');
}
