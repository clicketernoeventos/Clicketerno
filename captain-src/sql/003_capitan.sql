-- ════════════════════════════════════════════════════════════════════
--  CAPTAIN EXPERIENCE — 003: lo que puede hacer un capitán
--
--  El capitán no tiene cuenta ni toca tablas: llama a estas funciones con
--  la "sesión" que recibió al escanear su QR. Cada función:
--    1. valida la sesión en el servidor (hash, vencimiento, revocación),
--    2. valida el estado del evento (activo, pausado, finalizado...),
--    3. hace TODO en una sola transacción (puntos incluidos),
--    4. devuelve {ok:true,...} o {ok:false,error:'codigo'}. Los errores
--       esperados NO son excepciones: así los contadores de límite de uso
--       no se deshacen cuando algo sale mal.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.cx_err(p_codigo text, p_extra jsonb default '{}'::jsonb) returns jsonb
language sql immutable as
$$ select jsonb_build_object('ok', false, 'error', p_codigo) || p_extra $$;

-- texto sin caracteres de control y con tope de largo
create or replace function public.cx_limpiar(t text, p_max int) returns text
language sql immutable as
$$ select nullif(left(btrim(regexp_replace(coalesce(t, ''), '[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]', '', 'g')), p_max), '') $$;

-- para comparar códigos secretos: sin acentos, sin mayúsculas, sin espacios de más
create or replace function public.cx_norm(t text) returns text
language sql immutable as
$$ select regexp_replace(lower(translate(btrim(coalesce(t, '')),
     'ÁÉÍÓÚÜÑáéíóúüñ', 'AEIOUUNaeiouun')), '\s+', ' ', 'g') $$;

create or replace function public.cx_auditar(p_event uuid, p_user uuid, p_actor text, p_accion text, p_meta jsonb default '{}'::jsonb)
returns void language sql security definer set search_path = public as
$$ insert into cx_audit_logs(event_id, user_id, actor, action, metadata) values (p_event, p_user, p_actor, p_accion, coalesce(p_meta, '{}'::jsonb)) $$;

-- ── la sesión del capitán ───────────────────────────────────────────
create or replace function public.cx_sesion(p_sesion text) returns public.cx_captain_sessions
language plpgsql security definer set search_path = public as $f$
declare s public.cx_captain_sessions;
begin
  if p_sesion is null or length(p_sesion) not between 32 and 200 then return null; end if;
  select * into s from cx_captain_sessions
   where session_token_hash = cx_hash(p_sesion) and revoked_at is null and expires_at > now();
  if s.id is null then return null; end if;
  -- el evento archivado cierra todo
  if exists (select 1 from cx_events where id = s.event_id and status = 'archivado') then return null; end if;
  if s.last_seen_at < now() - interval '20 seconds' then
    update cx_captain_sessions set last_seen_at = now(), expires_at = now() + interval '48 hours' where id = s.id;
  end if;
  return s;
end $f$;

-- ── estado de una misión para una mesa (una sola fuente de verdad) ──
create or replace function public.cx_mision_estado(m public.cx_missions, tm public.cx_team_missions, p_team uuid)
returns text language plpgsql stable security definer set search_path = public as $f$
begin
  if tm.id is not null and tm.status in ('completada','pendiente_aprobacion','enviada') then return tm.status; end if;
  if m.status = 'cerrada' or (m.expires_at is not null and m.expires_at <= now()) then return 'expirada'; end if;
  if tm.id is not null and tm.deadline_at is not null and tm.deadline_at <= now() then return 'expirada'; end if;
  if (m.unlock_at is not null and m.unlock_at > now())
     or exists (select 1 from unnest(m.prereq_ids) pr
                 where not exists (select 1 from cx_team_missions x
                                    where x.team_id = p_team and x.mission_id = pr and x.status = 'completada'))
  then return 'bloqueada'; end if;
  if tm.id is null then return 'disponible'; end if;
  return tm.status;
end $f$;

-- ── ranking ─────────────────────────────────────────────────────────
create or replace function public.cx_clave_desempate(p_crit text, p_comp int, p_ult timestamptz) returns double precision
language sql immutable as $$
  select case p_crit when 'misiones' then -p_comp::double precision
                     when 'rapidez'  then coalesce(extract(epoch from p_ult), 1e12)
                     else 0 end
$$;

create or replace function public.cx_ranking_filas(p_event uuid)
returns table(team_id uuid, table_number int, team_name text, avatar text, color text,
              points int, completed int, pos int, delta int)
