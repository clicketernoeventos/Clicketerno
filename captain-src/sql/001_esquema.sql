-- ════════════════════════════════════════════════════════════════════
--  CAPTAIN EXPERIENCE by Click Eterno — 001: el esquema
--
--  Todas las tablas llevan el prefijo cx_ (igual que el muro y el rollo
--  llevan ce_): conviven en el mismo Postgres sin tocarse.
--
--  Reglas de oro de este esquema:
--   * Todo cuelga de un evento (event_id). Las relaciones entre mesa,
--     misión, envío, archivo y puntos son CLAVES COMPUESTAS
--     (event_id, id): la base misma impide mezclar eventos.
--   * Los puntos son un libro de movimientos que solo crece (cx_points).
--     No existe una columna "puntos" que alguien pueda pisar.
--   * Los tokens de acceso se guardan como hash (sha256), nunca en claro.
--   * Corre una sola vez y se puede volver a correr (idempotente).
-- ════════════════════════════════════════════════════════════════════

-- ── paquetes y plantillas visuales ──────────────────────────────────
create table if not exists public.cx_packages (
  id          text primary key check (id ~ '^[a-z0-9_]{2,30}$'),
  name        text not null,
  features    jsonb not null default '{}'::jsonb,   -- {"fotos": true, "ranking": true, ...}
  limits      jsonb not null default '{}'::jsonb,   -- {"mesas": 40, "mb_por_evento": 2000}
  active      boolean not null default true,
  created_at  timestamptz not null default now()
);

create table if not exists public.cx_themes (
  id                  text primary key check (id ~ '^[a-z0-9_]{2,30}$'),
  name                text not null,
  reveal              text not null default 'sobre'
                        check (reveal in ('sobre','caja','credencial','tarjeta')),
  colors              jsonb not null default '{}'::jsonb,
  fonts               jsonb not null default '{}'::jsonb,
  animation_settings  jsonb not null default '{}'::jsonb,
  background_settings jsonb not null default '{}'::jsonb,
  active              boolean not null default true,
  created_at          timestamptz not null default now()
);

-- ── personas con cuenta (admin, cliente, DJ) ────────────────────────
create table if not exists public.cx_profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  full_name   text,
  global_role text not null default 'user'
                check (global_role in ('superadmin','reseller','user')),
  created_at  timestamptz not null default now()
);

-- ── eventos ─────────────────────────────────────────────────────────
create table if not exists public.cx_events (
  id                 uuid primary key default gen_random_uuid(),
  slug               text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{2,39}$'),
  name               text not null check (char_length(name) between 2 and 120),
  honoree            text check (char_length(honoree) <= 120),
  event_type         text not null default 'quince'
                       check (event_type in ('quince','boda','cumple','corporativo','otro')),
  event_date         date,
  timezone           text not null default 'America/Argentina/Buenos_Aires',
  starts_at          timestamptz,
  ends_at            timestamptz,
  status             text not null default 'borrador'
                       check (status in ('borrador','programado','activo','pausado','finalizado','archivado')),
  package_id         text references public.cx_packages(id),
  theme_id           text references public.cx_themes(id),
  modes              text[] not null default array['secret_mission'],
  settings           jsonb not null default '{}'::jsonb,
  feature_overrides  jsonb not null default '{}'::jsonb,  -- pisa lo que diga el paquete
  retention_days     int not null default 30 check (retention_days between 1 and 365),
  created_by         uuid references auth.users(id) on delete set null,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  check (ends_at is null or starts_at is null or ends_at > starts_at)
);

-- quién puede qué en cada evento (cliente, DJ, operador)
create table if not exists public.cx_memberships (
  id          uuid primary key default gen_random_uuid(),
  event_id    uuid not null references public.cx_events(id) on delete cascade,
  user_id     uuid not null references auth.users(id) on delete cascade,
  role        text not null check (role in ('client','dj','operator')),
  permissions jsonb not null default '{}'::jsonb,
  created_at  timestamptz not null default now(),
  unique (event_id, user_id)
);
create index if not exists cx_memberships_user on public.cx_memberships(user_id);

