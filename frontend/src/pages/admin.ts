import '../styles/global.css';
import '../styles/components/tabela.css';
import '../styles/pages/admin.css';
import { renderNavbar } from '../components/navbar';
import { request } from '../ts-aplicacao/api';
import * as faixaImpostoService from '../ts-aplicacao/services/faixaImpostoService';
import * as tipoImpostoService from '../ts-aplicacao/services/tipoImpostoService';
import {
  criarElementoFaixaSalarial,
  formatarAliquota,
  formatarFaixaSalarial,
  formatarMoeda,
} from '../ts-aplicacao/ts-consulta/formatacao';
import type {
  FaixaImposto,
  StrapiLogin,
  TipoImposto,
} from '../ts-aplicacao/types';

type UsuarioAdmin = StrapiLogin['user'];

let faixaEmEdicao: FaixaImposto | null = null;

function redirecionarParaLogin(limparSessao = false): void {
  if (limparSessao) {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
  }
  window.location.replace('/login.html');
}

function normalizarAliquota(valor: number): number {
  const num = Number(valor);
  if (!Number.isFinite(num) || num <= 0) return 0;
  return num >= 1 ? num / 100 : num;
}

function mostrarFeedbackAdmin(
  mensagem: string,
  tipo?: 'success' | 'error',
): void {
  const el = document.getElementById('feedback-admin');
  if (!el) return;

  if (!mensagem) {
    el.textContent = '';
    el.className = 'feedback-admin hidden';
    return;
  }

  el.textContent = mensagem;
  el.className = `feedback-admin ${tipo ?? 'success'}`;
}

function mostrarFeedbackLista(
  mensagem: string,
  tipo?: 'success' | 'error',
): void {
  const el = document.getElementById('feedback-lista-faixas');
  if (!el) return;

  if (!mensagem) {
    el.textContent = '';
    el.className = 'feedback-admin hidden';
    return;
  }

  el.textContent = mensagem;
  el.className = `feedback-admin ${tipo ?? 'success'}`;
}

function obterCamposFormulario() {
  return {
    form: document.getElementById('form-faixa-imposto') as HTMLFormElement | null,
    titulo: document.getElementById('titulo-editor-faixa'),
    secaoEditor: document.getElementById('editor-faixa'),
    tipoImposto: document.getElementById('tipo-imposto') as HTMLSelectElement | null,
    anoVigencia: document.getElementById('ano-vigencia') as HTMLInputElement | null,
    dataInicio: document.getElementById('data-inicio') as HTMLInputElement | null,
    dataFim: document.getElementById('data-fim') as HTMLInputElement | null,
    faixaInicio: document.getElementById('faixa-salarial-inicio') as HTMLInputElement | null,
    faixaFim: document.getElementById('faixa-salarial-fim') as HTMLInputElement | null,
    aliquota: document.getElementById('aliquota') as HTMLInputElement | null,
    parcelaDeduzir: document.getElementById('parcela-deduzir') as HTMLInputElement | null,
    ativa: document.getElementById('faixa-ativa') as HTMLInputElement | null,
    btnSalvar: document.getElementById('btn-salvar-faixa') as HTMLButtonElement | null,
  };
}

function definirCamposSomenteAliquota(somenteAliquota: boolean): void {
  const campos = obterCamposFormulario();
  const bloqueaveis = [
    campos.tipoImposto,
    campos.anoVigencia,
    campos.dataInicio,
    campos.dataFim,
    campos.faixaInicio,
    campos.faixaFim,
    campos.parcelaDeduzir,
    campos.ativa,
  ];

  for (const campo of bloqueaveis) {
    if (campo) campo.disabled = somenteAliquota;
  }

  if (campos.aliquota) {
    campos.aliquota.disabled = false;
  }
}

function sairModoEdicao(): void {
  const campos = obterCamposFormulario();
  faixaEmEdicao = null;
  definirCamposSomenteAliquota(false);
  if (campos.titulo) {
    campos.titulo.textContent = 'Cadastrar / Atualizar Faixa';
  }
}