language sql stable security definer set search_path = public as $f$
  with cfg as (
    select coalesce(settings->'tiebreak', '["misiones","rapidez"]'::jsonb) tb from cx_events where id = p_event),
  base as (
    select t.id, t.table_number, coalesce(t.team_name, 'Mesa ' || t.table_number) nm, t.avatar, t.color,
           coalesce(sum(p.amount), 0)::int pts,
           coalesce(sum(p.amount) filter (where p.created_at <= now() - interval '10 minutes'), 0)::int pts_prev,
           (count(*) filter (where p.source_type = 'mision' and p.amount > 0))::int comp,
           (count(*) filter (where p.source_type = 'mision' and p.amount > 0 and p.created_at <= now() - interval '10 minutes'))::int comp_prev,
           max(p.created_at) filter (where p.amount > 0) ult,
           max(p.created_at) filter (where p.amount > 0 and p.created_at <= now() - interval '10 minutes') ult_prev
      from cx_teams t left join cx_points p on p.team_id = t.id
     where t.event_id = p_event and t.status in ('aceptada','activo')
     group by t.id),
  r as (
    select b.*,
      row_number() over (order by pts desc,
        cx_clave_desempate(cfg.tb->>0, comp, ult), cx_clave_desempate(cfg.tb->>1, comp, ult), table_number)::int pos,
      row_number() over (order by pts_prev desc,
        cx_clave_desempate(cfg.tb->>0, comp_prev, ult_prev), cx_clave_desempate(cfg.tb->>1, comp_prev, ult_prev), table_number)::int pos_prev
    from base b cross join cfg)
  select id, table_number, nm, avatar, color, pts, comp, pos,
         case when pts_prev = 0 then 0 else pos_prev - pos end
    from r order by pos
$f$;

-- ¿el ranking se muestra? paquete + modalidad + estado del evento
create or replace function public.cx_ranking_visible(p_event uuid) returns boolean
language sql stable security definer set search_path = public as $f$
  select cx_feature(e.id, 'ranking') and case coalesce(e.settings->>'ranking_mode', 'siempre')
           when 'siempre' then true
           when 'dj'      then coalesce((select ranking_visible from cx_live_state where event_id = e.id), false)
           else e.status = 'finalizado' end
  from cx_events e where e.id = p_event
$f$;

-- ── 1. canjear el QR por una sesión ─────────────────────────────────
create or replace function public.cx_canjear(p_slug text, p_mesa int, p_token text, p_dispositivo text default null)
returns jsonb language plpgsql security definer set search_path = public as $f$
declare
  v_ip text := cx_ip();
  v_ev public.cx_events; v_tk public.cx_team_access_tokens; v_team public.cx_teams;
  v_sesion text; v_viejas int;
begin
  -- tope generoso por IP: todo un salón entra por la misma wifi
  if not cx_limitar('canje', v_ip, 300, 600) then return cx_err('demasiados_intentos'); end if;

  if p_token is null or length(p_token) not between 32 and 200 or p_mesa is null then
    perform cx_limitar('canje_fallo', v_ip, 20, 600);
    return cx_err('enlace_invalido');
  end if;

  select t.* into v_tk from cx_team_access_tokens t
   where t.token_hash = cx_hash(p_token) and t.revoked_at is null
     and (t.expires_at is null or t.expires_at > now());
  if v_tk.id is not null then
    select * into v_team from cx_teams where id = v_tk.team_id and event_id = v_tk.event_id;
    select * into v_ev from cx_events where id = v_tk.event_id;
  end if;

  -- el token tiene que corresponder al evento Y a la mesa del enlace:
  -- cambiar el número de mesa o el evento en la dirección no sirve de nada
  if v_tk.id is null or v_ev.slug <> lower(coalesce(p_slug, '')) or v_team.table_number <> p_mesa then
    if not cx_limitar('canje_fallo', v_ip, 20, 600) then return cx_err('demasiados_intentos'); end if;
    return cx_err('enlace_invalido');
  end if;
  if v_ev.status in ('borrador','archivado') then return cx_err('evento_no_disponible'); end if;

  -- como mucho 10 sesiones vivas por mesa: la más vieja se cae
  select count(*) into v_viejas from cx_captain_sessions
   where team_id = v_team.id and revoked_at is null and expires_at > now();
  if v_viejas >= 10 then
    update cx_captain_sessions set revoked_at = now()
     where id in (select id from cx_captain_sessions
                   where team_id = v_team.id and revoked_at is null and expires_at > now()
                   order by last_seen_at limit v_viejas - 9);
  end if;

  v_sesion := cx_nuevo_secreto();
  insert into cx_captain_sessions(event_id, team_id, token_id, session_token_hash, device, expires_at)
  values (v_ev.id, v_team.id, v_tk.id, cx_hash(v_sesion), cx_limpiar(p_dispositivo, 200), now() + interval '48 hours');

  if v_team.first_access_at is null then
    update cx_teams set first_access_at = now() where id = v_team.id;
    perform cx_auditar(v_ev.id, null, 'capitan:' || v_team.table_number, 'primer_acceso', '{}'::jsonb);
  end if;
  return jsonb_build_object('ok', true, 'sesion', v_sesion);
end $f$;

