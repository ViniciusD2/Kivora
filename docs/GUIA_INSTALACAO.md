# Guia de instalação — Banco + Backend da Kivora

> Valores marcados com `<...>` são seus. Telas do Supabase e do Google Cloud mudam de nome com o tempo:
> se algum botão tiver outro nome, procure o equivalente. NUNCA cole senhas ou chaves em chats ou no GitHub.

## 0. Programas necessários
| Programa | Para quê | Como obter |
|---|---|---|
| JDK 21 | rodar o backend | https://adoptium.net (Temurin 21) |
| Maven 3.9+ | compilar/baixar dependências | https://maven.apache.org/download.cgi (ou instale pelo IDE) |
| Git | versionar | https://git-scm.com |
| (opcional) IntelliJ IDEA Community | abrir o projeto | https://www.jetbrains.com/idea |
Confira: `java -version` (21.x) e `mvn -v`.

## 1. Descompactar
Extraia `kivora-backend.zip`. Você terá `backend/`, `database/`, `supabase/`, `docs/`.

## 2. Criar o projeto no Supabase
1. https://supabase.com → **Start your project** → entre com GitHub/e-mail.
2. **New project**: Organization → Name `kivora` → **Database Password** (crie uma forte e GUARDE) → Region `South America (São Paulo)` → Create.
3. Aguarde ~2 min. Em **Project Settings → API** anote: **Project URL** (`https://<ref>.supabase.co`). O `<ref>` é o código do projeto.
4. Clique em **Connect** (topo) → aba **Session pooler** → copie host, porta (5432) e usuário (`postgres.<ref>`).
   Use o *Session pooler* (não o direct, que é só IPv6; nem o Transaction pooler, que atrapalha as migrations).
5. **Authentication → Providers → Email**: mantenha habilitado. Para testar rápido, desligue "Confirm email"
   (ligue de novo antes de mostrar a outras pessoas). **Authentication → URL Configuration**: depois da publicação, ponha a URL do frontend em *Site URL*.
6. (Quando for usar upload de imagens) **SQL Editor → New query** → cole `supabase/storage_setup.sql` → Run.

## 3. Configurar o backend
```
cd backend
cp .env.example .env        # Windows: copy .env.example .env
```
Edite `.env` (a senha é a do passo 2.2):
```
DB_URL=jdbc:postgresql://<host-do-pooler>:5432/postgres?sslmode=require
DB_USER=postgres.<ref>
DB_PASSWORD=<senha-do-banco>
SUPABASE_URL=https://<ref>.supabase.co
SUPABASE_JWT_SECRET=
CORS_ALLOWED_ORIGINS=http://localhost:5173
```
`SUPABASE_JWT_SECRET` fica vazio se o seu projeto usa chaves assimétricas (padrão atual, validadas via JWKS).
Se ao testar o token der 401 e o painel mostrar apenas o "JWT Secret" legado, cole-o aqui.

## 4. Rodar
Linux/macOS: `set -a; source .env; set +a; mvn spring-boot:run`
Windows PowerShell:
```
Get-Content .env | ForEach-Object { if ($_ -match '^\s*([^#=]+)=(.*)$') { [Environment]::SetEnvironmentVariable($matches[1].Trim(), $matches[2].Trim()) } }
mvn spring-boot:run
```
Na primeira vez o Flyway cria as tabelas (V1, V2) no Supabase. Confirme em **Table Editor** (11 tabelas + `flyway_schema_history`).
Saúde: abra http://localhost:8080/actuator/health → `{"status":"UP"}`.

## 5. Rodar os testes automatizados
`mvn test` (roda `AvailabilityEngineTest`). Testes do banco (opcional, precisa de PostgreSQL local): ver `README.md`.