-- ── mesas / equipos ─────────────────────────────────────────────────
create table if not exists public.cx_teams (
  id              uuid primary key default gen_random_uuid(),
  event_id        uuid not null references public.cx_events(id) on delete cascade,
  table_number    int  not null check (table_number between 1 and 500),
  table_name      text check (char_length(table_name) <= 60),
  captain_name    text check (char_length(captain_name) <= 60),
  team_name       text check (char_length(team_name) <= 40),
  avatar          text check (char_length(avatar) <= 30),
  color           text check (color ~ '^#[0-9a-fA-F]{6}$'),
  war_cry         text check (char_length(war_cry) <= 140),
  photo_path      text,
  status          text not null default 'pendiente'
                    check (status in ('pendiente','aceptada','activo')),
  first_access_at timestamptz,
  accepted_at     timestamptz,
  created_at      timestamptz not null default now(),
  unique (event_id, table_number),
  unique (event_id, id)
);
create index if not exists cx_teams_event on public.cx_teams(event_id);

-- el QR de cada mesa: solo el hash, jamás el token
create table if not exists public.cx_team_access_tokens (
  id          uuid primary key default gen_random_uuid(),
  event_id    uuid not null,
  team_id     uuid not null,
  token_hash  text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  expires_at  timestamptz,
  revoked_at  timestamptz,
  created_at  timestamptz not null default now(),
  foreign key (event_id, team_id) references public.cx_teams(event_id, id) on delete cascade
);
-- una sola llave viva por mesa
create unique index if not exists cx_tokens_una_viva
  on public.cx_team_access_tokens(team_id) where revoked_at is null;

-- la sesión temporal que se canjea por el QR
create table if not exists public.cx_captain_sessions (
  id                 uuid primary key default gen_random_uuid(),
  event_id           uuid not null,
  team_id            uuid not null,
  token_id           uuid references public.cx_team_access_tokens(id) on delete set null,
  session_token_hash text not null unique check (session_token_hash ~ '^[0-9a-f]{64}$'),
  device             text check (char_length(device) <= 200),
  created_at         timestamptz not null default now(),
  last_seen_at       timestamptz not null default now(),
  expires_at         timestamptz not null,
  revoked_at         timestamptz,
  foreign key (event_id, team_id) references public.cx_teams(event_id, id) on delete cascade
);
create index if not exists cx_sessions_team on public.cx_captain_sessions(team_id);

-- ── misiones ────────────────────────────────────────────────────────
-- la biblioteca (editable, global): no pertenece a ningún evento
create table if not exists public.cx_mission_templates (
  id             uuid primary key default gen_random_uuid(),
  title          text not null check (char_length(title) between 3 and 120),
  description    text check (char_length(description) <= 600),
  category       text not null check (category in ('fotografica','musical','secreta','emotiva','grupal')),
  response_type  text not null check (response_type in
                   ('confirmacion','foto','video','texto','opcion','numero','codigo','qr','animador')),
  difficulty     text not null default 'facil' check (difficulty in ('facil','media','dificil')),
  default_points int  not null default 100 check (default_points between 0 and 5000),
  icon           text default 'star',
  settings       jsonb not null default '{}'::jsonb,
  active         boolean not null default true,
  created_at     timestamptz not null default now()
);

create table if not exists public.cx_missions (
  id                 uuid primary key default gen_random_uuid(),
  event_id           uuid not null references public.cx_events(id) on delete cascade,
  template_id        uuid references public.cx_mission_templates(id) on delete set null,
  title              text not null check (char_length(title) between 3 and 120),
  description        text check (char_length(description) <= 600),
  icon               text default 'star',
  category           text not null default 'grupal'
                       check (category in ('fotografica','musical','secreta','emotiva','grupal','sorpresa')),
  difficulty         text not null default 'facil' check (difficulty in ('facil','media','dificil')),
  points             int  not null default 100 check (points between 0 and 5000),
  response_type      text not null check (response_type in
                       ('confirmacion','foto','video','texto','opcion','numero','codigo','qr','animador')),
  validation_type    text not null default 'operador' check (validation_type in ('auto','operador','ninguna')),
  unlock_at          timestamptz,
  expires_at         timestamptz,
  time_limit_seconds int check (time_limit_seconds between 10 and 86400),
  prereq_ids         uuid[] not null default '{}',
  max_attempts       int not null default 1 check (max_attempts between 1 and 20),
  table_numbers      int[],                        -- null = todas las mesas
  settings           jsonb not null default '{}'::jsonb,   -- PÚBLICO: opciones, pista, placeholder
  status             text not null default 'borrador' check (status in ('borrador','publicada','cerrada')),
  sort_order         int not null default 0,
  created_at         timestamptz not null default now(),
  unique (event_id, id),
  -- "auto" solo tiene sentido si el servidor puede corregir la respuesta
  check (validation_type <> 'auto' or response_type in ('opcion','numero','codigo','qr')),
  -- sin validación no hay puntos: nadie se asigna puntos solo
  check (validation_type <> 'ninguna' or points = 0),
  check (expires_at is null or unlock_at is null or expires_at > unlock_at)
);
create index if not exists cx_missions_event on public.cx_missions(event_id, sort_order);

