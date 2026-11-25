# Kivora

Plataforma de gestão e agendamento para pequenos negócios de serviços.

## Status das etapas
| Etapa | Estado |
|---|---|
| 1. Análise (apresentação + 10 telas de referência) | Concluída |
| 2. Banco de dados (migrations V1 schema, V2 RLS) | Concluída e testada em PostgreSQL 16 real (18 testes + teste de concorrência) |
| 3. Backend Spring Boot | Código escrito. Motor de disponibilidade compilado e testado (15 testes); 16 consultas SQL verificadas no Postgres real; camada Spring NÃO compilada (ver abaixo) |
| 4. Frontend React | Concluído: compila (tsc + vite build); 14 testes passam (formatação, datas/fuso, fluxo de reserva com API simulada). Não visto em navegador real |
| 5-7. Integração real, testes ponta a ponta, publicação | Pendentes: dependem das suas contas (Supabase, Cloud Run, Vercel). Ver docs/GUIA_INSTALACAO.md e docs/CHECKLIST_TESTES.md |

## Estrutura
- `backend/src/main/resources/db/migration/` migrations Flyway (V1__schema.sql, V2__rls.sql)
- `frontend/` React + TypeScript + Vite + Tailwind
- `supabase/storage_setup.sql` bucket de imagens (rodar no Supabase)
- `docs/` guia de instalação, API, segurança, checklist
- `database/tests/` scripts de teste (stub do Supabase + 18 verificações)

## Como rodar os testes do banco (precisa de PostgreSQL 16 + postgresql-contrib)
```
createdb kivora_test
psql -d kivora_test -f database/tests/00_supabase_stub.sql
psql -d kivora_test -f backend/src/main/resources/db/migration/V1__schema.sql
psql -d kivora_test -f backend/src/main/resources/db/migration/V2__rls.sql
psql -d kivora_test -f database/tests/01_schema_tests.sql
```
O arquivo `00_supabase_stub.sql` só existe para testes locais. No Supabase real o schema `auth` já existe; não o execute lá.

## Segurança (resumo)
O frontend só fala com o backend. O backend usa a conexão privilegiada (ignora RLS), então
valida o JWT e deriva o establishment_id de `establishment_members`, nunca do que o cliente envia.
A RLS fica como segunda barreira contra uso direto da API do Supabase.

## Backend: o que foi e o que não foi verificado
Verificado: AvailabilityEngine (Java puro) compilado com JDK 21 e 15 testes passando; sintaxe de todos os
arquivos Java (sem erros de sintaxe); 16 consultas SQL do backend executadas no PostgreSQL 16.
NÃO verificado: compilação Maven/Spring (sem acesso ao Maven Central neste ambiente), subida da aplicação,
validação de JWT real do Supabase, migrations no Supabase real, deploy no Cloud Run.
Primeiro passo na sua máquina: `mvn test` e `mvn spring-boot:run`. Se houver erro de compilação,
envie a mensagem completa para correção.

Guia completo: `docs/GUIA_INSTALACAO.md` · Contrato da API: `docs/API.md` · Segurança: `docs/SEGURANCA.md`