function iniciarEdicaoAliquota(faixa: FaixaImposto): void {
  const campos = obterCamposFormulario();
  faixaEmEdicao = faixa;
  mostrarFeedbackAdmin('');

  if (campos.tipoImposto && faixa.tipos_imposto?.documentId) {
    campos.tipoImposto.value = faixa.tipos_imposto.documentId;
  }
  if (campos.anoVigencia) {
    campos.anoVigencia.value = String(faixa.anoVigencia);
  }
  if (campos.dataInicio) {
    campos.dataInicio.value = faixa.dataInicio ?? '';
  }
  if (campos.dataFim) {
    campos.dataFim.value = faixa.dataFim ?? '';
  }
  if (campos.faixaInicio) {
    campos.faixaInicio.value = String(faixa.faixaInicio);
  }
  if (campos.faixaFim) {
    campos.faixaFim.value = faixa.faixaFim === null ? '' : String(faixa.faixaFim);
  }
  if (campos.aliquota) {
    const percentual = Number((normalizarAliquota(faixa.aliquota) * 100).toFixed(2));
    campos.aliquota.value = String(percentual);
  }
  if (campos.parcelaDeduzir) {
    campos.parcelaDeduzir.value = String(faixa.parcelaDeduzir ?? 0);
  }
  if (campos.ativa) {
    campos.ativa.checked = Boolean(faixa.ativo);
  }

  definirCamposSomenteAliquota(true);

  if (campos.titulo) {
    campos.titulo.textContent = 'Editar Alíquota da Faixa';
  }

  campos.secaoEditor?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  campos.aliquota?.focus();
  campos.aliquota?.select();
}

function renderizarMensagemTabela(
  tbody: HTMLTableSectionElement,
  mensagem: string,
): void {
  const tr = document.createElement('tr');
  const td = document.createElement('td');
  td.colSpan = 7;
  td.textContent = mensagem;
  tr.appendChild(td);
  tbody.replaceChildren(tr);
}

async function excluirFaixa(
  faixa: FaixaImposto,
  btnExcluir: HTMLButtonElement,
  tipoDocumentId: string,
): Promise<void> {
  const descricaoFaixa = formatarFaixaSalarial(
    Number(faixa.faixaInicio),
    faixa.faixaFim === null ? null : Number(faixa.faixaFim),
  );
  const aliquotaTexto = formatarAliquota(normalizarAliquota(faixa.aliquota));

  const confirmou = window.confirm(
    `Deseja excluir a faixa "${descricaoFaixa}" (${aliquotaTexto})?`,
  );
  if (!confirmou) return;

  mostrarFeedbackLista('');
  btnExcluir.disabled = true;

  const resposta = await faixaImpostoService.remove(faixa.documentId);
  if (!resposta.success) {
    btnExcluir.disabled = false;
    mostrarFeedbackLista(
      `Erro ao excluir faixa: ${resposta.error.message}`,
      'error',
    );
    return;
  }

  if (faixaEmEdicao?.documentId === faixa.documentId) {
    obterCamposFormulario().form?.reset();
  }

  mostrarFeedbackLista('Faixa excluída com sucesso!', 'success');
  await carregarFaixasPorTipo(tipoDocumentId);
}