-- ── 2. el estado completo de la mesa ────────────────────────────────
create or replace function public.cx_estado(p_sesion text) returns jsonb
language plpgsql security definer set search_path = public as $f$
declare
  s public.cx_captain_sessions := public.cx_sesion(p_sesion);
  e public.cx_events; t public.cx_teams; th public.cx_themes; pk public.cx_packages;
  v_pts int; v_comp int; v_niveles jsonb; v_nivel jsonb; v_sig jsonb;
  v_misiones jsonb; v_avisos jsonb; v_rank jsonb; v_visible boolean; v_pos int; v_total int;
  v_feat jsonb;
begin
  if s.id is null then return cx_err('sesion_invalida'); end if;
  select * into e from cx_events where id = s.event_id;
  select * into t from cx_teams where id = s.team_id;
  select * into th from cx_themes where id = e.theme_id;
  select * into pk from cx_packages where id = e.package_id;
  v_feat := coalesce(pk.features, '{}'::jsonb) || coalesce(e.feature_overrides, '{}'::jsonb);

  select coalesce(sum(amount), 0)::int,
         (count(*) filter (where source_type = 'mision' and amount > 0))::int
    into v_pts, v_comp from cx_points where team_id = t.id;

  v_niveles := coalesce(e.settings->'levels', '[{"nombre":"Recluta","min":0},{"nombre":"Capitán","min":300},{"nombre":"Capitán de élite","min":700},{"nombre":"Leyenda de la fiesta","min":1200}]'::jsonb);
  select x.value into v_nivel from jsonb_array_elements(v_niveles) x
   where (x.value->>'min')::int <= v_pts order by (x.value->>'min')::int desc limit 1;
  select x.value into v_sig from jsonb_array_elements(v_niveles) x
   where (x.value->>'min')::int > v_pts order by (x.value->>'min')::int limit 1;

  select coalesce(jsonb_agg(jsonb_build_object(
      'id', m.id, 'titulo', m.title,
      'descripcion', case when q.st = 'bloqueada' then null else m.description end,
      'icono', m.icon, 'categoria', m.category, 'dificultad', m.difficulty, 'puntos', m.points,
      'tipo', m.response_type, 'requiere_aprobacion', m.validation_type = 'operador',
      'estado', q.st, 'desbloquea', m.unlock_at, 'vence', m.expires_at,
      'limite_seg', m.time_limit_seconds, 'limite_hasta', tm.deadline_at,
      'intentos', coalesce(tm.attempts, 0), 'max_intentos', m.max_attempts,
      'ajustes', case when q.st = 'bloqueada' then '{}'::jsonb else m.settings end,
      'motivo', (select ms.rejection_reason from cx_mission_submissions ms
                  where ms.team_id = t.id and ms.mission_id = m.id and ms.status = 'rechazada'
                  order by ms.created_at desc limit 1)
    ) order by m.sort_order, m.created_at), '[]'::jsonb)
  into v_misiones
  from cx_missions m
  left join cx_team_missions tm on tm.team_id = t.id and tm.mission_id = m.id
  cross join lateral (select cx_mision_estado(m, tm, t.id) st) q
  where m.event_id = e.id and m.status in ('publicada','cerrada')
    and (m.table_numbers is null or t.table_number = any (m.table_numbers));

  select coalesce(jsonb_agg(jsonb_build_object('id', n.id, 'titulo', n.title, 'mensaje', n.message,
           'tipo', n.type, 'fecha', n.created_at) order by n.created_at desc), '[]'::jsonb)
    into v_avisos
    from (select * from cx_notifications where event_id = e.id and (team_id is null or team_id = t.id)
           order by created_at desc limit 30) n;

  v_visible := cx_ranking_visible(e.id);
  if v_visible then
    select coalesce(jsonb_agg(jsonb_build_object('mesa', r.table_number, 'equipo', r.team_name,
             'avatar', r.avatar, 'color', r.color, 'puntos', r.points, 'misiones', r.completed,
             'pos', r.pos, 'variacion', r.delta, 'es_mia', r.team_id = t.id) order by r.pos), '[]'::jsonb),
           max(r.pos) filter (where r.team_id = t.id), count(*)::int
      into v_rank, v_pos, v_total from cx_ranking_filas(e.id) r;
  else
    v_rank := '[]'::jsonb;
  end if;

  return jsonb_build_object(
    'ok', true, 'ahora', now(),
    'evento', jsonb_build_object(
      'slug', e.slug, 'nombre', e.name, 'homenajeado', e.honoree, 'tipo', e.event_type,
      'estado', e.status, 'fecha', e.event_date,
      'modalidades', e.modes,
      'campos_equipo', coalesce(e.settings->'team_fields',
          '{"nombre":true,"avatar":true,"color":true,"grito":true,"foto":false}'::jsonb),
      'textos', coalesce(e.settings->'copy', '{}'::jsonb),
      'tema', jsonb_build_object('id', th.id, 'reveal', th.reveal, 'colores', th.colors,
          'fuentes', th.fonts, 'animacion', th.animation_settings, 'fondo', th.background_settings),
      'funciones', v_feat),
    'equipo', jsonb_build_object(
      'mesa', t.table_number, 'nombre_mesa', t.table_name, 'capitan', t.captain_name,
      'nombre', t.team_name, 'avatar', t.avatar, 'color', t.color, 'grito', t.war_cry,
      'estado', t.status, 'aceptada', t.accepted_at is not null),
    'puntos', v_pts, 'completadas', v_comp,
    'nivel', jsonb_build_object('nombre', v_nivel->>'nombre', 'min', (v_nivel->>'min')::int,
        'siguiente', v_sig->>'nombre', 'siguiente_min', (v_sig->>'min')::int),
    'ranking', jsonb_build_object('visible', v_visible, 'posicion', v_pos, 'total', v_total, 'filas', v_rank),
    'misiones', v_misiones,
    'avisos', v_avisos);
