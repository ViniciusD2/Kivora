-- Kivora · V2 · Row Level Security
--
-- MODELO DE SEGURANÇA (resumo; detalhes em docs/SEGURANCA.md)
--  1. O frontend NUNCA fala direto com as tabelas. Ele chama o backend Spring Boot.
--  2. O backend conecta como role privilegiada (contorna RLS) e por isso faz a autorização
--     por estabelecimento no código: o establishment_id vem da tabela establishment_members
--     a partir do user_id do JWT validado, jamais de um valor livre enviado pelo cliente.
--  3. Mesmo assim ativamos RLS em todas as tabelas: se alguém usar a anon key / um JWT de
--     usuário diretamente contra a API REST do Supabase (PostgREST), só enxerga o que é seu.
--     A role "anon" não recebe nenhuma permissão. Escritas ficam exclusivamente com o backend.

create or replace function is_member(est uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from establishment_members m
                  where m.establishment_id = est and m.user_id = auth.uid());
$$;

do $$ declare t text; begin
  foreach t in array array['users','establishments','establishment_members','services','professionals',
    'professional_services','customers','business_hours','professional_hours','blocked_dates','appointments']
  loop
    execute format('alter table %I enable row level security', t);
  end loop; end $$;

revoke all on all tables in schema public from anon;
revoke all on all tables in schema public from authenticated;
grant select on all tables in schema public to authenticated;   -- leitura filtrada pelas policies abaixo
revoke all on function is_member(uuid) from public;
grant execute on function is_member(uuid) to authenticated;

create policy users_self_read on users for select to authenticated using (id = auth.uid());

create policy est_member_read on establishments for select to authenticated using (is_member(id));
create policy members_read on establishment_members for select to authenticated
  using (user_id = auth.uid() or is_member(establishment_id));

do $$ declare t text; begin
  foreach t in array array['services','professionals','professional_services','customers',
    'business_hours','professional_hours','blocked_dates','appointments']
  loop
    execute format('create policy %I on %I for select to authenticated using (is_member(establishment_id))',
                   t || '_member_read', t);
  end loop; end $$;
