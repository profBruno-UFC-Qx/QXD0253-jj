# Tributo Fácil — de uma aplicação MPA em HTML, CSS e TypeScript puro a uma calculadora tributária integrada ao Strapi 5

Este repositório reúne o projeto **Tributo Fácil**, desenvolvido para a disciplina de Fundamentos de Programação para Web (QXD0253). A aplicação permite simular descontos de **INSS**, **IRPF** e **salário líquido** de acordo com a legislação brasileira, com faixas tributárias carregadas dinamicamente do banco de dados, autenticação JWT, histórico individual de simulações, exportação de extrato em PDF e controle de acesso por papéis.

A estrutura do projeto parte de uma arquitetura multi-página (MPA) em HTML5 semântico, CSS3 puro com *design tokens* e TypeScript em modo estrito servido pelo Vite, e evolui até uma integração completa com uma API REST em Strapi 5: camada de rede tipada com `Result<T>`, serviços por recurso, ciclo completo de sessão, regras tributárias alimentadas pela entidade `FaixaImposto`, isolamento de dados por usuário no controller e automação de permissões e *seed* inicial no `bootstrap` do servidor.

A proposta original, com público-alvo, papéis de usuário e requisitos funcionais, está documentada em [PROPOSTA.md](./PROPOSTA.md).

---

## 🏗️ Evolução da Arquitetura

O projeto foi construído em etapas incrementais dentro de um único repositório com `frontend/` e `backend/`. Cada estágio abaixo corresponde a um bloco real de commits da branch `feat/projeto-tributo-facil`, mostrando os trechos relevantes do código e o raciocínio por trás de cada decisão. Para inspecionar o que mudou em cada ponto, use `git show <commit>` ou `git diff <commit-a> <commit-b>` — por exemplo, `git diff 1665851 d5b103b` ou `git show 67a3969`.

### 1. Monorepo MPA com Vite, TypeScript estrito e configuração por ambiente

*Commits `a41a069` a `4275925`. Trechos de `frontend/vite.config.ts`, `frontend/tsconfig.json`, `frontend/package.json`, `frontend/.env.example` e `frontend/src/vite-env.d.ts`.*

A base do projeto separa `frontend/` (Vite + TypeScript) e `backend/` (Strapi 5), cada um com seu próprio `package.json`, e configura o frontend como uma aplicação multi-página (MPA) com verificação estrita de tipos.

#### 1.1 Múltiplas páginas como pontos de entrada no Vite

Cada tela da aplicação é um documento HTML independente (`index.html`, `login.html`, `criarLogin.html`, `perfil.html`, `historico.html` e `admin.html`), declarado explicitamente no build.

```typescript
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

const rootDir = fileURLToPath(new URL('.', import.meta.url));

export default defineConfig({
  build: {
    rollupOptions: {
      input: {
        main: resolve(rootDir, 'index.html'),
        login: resolve(rootDir, 'login.html'),
        criarLogin: resolve(rootDir, 'criarLogin.html'),
        perfil: resolve(rootDir, 'perfil.html'),
        historico: resolve(rootDir, 'historico.html'),
        admin: resolve(rootDir, 'admin.html'),
      },
    },
  },
});
```

**Por que essa decisão?**
* Por padrão, `vite build` empacota apenas `index.html`. Em uma MPA sem framework de roteamento, qualquer outra página ficaria de fora de `dist/` se não estivesse listada em `rollupOptions.input`.
* Cada página carrega apenas o script e os estilos de que precisa (`home.ts`, `perfil.ts`, `historico.ts`, `verificarLogin.ts` etc.), evitando código desnecessário em telas que não o usam.
* `fileURLToPath(new URL('.', import.meta.url))` resolve o diretório raiz de forma portável em módulos ES (`"type": "module"`), sem depender de `__dirname`.

#### 1.2 TypeScript em modo estrito e checagem antes do build

O compilador é configurado para barrar erros de tipo e código morto antes que o Vite gere o bundle final.

```json
  "scripts": {
    "dev": "vite",
    "build": "tsc --noEmit && vite build",
    "preview": "vite preview",
    "typecheck": "tsc --noEmit"
  },
```

```json
    "noEmit": true,
    "strict": true,
    "noUnusedLocals": true,
    "noUnusedParameters": true,
    "noFallthroughCasesInSwitch": true
```

**Por que essa decisão?**
* O Vite remove as anotações de tipo para servir rápido no `npm run dev`, mas não faz verificação de tipos. Encadear `tsc --noEmit && vite build` garante que o build de produção falhe diante de qualquer incompatibilidade.
* `strict: true` impede `any` implícito e obriga a tratar valores `null` e `undefined` (essencial ao lidar com elementos do DOM que podem não existir em todas as páginas da MPA).
* `noUnusedLocals` e `noUnusedParameters` apontam variáveis e parâmetros esquecidos durante refatorações.

#### 1.3 Variáveis de ambiente tipadas

O endereço da API fica fora do código-fonte e ganha tipo explícito para o TypeScript.

```bash
VITE_API_URL=http://localhost:1337/api
```

```typescript
/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_URL: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
```

**Por que essa decisão?**
* O endereço do backend varia entre ambientes (local, homologação, produção). `.env` fica fora do git (cada máquina tem o seu) e `.env.example` entra versionado como modelo.
* O Vite só expõe ao navegador variáveis com prefixo `VITE_`, evitando o vazamento acidental de segredos do ambiente.
* Sem `vite-env.d.ts`, `import.meta.env.VITE_API_URL` teria tipo `any`, deixando erros de digitação passarem silenciosamente pelo compilador.

### 2. HTML5 semântico e acessibilidade nas páginas

*Commits `6684d01`, `3ce36ad`, `044e2a1`, `4cb6ee6` e `6e0436d`. Trechos de `frontend/index.html`, `frontend/login.html`, `frontend/perfil.html` e `frontend/historico.html`.*

Antes da lógica em TypeScript, todas as telas foram estruturadas com HTML5 semântico, validação nativa de formulário e atributos de acessibilidade.

```html
      <div class="seletor-calculo">
        <label for="tipo-calculo">Selecione o cálculo</label>
        <select id="tipo-calculo" name="tipo-calculo" form="form-calculadora">
        </select>
      </div>
```

```html
            <fieldset class="grupo-deducoes">
              <legend>Deduções e Demais Descontos (opcional)</legend>
              ...
            </fieldset>
```

```html
            <div class="resumo-item">
              <span>Salário Líquido</span>
              <output id="result-salario-liquido">R$ 0,00</output>
            </div>
```

```html
            <div id="acoes-usuario-logado" class="extrato-acoes" hidden>
              <button type="button" id="btn-salvar-extrato" class="btn-primary">
                Adicionar ao Histórico
              </button>
              <button type="button" id="btn-exportar-pdf" class="btn-secondary">
                Exportar em PDF
              </button>
            </div>

            <p id="feedback-extrato" class="feedback-extrato" aria-live="polite"></p>
```

```html
        <dl class="lista-info">
          <div class="info-item">
            <dt>Nome de Usuário</dt>
            <dd id="perfil-usuario">-</dd>
          </div>
          ...
        </dl>
```