end $f$;

-- ── 3. aceptar la misión de capitán ─────────────────────────────────
create or replace function public.cx_aceptar(p_sesion text) returns jsonb
language plpgsql security definer set search_path = public as $f$
declare s public.cx_captain_sessions := public.cx_sesion(p_sesion);
begin
  if s.id is null then return cx_err('sesion_invalida'); end if;
  if not cx_limitar('aceptar', s.id::text, 30, 600) then return cx_err('demasiados_intentos'); end if;
  update cx_teams set accepted_at = coalesce(accepted_at, now()),
                      status = case when status = 'pendiente' then 'aceptada' else status end
   where id = s.team_id;
  perform cx_auditar(s.event_id, null, 'capitan', 'acepta_mision', jsonb_build_object('team', s.team_id));
  return jsonb_build_object('ok', true);
end $f$;

-- ── 4. crear / editar el equipo ─────────────────────────────────────
create or replace function public.cx_guardar_equipo(p_sesion text, p_capitan text, p_nombre text,
  p_avatar text, p_color text, p_grito text) returns jsonb
language plpgsql security definer set search_path = public as $f$
declare
  s public.cx_captain_sessions := public.cx_sesion(p_sesion);
  e public.cx_events; t public.cx_teams; f jsonb;
  v_cap text := cx_limpiar(p_capitan, 60); v_nom text := cx_limpiar(p_nombre, 40);
  v_av text := cx_limpiar(p_avatar, 30); v_col text := cx_limpiar(p_color, 7); v_gr text := cx_limpiar(p_grito, 140);
begin
  if s.id is null then return cx_err('sesion_invalida'); end if;
  if not cx_limitar('equipo', s.id::text, 60, 600) then return cx_err('demasiados_intentos'); end if;
  select * into e from cx_events where id = s.event_id;
  if e.status not in ('programado','activo','pausado') then return cx_err('evento_cerrado'); end if;
  select * into t from cx_teams where id = s.team_id for update;
  if t.accepted_at is null then return cx_err('falta_aceptar'); end if;
  f := coalesce(e.settings->'team_fields', '{"nombre":true,"avatar":true,"color":true,"grito":true,"foto":false}'::jsonb);

  if v_cap is null then return cx_err('falta_nombre_capitan'); end if;
  if coalesce((f->>'nombre')::boolean, true) and v_nom is null then return cx_err('falta_nombre_equipo'); end if;
  if v_av is not null and v_av !~ '^[a-z0-9_-]{2,30}$' then return cx_err('avatar_invalido'); end if;
  if v_col is not null and v_col !~ '^#[0-9a-fA-F]{6}$' then return cx_err('color_invalido'); end if;
  if v_nom is not null and exists (select 1 from cx_teams
        where event_id = e.id and id <> t.id and lower(team_name) = lower(v_nom)) then
    return cx_err('nombre_en_uso');
  end if;

  update cx_teams set
    captain_name = v_cap,
    team_name = case when coalesce((f->>'nombre')::boolean, true) then v_nom else team_name end,
    avatar    = case when coalesce((f->>'avatar')::boolean, true) then v_av else avatar end,
    color     = case when coalesce((f->>'color')::boolean, true) then v_col else color end,
    war_cry   = case when coalesce((f->>'grito')::boolean, true) then v_gr else war_cry end,
    status    = 'activo'
   where id = t.id;
  perform cx_auditar(e.id, null, 'capitan:' || t.table_number, 'equipo_guardado', '{}'::jsonb);
  return jsonb_build_object('ok', true);
end $f$;

-- ── 5. empezar una misión (arranca el reloj si tiene tiempo límite) ─
create or replace function public.cx_iniciar_mision(p_sesion text, p_mision uuid) returns jsonb
language plpgsql security definer set search_path = public as $f$
declare
  s public.cx_captain_sessions := public.cx_sesion(p_sesion);
  e public.cx_events; m public.cx_missions; tm public.cx_team_missions; t public.cx_teams; st text;