-- la respuesta correcta vive APARTE y no tiene política de lectura para nadie
-- que no sea administrador: ni el capitán ni la pantalla pueden verla.
create table if not exists public.cx_mission_keys (
  mission_id uuid primary key references public.cx_missions(id) on delete cascade,
  answer     jsonb not null      -- {"valor":"..."} | {"valor":42,"tolerancia":0} | {"correcta":2}
);

create table if not exists public.cx_team_missions (
  id           uuid primary key default gen_random_uuid(),
  event_id     uuid not null,
  team_id      uuid not null,
  mission_id   uuid not null,
  status       text not null default 'disponible' check (status in
                 ('disponible','en_progreso','enviada','pendiente_aprobacion','completada','rechazada','expirada')),
  started_at   timestamptz,
  deadline_at  timestamptz,
  submitted_at timestamptz,
  completed_at timestamptz,
  attempts     int not null default 0 check (attempts >= 0),
  unique (team_id, mission_id),
  foreign key (event_id, team_id)    references public.cx_teams(event_id, id)    on delete cascade,
  foreign key (event_id, mission_id) references public.cx_missions(event_id, id) on delete cascade
);
create index if not exists cx_team_missions_mission on public.cx_team_missions(mission_id);

create table if not exists public.cx_mission_submissions (
  id               uuid primary key default gen_random_uuid(),
  event_id         uuid not null,
  team_id          uuid not null,
  mission_id       uuid not null,
  response_data    jsonb not null default '{}'::jsonb,
  status           text not null default 'pendiente'
                     check (status in ('pendiente','aprobada','rechazada')),
  idempotency_key  text not null check (char_length(idempotency_key) between 8 and 80),
  reviewed_by      uuid references auth.users(id) on delete set null,
  reviewed_at      timestamptz,
  rejection_reason text check (char_length(rejection_reason) <= 300),
  created_at       timestamptz not null default now(),
  unique (event_id, id),
  unique (team_id, idempotency_key),     -- reintento por mala conexión = mismo envío
  foreign key (event_id, team_id)    references public.cx_teams(event_id, id)    on delete cascade,
  foreign key (event_id, mission_id) references public.cx_missions(event_id, id) on delete cascade
);
create index if not exists cx_subs_pend on public.cx_mission_submissions(event_id, status, created_at);
create index if not exists cx_subs_team on public.cx_mission_submissions(team_id, mission_id);

-- ── fotos y videos (los archivos viven en Storage, privados) ────────
create table if not exists public.cx_media (
  id                uuid primary key default gen_random_uuid(),
  event_id          uuid not null,
  team_id           uuid not null,
  mission_id        uuid,
  submission_id     uuid,
  storage_path      text not null unique,
  media_type        text not null check (media_type in ('foto','video')),
  mime              text not null,
  file_size         bigint not null check (file_size > 0),
  content_hash      text check (content_hash ~ '^[0-9a-f]{64}$'),
  status            text not null default 'reservado'
                      check (status in ('reservado','subido','eliminado')),
  moderation_status text not null default 'pendiente'
                      check (moderation_status in ('pendiente','aprobada','rechazada')),
  screen_ok         boolean not null default false,   -- autorizada para la pantalla gigante
  consent_at        timestamptz not null,             -- consentimiento informado de quien subió
  points            int not null default 0,
  created_at        timestamptz not null default now(),
  uploaded_at       timestamptz,
  foreign key (event_id, team_id)       references public.cx_teams(event_id, id)               on delete cascade,
  foreign key (event_id, mission_id)    references public.cx_missions(event_id, id)            on delete set null (mission_id),
  foreign key (event_id, submission_id) references public.cx_mission_submissions(event_id, id) on delete set null (submission_id)
);
create index if not exists cx_media_event on public.cx_media(event_id, moderation_status);
create unique index if not exists cx_media_duplicada
  on public.cx_media(team_id, mission_id, content_hash)
  where content_hash is not null and status <> 'eliminado';