```html
          <table class="tabela-historico">
            <thead>
              <tr>
                <th scope="col">Data</th>
                <th scope="col">Salário Bruto</th>
                ...
              </tr>
            </thead>
            <tbody id="tbody-historico"></tbody>
          </table>
```

**Por que essa decisão?**
* O `<select id="tipo-calculo">` fica visualmente fora do card do formulário, mas `form="form-calculadora"` o associa semanticamente ao `<form>` sem precisar aninhar toda a página dentro dele.
* `<output>` expressa que aqueles valores são resultado de um cálculo, e `<fieldset>` + `<legend>` agrupam as deduções opcionais com um rótulo acessível.
* `aria-live="polite"` em `#feedback-extrato` e `role="alert"` em `#feedback` (no login e perfil) fazem leitores de tela anunciarem mensagens de sucesso e erro assim que o texto muda.
* `<dl>`, `<dt>` e `<dd>` representam pares chave/valor nos dados da conta em `perfil.html`, em vez de `<div>` genéricas; e `scope="col"` nos cabeçalhos da tabela em `historico.html` associa cada coluna às suas células.
* Nos campos de autenticação (`login.html`, `criarLogin.html` e `perfil.html`), atributos como `autocomplete="username"`, `"current-password"` e `"new-password"` orientam gerenciadores de senha, enquanto `min="0"`, `step="0.01"` e `required` garantem validação nativa antes mesmo de o JavaScript rodar.
* Todas as páginas declaram `lang="pt-BR"`, garantindo pronúncia correta em leitores de tela e dicionário adequado nos campos de texto.

### 3. CSS puro modular, *design tokens* e barra de navegação dinâmica

*Commits `6d530f7`, `3cffa17`, `47497f2`, `eaaeb66` e `6ea4ccb`. Trechos de `frontend/src/styles/variables.css`, `frontend/src/styles/global.css`, `frontend/src/styles/pages/historico.css` e `frontend/src/components/navbar.ts`.*

O estilo é dividido em camadas (`variables.css`, `reset.css`, `global.css`, `components/` e `pages/`), sem frameworks CSS. A navegação principal das páginas autenticáveis é gerada dinamicamente por um componente compartilhado.

```css
:root {
  --color-primary: #00288e;
  --color-primary-hover: #1e40af;
  --color-bg: #f6f7fb;
  --color-surface: #ffffff;
  --color-text: #131b2e;
  --color-text-muted: #5a6072;
  --color-border: #dce1ee;

  --radius-md: 8px;
  --radius-lg: 12px;
  --shadow: 0 2px 8px rgba(19, 27, 46, 0.06);

  --container-max: 960px;
  --space-1: 4px;
  --space-2: 8px;
  --space-3: 12px;
  --space-4: 16px;
  --space-5: 24px;
  --space-6: 32px;
}
```

```css
.form-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: var(--space-4);
}
```

```css
.tabela-historico {
  width: 100%;
  min-width: 740px;
  border-collapse: collapse;
  font-size: 14px;
  font-variant-numeric: tabular-nums;
}

.aviso-visitante[hidden],
.extrato-acoes[hidden] {
  display: none;
}
```

```typescript
  for (const link of links) {
    const li = document.createElement("li");
    const a = document.createElement("a");
    a.href = link.href;
    a.textContent = link.label;
    if (
      currentPath === link.href ||
      (currentPath === "/" && link.href === "/index.html")
    ) {
      a.className = "active";
      a.setAttribute("aria-current", "page");
    }
    li.appendChild(a);
    ul.appendChild(li);
  }

  inner.append(brand, ul);
  nav.appendChild(inner);
  container.replaceChildren(nav);
```

**Por que essa decisão?**
* Centralizar cores, espaçamentos e bordas em variáveis CSS (`:root`) evita valores mágicos espalhados entre seis páginas e mantém identidade visual consistente.
* `repeat(auto-fit, minmax(220px, 1fr))` cria formulários responsivos sem precisar de *media queries* para cada ponto de quebra.
* `font-variant-numeric: tabular-nums` dá a mesma largura a todos os dígitos na tabela de histórico, alinhando centavos e casas decimais verticalmente nas colunas financeiras.
* A regra explícita `[hidden] { display: none; }` é necessária porque `.extrato-acoes` e `.tabela-wrapper` têm `display: flex` ou `block` definidos no CSS — uma regra de autor sobrescreve o `display: none` padrão do atributo `hidden` do navegador.
* `navbar.ts` monta os links com `createElement` + `textContent` e adapta o menu conforme o estado de autenticação (`Entrar` para visitante; `Histórico` e `Perfil` para logado; `Admin` para administrador), marcando a página ativa com `aria-current="page"`.

### 4. Modelagem no Strapi e adoção do *Users & Permissions*

*Commits `dbbe530`, `7bc4525`, `dc3c670` e `9df431a`. Trechos de `backend/src/api/tipos-imposto/content-types/tipos-imposto/schema.json` e `backend/src/api/consuta/content-types/consuta/schema.json`.*

Nas primeiras versões, o backend tinha *content-types* próprios para `Usuario` e `TipoUsuario`. Na revisão de modelagem, essas entidades foram removidas para aproveitar o usuário nativo do plugin *Users & Permissions* do Strapi, com `Consulta` e `TiposImposto` ligados por relações.

```json
  "attributes": {
    "descricao": {
      "type": "string"
    },
    "consultas": {
      "type": "relation",
      "relation": "oneToMany",
      "target": "api::consuta.consuta",
      "mappedBy": "tipos_imposto"
    },
    "faixas_imposto": {
      "type": "relation",
      "relation": "oneToMany",
      "target": "api::faixa-imposto.faixa-imposto",
      "mappedBy": "tipos_imposto"
    }
  }
```

```json
  "attributes": {
    "salarioBruto": { "type": "decimal" },
    "resultado_consulta": { "type": "decimal" },
    "usuario": {
      "type": "relation",
      "relation": "manyToOne",
      "target": "plugin::users-permissions.user"
    },
    "tipos_imposto": {
      "type": "relation",
      "relation": "manyToOne",
      "target": "api::tipos-imposto.tipos-imposto",
      "inversedBy": "consultas"
    },
    "valorDependentes": { "type": "integer" },
    "outrasDeducoes": { "type": "decimal" },
    "valorImposto": { "type": "decimal" }
  }
```

**Por que essa decisão?**
* Manter uma tabela manual de usuários exigiria reimplementar hash de senha, cadastro, login, troca de senha e emissão de JWT. Usar `plugin::users-permissions.user` entrega tudo isso pronto e integrado ao `ctx.state.user` das requisições autenticadas.
* Os *schemas* ficam versionados em JSON dentro de `backend/src/api/`: qualquer pessoa que clone o projeto obtém exatamente os mesmos *content-types* e rotas REST (`/api/tipos-impostos`, `/api/consutas`, `/api/faixa-impostos`).
* Valores monetários usam `decimal` (e não `integer`), enquanto o número de dependentes usa `integer`, refletindo o domínio do problema já na camada de persistência.
* As relações são `manyToOne` em `Consulta` (cada simulação pertence a um usuário e a um tipo de imposto) e `oneToMany` em `TiposImposto`, permitindo usar `?populate=tipos_imposto` nas consultas REST.

