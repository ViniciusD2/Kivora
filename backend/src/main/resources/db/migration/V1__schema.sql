-- Kivora · V1 · Schema base
-- Convenções: ids uuid; dinheiro em centavos (integer); instantes em timestamptz (UTC);
-- horários de funcionamento em "time" local do estabelecimento (establishments.timezone).
-- weekday: 0 = domingo ... 6 = sábado.

create extension if not exists btree_gist;
create extension if not exists pgcrypto;

create or replace function set_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;

-- Perfil do usuário (identidade e senha vivem em auth.users, gerido pelo Supabase Auth)
create table users (
  id          uuid primary key references auth.users(id) on delete cascade,
  full_name   text not null default '',
  email       text not null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table establishments (
  id           uuid primary key default gen_random_uuid(),
  slug         text not null unique
               check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) between 3 and 60),
  name         text not null check (char_length(name) between 2 and 120),
  category     text not null default 'outro',
  description  text,
  address      text,
  phone        text,
  email        text,
  logo_url     text,
  cover_url    text,
  timezone     text not null default 'America/Belem',
  created_by   uuid not null references users(id),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create table establishment_members (
  establishment_id uuid not null references establishments(id) on delete cascade,
  user_id          uuid not null references users(id) on delete cascade,
  role             text not null default 'staff' check (role in ('owner','admin','staff')),
  created_at       timestamptz not null default now(),
  primary key (establishment_id, user_id)
);
create index on establishment_members (user_id);

create table services (
  id               uuid primary key default gen_random_uuid(),
  establishment_id uuid not null references establishments(id) on delete cascade,
  name             text not null check (char_length(name) between 2 and 120),
  description      text,
  price_cents      integer not null check (price_cents >= 0),
  duration_minutes integer not null check (duration_minutes between 5 and 720),
  image_url        text,
  active           boolean not null default true,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  unique (establishment_id, id)          -- alvo das FKs compostas (isolamento entre tenants)
);
create index on services (establishment_id, active);

create table professionals (
  id               uuid primary key default gen_random_uuid(),
  establishment_id uuid not null references establishments(id) on delete cascade,
  name             text not null check (char_length(name) between 2 and 120),
  specialty        text,
  phone            text,
  email            text,
  photo_url        text,
  active           boolean not null default true,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  unique (establishment_id, id)
);
create index on professionals (establishment_id, active);

create table professional_services (
  establishment_id uuid not null,
  professional_id  uuid not null,
  service_id       uuid not null,
  primary key (professional_id, service_id),
  foreign key (establishment_id, professional_id) references professionals (establishment_id, id) on delete cascade,
  foreign key (establishment_id, service_id)      references services      (establishment_id, id) on delete cascade
);
create index on professional_services (service_id);

create table customers (
  id               uuid primary key default gen_random_uuid(),
  establishment_id uuid not null references establishments(id) on delete cascade,
  full_name        text not null check (char_length(full_name) between 2 and 120),
  phone            text not null,
  email            text,
  notes            text,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  unique (establishment_id, id),
  unique (establishment_id, phone)       -- mesmo telefone = mesmo cliente dentro do estabelecimento
);
create index on customers (establishment_id, lower(full_name));

create table business_hours (
  establishment_id uuid not null references establishments(id) on delete cascade,
  weekday          smallint not null check (weekday between 0 and 6),
  is_open          boolean not null default false,
  open_time        time,
  close_time       time,
  break_start      time,
  break_end        time,
  primary key (establishment_id, weekday),
  check (not is_open or (open_time is not null and close_time is not null and open_time < close_time)),
  check ((break_start is null and break_end is null)
      or (break_start is not null and break_end is not null and break_start < break_end))
);

create table professional_hours (
  establishment_id uuid not null,
  professional_id  uuid not null,
  weekday          smallint not null check (weekday between 0 and 6),
  is_working       boolean not null default true,
  start_time       time,
  end_time         time,
  break_start      time,
  break_end        time,
  primary key (professional_id, weekday),
  foreign key (establishment_id, professional_id) references professionals (establishment_id, id) on delete cascade,
  check (not is_working or (start_time is not null and end_time is not null and start_time < end_time)),
  check ((break_start is null and break_end is null)
      or (break_start is not null and break_end is not null and break_start < break_end))
);

-- Feriados, folgas e bloqueios pontuais. professional_id nulo = vale para o estabelecimento todo.
create table blocked_dates (
  id               uuid primary key default gen_random_uuid(),
  establishment_id uuid not null references establishments(id) on delete cascade,
  professional_id  uuid,
  starts_at        timestamptz not null,
  ends_at          timestamptz not null,
  reason           text,
  created_at       timestamptz not null default now(),
  foreign key (establishment_id, professional_id) references professionals (establishment_id, id) on delete cascade,
  check (ends_at > starts_at)
);
create index on blocked_dates (establishment_id, starts_at, ends_at);

create table appointments (
  id               uuid primary key default gen_random_uuid(),
  establishment_id uuid not null references establishments(id) on delete cascade,
  customer_id      uuid not null,
  service_id       uuid not null,
  professional_id  uuid not null,
  starts_at        timestamptz not null,
  ends_at          timestamptz not null,
  price_cents      integer not null check (price_cents >= 0),   -- preço congelado no momento da reserva
  status           text not null default 'pending'
                   check (status in ('pending','confirmed','completed','cancelled','no_show')),
  source           text not null default 'admin' check (source in ('admin','public')),
  notes            text,
  public_token     uuid not null default gen_random_uuid() unique,  -- "meus agendamentos" sem login
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  -- FKs compostas: impossível ligar um agendamento a cliente/serviço/profissional de OUTRO estabelecimento
  foreign key (establishment_id, customer_id)     references customers     (establishment_id, id),
  foreign key (establishment_id, service_id)      references services      (establishment_id, id),
  foreign key (establishment_id, professional_id) references professionals (establishment_id, id),
  check (ends_at > starts_at),
  -- PREVENÇÃO DE CONFLITOS NO BANCO: o mesmo profissional não pode ter dois
  -- agendamentos ativos com intervalos sobrepostos ([início, fim): encostar é permitido).
  constraint appointments_no_overlap
    exclude using gist (
      professional_id with =,
      tstzrange(starts_at, ends_at, '[)') with &&
    ) where (status in ('pending','confirmed','completed'))
);
create index on appointments (establishment_id, starts_at);
create index on appointments (customer_id, starts_at desc);
create index on appointments (professional_id, starts_at);

-- updated_at automático
do $$ declare t text; begin
  foreach t in array array['users','establishments','services','professionals','customers','appointments'] loop
    execute format('create trigger trg_%1$s_updated before update on %1$s for each row execute function set_updated_at()', t);
  end loop; end $$;