-- ── puntos: libro de movimientos, solo se agrega ────────────────────
create table if not exists public.cx_points (
  id              uuid primary key default gen_random_uuid(),
  event_id        uuid not null,
  team_id         uuid not null,
  amount          int  not null check (amount <> 0 and amount between -5000 and 5000),
  reason          text not null check (char_length(reason) between 3 and 200),
  source_type     text not null check (source_type in ('mision','ajuste','trivia','ruleta','bono','voto')),
  source_id       uuid,
  idempotency_key text not null check (char_length(idempotency_key) between 8 and 120),
  created_by      uuid references auth.users(id) on delete set null,
  created_at      timestamptz not null default now(),
  unique (event_id, idempotency_key),
  foreign key (event_id, team_id) references public.cx_teams(event_id, id) on delete cascade
);
create index if not exists cx_points_team on public.cx_points(team_id);
create index if not exists cx_points_event on public.cx_points(event_id, created_at);
-- una misión paga UNA vez por mesa, pase lo que pase con la red
create unique index if not exists cx_points_una_mision
  on public.cx_points(team_id, source_id) where source_type = 'mision' and amount > 0;

-- ── avisos, estado en vivo, auditoría, límites de uso ───────────────
create table if not exists public.cx_notifications (
  id         uuid primary key default gen_random_uuid(),
  event_id   uuid not null references public.cx_events(id) on delete cascade,
  team_id    uuid,                         -- null = para todas las mesas
  title      text not null check (char_length(title) between 1 and 80),
  message    text check (char_length(message) <= 300),
  type       text not null default 'info' check (type in ('info','puntos','mision','alerta','premio')),
  created_at timestamptz not null default now(),
  foreign key (event_id, team_id) references public.cx_teams(event_id, id) on delete cascade
);
create index if not exists cx_notif_event on public.cx_notifications(event_id, created_at desc);

create table if not exists public.cx_live_state (
  event_id         uuid primary key references public.cx_events(id) on delete cascade,
  active_scene     text not null default 'espera',
  ranking_visible  boolean not null default false,
  paused           boolean not null default false,
  display_settings jsonb not null default '{}'::jsonb,
  updated_at       timestamptz not null default now()
);

create table if not exists public.cx_audit_logs (
  id         bigint generated always as identity primary key,
  event_id   uuid references public.cx_events(id) on delete cascade,
  user_id    uuid,
  actor      text not null,                -- 'admin' | 'operador' | 'capitan:<mesa>' | 'sistema'
  action     text not null,
  metadata   jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists cx_audit_event on public.cx_audit_logs(event_id, created_at desc);

create table if not exists public.cx_rate_limits (
  bucket  text not null,
  clave   text not null,
  ventana bigint not null,
  n       int not null default 1,
  creada  timestamptz not null default now(),
  primary key (bucket, clave, ventana)
);

-- ── el libro de puntos no se edita ni se borra ──────────────────────
create or replace function public.cx_points_inmutable() returns trigger
language plpgsql as $f$
begin
  if tg_op = 'UPDATE' then
    raise exception 'cx_points solo se agrega: para corregir, un movimiento nuevo' using errcode = '42501';
  end if;
  -- el borrado solo vale cuando se va el evento entero (cascada)
  if exists (select 1 from public.cx_events where id = old.event_id) then
    raise exception 'cx_points no se borra' using errcode = '42501';
  end if;
  return old;
end $f$;
drop trigger if exists cx_points_inmutable on public.cx_points;
create trigger cx_points_inmutable before update or delete on public.cx_points
  for each row execute function public.cx_points_inmutable();

-- updated_at del evento
create or replace function public.cx_tocar_evento() returns trigger
language plpgsql as $f$
begin new.updated_at := now(); return new; end $f$;
drop trigger if exists cx_events_tocar on public.cx_events;
create trigger cx_events_tocar before update on public.cx_events
  for each row execute function public.cx_tocar_evento();

-- cada cuenta nueva de Supabase Auth nace con su perfil (siempre 'user')
create or replace function public.cx_perfil_nuevo() returns trigger
language plpgsql security definer set search_path = public as $f$
begin
  insert into public.cx_profiles(id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email,'@',1)))
  on conflict (id) do nothing;
  return new;
end $f$;
do $t$
begin
  execute 'drop trigger if exists cx_perfil_nuevo on auth.users';
  execute 'create trigger cx_perfil_nuevo after insert on auth.users
           for each row execute function public.cx_perfil_nuevo()';
exception when insufficient_privilege then
  raise notice 'PENDIENTE: no pude crear el disparador sobre auth.users; los perfiles se crean al primer ingreso (cx_mi_perfil).';
end $t$;