begin
  if s.id is null then return cx_err('sesion_invalida'); end if;
  if not cx_limitar('iniciar', s.id::text, 120, 600) then return cx_err('demasiados_intentos'); end if;
  select * into e from cx_events where id = s.event_id;
  if e.status <> 'activo' then return cx_err(case e.status when 'pausado' then 'evento_pausado' else 'evento_cerrado' end); end if;
  select * into t from cx_teams where id = s.team_id;
  select * into m from cx_missions where id = p_mision and event_id = s.event_id and status = 'publicada'
     and (table_numbers is null or t.table_number = any (table_numbers));
  if m.id is null then return cx_err('mision_inexistente'); end if;

  insert into cx_team_missions(event_id, team_id, mission_id) values (s.event_id, s.team_id, m.id)
  on conflict (team_id, mission_id) do nothing;
  select * into tm from cx_team_missions where team_id = s.team_id and mission_id = m.id for update;
  st := cx_mision_estado(m, tm, s.team_id);
  if st not in ('disponible','en_progreso','rechazada') then return cx_err('mision_' || st); end if;
  if st = 'rechazada' and tm.attempts >= m.max_attempts then return cx_err('sin_intentos'); end if;

  if tm.status <> 'en_progreso' or tm.started_at is null then
    update cx_team_missions set status = 'en_progreso', started_at = coalesce(started_at, now()),
           deadline_at = case when m.time_limit_seconds is null then null
                              when tm.status = 'rechazada' or deadline_at is null then now() + make_interval(secs => m.time_limit_seconds)
                              else deadline_at end
     where id = tm.id returning * into tm;
  end if;
  return jsonb_build_object('ok', true, 'limite_hasta', tm.deadline_at, 'ahora', now());
end $f$;

-- ── 6. enviar la respuesta de una misión ────────────────────────────
create or replace function public.cx_enviar(p_sesion text, p_mision uuid, p_respuesta jsonb, p_idem text)
returns jsonb language plpgsql security definer set search_path = public as $f$
declare
  s public.cx_captain_sessions := public.cx_sesion(p_sesion);
  e public.cx_events; t public.cx_teams; m public.cx_missions; tm public.cx_team_missions;
  k jsonb; st text; r jsonb := coalesce(p_respuesta, '{}'::jsonb);
  v_dato jsonb := '{}'::jsonb; v_ids uuid[]; v_sub uuid; v_prev public.cx_mission_submissions;
  v_ok boolean; v_valor numeric; v_txt text; v_n int; v_resultado text; v_pts int := 0;