function criarLinhaFaixa(
  faixa: FaixaImposto,
  tipoDocumentId: string,
): HTMLTableRowElement {
  const tr = document.createElement('tr');

  const tdImposto = document.createElement('td');
  tdImposto.textContent = faixa.tipos_imposto?.descricao ?? '-';

  const tdVigencia = document.createElement('td');
  tdVigencia.textContent = String(faixa.anoVigencia);

  const tdFaixa = document.createElement('td');
  tdFaixa.appendChild(
    criarElementoFaixaSalarial(
      Number(faixa.faixaInicio),
      faixa.faixaFim === null ? null : Number(faixa.faixaFim),
    ),
  );

  const tdAliquota = document.createElement('td');
  tdAliquota.textContent = formatarAliquota(normalizarAliquota(faixa.aliquota));

  const tdParcela = document.createElement('td');
  tdParcela.textContent = formatarMoeda(Number(faixa.parcelaDeduzir ?? 0));

  const tdStatus = document.createElement('td');
  tdStatus.textContent = faixa.ativo ? 'Ativo' : 'Inativo';

  const tdAcoes = document.createElement('td');
  tdAcoes.className = 'celula-acoes';

  const btnEditar = document.createElement('button');
  btnEditar.type = 'button';
  btnEditar.className = 'btn-secondary btn-editar';
  btnEditar.dataset.documentId = faixa.documentId;
  btnEditar.textContent = 'Editar';
  btnEditar.addEventListener('click', () => {
    iniciarEdicaoAliquota(faixa);
  });

  const btnExcluir = document.createElement('button');
  btnExcluir.type = 'button';
  btnExcluir.className = 'btn-excluir';
  btnExcluir.dataset.documentId = faixa.documentId;
  btnExcluir.setAttribute('aria-label', 'Excluir faixa');
  btnExcluir.title = 'Excluir faixa';
  btnExcluir.addEventListener('click', () => {
    void excluirFaixa(faixa, btnExcluir, tipoDocumentId);
  });

  const iconeLixeira = document.createElement('img');
  iconeLixeira.src = '/icons/lixeira.svg';
  iconeLixeira.alt = '';
  iconeLixeira.width = 18;
  iconeLixeira.height = 18;
  iconeLixeira.className = 'icone-acao';

  btnExcluir.appendChild(iconeLixeira);
  tdAcoes.append(btnEditar, btnExcluir);

  tr.append(
    tdImposto,
    tdVigencia,
    tdFaixa,
    tdAliquota,
    tdParcela,
    tdStatus,
    tdAcoes,
  );
  return tr;
}

async function carregarFaixasPorTipo(tipoDocumentId: string): Promise<void> {
  const tbody = document.getElementById(
    'tbody-faixas-admin',
  ) as HTMLTableSectionElement | null;
  if (!tbody) return;

  if (!tipoDocumentId) {
    renderizarMensagemTabela(tbody, 'Selecione um tipo de cálculo.');
    return;
  }

  renderizarMensagemTabela(tbody, 'Carregando faixas...');

  const resposta = await faixaImpostoService.getByTipoImposto(tipoDocumentId);
  if (!resposta.success) {
    renderizarMensagemTabela(
      tbody,
      `Erro ao carregar faixas: ${resposta.error.message}`,
    );
    return;
  }

  const faixas = [...resposta.data.data].sort(
    (a, b) => Number(a.faixaInicio) - Number(b.faixaInicio),
  );

  if (faixas.length === 0) {
    renderizarMensagemTabela(
      tbody,
      'Nenhuma faixa cadastrada para o cálculo selecionado.',
    );
    return;
  }

  const linhas = faixas.map((faixa) => criarLinhaFaixa(faixa, tipoDocumentId));
  tbody.replaceChildren(...linhas);
}

function popularSelectTipos(
  select: HTMLSelectElement | null,
  tipos: TipoImposto[],
): void {
  if (!select) return;

  const options = tipos.map((tipo) => {
    const option = document.createElement('option');
    option.value = tipo.documentId;
    option.textContent = tipo.descricao;
    return option;
  });

  select.replaceChildren(...options);
}