### 5. Camada de rede tipada com `Result<T>` e *services*

*Commits `3546918`, `ecb17c7`, `1665851` e `7cf2ba1`. Trechos de `frontend/src/ts-aplicacao/types.ts`, `frontend/src/ts-aplicacao/api.ts`, `frontend/src/ts-aplicacao/services/consultaService.ts` e `frontend/src/ts-aplicacao/services/faixaImpostoService.ts`.*

Seguindo o padrão de camadas desacopladas, o acesso HTTP fica concentrado em `api.ts` com respostas tipadas por `Result<T>`, e cada recurso do Strapi ganha um *service* próprio que esconde URLs e parâmetros de `populate`.

```typescript
export type Success<T> = {
  success: true,
  status: number,
  data: T
}

export type Failure = {
  success: false,
  error: ApiError
}

export type Result<T> = Success<T> | Failure
```

```typescript
export async function request<T>(
  url: string, options? : RequestInit
): Promise<Result<T>> {
  try {
    const response = await fetch(`${BASE_URL}${url}`, options);
    const body = response.status === 204 ? null : await response.json().catch(() => null)
    if (!response.ok) {
      return {
        success: false,
        error: {
          name: body?.error?.name ?? 'HTTP_ERROR',
          status: response.status,
          message: body?.error?.message ?? response.statusText
        }
      }
    }

    return {
      success: true,
      status: response.status,
      data: body
    };
  } catch (error) {
    return {
      success: false,
      error: {
        status: 0,
        name: 'NETWORK_ERROR',
        message: (error as Error).message
      }
    };
  }
}
```

```typescript
async function send<TOutput>(
  method: "GET" | "POST" | "PUT" | "DELETE",
  url: string,
  data?: unknown,
): Promise<Result<TOutput>> {
  const headers: Record<string, string> = {};
  const token = localStorage.getItem("token");
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }
  let body: string | undefined;
  if (data !== undefined) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify({ data }); // o Strapi espera { data: {...} }
  }
  const result = await request<TOutput>(url, { method, headers, body });

  if (!result.success && result.error.status === 401) {
    localStorage.removeItem("token");
    window.location.replace("/login.html");
  }

  return result;
}
```

```typescript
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

// O que ENVIAMOS ao Strapi para criar uma consulta: relações por documentId/id.
export type ConsultaInput = {
  salarioBruto: number;
  resultado_consulta: number;
  valorDependentes: number;
  outrasDeducoes: number;
  valorImposto: number;
  tipos_imposto: string;
  usuario?: number | string;
};
```

```typescript
export async function getAll(): Promise<
  Result<StrapiCollectionResponse<Consulta>>
> {
  return api.getAll<Consulta>('/consutas?populate=tipos_imposto');
}

export async function create(
  data: ConsultaInput,
): Promise<Result<StrapiSingleResponse<Consulta>>> {
  return api.create<ConsultaInput, Consulta>(
    '/consutas?populate=tipos_imposto',
    data,
  );
}

export async function remove(documentId: string): Promise<Result<null>> {
  return api.remove(`/consutas/${documentId}`);
}
```

**Por que essa decisão?**
* `Result<T>` é uma *discriminated union*: o compilador impede ler `result.data` ou `result.error` antes de testar `result.success`. Quem chama nunca precisa adivinhar se uma falha veio como `null` ou exceção não tratada.
* `request` nunca lança exceção. Um `204 No Content` (como o `DELETE` de uma consulta) ou uma página de erro em HTML não quebram `response.json()`, e falhas sem resposta HTTP (servidor offline, CORS) viram `NETWORK_ERROR` com `status: 0`.
* `send` só adiciona `Authorization: Bearer <token>` quando existe token salvo. Sem esse `if`, requisições públicas de visitantes (como carregar `TiposImposto` e `FaixaImposto` na calculadora) enviariam `Bearer null` e seriam rejeitadas.
* O redirecionamento de `401` fica em `send`, e não em `request`: as telas de login, cadastro e troca de senha chamam `request` direto porque precisam exibir o erro na própria tela em vez de recarregar `/login.html` e também não usam o envelope `{ data }` do Strapi.
* Separar `Consulta`/`ConsultaInput` e `FaixaImposto`/`FaixaImpostoInput` (usados com os genéricos `<TInput, TOutput>` de `api.create` e `api.update`) reflete o contrato real do Strapi: na ida, relações vão como `documentId` (`string`); na volta, chegam populadas como objetos completos.

### 6. Cadastro, login com JWT e convivência entre visitante e usuário logado

*Commits `3546918` e `67a3969`. Trechos de `frontend/src/ts-aplicacao/ts-login/verificacaoCriarLogin.ts`, `frontend/src/ts-aplicacao/ts-login/verificarLogin.ts` e `frontend/src/pages/home.ts`.*

Diferente de uma aplicação fechada onde tudo exige login, o Tributo Fácil possui áreas públicas (a calculadora) e áreas restritas (histórico e perfil).

```typescript
export type ResultadoVerificacao =
  | { valido: true }
  | { valido: false; mensagem: string };

export function verificarCamposCadastro(
  nome: string,
  email: string,
  senha: string,
): ResultadoVerificacao {
  const nomeLimpo = nome.trim();
  const emailLimpo = email.trim();
  const senhaLimpa = senha.trim();

  if (nomeLimpo.length === 0) {
    return { valido: false, mensagem: 'O campo nome não pode estar vazio.' };
  }
  ...
  if (!emailLimpo.includes('@')) {
    return { valido: false, mensagem: 'O e-mail deve conter "@".' };
  }
  ...
  return { valido: true };
}
```

```typescript
  btnEntrar.disabled = true;

  const resposta = await request<StrapiLogin>('/auth/local', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ identifier, password }),
  });

  if (resposta.success && resposta.status === 200) {
    localStorage.setItem('token', resposta.data.jwt);
    localStorage.setItem('user', JSON.stringify(resposta.data.user));
    window.location.replace('/index.html');
  } else if (!resposta.success) {
    mostrarErro(`Erro ao entrar: e-mail ou senha incorreta`);
    btnEntrar.disabled = false;
  }
```

```typescript
  const resposta = await request<UsuarioLogado>('/users/me', {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  if (resposta.success && resposta.status === 200) {
    localStorage.setItem('user', JSON.stringify(resposta.data));
    statusUsuario.textContent = `Usuário: ${resposta.data.username}`;
    statusUsuario.classList.add('logado');
    atualizarAcoesUsuarioLogado(true);
  } else if (!resposta.success && resposta.error.status === 401) {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    statusUsuario.textContent = 'Usuário: Visitante (não logado)';
    statusUsuario.classList.remove('logado');
    atualizarAcoesUsuarioLogado(false);
  }
```

