-- ════════════════════════════════════════════════════════════════════
--  CAPTAIN EXPERIENCE — 002: seguridad (funciones comunes, RLS, permisos)
--
--  Modelo, en una línea por actor:
--   * Capitán: SIN cuenta, SIN acceso a tablas. Solo llama a funciones
--     cx_* con su sesión; cada función valida la sesión adentro.
--   * Superadmin: cuenta de Auth + cx_profiles.global_role = 'superadmin'.
--   * Cliente / DJ / operador: cuenta de Auth + fila en cx_memberships.
--   * Pantalla gigante: sin cuenta, solo funciones de lectura (Fase 2).
--   * RLS prendido en TODAS las tablas. Para anon no hay ninguna política.
-- ════════════════════════════════════════════════════════════════════

-- ── utilidades (no se exponen) ──────────────────────────────────────
create or replace function public.cx_hash(t text) returns text
language sql immutable parallel safe as
$$ select encode(sha256(convert_to(t, 'UTF8')), 'hex') $$;

-- 244 bits de azar del generador criptográfico de Postgres
create or replace function public.cx_nuevo_secreto() returns text
language sql volatile as
$$ select replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '') $$;

create or replace function public.cx_ip() returns text
language plpgsql stable as $f$
declare h jsonb;
begin
  begin h := nullif(current_setting('request.headers', true), '')::jsonb;
  exception when others then h := null; end;
  return coalesce(nullif(trim(split_part(coalesce(h->>'x-forwarded-for', h->>'cf-connecting-ip', ''), ',', 1)), ''), 'sin-ip');
end $f$;

-- Cuenta intentos por ventana fija. Devuelve false cuando se pasó del tope.
-- OJO: quien la llama NO debe levantar un error después de contar (un error
-- deshace el conteo): las funciones del capitán devuelven {ok:false,...}.
create or replace function public.cx_limitar(p_bucket text, p_clave text, p_max int, p_seg int)
returns boolean language plpgsql security definer set search_path = public as $f$
declare v_v bigint := floor(extract(epoch from now()) / p_seg); v_n int;
begin
  insert into cx_rate_limits(bucket, clave, ventana) values (p_bucket, p_clave, v_v)
  on conflict (bucket, clave, ventana) do update set n = cx_rate_limits.n + 1
  returning n into v_n;
  if random() < 0.02 then
    delete from cx_rate_limits where creada < now() - interval '1 day';
  end if;
  return v_n <= p_max;
end $f$;

-- ── quién es quién ──────────────────────────────────────────────────
create or replace function public.cx_es_superadmin() returns boolean
language sql stable security definer set search_path = public as
$$ select exists (select 1 from cx_profiles where id = auth.uid() and global_role = 'superadmin') $$;

create or replace function public.cx_rol_en(p_event uuid) returns text
language sql stable security definer set search_path = public as
$$ select case when cx_es_superadmin() then 'superadmin'
               else (select role from cx_memberships where event_id = p_event and user_id = auth.uid()) end $$;

-- ver el evento (cliente, DJ, operador, superadmin)
create or replace function public.cx_puede_ver(p_event uuid) returns boolean
language sql stable security definer set search_path = public as
$$ select coalesce(cx_rol_en(p_event) is not null, false) $$;

-- operar el evento: aprobar, sumar puntos, moderar (DJ, operador, superadmin)
create or replace function public.cx_puede_operar(p_event uuid) returns boolean
language sql stable security definer set search_path = public as
$$ select coalesce(cx_rol_en(p_event) in ('superadmin','dj','operator'), false) $$;

-- Una función de paquete/feature: lo que diga el evento pisa lo del paquete.
-- Si no está definida en ningún lado, está apagada.
create or replace function public.cx_feature(p_event uuid, p_flag text) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(
    (e.feature_overrides ->> p_flag)::boolean,
    (pk.features ->> p_flag)::boolean,
    false)
  from cx_events e left join cx_packages pk on pk.id = e.package_id
  where e.id = p_event
$$;

-- ── prender RLS en todo y cerrar la puerta ──────────────────────────
do $rls$
declare t text;
begin
  for t in select unnest(array[
    'cx_packages','cx_themes','cx_profiles','cx_events','cx_memberships','cx_teams',
    'cx_team_access_tokens','cx_captain_sessions','cx_mission_templates','cx_missions',
    'cx_mission_keys','cx_team_missions','cx_mission_submissions','cx_media','cx_points',
    'cx_notifications','cx_live_state','cx_audit_logs','cx_rate_limits'])
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public, anon, authenticated', t);
  end loop;
end $rls$;