begin
  if s.id is null then return cx_err('sesion_invalida'); end if;
  if p_idem is null or length(p_idem) not between 8 and 80 then return cx_err('falta_clave_envio'); end if;
  if jsonb_typeof(r) <> 'object' or pg_column_size(r) > 4000 then return cx_err('respuesta_invalida'); end if;
  if not cx_limitar('enviar', s.id::text, 120, 600) then return cx_err('demasiados_intentos'); end if;

  -- reintento por mala conexión: devolver lo mismo, sin duplicar nada
  select * into v_prev from cx_mission_submissions where team_id = s.team_id and idempotency_key = p_idem;
  if v_prev.id is not null then
    select * into tm from cx_team_missions where team_id = s.team_id and mission_id = v_prev.mission_id;
    return jsonb_build_object('ok', true, 'repetido', true,
      'estado', case v_prev.status when 'pendiente' then 'pendiente_aprobacion' when 'aprobada' then 'completada' else 'rechazada' end,
      'intentos', tm.attempts);
  end if;

  select * into e from cx_events where id = s.event_id;
  if e.status <> 'activo' then return cx_err(case e.status when 'pausado' then 'evento_pausado' else 'evento_cerrado' end); end if;
  select * into t from cx_teams where id = s.team_id;
  if t.accepted_at is null then return cx_err('falta_aceptar'); end if;
  select * into m from cx_missions where id = p_mision and event_id = s.event_id and status = 'publicada'
     and (table_numbers is null or t.table_number = any (table_numbers));
  if m.id is null then return cx_err('mision_inexistente'); end if;

  insert into cx_team_missions(event_id, team_id, mission_id) values (s.event_id, s.team_id, m.id)
  on conflict (team_id, mission_id) do nothing;
  -- el candado de la fila evita que dos envíos simultáneos pasen a la vez
  select * into tm from cx_team_missions where team_id = s.team_id and mission_id = m.id for update;

  -- el tiempo se mide con el reloj del servidor
  if tm.deadline_at is not null and tm.deadline_at <= now() and tm.status in ('disponible','en_progreso','rechazada') then
    update cx_team_missions set status = 'expirada' where id = tm.id;
    return cx_err('tiempo_agotado');
  end if;
  st := cx_mision_estado(m, tm, s.team_id);
  if st not in ('disponible','en_progreso','rechazada') then return cx_err('mision_' || st); end if;
  if tm.attempts >= m.max_attempts then return cx_err('sin_intentos'); end if;
  if m.time_limit_seconds is not null and tm.deadline_at is null then
    update cx_team_missions set deadline_at = now() + make_interval(secs => m.time_limit_seconds),
           started_at = coalesce(started_at, now()) where id = tm.id;
  end if;

  -- validar el formato de lo enviado (no gasta intento)
  case m.response_type
    when 'confirmacion', 'animador' then v_dato := '{}'::jsonb;
    when 'texto' then
      v_txt := cx_limpiar(r->>'texto', 1000);
      if v_txt is null or length(v_txt) < 3 then return cx_err('respuesta_invalida'); end if;
      v_dato := jsonb_build_object('texto', v_txt);
    when 'opcion' then
      if coalesce(r->>'indice', '') !~ '^[0-9]{1,2}$' then return cx_err('respuesta_invalida'); end if;
      if (r->>'indice')::int >= coalesce(jsonb_array_length(m.settings->'opciones'), 0) then return cx_err('respuesta_invalida'); end if;
      v_dato := jsonb_build_object('indice', (r->>'indice')::int);
    when 'numero' then
      if coalesce(r->>'valor', '') !~ '^-?[0-9]{1,12}(\.[0-9]{1,4})?$' then return cx_err('respuesta_invalida'); end if;
      v_dato := jsonb_build_object('valor', (r->>'valor')::numeric);
    when 'codigo', 'qr' then
      v_txt := cx_limpiar(r->>'codigo', 80);
      if v_txt is null then return cx_err('respuesta_invalida'); end if;
      v_dato := jsonb_build_object('codigo', v_txt);
    when 'foto', 'video' then
      if jsonb_typeof(r->'media_ids') <> 'array' or jsonb_array_length(r->'media_ids') not between 1 and 5 then
        return cx_err('respuesta_invalida'); end if;
      begin
        select array_agg(x::uuid) into v_ids from jsonb_array_elements_text(r->'media_ids') x;
      exception when others then return cx_err('respuesta_invalida'); end;
      select count(*) into v_n from cx_media
       where id = any (v_ids) and team_id = s.team_id and mission_id = m.id and status = 'subido'
         and submission_id is null and media_type = m.response_type;
      if v_n <> cardinality(v_ids) then return cx_err('archivo_invalido'); end if;
      v_dato := jsonb_build_object('media_ids', to_jsonb(v_ids));
  end case;

  -- el intento ya cuenta
  update cx_team_missions set attempts = attempts + 1, submitted_at = now() where id = tm.id returning * into tm;
  insert into cx_mission_submissions(event_id, team_id, mission_id, response_data, idempotency_key)
  values (s.event_id, s.team_id, m.id, v_dato, p_idem) returning id into v_sub;
  if v_ids is not null then update cx_media set submission_id = v_sub where id = any (v_ids); end if;

  if m.validation_type = 'auto' then
    select answer into k from cx_mission_keys where mission_id = m.id;
    v_ok := false;
    if k is not null then
      if m.response_type in ('codigo', 'qr') then
        v_ok := cx_norm(v_dato->>'codigo') = cx_norm(k->>'valor')
             or exists (select 1 from jsonb_array_elements_text(coalesce(k->'valores', '[]'::jsonb)) a
                         where cx_norm(a) = cx_norm(v_dato->>'codigo'));
      elsif m.response_type = 'numero' then
        v_valor := (v_dato->>'valor')::numeric;
        v_ok := abs(v_valor - (k->>'valor')::numeric) <= coalesce((k->>'tolerancia')::numeric, 0);
      elsif m.response_type = 'opcion' then
        v_ok := (v_dato->>'indice')::int = (k->>'correcta')::int;
      end if;
    end if;
    if v_ok then
      update cx_mission_submissions set status = 'aprobada', reviewed_at = now() where id = v_sub;
      update cx_team_missions set status = 'completada', completed_at = now() where id = tm.id;
      v_resultado := 'completada';
    else
      update cx_mission_submissions set status = 'rechazada', reviewed_at = now(), rejection_reason = 'Respuesta incorrecta' where id = v_sub;
      update cx_team_missions set status = 'rechazada' where id = tm.id;
      v_resultado := 'rechazada';
    end if;
  elsif m.validation_type = 'operador' then
    update cx_team_missions set status = 'pendiente_aprobacion' where id = tm.id;
    v_resultado := 'pendiente_aprobacion';
  else  -- 'ninguna': misión informativa, no da puntos (lo exige el esquema)
    update cx_mission_submissions set status = 'aprobada', reviewed_at = now() where id = v_sub;
    update cx_team_missions set status = 'completada', completed_at = now() where id = tm.id;
    v_resultado := 'completada';
  end if;

  if v_resultado = 'completada' and m.points > 0 then
    insert into cx_points(event_id, team_id, amount, reason, source_type, source_id, idempotency_key)
    values (s.event_id, s.team_id, m.points, left('Misión: ' || m.title, 200), 'mision', m.id,
            'mision:' || s.team_id || ':' || m.id)
    on conflict do nothing;
    insert into cx_notifications(event_id, team_id, title, message, type)
    values (s.event_id, s.team_id, '¡Misión cumplida!', '+' || m.points || ' puntos por «' || left(m.title, 60) || '»', 'puntos');
    v_pts := m.points;
  end if;

  perform cx_auditar(s.event_id, null, 'capitan:' || t.table_number, 'envio',
          jsonb_build_object('mision', m.id, 'resultado', v_resultado));
  return jsonb_build_object('ok', true, 'estado', v_resultado, 'puntos', v_pts,
          'intentos', tm.attempts, 'max_intentos', m.max_attempts);