**Por que essa decisão?**
* `ResultadoVerificacao` aplica o mesmo padrão de *discriminated union* de `Result<T>` à validação de formulário: `mensagem` só existe quando `valido === false`, e `verificarCamposCadastro` é uma função pura que não depende do DOM.
* Desabilitar `btnEntrar` durante o `POST /auth/local` evita cliques duplos enquanto o servidor autentica; em caso de falha, o botão volta a ser habilitado para nova tentativa.
* `window.location.replace('/index.html')` (em vez de `assign`) substitui a entrada atual do histórico do navegador, evitando que o botão "Voltar" devolva o usuário já autenticado à tela de login.
* Em `home.ts`, um token expirado (`401` em `/users/me`) não redireciona o usuário para fora da calculadora: ele apenas limpa o `localStorage` e degrada a tela graciosamente para o modo **Visitante** (escondendo os botões de salvar no histórico e exportar PDF e mostrando o convite de login).
* Em `backend/config/plugins.ts`, `jwtManagement: 'refresh'` faz o Strapi emitir tokens de acesso de curta duração — por isso revalidar `/users/me` ao abrir a página é importante mesmo quando há um `user` em cache no `localStorage`.

### 7. Página de perfil, alteração de senha e logout

*Commits `a89e270` e `cd02346`. Trechos de `frontend/src/ts-aplicacao/ts-meuPerfil/meu perfil.ts`.*

A página de perfil protege o acesso por token, consulta os dados atualizados do usuário com o seu papel (`role`), permite alterar a senha com confirmação e encerra a sessão.

```typescript
async function carregarPerfil(token: string): Promise<void> {
  const userSalvo = localStorage.getItem('user');
  if (userSalvo) {
    try {
      preencherDadosPerfil(JSON.parse(userSalvo) as UsuarioPerfil);
    } catch {
      localStorage.removeItem('user');
    }
  }

  const resposta = await request<UsuarioPerfil>('/users/me?populate=role', {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  if (resposta.success && resposta.status === 200) {
    localStorage.setItem('user', JSON.stringify(resposta.data));
    preencherDadosPerfil(resposta.data);
  } else if (!resposta.success && resposta.error.status === 401) {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    window.location.replace('/login.html');
  }
}
```

```typescript
    const resposta = await request<StrapiLogin>('/auth/change-password', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        currentPassword,
        password,
        passwordConfirmation,
      }),
    });

    if (resposta.success && resposta.status === 200) {
      if (resposta.data?.jwt) {
        localStorage.setItem('token', resposta.data.jwt);
      }
      form.reset();
      mostrarFeedback('Senha alterada com sucesso!', 'success');
    }
```

```typescript
const token = localStorage.getItem('token');

if (!token) {
  window.location.replace('/login.html');
} else {
  configurarLogout();
  void carregarPerfil(token);
  configurarAlterarSenha(token);
}
```

**Por que essa decisão?**
* Ler o `user` do `localStorage` primeiro evita exibir traços vazios enquanto a requisição vai ao servidor; em seguida, `/users/me?populate=role` traz o estado real (incluindo se o usuário foi promovido a `Administrador`) e atualiza a tela.
* O `try/catch` em torno do `JSON.parse` protege a página caso o dado no `localStorage` tenha sido corrompido manualmente, removendo a entrada inválida em vez de travar o script.
* `/auth/change-password` é o endpoint nativo do Strapi e devolve um novo `jwt`; atualizar `localStorage.setItem('token', resposta.data.jwt)` mantém a sessão ativa após a troca de senha.
* O *guard* no final do módulo impede que visitantes carreguem a página e disparem requisições destinadas a falhar.

### 8. Motor de cálculo tributário (INSS e IRPF) e carregamento dinâmico de tipos

*Commits `ecb17c7`, `11d3200`, `aa023ce` e `7cf2ba1`. Trechos de `frontend/src/ts-aplicacao/ts-consulta/tipoImposto.ts`, `impostoINSS.ts`, `impostoIPRF.ts` e `consulta.ts`.*

As regras de negócio ficam isoladas do DOM em módulos puros de cálculo, enquanto o seletor de tipos de imposto da página inicial é alimentado pelo backend com *fallback* local.

```typescript
const TIPOS_FALLBACK = [
  { descricao: 'INSS', documentId: 'inss' },
  { descricao: 'IRPF', documentId: 'irpf' },
];

export async function loadTiposImposto(): Promise<void> {
  if (!tipoCalculoSelect) return;

  const result = await tipoImpostoService.getAll();
  const tiposImposto =
    result.success && result.data.data.length > 0
      ? result.data.data
      : TIPOS_FALLBACK;
  ...
  tipoCalculoSelect.replaceChildren();

  for (const tipo of tiposImposto) {
    const option = createTipoImpostoOption(tipo.descricao, tipo.documentId);
    tipoCalculoSelect.appendChild(option);
  }
}
```

```typescript
  const ultimaFaixa = faixasAtivas[faixasAtivas.length - 1];
  const base =
    ultimaFaixa.fim !== null ? Math.min(salario, ultimaFaixa.fim) : salario;
  const faixa =
    faixasAtivas.find((f) => f.fim === null || base <= f.fim) ?? ultimaFaixa;
  const bruto = Math.max(0, base * faixa.aliquota - faixa.parcelaDeduzir);
  const total = Math.round((bruto + Number.EPSILON) * 100) / 100;
```

```typescript
export const DEDUCAO_POR_DEPENDENTE = 189.59;
export const DESCONTO_SIMPLIFICADO_IRPF = 607.2;

  const deducaoLegal =
    positivo(dados.valorInss) +
    Math.floor(positivo(dados.numeroDependentes)) * DEDUCAO_POR_DEPENDENTE +
    positivo(dados.deducaoPensao);

  const baseCalculo = arredondar(
    Math.max(0, salario - Math.max(deducaoLegal, DESCONTO_SIMPLIFICADO_IRPF)),
  );
  ...
  // Redução 2026: isento até R$ 5.000 e redução gradual até R$ 7.350
  let reducao = 0;
  if (salario <= 5000) {
    reducao = Math.min(irrfTabela, 312.89);
  } else if (salario <= 7350) {
    reducao = Math.min(irrfTabela, Math.max(0, 978.62 - 0.133145 * salario));
  }

  const total = arredondar(Math.max(0, irrfTabela - arredondar(reducao)));
```

```typescript
function normalizarTipoConsulta(tipoConsulta: string): string {
  return tipoConsulta
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}
```

**Por que essa decisão?**
* Cada `<option>` do `<select>` guarda o `documentId` do Strapi em `value` e o nome legível em `textContent`. Caso o servidor esteja indisponível no carregamento inicial, `TIPOS_FALLBACK` evita que o seletor fique vazio.
* No INSS, salários acima do teto previdenciário contribuem apenas até o limite da última faixa (`Math.min(salario, ultimaFaixa.fim)`).
* No IRPF, o cálculo compara automaticamente as deduções legais (`INSS + dependentes × 189,59 + pensão`) com o desconto simplificado (`R$ 607,20`) via `Math.max(...)`, aplicando o cenário mais vantajoso ao contribuinte, além da redução vigente de 2026 (isenção até R$ 5.000 e redução linear até R$ 7.350).
* `Math.round((bruto + Number.EPSILON) * 100) / 100` compensa imprecisões de ponto flutuante binário do JavaScript em arredondamentos de duas casas decimais (por exemplo, `1.005`).
* `normalize('NFD').replace(/[\u0300-\u036f]/g, '')` remove acentos antes de comparar strings vindas do banco (como `"Imposto de Renda"` ou `"IRPF"`), tornando o despacho de `consulta.ts` resistente a variações de cadastro no Strapi.

