# Como a segurança da Kivora funciona

1. **Autenticação**: o Supabase Auth emite um JWT. O backend valida assinatura, expiração, emissor
   (`SUPABASE_URL/auth/v1`) e audiência (`authenticated`). Sem token válido, toda rota `/api/**`
   (exceto `/api/public/**`) devolve 401.
2. **Autorização por estabelecimento**: o backend conecta ao banco com a role `postgres`, que ignora RLS.
   Por isso a regra mora no código: `TenantResolver` procura em `establishment_members` o vínculo do
   usuário do JWT. O header `X-Establishment-Id` só escolhe entre estabelecimentos **do próprio usuário**;
   se não houver vínculo, 403. Todas as consultas filtram por `establishment_id` vindo do Tenant.
3. **Perfis**: `owner`/`admin` alteram configurações; `staff` opera agenda e clientes.
4. **Banco como última barreira**: FKs compostas `(establishment_id, id)` impedem ligar registros de
   estabelecimentos diferentes; RLS bloqueia `anon` e limita `authenticated` à leitura do próprio tenant.
5. **Conflito de horário**: validação no backend + `EXCLUDE USING gist` no PostgreSQL (decisão final, mesmo
   com requisições simultâneas).
6. **Público**: `/api/public/**` identifica o negócio só pelo slug, expõe apenas dados de vitrine e tem
   limite de requisições por IP (em memória, por instância).
7. **Segredos**: nenhuma chave no frontend ou no GitHub. Variáveis de ambiente / Secret Manager.
   A anon key do Supabase é pública por natureza; a service_role NÃO é usada.

Limitações conhecidas: rate limit por instância; token de "meus agendamentos" é um UUID aleatório
(quem tem o link acessa aquele agendamento); sem verificação de e-mail do cliente final no MVP.