end $f$;

-- ── 7. subir una foto o un video: reservar el lugar ─────────────────
-- La app NO elige dónde se guarda: el servidor reserva una ruta y solo a esa
-- ruta se puede subir (ver 005_storage.sql).
create or replace function public.cx_pedir_subida(p_sesion text, p_mision uuid, p_mime text,
  p_bytes bigint, p_hash text, p_consentimiento boolean) returns jsonb
language plpgsql security definer set search_path = public as $f$
declare
  s public.cx_captain_sessions := public.cx_sesion(p_sesion);
  e public.cx_events; t public.cx_teams; m public.cx_missions; tm public.cx_team_missions;
  v_tipo text; v_ext text; v_max bigint; v_id uuid := gen_random_uuid(); v_ex public.cx_media; v_n int;
begin
  if s.id is null then return cx_err('sesion_invalida'); end if;
  if not cx_limitar('subida', s.id::text, 40, 600) then return cx_err('demasiados_intentos'); end if;
  if p_consentimiento is distinct from true then return cx_err('falta_consentimiento'); end if;
  select * into e from cx_events where id = s.event_id;
  if e.status <> 'activo' then return cx_err(case e.status when 'pausado' then 'evento_pausado' else 'evento_cerrado' end); end if;
  if not cx_feature(e.id, 'fotos') then return cx_err('funcion_no_incluida'); end if;
  select * into t from cx_teams where id = s.team_id;
  select * into m from cx_missions where id = p_mision and event_id = s.event_id and status = 'publicada'
     and response_type in ('foto','video') and (table_numbers is null or t.table_number = any (table_numbers));
  if m.id is null then return cx_err('mision_inexistente'); end if;
  select * into tm from cx_team_missions where team_id = t.id and mission_id = m.id;
  if cx_mision_estado(m, tm, t.id) not in ('disponible','en_progreso','rechazada') then
    return cx_err('mision_no_disponible'); end if;

  -- el formato lo decide el servidor: lista cerrada
  select x.tipo, x.ext into v_tipo, v_ext from (values
    ('image/jpeg','foto','jpg'), ('image/webp','foto','webp'), ('image/png','foto','png'),
    ('video/mp4','video','mp4'), ('video/quicktime','video','mov'), ('video/webm','video','webm')
  ) as x(mime, tipo, ext) where x.mime = lower(coalesce(p_mime, ''));
  if v_tipo is null or v_tipo <> m.response_type then return cx_err('formato_no_permitido'); end if;
  v_max := (case v_tipo when 'foto' then coalesce((e.settings->'limites'->>'foto_mb')::int, 8)
                                   else coalesce((e.settings->'limites'->>'video_mb')::int, 60) end) * 1048576::bigint;
  if p_bytes is null or p_bytes <= 0 or p_bytes > v_max then
    return cx_err('archivo_muy_grande', jsonb_build_object('max_mb', v_max / 1048576)); end if;
  if p_hash is not null and p_hash !~ '^[0-9a-f]{64}$' then return cx_err('respuesta_invalida'); end if;

  -- el mismo archivo no se sube dos veces
  if p_hash is not null then
    select * into v_ex from cx_media where team_id = t.id and mission_id = m.id and content_hash = p_hash and status <> 'eliminado';
    if v_ex.id is not null then
      return jsonb_build_object('ok', true, 'media_id', v_ex.id, 'ruta', v_ex.storage_path,
              'ya_subido', v_ex.status = 'subido', 'duplicado', true);
    end if;
  end if;
  select count(*) into v_n from cx_media where team_id = t.id and mission_id = m.id and status <> 'eliminado';
  if v_n >= 8 then return cx_err('demasiados_archivos'); end if;
  select count(*) into v_n from cx_media where team_id = t.id and status <> 'eliminado';
  if v_n >= coalesce((e.settings->'limites'->>'archivos_por_mesa')::int, 60) then return cx_err('demasiados_archivos'); end if;

  insert into cx_media(id, event_id, team_id, mission_id, storage_path, media_type, mime, file_size, content_hash, consent_at)
  values (v_id, e.id, t.id, m.id, e.id || '/' || t.id || '/' || v_id || '.' || v_ext, v_tipo, lower(p_mime), p_bytes, p_hash, now());
  return jsonb_build_object('ok', true, 'media_id', v_id, 'ruta', e.id || '/' || t.id || '/' || v_id || '.' || v_ext, 'ya_subido', false);