### 9. Modularização da calculadora, salvamento no banco e exportação para PDF

*Commits `1665851` e `d5b103b`. Trechos de `frontend/src/ts-aplicacao/ts-consulta/calculadora.ts`, `atributosConsultas.ts`, `salvarHistorico.ts`, `formatacao.ts` e `pdf.ts`.*

Originalmente, `calculadora.ts` acumulava leitura do formulário, cálculo, renderização da tabela, salvamento no banco e geração de PDF. Na refatoração (`d5b103b`), cada responsabilidade foi extraída para seu próprio módulo.

```typescript
export function renderizarTabelaFaixas(faixas: FaixaTabela[]): void {
  if (!tbodyFaixas) return;

  tbodyFaixas.replaceChildren();
  ...
  for (const faixa of faixas) {
    const tr = document.createElement('tr');

    const tdImposto = document.createElement('td');
    tdImposto.textContent = faixa.imposto;
    ...
    tr.append(tdImposto, tdFaixa, tdAliquota, tdParcela, tdValor);
    tbodyFaixas.appendChild(tr);
  }
}
```

```typescript
  setupSalvarHistorico(() => ultimoCalculo, mostrarFeedback);
  setupExportarPdf(() => ultimoCalculo, mostrarFeedback);
```

```typescript
    botaoSalvar.disabled = true;
    try {
      await salvarCalculoNoHistorico(calculo, mostrarFeedback);
    } finally {
      botaoSalvar.disabled = false;
    }
```

```typescript
function escaparHtml(texto: string): string {
  return texto
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}
...
  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  document.body.appendChild(iframe);
  ...
  const limpar = () => iframe.remove();
  win.addEventListener('afterprint', limpar, { once: true });
  win.focus();
  win.print();
```

**Por que essa decisão?**
* `calculadora.ts` caiu de mais de 400 linhas para 180 ao separar apresentação/DOM (`atributosConsultas.ts`), formatação (`formatacao.ts`), persistência (`salvarHistorico.ts`) e impressão (`pdf.ts`).
* `ultimoCalculo` fica encapsulado na *closure* de `setupCalculadora()` e é lido por `salvarHistorico.ts` e `pdf.ts` através de uma função *getter* `() => ultimoCalculo`, evitando variáveis globais mutáveis entre módulos.
* O botão de salvar é travado com `try / finally`, garantindo que ele sempre volte a ficar habilitado mesmo se uma exceção inesperada ocorrer, e evitando gravações duplicadas por cliques repetidos.
* A exportação em PDF dispensa bibliotecas externas pesadas: gera um documento HTML isolado dentro de um `<iframe>` invisível e aciona a impressão nativa do navegador (`win.print()`), removendo o `<iframe>` ao final com `{ once: true }` no evento `afterprint`.
* Como o documento do `<iframe>` é montado como string HTML, todo texto dinâmico passa por `escaparHtml` antes de ser interpolado, prevenindo injeção de HTML/XSS mesmo se um nome de imposto cadastrado no banco contiver caracteres especiais.

### 10. Histórico de simulações: listagem paralela, PDF e exclusão segura

*Commits `cd02346` e `7cf2ba1`. Trechos de `frontend/src/ts-aplicacao/ts-consulta/listarConsultas.ts`.*

A tela `historico.html` exibe apenas as consultas do usuário autenticado, permite reexportar o extrato de qualquer linha em PDF e apaga registros confirmados no servidor.

```typescript
export async function loadConsultas(): Promise<void> {
  if (!tbodyHistorico) return;

  const [result, faixasImposto] = await Promise.all([
    consultaService.getAll(),
    buscarTodasFaixasImposto().catch(() => undefined),
  ]);

  if (result.success) {
    const consultas = result.data.data;
    tbodyHistorico.replaceChildren();

    for (const item of consultas) {
      const newRow = await createConsultaRow(item, faixasImposto);
      tbodyHistorico.appendChild(newRow);
    }

    atualizarEstadoVazio();
  } else {
    atualizarEstadoVazio();
    showError(`Erro ao carregar consultas: ${result.error.message}`);
  }
}
```

```typescript
  btnExcluir.addEventListener('click', async () => {
    btnExcluir.disabled = true;
    const result = await consultaService.remove(item.documentId);
    if (result.success) {
      tr.remove();
      atualizarEstadoVazio();
      showSuccess('Consulta removida do histórico.');
    } else {
      btnExcluir.disabled = false;
      showError(`Erro ao apagar consulta: ${result.error.message}`);
    }
  });
```

```typescript
const HIDE_AFTER_MS = 5000;
let hideTimer: ReturnType<typeof setTimeout> | undefined;

function showFeedback(message: string, type: 'error' | 'success'): void {
  const feedbackEl = feedbackHistorico;
  if (!feedbackEl) return;

  feedbackEl.textContent = message;
  feedbackEl.hidden = false;
  feedbackEl.classList.remove('error', 'success');
  feedbackEl.classList.add(type);

  clearTimeout(hideTimer);
  hideTimer = setTimeout(() => {
    feedbackEl.hidden = true;
  }, HIDE_AFTER_MS);
}
```

**Por que essa decisão?**
* `Promise.all` busca o histórico de consultas e as faixas de imposto ao mesmo tempo em vez de em série. O `.catch(() => undefined)` nas faixas garante que, mesmo se a busca de faixas falhar, a tabela de histórico ainda carrega normalmente.
* A exclusão captura a própria referência `tr` na *closure* (sem subir a árvore com `parentElement` nem usar `querySelector("#" + documentId)`, que quebra quando o `documentId` começa com dígito) e só remove a linha depois que o `DELETE` retorna `result.success`.
* `clearTimeout(hideTimer)` antes de agendar o novo `setTimeout` evita que um temporizador anterior esconda prematuramente uma mensagem de feedback mais recente.
* O botão de apagar usa um ícone SVG (`alt=""` porque é decorativo) acompanhado de `aria-label="Apagar simulação do histórico"`, para que leitores de tela anunciem a ação com clareza.

### 11. Tabela `FaixaImposto` no Strapi e *seed* idempotente

*Commit `7cf2ba1`. Trechos de `backend/src/api/faixa-imposto/content-types/faixa-imposto/schema.json`, `frontend/src/ts-aplicacao/ts-consulta/faixasImposto.ts` e `backend/src/index.ts`.*

Inicialmente, as tabelas de alíquotas e parcelas a deduzir do INSS e do IRPF estavam fixas no código do frontend. Com a criação do *content-type* `FaixaImposto`, a legislação passa a viver no banco de dados e pode ser atualizada sem recompilar o frontend.