## 6. Testar a API sem frontend
1. Supabase → **Authentication → Users → Add user** → e-mail + senha → marque *Auto Confirm User*.
2. Em **Project Settings → API**, copie a **anon public key** (é pública, pode usar no terminal).
3. Pegue o token:
```
curl -s -X POST "https://<ref>.supabase.co/auth/v1/token?grant_type=password" \
  -H "apikey: <anon-key>" -H "Content-Type: application/json" \
  -d '{"email":"<email>","password":"<senha>"}'
```
Copie o valor de `access_token`. Chame (substitua `<TOKEN>`):
```
curl -s localhost:8080/api/me -H "Authorization: Bearer <TOKEN>"
curl -s -X POST localhost:8080/api/establishments -H "Authorization: Bearer <TOKEN>" -H "Content-Type: application/json" \
  -d '{"name":"Studio Beleza & Estilo","category":"Salão de Beleza"}'
curl -s -X POST localhost:8080/api/admin/services -H "Authorization: Bearer <TOKEN>" -H "Content-Type: application/json" \
  -d '{"name":"Corte Masculino","priceCents":4000,"durationMinutes":30}'
curl -s -X POST localhost:8080/api/admin/professionals -H "Authorization: Bearer <TOKEN>" -H "Content-Type: application/json" \
  -d '{"name":"Ana Silva","specialty":"Cabeleireira","serviceIds":["<id-do-servico>"]}'
curl -s "localhost:8080/api/public/establishments/studio-beleza-estilo/availability?serviceId=<id-do-servico>&date=2026-11-10"
```
Para testar o bloqueio: reserve um horário via `POST /api/public/establishments/<slug>/appointments` e repita o mesmo pedido: deve voltar **409**.