-- ── políticas: solo para cuentas reales (authenticated) ─────────────
-- Cada una se borra y se vuelve a crear: el archivo se puede correr de nuevo.
do $pol$
declare r record;
begin
  for r in
    select * from (values
      -- tabla, nombre, comando, using, with check
      ('cx_packages',          'leer',    'select', 'true', null),
      ('cx_themes',            'leer',    'select', 'true', null),
      ('cx_mission_templates', 'leer',    'select', 'true', null),
      ('cx_profiles',          'leer',    'select', 'id = auth.uid() or public.cx_es_superadmin()', null),
      ('cx_events',            'leer',    'select', 'public.cx_puede_ver(id)', null),
      ('cx_memberships',       'leer',    'select', 'user_id = auth.uid() or public.cx_es_superadmin()', null),
      ('cx_teams',             'leer',    'select', 'public.cx_puede_ver(event_id)', null),
      ('cx_missions',          'leer',    'select', 'public.cx_puede_ver(event_id)', null),
      ('cx_team_missions',     'leer',    'select', 'public.cx_puede_operar(event_id)', null),
      ('cx_mission_submissions','leer',   'select', 'public.cx_puede_operar(event_id)', null),
      ('cx_media',             'leer',    'select', 'public.cx_puede_operar(event_id)', null),
      ('cx_points',            'leer',    'select', 'public.cx_puede_operar(event_id)', null),
      ('cx_notifications',     'leer',    'select', 'public.cx_puede_operar(event_id)', null),
      ('cx_live_state',        'leer',    'select', 'public.cx_puede_ver(event_id)', null),
      ('cx_audit_logs',        'leer',    'select', 'public.cx_puede_operar(event_id)', null),
      -- el superadmin escribe configuración directo; todo lo demás va por función
      ('cx_packages',          'admin',   'all', 'public.cx_es_superadmin()', 'public.cx_es_superadmin()'),
      ('cx_themes',            'admin',   'all', 'public.cx_es_superadmin()', 'public.cx_es_superadmin()'),
      ('cx_mission_templates', 'admin',   'all', 'public.cx_es_superadmin()', 'public.cx_es_superadmin()'),
      ('cx_events',            'admin',   'all', 'public.cx_es_superadmin()', 'public.cx_es_superadmin()'),
      ('cx_memberships',       'admin',   'all', 'public.cx_es_superadmin()', 'public.cx_es_superadmin()'),
      ('cx_teams',             'admin',   'all', 'public.cx_es_superadmin()', 'public.cx_es_superadmin()'),
      ('cx_missions',          'admin',   'all', 'public.cx_es_superadmin()', 'public.cx_es_superadmin()'),
      ('cx_mission_keys',      'admin',   'all', 'public.cx_es_superadmin()', 'public.cx_es_superadmin()')
    ) as x(tabla, nombre, cmd, usando, chequeo)
  loop
    execute format('drop policy if exists %I on public.%I', 'cx ' || r.nombre || ' ' || r.cmd, r.tabla);
    execute format('create policy %I on public.%I for %s to authenticated using (%s)%s',
      'cx ' || r.nombre || ' ' || r.cmd, r.tabla, r.cmd, r.usando,
      case when r.chequeo is null then '' else ' with check (' || r.chequeo || ')' end);
  end loop;
end $pol$;

-- permisos de tabla: lectura donde hay política de lectura, escritura solo
-- donde el superadmin edita configuración. Los puntos, envíos, archivos, tokens
-- y sesiones NO se pueden escribir desde el navegador de nadie.
grant select on public.cx_packages, public.cx_themes, public.cx_mission_templates,
  public.cx_profiles, public.cx_events, public.cx_memberships, public.cx_teams,
  public.cx_missions, public.cx_team_missions, public.cx_mission_submissions,
  public.cx_media, public.cx_points, public.cx_notifications, public.cx_live_state,
  public.cx_audit_logs to authenticated;
grant insert, update, delete on public.cx_packages, public.cx_themes,
  public.cx_mission_templates, public.cx_events, public.cx_memberships, public.cx_teams,
  public.cx_missions to authenticated;
grant select, insert, update, delete on public.cx_mission_keys to authenticated;

-- ── funciones: por defecto Postgres las deja abiertas a todo el mundo ──
revoke all on function public.cx_hash(text), public.cx_nuevo_secreto(), public.cx_ip(),
  public.cx_limitar(text, text, int, int) from public, anon, authenticated;
grant execute on function public.cx_es_superadmin(), public.cx_rol_en(uuid),
  public.cx_puede_ver(uuid), public.cx_puede_operar(uuid), public.cx_feature(uuid, text)
  to authenticated;
revoke all on function public.cx_es_superadmin(), public.cx_rol_en(uuid),
  public.cx_puede_ver(uuid), public.cx_puede_operar(uuid), public.cx_feature(uuid, text)
  from public, anon;