```json
  "attributes": {
    "tipos_imposto": {
      "type": "relation",
      "relation": "manyToOne",
      "target": "api::tipos-imposto.tipos-imposto",
      "inversedBy": "faixas_imposto"
    },
    "anoVigencia": { "type": "integer", "required": true },
    "dataInicio": { "type": "date", "required": true },
    "dataFim": { "type": "date" },
    "faixaInicio": { "type": "decimal", "required": true },
    "faixaFim": { "type": "decimal" },
    "aliquota": { "type": "decimal", "required": true },
    "parcelaDeduzir": { "type": "decimal", "required": true, "default": 0 },
    "ativo": { "type": "boolean", "required": true, "default": true }
  }
```

```typescript
function normalizarAliquota(valor: number): number {
  const num = Number(valor);
  if (!Number.isFinite(num) || num <= 0) return 0;
  // Permite cadastrar no Strapi tanto 0.075 quanto 7.5 (percentual)
  return num >= 1 ? num / 100 : num;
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
```

```typescript
async function seedFaixasImposto(strapi: Core.Strapi): Promise<void> {
  const faixaUid = "api::faixa-imposto.faixa-imposto" as never;
  const existentes = await strapi.documents(faixaUid).findMany({
    status: "published",
    limit: 1,
  });

  if (existentes.length > 0) return;
  ...
```

**Por que essa decisão?**
* Mudanças anuais na tabela do INSS ou do IRPF não exigem novo deploy do frontend: basta atualizar ou cadastrar novas faixas ativas no Strapi.
* `faixaFim` e `dataFim` são opcionais (`null`), modelando naturalmente a última faixa aberta do IRPF ("acima de R$ 4.664,69") e vigências ainda em andamento.
* Ordenar as faixas por `faixaInicio` e filtrar `ativo !== false` no frontend protege o cálculo mesmo se alguém cadastrar as faixas fora de ordem no CMS ou desativar faixas antigas.
* `normalizarAliquota` aceita tanto forma decimal (`0.075`) quanto percentual (`7.5`), evitando erros comuns de digitação no painel administrativo.
* `seedFaixasImposto` é idempotente: checa se já existe ao menos uma faixa publicada (`limit: 1`) e só cria os tipos `INSS`/`IRPF` e as faixas de 2026 em bancos novos, sem duplicar dados nem sobrescrever alterações feitas pelo administrador.

### 12. Segurança no backend: isolamento por usuário e automação de papéis (RBAC)

*Commits `9df431a`, `67a3969` e `dc53600`. Trechos de `backend/src/api/consuta/controllers/consuta.ts` e `backend/src/index.ts`.*

Com o controller padrão do Strapi (`createCoreController` sem customização), qualquer usuário autenticado conseguiria listar ou apagar consultas de outro usuário — e ainda receber campos sensíveis da relação `usuario`. Os últimos commits fecham essas brechas no servidor e automatizam os papéis de acesso no `bootstrap`.

```typescript
const SAFE_POPULATE = {
  tipos_imposto: true,
  usuario: {
    fields: ["username", "email"],
  },
} as never;
```

```typescript
    async create(ctx) {
      const user = ctx.state.user;
      if (!user) {
        return ctx.unauthorized("Faça login para salvar uma consulta.");
      }

      const body = (ctx.request.body?.data ?? {}) as Record<string, unknown>;
      const salarioBruto = Number(body.salarioBruto);

      if (
        body.salarioBruto === undefined ||
        body.salarioBruto === null ||
        Number.isNaN(salarioBruto) ||
        salarioBruto < 0
      ) {
        return ctx.badRequest("Informe um salário bruto válido.");
      }

      const data: Record<string, unknown> = {
        salarioBruto,
        resultado_consulta: body.resultado_consulta,
        valorDependentes: body.valorDependentes ?? 0,
        outrasDeducoes: body.outrasDeducoes ?? 0,
        valorImposto: body.valorImposto ?? 0,
        usuario: user.documentId,
      };
      ...
    },
```

```typescript
    async find(ctx) {
      const user = ctx.state.user;
      if (!user) {
        return ctx.unauthorized("Faça login para consultar o histórico.");
      }

      const entries = await strapi.documents("api::consuta.consuta").findMany({
        filters: {
          usuario: { documentId: user.documentId },
        },
        populate: SAFE_POPULATE,
        sort: { createdAt: "desc" },
        status: "published",
      });
      ...
    },
```

```typescript
      const dono = (existing as ConsultaComUsuario).usuario;
      if (dono?.documentId !== user.documentId && dono?.id !== user.id) {
        return ctx.forbidden(
          "Você não tem permissão para apagar esta consulta.",
        );
      }

      await strapi.documents("api::consuta.consuta").delete({ documentId });
      ctx.status = 204;
```

```typescript
const PUBLIC_PERMISSIONS = [
  "api::tipos-imposto.tipos-imposto.find",
  "api::tipos-imposto.tipos-imposto.findOne",
  "api::faixa-imposto.faixa-imposto.find",
  "api::faixa-imposto.faixa-imposto.findOne",
];

const AUTHENTICATED_PERMISSIONS = [
  "api::consuta.consuta.create",
  "api::consuta.consuta.find",
  "api::consuta.consuta.findOne",
  "api::consuta.consuta.delete",
  ...PUBLIC_PERMISSIONS,
];

const ADMIN_PERMISSIONS = [
  ...AUTHENTICATED_PERMISSIONS,
  "plugin::users-permissions.user.me",
  "plugin::users-permissions.auth.changePassword",
  "plugin::users-permissions.role.find",
  "api::faixa-imposto.faixa-imposto.create",
  "api::faixa-imposto.faixa-imposto.update",
  "api::faixa-imposto.faixa-imposto.delete",
  "api::tipos-imposto.tipos-imposto.create",
  "api::tipos-imposto.tipos-imposto.update",
  "api::tipos-imposto.tipos-imposto.delete",
];
```

**Por que essa decisão?**
* Segurança nunca pode depender apenas do frontend. No `create`, o dono da consulta é sempre `ctx.state.user.documentId` extraído do JWT verificado pelo Strapi — ignorando qualquer `usuario` que um cliente malicioso tente falsificar no corpo da requisição.
* No `find`, o filtro `usuario: { documentId: user.documentId }` garante que cada conta veja apenas o próprio histórico, ordenado do cálculo mais recente para o mais antigo (`createdAt: "desc"`).
* Em `findOne` e `delete`, checar a posse do registro e responder `403 Forbidden` impede ataques do tipo IDOR (acessar ou deletar a consulta de outro usuário sabendo o `documentId`).
* `SAFE_POPULATE` restringe o `populate` da relação `usuario` a `username` e `email`, evitando expor campos internos do usuário na resposta JSON.
* Automatizar a criação da role `Administrador` e das permissões de `Public`, `Authenticated` e `Administrador` no `bootstrap` elimina configuração manual propensa a erro quando o projeto é clonado em outra máquina: o backend já sobe pronto para os três perfis previstos na proposta.

### 13. Solicitação de acesso administrador compartilhada e padronização dos alertas

*Commit `f40b4b3`. Trechos de `frontend/src/ts-aplicacao/solicitarAdmin.ts`, `frontend/src/pages/home.ts`, `frontend/src/ts-aplicacao/ts-consulta/atributosConsultas.ts`, `frontend/src/ts-aplicacao/ts-consulta/salvarHistorico.ts`, `frontend/index.html` e `frontend/perfil.html`.*