function configurarFormularioFaixa(filtroSelect: HTMLSelectElement): void {
  const campos = obterCamposFormulario();
  if (!campos.form) return;

  campos.form.addEventListener('reset', () => {
    sairModoEdicao();
    mostrarFeedbackAdmin('');
  });

  campos.form.addEventListener('submit', async (e) => {
    e.preventDefault();
    mostrarFeedbackAdmin('');

    const aliquotaPercentual = Number(campos.aliquota?.value ?? '');
    if (
      !Number.isFinite(aliquotaPercentual) ||
      aliquotaPercentual < 0 ||
      aliquotaPercentual > 100
    ) {
      mostrarFeedbackAdmin(
        'Informe uma alíquota válida entre 0% e 100%.',
        'error',
      );
      return;
    }

    const aliquotaDecimal = Number((aliquotaPercentual / 100).toFixed(6));
    if (campos.btnSalvar) campos.btnSalvar.disabled = true;

    try {
      if (faixaEmEdicao) {
        const resposta = await faixaImpostoService.update(
          faixaEmEdicao.documentId,
          { aliquota: aliquotaDecimal },
        );

        if (!resposta.success) {
          mostrarFeedbackAdmin(
            `Erro ao atualizar alíquota: ${resposta.error.message}`,
            'error',
          );
          return;
        }

        campos.form?.reset();
        mostrarFeedbackAdmin('Alíquota atualizada com sucesso!', 'success');
        await carregarFaixasPorTipo(filtroSelect.value);
        return;
      }

      const resposta = await faixaImpostoService.create({
        tipos_imposto: campos.tipoImposto?.value ?? filtroSelect.value,
        anoVigencia: Number(campos.anoVigencia?.value ?? 0),
        dataInicio: campos.dataInicio?.value ?? '',
        dataFim: campos.dataFim?.value ? campos.dataFim.value : null,
        faixaInicio: Number(campos.faixaInicio?.value ?? 0),
        faixaFim: campos.faixaFim?.value ? Number(campos.faixaFim.value) : null,
        aliquota: aliquotaDecimal,
        parcelaDeduzir: Number(campos.parcelaDeduzir?.value ?? 0),
        ativo: Boolean(campos.ativa?.checked),
      });

      if (!resposta.success) {
        mostrarFeedbackAdmin(
          `Erro ao cadastrar faixa: ${resposta.error.message}`,
          'error',
        );
        return;
      }

      campos.form?.reset();
      mostrarFeedbackAdmin('Faixa cadastrada com sucesso!', 'success');
      await carregarFaixasPorTipo(filtroSelect.value);
    } finally {
      if (campos.btnSalvar) campos.btnSalvar.disabled = false;
    }
  });
}

async function inicializarPainelAdmin(): Promise<void> {
  const filtroSelect = document.getElementById(
    'filtro-imposto',
  ) as HTMLSelectElement | null;
  const tipoFormSelect = document.getElementById(
    'tipo-imposto',
  ) as HTMLSelectElement | null;
  const tbody = document.getElementById(
    'tbody-faixas-admin',
  ) as HTMLTableSectionElement | null;

  const respostaTipos = await tipoImpostoService.getAll();
  if (!respostaTipos.success) {
    if (tbody) {
      renderizarMensagemTabela(
        tbody,
        `Erro ao carregar tipos de cálculo: ${respostaTipos.error.message}`,
      );
    }
    return;
  }

  const tipos = respostaTipos.data.data;
  popularSelectTipos(filtroSelect, tipos);
  popularSelectTipos(tipoFormSelect, tipos);

  if (!filtroSelect || tipos.length === 0) {
    if (tbody) {
      renderizarMensagemTabela(tbody, 'Nenhum tipo de cálculo cadastrado.');
    }
    return;
  }

  configurarFormularioFaixa(filtroSelect);

  filtroSelect.addEventListener('change', () => {
    mostrarFeedbackLista('');
    if (faixaEmEdicao) {
      obterCamposFormulario().form?.reset();
    }
    void carregarFaixasPorTipo(filtroSelect.value);
  });

  await carregarFaixasPorTipo(filtroSelect.value);
}

async function verificarAcessoAdmin(): Promise<void> {
  const token = localStorage.getItem('token');

  if (!token) {
    redirecionarParaLogin();
    return;
  }

  const resposta = await request<UsuarioAdmin>('/users/me?populate=role', {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  if (!resposta.success) {
    redirecionarParaLogin(resposta.error.status === 401);
    return;
  }

  const roleType = resposta.data.role?.type?.toLowerCase();
  if (roleType !== 'administrador') {
    redirecionarParaLogin();
    return;
  }

  localStorage.setItem('user', JSON.stringify(resposta.data));
  document.body.style.visibility = 'visible';
  renderNavbar();
  await inicializarPainelAdmin();
}

void verificarAcessoAdmin();