## 7. Publicar o backend no Google Cloud Run
1. https://console.cloud.google.com → crie um projeto (ex.: `kivora`) e **ative o faturamento** (Cloud Run tem faixa gratuita, mas exige cartão).
2. Instale o `gcloud` (https://cloud.google.com/sdk/docs/install) e rode `gcloud auth login` e `gcloud config set project <id-do-projeto>`.
3. Ative as APIs: `gcloud services enable run.googleapis.com cloudbuild.googleapis.com artifactregistry.googleapis.com secretmanager.googleapis.com`
4. Guarde a senha do banco como segredo: `printf '<senha-do-banco>' | gcloud secrets create kivora-db-password --data-file=-`
   e dê acesso à conta de serviço do Cloud Run (`gcloud projects describe <id> --format='value(projectNumber)'` → `<NUM>-compute@developer.gserviceaccount.com`, papel *Secret Manager Secret Accessor*).
5. Publique (dentro da pasta `backend`):
```
gcloud run deploy kivora-api --source . --region southamerica-east1 --allow-unauthenticated \
  --set-env-vars "DB_URL=jdbc:postgresql://<host>:5432/postgres?sslmode=require,DB_USER=postgres.<ref>,SUPABASE_URL=https://<ref>.supabase.co,CORS_ALLOWED_ORIGINS=https://<seu-app>.vercel.app" \
  --set-secrets "DB_PASSWORD=kivora-db-password:latest"
```
`--allow-unauthenticated` é necessário porque o login é validado pelo próprio backend (JWT), não pelo Google.
6. O comando imprime `Service URL: https://kivora-api-xxxx.run.app`. Teste `<URL>/actuator/health`.
7. Quando o frontend estiver na Vercel, atualize o CORS: `gcloud run services update kivora-api --region southamerica-east1 --update-env-vars "CORS_ALLOWED_ORIGINS=https://<seu-app>.vercel.app"` (aceita vários separados por vírgula e padrões como `https://*.vercel.app`).

## 8. Problemas comuns
| Sintoma | Causa provável |
|---|---|
| `FATAL: Tenant or user not found` | usuário errado: use `postgres.<ref>` |
| Erro de SSL/conexão | faltou `?sslmode=require` ou host do pooler errado |
| 401 em toda rota | `SUPABASE_URL` errada, token expirado, ou projeto com secret legado (preencha `SUPABASE_JWT_SECRET`) |
| 403 `NO_ESTABLISHMENT` | usuário ainda não criou o negócio (`POST /api/establishments`) |
| Erro de CORS no navegador | URL do frontend ausente em `CORS_ALLOWED_ORIGINS` |
| Deploy falha no Cloud Build | veja o log; é aqui que erros de compilação do Java aparecerão (ver README, "não verificado") |

---
# Parte 2 — Frontend (React) e publicação na Vercel

## 9. Programas
Node.js 20 ou superior (https://nodejs.org, versão LTS). Confira: `node -v` e `npm -v`.

## 10. Rodar o frontend no seu computador
```
cd frontend
cp .env.example .env.local        # Windows: copy .env.example .env.local
```
Edite `.env.local` (valores PÚBLICOS):
```
VITE_SUPABASE_URL=https://<ref>.supabase.co
VITE_SUPABASE_ANON_KEY=<anon public key>     # Supabase → Project Settings → API
VITE_API_URL=http://localhost:8080           # backend rodando (passo 4)
```
Depois: `npm install` e `npm run dev`. Abra http://localhost:5173.
Outros comandos: `npm test` (14 testes), `npm run build` (gera `dist/`).
A chave `service_role` do Supabase NUNCA vai no frontend. Só a `anon`.

## 11. Fluxo para testar
1. `/cadastro` → crie a conta (se a confirmação de e-mail estiver ligada, confirme pelo e-mail).
2. Cadastre o negócio → serviços → profissionais (associe serviços) → Configurações → Horários.
3. Copie o link público do painel e abra em outra aba anônima; faça um agendamento.
4. Volte ao painel → Agenda: o agendamento aparece. Tente reservar o mesmo horário de novo: deve ser recusado.
Checklist completo em `docs/CHECKLIST_TESTES.md`.

## 12. Publicar o frontend na Vercel
1. Crie um repositório no GitHub e envie o projeto (na raiz `kivora/`):
   `git init && git add . && git commit -m "Kivora" && git branch -M main && git remote add origin <url-do-repo> && git push -u origin main`
   (confira que `.env`, `.env.local` e `node_modules` NÃO foram enviados; os `.gitignore` já os excluem).
2. https://vercel.com → **Sign up with GitHub** → **Add New… → Project** → importe o repositório.
3. Configure: **Root Directory** = `frontend` · Framework Preset = **Vite** (build `npm run build`, output `dist`).
4. **Environment Variables**: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_API_URL` (= a URL do Cloud Run, sem barra no final).
5. **Deploy**. A Vercel mostra o endereço (ex.: `https://kivora-xxxx.vercel.app`). O `vercel.json` já faz as rotas do React funcionarem ao recarregar a página.
6. Atualize os três lugares que precisam conhecer essa URL:
   - **Cloud Run** (CORS): `gcloud run services update kivora-api --region southamerica-east1 --update-env-vars "CORS_ALLOWED_ORIGINS=https://kivora-xxxx.vercel.app"`
   - **Supabase → Authentication → URL Configuration**: *Site URL* = a URL da Vercel; em *Redirect URLs* adicione `https://kivora-xxxx.vercel.app/**` (necessário para confirmação de e-mail e recuperação de senha).
   - Se mudar o domínio depois, repita.
7. Compartilhe `https://kivora-xxxx.vercel.app/agendar/<slug-do-negocio>` com clientes, amigos e professor.

## 13. Problemas comuns (frontend)
| Sintoma | Causa provável |
|---|---|
| Aviso "Configuração ausente" no login | faltou `.env.local` ou reiniciar o `npm run dev` depois de editar |
| "Não foi possível conectar ao servidor" | backend desligado, `VITE_API_URL` errada ou CORS sem a URL do frontend |
| Login ok mas tela de erro após entrar | backend não consegue validar o token (ver tabela do passo 8) |
| Upload de imagem falha | falta rodar `supabase/storage_setup.sql` |
| E-mail de recuperação abre página errada | falta *Redirect URL* no Supabase |
| Página 404 ao recarregar na Vercel | Root Directory diferente de `frontend` |