O botão **"Solicitação para administrador"** já existia em `index.html` e `perfil.html`, mas ainda não tinha comportamento nem retorno visual. Este estágio cria um módulo dedicado reaproveitado pelas duas páginas, passa a buscar a `role` do usuário também na página inicial e unifica o padrão de alertas do extrato com o restante da aplicação.

```typescript
function chaveSolicitacao(user: UsuarioArmazenado): string {
  const identificador = user.documentId ?? user.id ?? user.email ?? "padrao";
  return `solicitacao_admin_${identificador}`;
}

function ehAdministrador(user: UsuarioArmazenado | null): boolean {
  const roleType = user?.role?.type?.toLowerCase();
  return roleType === "admin" || roleType === "administrador";
}
```

```typescript
export function atualizarBotaoSolicitarAdmin(): void {
  const btn = document.getElementById(
    "btn-solicitar-admin",
  ) as HTMLButtonElement | null;
  const feedback = document.getElementById("feedback-solicitar-admin");
  if (!btn) return;

  const token = localStorage.getItem("token");
  const user = obterUsuarioAtual();

  if (token && ehAdministrador(user)) {
    btn.hidden = true;
    feedback?.classList.add("hidden");
    return;
  }

  btn.hidden = false;

  if (
    token &&
    user &&
    localStorage.getItem(chaveSolicitacao(user)) === "pendente"
  ) {
    btn.disabled = true;
    btn.textContent = "Solicitação enviada";
    exibirMensagem(
      feedback,
      "Sua solicitação de acesso administrador já foi enviada e aguarda aprovação.",
      "info",
    );
  } else {
    btn.disabled = false;
  }
}
```

```typescript
  const resposta = await request<UsuarioLogado>("/users/me?populate=role", {
    method: "GET",
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  if (resposta.success && resposta.status === 200) {
    localStorage.setItem("user", JSON.stringify(resposta.data));
    statusUsuario.textContent = `Usuário: ${resposta.data.username}`;
    statusUsuario.classList.add("logado");
    atualizarAcoesUsuarioLogado(true);
    atualizarBotaoSolicitarAdmin();
  }
```

```html
      <p
        id="feedback-solicitar-admin"
        class="feedback-admin hidden"
        role="status"
        aria-live="polite"
      ></p>
```

```html
            <p
              id="feedback-extrato"
              class="alert hidden feedback-extrato"
              role="alert"
              aria-live="polite"
            ></p>
```

```typescript
export function mostrarFeedback(
  mensagem: string,
  tipo?: "sucesso" | "erro",
): void {
  if (!feedbackExtrato) return;

  const texto = mensagem.trim();
  feedbackExtrato.textContent = texto;

  if (!texto) {
    feedbackExtrato.className = "alert hidden feedback-extrato";
    return;
  }

  const classeTipo =
    tipo === "sucesso" ? "success" : tipo === "erro" ? "error" : "";

  feedbackExtrato.className = classeTipo
    ? `alert feedback-extrato ${classeTipo}`
    : "alert feedback-extrato";
}
```

```typescript
import {
  mostrarFeedback as mostrarFeedbackPadrao,
  obterUsuarioLogado,
  resolverTipoImpostoId,
} from "./atributosConsultas";
```

**Por que essa decisão?**
* `solicitarAdmin.ts` fica isolado de `dom.ts` e busca seus elementos sob demanda porque é importado por duas páginas diferentes (`index.html` e `perfil.html`). Assim, nenhuma página precisa carregar seletores da outra, e a regra de negócio do botão vive num único lugar.
* A chave no `localStorage` inclui o identificador do usuário (`solicitacao_admin_<documentId|id|email>`). Se dois usuários diferentes entrarem no mesmo navegador, a solicitação pendente de uma conta não bloqueia o botão da outra.
* `home.ts` passou a consultar `/users/me?populate=role` (como `meu perfil.ts` já fazia) e a chamar `atualizarBotaoSolicitarAdmin()` depois da resposta. Sem `populate=role`, a página inicial não saberia se o usuário logado já é administrador para ocultar o botão.
* Os três perfis recebem respostas coerentes: o visitante vê um aviso orientando a entrar ou criar conta (`error`), o usuário padrão tem a solicitação persistida com botão desabilitado (`success` ao enviar e `info` nas visitas seguintes) e o administrador não vê o botão.
* `#feedback-solicitar-admin` usa `role="status"` com `aria-live="polite"` (informativo e não intrusivo), enquanto `#feedback-extrato` adota o mesmo padrão `.alert` + `.hidden` + `role="alert"` já usado no login e no perfil.
* Remover `mostrarFeedbackPadrao` duplicada de `salvarHistorico.ts` e importar `mostrarFeedback` de `atributosConsultas.ts` garante que salvar no histórico e calcular na calculadora sempre apliquem exatamente as mesmas classes CSS.

---

## 🛠️ Tecnologias Utilizadas

* **HTML5:** estrutura MPA com seis páginas, validação nativa (`required`, `min`, `step`, `type="number"`, `type="email"`, `type="date"`), semântica (`<output>`, `<fieldset>`, `<legend>`, `<dl>`, `scope="col"`, `lang="pt-BR"`) e acessibilidade (`aria-live`, `role="alert"`, `role="status"`, `aria-label`, `aria-current`).
* **CSS3:** estilização pura sem frameworks, organizada em *design tokens* (`:root`), CSS Grid responsivo (`auto-fit`/`minmax`), Flexbox, números tabulares (`tabular-nums`) e suporte explícito ao atributo `[hidden]`.
* **TypeScript 5:** modo estrito (`strict`, `noUnusedLocals`, `noUnusedParameters`), *discriminated unions* (`Result<T>`, `ResultadoVerificacao`), tipos genéricos para envelopes do Strapi e verificação via `tsc --noEmit`.
* **Vite 6:** servidor de desenvolvimento rápido e build multi-página configurado via `rollupOptions.input`.
* **Fetch API:** requisições REST (`GET`, `POST`, `PUT`, `DELETE`) centralizadas em `api.ts` com tratamento uniforme de erros HTTP, `204 No Content` e falhas de rede.
* **JWT e Web Storage:** autenticação pelo plugin *Users & Permissions* do Strapi com armazenamento de token no `localStorage`, envio via `Authorization: Bearer` e tratamento automático de `401`.
* **Variáveis de ambiente do Vite:** URL base da API lida de `import.meta.env.VITE_API_URL` com tipagem em `vite-env.d.ts`.
* **Impressão nativa para PDF:** geração de extrato em HTML escapado dentro de `<iframe>` isolado e acionamento de `window.print()`, sem bibliotecas de terceiros.
* **Strapi 5:** backend headless que expõe a API REST de `TiposImposto`, `FaixaImposto` e `Consulta`, com controller customizado de isolamento por usuário e `bootstrap` automático de permissões e *seed*.
* **SQLite (`better-sqlite3`):** banco de dados local do Strapi em `backend/.tmp/data.db`.

---

## ▶️ Como executar

