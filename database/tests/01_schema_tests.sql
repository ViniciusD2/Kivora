\set ON_ERROR_STOP off
\set QUIET on
drop table if exists results; create table results(name text, ok boolean, detail text); grant all on results to public;
-- helper: roda SQL e espera erro (ok=true se falhou com o código esperado)
create or replace function pg_temp.expect_error(label text, stmt text, code text) returns void language plpgsql as $$
begin
  begin execute stmt; insert into results values (label, false, 'NÃO falhou');
  exception when others then
    insert into results values (label, sqlstate = code, 'sqlstate='||sqlstate||' '||sqlerrm);
  end;
end $$;

insert into auth.users values ('aaaaaaaa-0000-0000-0000-000000000001','dono1@x.com'),('bbbbbbbb-0000-0000-0000-000000000002','dono2@x.com');
insert into users(id,full_name,email) values
 ('aaaaaaaa-0000-0000-0000-000000000001','Dono 1','dono1@x.com'),('bbbbbbbb-0000-0000-0000-000000000002','Dono 2','dono2@x.com');
insert into establishments(id,slug,name,created_by) values
 ('11111111-1111-1111-1111-111111111111','studio-a','Studio A','aaaaaaaa-0000-0000-0000-000000000001'),
 ('22222222-2222-2222-2222-222222222222','barbearia-b','Barbearia B','bbbbbbbb-0000-0000-0000-000000000002');
insert into establishment_members values
 ('11111111-1111-1111-1111-111111111111','aaaaaaaa-0000-0000-0000-000000000001','owner'),
 ('22222222-2222-2222-2222-222222222222','bbbbbbbb-0000-0000-0000-000000000002','owner');
insert into services(id,establishment_id,name,price_cents,duration_minutes) values
 ('51111111-0000-0000-0000-000000000001','11111111-1111-1111-1111-111111111111','Corte',4000,30),
 ('52222222-0000-0000-0000-000000000001','22222222-2222-2222-2222-222222222222','Barba',3000,30);
insert into professionals(id,establishment_id,name) values
 ('61111111-0000-0000-0000-000000000001','11111111-1111-1111-1111-111111111111','Ana'),
 ('62222222-0000-0000-0000-000000000001','22222222-2222-2222-2222-222222222222','Bruno');
insert into customers(id,establishment_id,full_name,phone) values
 ('71111111-0000-0000-0000-000000000001','11111111-1111-1111-1111-111111111111','Cliente A','91999990001'),
 ('72222222-0000-0000-0000-000000000001','22222222-2222-2222-2222-222222222222','Cliente B','91999990002');

-- 1 agendamento válido 09:00-09:30
insert into appointments(establishment_id,customer_id,service_id,professional_id,starts_at,ends_at,price_cents,status)
values ('11111111-1111-1111-1111-111111111111','71111111-0000-0000-0000-000000000001','51111111-0000-0000-0000-000000000001','61111111-0000-0000-0000-000000000001','2026-11-10 12:00+00','2026-11-10 12:30+00',4000,'confirmed');
insert into results values ('agendamento válido inserido', true, '');

select pg_temp.expect_error('mesmo horário exato é bloqueado',
 $q$insert into appointments(establishment_id,customer_id,service_id,professional_id,starts_at,ends_at,price_cents)
    values ('11111111-1111-1111-1111-111111111111','71111111-0000-0000-0000-000000000001','51111111-0000-0000-0000-000000000001','61111111-0000-0000-0000-000000000001','2026-11-10 12:00+00','2026-11-10 12:30+00',4000)$q$, '23P01');
select pg_temp.expect_error('sobreposição parcial é bloqueada',
 $q$insert into appointments(establishment_id,customer_id,service_id,professional_id,starts_at,ends_at,price_cents)
    values ('11111111-1111-1111-1111-111111111111','71111111-0000-0000-0000-000000000001','51111111-0000-0000-0000-000000000001','61111111-0000-0000-0000-000000000001','2026-11-10 12:15+00','2026-11-10 12:45+00',4000)$q$, '23P01');

-- encostar é permitido
insert into appointments(establishment_id,customer_id,service_id,professional_id,starts_at,ends_at,price_cents)
values ('11111111-1111-1111-1111-111111111111','71111111-0000-0000-0000-000000000001','51111111-0000-0000-0000-000000000001','61111111-0000-0000-0000-000000000001','2026-11-10 12:30+00','2026-11-10 13:00+00',4000);
insert into results values ('horários encostados (12:30) são permitidos', true, '');

