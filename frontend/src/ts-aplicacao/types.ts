type ApiError = {
  status: number,
  name: string
  message: string,
  //details: 
}

export type Success<T> = {
  success: true,
  status: number,
  data: T
}

export type Failure = {
  success: false,
  error: ApiError
  
}

export type StrapiRole = {
  id: number;
  name: string;
  type: string;
};

export type StrapiLogin = {
  jwt: string;
  user: {
    id: number;
    documentId: string;
    username: string;
    email: string;
    role?: StrapiRole;
  };
}; 

export type Result<T> = Success<T> | Failure

export type StrapiCollectionResponse<T> = {
  data: T[];
  meta: Pagination;
};

export type StrapiSingleResponse<T> = {
  data: T,
  meta: Record<string, never> // objeto vazio ({} aceitaria qualquer valor não nulo)
}

export type Pagination = {
  page: number;
  pageSize: number;
  pageCount: number;
  total: number;
};

export type TipoImposto = {
  id: number;
  documentId: string;
  descricao: string;
};

// O que o Strapi DEVOLVE: tipos_imposto e usuario vêm como objetos (quando populados).
export type Consulta = {
  documentId: string;
  createdAt?: string;
  salarioBruto: number;
  resultado_consulta: number;
  valorDependentes: number;
  outrasDeducoes: number;
  valorImposto: number;
  tipos_imposto: TipoImposto | null;
  usuario?: StrapiLogin['user'] | null;
};

// O que ENVIAMOS ao Strapi para criar ou editar uma consulta:
// sem id/documentId e com relações pelo documentId/id.
export type ConsultaInput = {
  salarioBruto: number;
  resultado_consulta: number;
  valorDependentes: number;
  outrasDeducoes: number;
  valorImposto: number;
  tipos_imposto: string;
  usuario?: number | string;
};

export type FaixaImposto = {
  id: number;
  documentId: string;
  anoVigencia: number;
  dataInicio: string;
  dataFim: string | null;
  faixaInicio: number;
  faixaFim: number | null;
  aliquota: number;
  parcelaDeduzir: number;
  ativo: boolean;
  tipos_imposto: TipoImposto | null;
};

export type FaixaImpostoInput = {
  anoVigencia: number;
  dataInicio: string;
  dataFim?: string | null;
  faixaInicio: number;
  faixaFim?: number | null;
  aliquota: number;
  parcelaDeduzir: number;
  ativo: boolean;
  tipos_imposto: string;
};
