# Entrega Final — Tributo Fácil

## Como executar o projeto

### Pré-requisitos

- **Node.js:** versão `>= 22.0.0` e `<= 26.x.x` (com `npm` incluso)
- **Git** para clonar o repositório

### Passo a passo para rodar localmente

1. Clone o repositório e acesse a pasta do projeto:

   ```bash
   git clone [https://github.com/profBruno-UFC-Qx/QXD0253-jj.git](https://github.com/profBruno-UFC-Qx/QXD0253-jj.git)
   cd QXD0253-jj
   ```

2. Suba o **backend (Strapi 5)** em um terminal. Na primeira execução, crie o `.env` a partir de `.env.example` substituindo os valores `tobemodified`:

   ```bash
   cd backend
   cp .env.example .env
   npm install
   npm run develop
   ```

   O servidor iniciará em `http://localhost:1337`. O `bootstrap` (`backend/src/index.ts`) configura automaticamente as permissões dos papéis `Public`, `Authenticated` e `Administrador`, além do _seed_ inicial dos tipos (`INSS` e `IRPF`) e das faixas tributárias de 2026.

3. Suba o **frontend (Vite + TypeScript)** em outro terminal:

   ```bash
   cd frontend
   cp .env.example .env
   npm install
   npm run dev
   ```

   Acesse o endereço exibido no terminal (por padrão, `http://localhost:5173`).

4. Para gerar o build de produção do frontend:
   ```bash
   cd frontend
   npx vite build
   ```

## Credenciais de acesso para teste

A aplicação possui três níveis de acesso:

- **Visitante (não autenticado):** não requer login. Basta acessar `http://localhost:5173` para realizar simulações de INSS, IRPF e salário líquido.
- **Usuário Padrão (`Authenticated`):** pode ser criado diretamente na aplicação clicando em **Entrar → Cadastre-se** (`/criarLogin.html`) com qualquer nome de usuário, e-mail válido e senha (mínimo 6 caracteres). Após o login, são liberados o salvamento no histórico, a exportação de extrato em PDF, a página de perfil (com alteração de senha) e a solicitação de acesso administrador.
- **Administrador (`Administrador` / Painel Strapi):** ao acessar `http://localhost:1337/admin` pela primeira vez em um ambiente novo, o Strapi solicita a criação da conta administrativa do CMS. Para testar um usuário da aplicação com o papel `Administrador`, acesse **Content Manager → User** no painel do Strapi, selecione o usuário criado e altere o campo **Role** para `Administrador` (papel criado e configurado automaticamente pelo `bootstrap`).

## Uso de ferramentas de Inteligência Artificial

Sim, utilizamos o **Gemini** como ferramenta de apoio durante o desenvolvimento. Ele foi usado para revisar decisões de arquitetura (como a camada de rede tipada com `Result<T>` e a separação de responsabilidades na calculadora), auxiliar na configuração de permissões, papéis (`Administrador`) e _seed_ automático no `bootstrap` do Strapi 5, validar o isolamento de consultas por usuário no controller do backend, padronizar os feedbacks visuais de alerta e solucionar problemas pontuais de TypeScript, Vite e conflitos de Git. Todo o código gerado ou sugerido foi revisado, adaptado e testado manualmente pela equipe na aplicação.

## Maiores dificuldades encontradas

- **Integração e segurança no Strapi 5:** adaptar as requisições e controllers ao padrão de `documentId` do Strapi 5, evitar vazamento de dados na relação `usuario` (`SAFE_POPULATE`), garantir isolamento de histórico por usuário autenticado (`403 Forbidden` em tentativas de acesso a registros de terceiros) e automatizar a criação de permissões e da role `Administrador` no `bootstrap` para funcionar em qualquer máquina após o clone.
- **Regras tributárias dinâmicas:** migrar as tabelas fixas do frontend para a entidade `FaixaImposto` no banco e implementar corretamente as regras do IRPF 2026 (comparação automática entre deduções legais e desconto simplificado, além da faixa de redução gradual até R$ 7.350,00).
- **Organização do repositório e Git em equipe:** lidar com conflitos envolvendo o banco SQLite local (`backend/.tmp/data.db`) e arquivos gerados pelo Strapi, unir históricos divergentes entre a branch de desenvolvimento e a `main`, e manter compatibilidade do build do Vite diante de arquivos legados da estrutura inicial do frontend.