-- cancelado libera o horário
update appointments set status='cancelled' where starts_at='2026-11-10 12:00+00';
insert into appointments(establishment_id,customer_id,service_id,professional_id,starts_at,ends_at,price_cents)
values ('11111111-1111-1111-1111-111111111111','71111111-0000-0000-0000-000000000001','51111111-0000-0000-0000-000000000001','61111111-0000-0000-0000-000000000001','2026-11-10 12:00+00','2026-11-10 12:30+00',4000);
insert into results values ('cancelamento libera o horário para novo agendamento', true, '');

-- isolamento por FK composta: estab 1 tentando usar profissional/serviço/cliente do estab 2
select pg_temp.expect_error('FK composta bloqueia profissional de outro estabelecimento',
 $q$insert into appointments(establishment_id,customer_id,service_id,professional_id,starts_at,ends_at,price_cents)
    values ('11111111-1111-1111-1111-111111111111','71111111-0000-0000-0000-000000000001','51111111-0000-0000-0000-000000000001','62222222-0000-0000-0000-000000000001','2026-11-11 12:00+00','2026-11-11 12:30+00',1)$q$, '23503');
select pg_temp.expect_error('FK composta bloqueia serviço de outro estabelecimento',
 $q$insert into appointments(establishment_id,customer_id,service_id,professional_id,starts_at,ends_at,price_cents)
    values ('11111111-1111-1111-1111-111111111111','71111111-0000-0000-0000-000000000001','52222222-0000-0000-0000-000000000001','61111111-0000-0000-0000-000000000001','2026-11-11 12:00+00','2026-11-11 12:30+00',1)$q$, '23503');
select pg_temp.expect_error('FK composta bloqueia cliente de outro estabelecimento',
 $q$insert into appointments(establishment_id,customer_id,service_id,professional_id,starts_at,ends_at,price_cents)
    values ('11111111-1111-1111-1111-111111111111','72222222-0000-0000-0000-000000000001','51111111-0000-0000-0000-000000000001','61111111-0000-0000-0000-000000000001','2026-11-11 12:00+00','2026-11-11 12:30+00',1)$q$, '23503');
select pg_temp.expect_error('professional_services não liga serviço de outro estabelecimento',
 $q$insert into professional_services values ('11111111-1111-1111-1111-111111111111','61111111-0000-0000-0000-000000000001','52222222-0000-0000-0000-000000000001')$q$, '23503');

-- constraints de dados
select pg_temp.expect_error('horário com abertura >= fechamento é rejeitado',
 $q$insert into business_hours values ('11111111-1111-1111-1111-111111111111',1,true,'18:00','08:00',null,null)$q$, '23514');
select pg_temp.expect_error('slug inválido é rejeitado',
 $q$insert into establishments(slug,name,created_by) values ('Slug Inválido','X','aaaaaaaa-0000-0000-0000-000000000001')$q$, '23514');
select pg_temp.expect_error('telefone duplicado no mesmo estabelecimento é rejeitado',
 $q$insert into customers(establishment_id,full_name,phone) values ('11111111-1111-1111-1111-111111111111','Outro','91999990001')$q$, '23505');

-- RLS: papel "authenticated" como dono 1
set role authenticated;
select set_config('request.jwt.claim.sub','aaaaaaaa-0000-0000-0000-000000000001', false);
insert into results select 'RLS: dono 1 vê só o próprio estabelecimento', count(*)=1 and min(slug)='studio-a', 'vistos='||count(*) from establishments;
insert into results select 'RLS: dono 1 não vê clientes do estab 2', count(*)=1, 'vistos='||count(*) from customers;
insert into results select 'RLS: dono 1 não vê agendamentos do estab 2', bool_and(establishment_id='11111111-1111-1111-1111-111111111111'), 'vistos='||count(*) from appointments;
select pg_temp.expect_error('RLS: authenticated não consegue escrever direto (insert)',
 $q$insert into services(establishment_id,name,price_cents,duration_minutes) values ('11111111-1111-1111-1111-111111111111','Hack',1,30)$q$, '42501');
select pg_temp.expect_error('RLS: authenticated não consegue apagar direto',
 $q$delete from services$q$, '42501');
reset role;
set role anon;
select pg_temp.expect_error('RLS: anon não lê nada', $q$select * from establishments$q$, '42501');
reset role;

\set QUIET off
select case when ok then 'PASS' else 'FAIL' end as resultado, name, case when ok then '' else detail end as detalhe from results order by 1 desc, 2;
select count(*) filter (where ok) as passou, count(*) filter (where not ok) as falhou from results;