end $f$;

-- ── 8. confirmar que el archivo llegó de verdad al depósito ─────────
create or replace function public.cx_confirmar_subida(p_sesion text, p_media uuid) returns jsonb
language plpgsql security definer set search_path = public as $f$
declare
  s public.cx_captain_sessions := public.cx_sesion(p_sesion);
  md public.cx_media; v_real bigint; v_max bigint;
begin
  if s.id is null then return cx_err('sesion_invalida'); end if;
  if not cx_limitar('confirmar', s.id::text, 120, 600) then return cx_err('demasiados_intentos'); end if;
  select * into md from cx_media where id = p_media and team_id = s.team_id and status <> 'eliminado';
  if md.id is null then return cx_err('archivo_invalido'); end if;
  if md.status = 'subido' then return jsonb_build_object('ok', true, 'media_id', md.id); end if;
  select (o.metadata->>'size')::bigint into v_real from storage.objects o
   where o.bucket_id = 'cx-media' and o.name = md.storage_path;
  if v_real is null then return cx_err('archivo_no_llego'); end if;
  v_max := (case md.media_type when 'foto' then 8 else 60 end) * 1048576::bigint;
  if v_real > greatest(v_max, md.file_size) then
    update cx_media set status = 'eliminado', moderation_status = 'rechazada' where id = md.id;
    return cx_err('archivo_muy_grande');
  end if;
  update cx_media set status = 'subido', file_size = v_real, uploaded_at = now() where id = md.id;
  return jsonb_build_object('ok', true, 'media_id', md.id);
end $f$;

-- ── 9. ranking (la misma fuente que cx_estado, para refrescar solo eso) ──
create or replace function public.cx_ranking(p_sesion text) returns jsonb
language plpgsql security definer set search_path = public as $f$
declare s public.cx_captain_sessions := public.cx_sesion(p_sesion); v_rank jsonb; v_pos int; v_total int;
begin
  if s.id is null then return cx_err('sesion_invalida'); end if;
  if not cx_ranking_visible(s.event_id) then return jsonb_build_object('ok', true, 'visible', false, 'filas', '[]'::jsonb); end if;
  select coalesce(jsonb_agg(jsonb_build_object('mesa', r.table_number, 'equipo', r.team_name, 'avatar', r.avatar,
           'color', r.color, 'puntos', r.points, 'misiones', r.completed, 'pos', r.pos, 'variacion', r.delta,
           'es_mia', r.team_id = s.team_id) order by r.pos), '[]'::jsonb),
         max(r.pos) filter (where r.team_id = s.team_id), count(*)::int
    into v_rank, v_pos, v_total from cx_ranking_filas(s.event_id) r;
  return jsonb_build_object('ok', true, 'visible', true, 'posicion', v_pos, 'total', v_total, 'filas', v_rank);
end $f$;

-- ── permisos: estas SÍ las puede llamar cualquiera (la sesión es la llave) ──
revoke all on function public.cx_err(text, jsonb), public.cx_limpiar(text, int), public.cx_norm(text),
  public.cx_auditar(uuid, uuid, text, text, jsonb), public.cx_sesion(text),
  public.cx_mision_estado(public.cx_missions, public.cx_team_missions, uuid),
  public.cx_clave_desempate(text, int, timestamptz), public.cx_ranking_filas(uuid),
  public.cx_ranking_visible(uuid) from public, anon, authenticated;
revoke all on function public.cx_canjear(text, int, text, text), public.cx_estado(text), public.cx_aceptar(text),
  public.cx_guardar_equipo(text, text, text, text, text, text), public.cx_iniciar_mision(text, uuid),
  public.cx_enviar(text, uuid, jsonb, text), public.cx_pedir_subida(text, uuid, text, bigint, text, boolean),
  public.cx_confirmar_subida(text, uuid), public.cx_ranking(text) from public;
grant execute on function public.cx_canjear(text, int, text, text), public.cx_estado(text), public.cx_aceptar(text),
  public.cx_guardar_equipo(text, text, text, text, text, text), public.cx_iniciar_mision(text, uuid),
  public.cx_enviar(text, uuid, jsonb, text), public.cx_pedir_subida(text, uuid, text, bigint, text, boolean),
  public.cx_confirmar_subida(text, uuid), public.cx_ranking(text) to anon, authenticated;