É preciso ter o [Node.js](https://nodejs.org/) instalado (versão `>=22.0.0 <=26.x.x`, conforme definido em `backend/package.json`).

O repositório possui duas aplicações independentes, cada uma com seu `package.json`: `backend/` (Strapi 5) e `frontend/` (Vite + TypeScript).

1. Clone o repositório e acesse a pasta do projeto:
   ```bash
   git clone https://github.com/profBruno-UFC-Qx/QXD0253-jj.git
   cd QXD0253-jj
   ```

2. Suba o backend (em um terminal). Na primeira vez, crie o `.env` a partir do exemplo e substitua os valores `tobemodified`:
   ```bash
   cd backend
   cp .env.example .env
   npm install
   npm run develop
   ```
   Ao iniciar, o `bootstrap` (`backend/src/index.ts`) executa automaticamente:
   * a liberação das permissões dos papéis **Public** (leitura de `TiposImposto` e `FaixaImposto`) e **Authenticated** (leitura de impostos/faixas e CRUD de `Consulta`);
   * a criação e configuração do papel **Administrador** (incluindo criação, edição e exclusão de `TiposImposto` e `FaixaImposto`);
   * o *seed* inicial dos tipos `INSS` e `IRPF` e das faixas tributárias de 2026, caso a tabela esteja vazia.

   O painel administrativo fica disponível em `http://localhost:1337/admin` (onde você pode criar o administrador do CMS, inspecionar consultas, editar faixas ou promover um usuário de *Content Manager → User* para o papel *Administrador*).

3. Suba o frontend (em outro terminal). Na primeira vez, crie o `.env` a partir do exemplo:
   ```bash
   cd frontend
   cp .env.example .env
   npm install
   npm run dev
   ```
   Abra o endereço exibido no terminal (normalmente `http://localhost:5173`).
   * Como **Visitante**, você já pode simular INSS, IRPF e salário líquido diretamente na página inicial.
   * Clicando em **Entrar → Cadastre-se** (`criarLogin.html`), você pode criar uma conta para salvar simulações no histórico, exportá-las em PDF e gerenciar seu perfil e senha.

4. Para verificar os tipos e gerar o build de produção em `frontend/dist/`:
   ```bash
   cd frontend
   npm run typecheck
   npm run build
   ```

---

## 📖 Como usar este repositório para estudo

* **Leia a evolução pelos diffs.** `git diff 1665851 d5b103b` mostra a extração da calculadora em módulos especializados (`atributosConsultas.ts`, `salvarHistorico.ts`). `git show 7cf2ba1` mostra a migração das faixas fixas no código para a tabela `FaixaImposto` no Strapi. `git show 67a3969` mostra o endurecimento de segurança do controller de consultas, `git show dc53600` a automação da role `Administrador` no `bootstrap` e `git show f40b4b3` o módulo compartilhado de solicitação de administrador e a padronização dos alertas.
* **Teste a solicitação de administrador nos três perfis.** Sem login, clique em **Solicitação para administrador** em `index.html` e observe o alerta pedindo autenticação. Depois faça login com um usuário padrão, clique novamente, confira a chave `solicitacao_admin_<id>` em *Application → Local Storage* e abra `perfil.html` para ver o estado pendente sincronizado entre páginas. Por fim, promova o usuário para o papel *Administrador* no painel do Strapi, recarregue `index.html` e veja o botão desaparecer após `GET /users/me?populate=role`.
* **Compare o fluxo de Visitante vs. Usuário Logado na aba *Network* do DevTools.** Sem fazer login, abra `index.html` e realize um cálculo: veja que `GET /api/tipos-impostos` e `GET /api/faixa-impostos?populate=tipos_imposto` saem **sem** o cabeçalho `Authorization`. Depois faça login, salve no histórico e observe o `Authorization: Bearer <token>` no `POST /api/consutas`.
* **Teste o isolamento de dados entre dois usuários.** Crie duas contas (usuário A e usuário B) em janelas/perfis diferentes. Salve uma consulta com o usuário A, copie o `documentId` na aba *Network* e tente consultá-lo ou deletá-lo (`GET` ou `DELETE /api/consutas/<documentId>`) usando o token do usuário B: observe o `403 Forbidden` retornado pelo controller em `backend/src/api/consuta/controllers/consuta.ts`.
* **Inspecione `SAFE_POPULATE` na resposta da API.** Na aba *Network*, abra o JSON devolvido por `GET /api/consutas?populate=tipos_imposto` e verifique que o objeto `usuario` contém apenas `username` e `email`, sem vazar outros dados da conta.
* **Altere uma faixa de imposto em tempo real.** No painel do Strapi (`http://localhost:1337/admin`), edite a alíquota de uma faixa em *FaixaImposto* (ou marque `ativo` como `false`) e publique. Sem reiniciar o frontend, refaça um cálculo na calculadora e veja o extrato refletir a nova regra vinda do banco.
* **Teste o tratamento de `401` e sessão expirada.** Na aba *Application → Local Storage*, altere uma letra da chave `token` e abra `historico.html` ou `perfil.html`: observe o `401` na aba *Network*, a limpeza do token e o redirecionamento imediato para `login.html`. Depois repita o teste em `index.html` e compare: em vez de expulsar o usuário, a calculadora volta ao modo visitante.
* **Decodifique o JWT no console do navegador:** rode `JSON.parse(atob(localStorage.getItem("token").split(".")[1]))` e confira `id`, `iat` e `exp`. Note que o payload é codificado em Base64, não criptografado.
* **Pare o Strapi com o frontend aberto.** Recarregue `index.html` e veja o `<select>` continuar populado graças ao `TIPOS_FALLBACK` em `tipoImposto.ts`; em seguida, clique em **Calcular** e veja a mensagem de erro originada pelo `NETWORK_ERROR` (`status: 0`) em `api.ts`.
* **Remova o teste `if (result.success)`** em `listarConsultas.ts` ou `salvarHistorico.ts`, tente ler `result.data` direto e execute `npm run typecheck`. Leia o erro do compilador e entenda como a *discriminated union* `Result<T>` protege o código em tempo de compilação.
* **Teste o arredondamento financeiro no console:** compare `Math.round(1.005 * 100) / 100` com `Math.round((1.005 + Number.EPSILON) * 100) / 100` e veja por que `impostoINSS.ts` e `impostoIPRF.ts` usam `Number.EPSILON`.
* **Inspecione a geração de PDF sem bibliotecas.** Leia `frontend/src/ts-aplicacao/ts-consulta/pdf.ts`, observe como o `<iframe>` oculto é criado e removido no `afterprint`, e pense no que aconteceria se `escaparHtml` fosse removido ao renderizar um tipo de imposto contendo `<script>` ou `<img onerror=...>`.
* **Explore a acessibilidade da interface.** Navegue pelos formulários usando apenas `Tab`/`Enter` e inspecione os elementos `#feedback-extrato` (`role="alert"`, `aria-live="polite"`), `#feedback-solicitar-admin` (`role="status"`, `aria-live="polite"`), `#feedback` (`role="alert"`), `<output>`, `<dl>` e os botões de exclusão com `aria-label` no histórico.

---
Desenvolvido por **João Antonio Arrais Alcantara** e **João Victor Veríssimo Oliveira** para a disciplina de Fundamentos de Programação para Web (QXD0253 — UFC Quixadá).
