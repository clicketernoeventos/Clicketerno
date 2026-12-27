-- ════════════════════════════════════════════════════════════════════
--  CAPTAIN EXPERIENCE — 004: administrador, DJ y operador
--
--  Todo lo que mueve puntos, aprueba, genera accesos o cambia el estado
--  del evento pasa por acá, con el permiso verificado EN EL SERVIDOR.
--  Cada acción deja una fila en cx_audit_logs con quién la hizo.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.cx_exigir_super() returns void
language plpgsql stable security definer set search_path = public as $f$
begin
  if cx_es_superadmin() is not true then raise exception 'sin_permiso' using errcode = '42501'; end if;
end $f$;

create or replace function public.cx_exigir_operar(p_event uuid) returns void
language plpgsql stable security definer set search_path = public as $f$
begin
  if cx_puede_operar(p_event) is not true then raise exception 'sin_permiso' using errcode = '42501'; end if;
end $f$;

-- ── mi perfil (y creación del perfil si el disparador no pudo) ──────
create or replace function public.cx_mi_perfil() returns jsonb
language plpgsql security definer set search_path = public as $f$
declare p public.cx_profiles;
begin
  if auth.uid() is null then raise exception 'sin_sesion' using errcode = '42501'; end if;
  insert into cx_profiles(id, full_name)
  select u.id, coalesce(u.raw_user_meta_data->>'full_name', split_part(u.email, '@', 1))
    from auth.users u where u.id = auth.uid()
  on conflict (id) do nothing;
  select * into p from cx_profiles where id = auth.uid();
  return jsonb_build_object('id', p.id, 'nombre', p.full_name, 'rol', p.global_role,
    'eventos', coalesce((select jsonb_agg(jsonb_build_object('evento', m.event_id, 'rol', m.role))
                           from cx_memberships m where m.user_id = auth.uid()), '[]'::jsonb));
end $f$;

-- ── crear un evento con todas sus mesas (el asistente llama a esto) ──
create or replace function public.cx_crear_evento_interno(p_slug text, p_nombre text, p_homenajeado text,
  p_tipo text, p_fecha date, p_paquete text, p_tema text, p_mesas int, p_creador uuid, p_ajustes jsonb)
returns uuid language plpgsql security definer set search_path = public as $f$
declare v_id uuid;
begin
  if p_mesas is null or p_mesas not between 1 and 200 then raise exception 'mesas_invalidas'; end if;
  insert into cx_events(slug, name, honoree, event_type, event_date, package_id, theme_id, created_by, settings)
  values (lower(p_slug), p_nombre, p_homenajeado, coalesce(p_tipo, 'quince'), p_fecha, p_paquete, p_tema, p_creador,
          coalesce(p_ajustes, '{}'::jsonb))
  returning id into v_id;
  insert into cx_teams(event_id, table_number)
    select v_id, g from generate_series(1, p_mesas) g;
  insert into cx_live_state(event_id) values (v_id);
  perform cx_auditar(v_id, p_creador, 'admin', 'evento_creado', jsonb_build_object('mesas', p_mesas));
  return v_id;
end $f$;

create or replace function public.cx_crear_evento(p_slug text, p_nombre text, p_homenajeado text,
  p_tipo text, p_fecha date, p_paquete text, p_tema text, p_mesas int, p_ajustes jsonb default '{}'::jsonb)
returns uuid language plpgsql security definer set search_path = public as $f$
begin
  perform cx_exigir_super();
  return cx_crear_evento_interno(p_slug, p_nombre, p_homenajeado, p_tipo, p_fecha, p_paquete, p_tema,
                                 p_mesas, auth.uid(), p_ajustes);
end $f$;

-- copiar misiones de la biblioteca al evento (con la respuesta correcta si la lleva)
create or replace function public.cx_agregar_misiones(p_event uuid, p_plantillas uuid[], p_publicar boolean default false)
returns int language plpgsql security definer set search_path = public as $f$
declare n int;
begin
  perform cx_exigir_super();
  with ins as (
    insert into cx_missions(event_id, template_id, title, description, icon, category, difficulty, points,
                            response_type, validation_type, settings, status, sort_order)
    select p_event, t.id, t.title, t.description, t.icon, t.category, t.difficulty, t.default_points,
           t.response_type,
           case when t.response_type in ('opcion','numero','codigo','qr') and t.settings ? 'clave' then 'auto' else 'operador' end,
           t.settings - 'clave', case when p_publicar then 'publicada' else 'borrador' end,
           (select coalesce(max(sort_order), 0) from cx_missions where event_id = p_event) + row_number() over ()
      from cx_mission_templates t where t.id = any (p_plantillas) and t.active
    returning id, template_id)
  insert into cx_mission_keys(mission_id, answer)
    select i.id, t.settings->'clave' from ins i join cx_mission_templates t on t.id = i.template_id
     where t.settings ? 'clave';
  get diagnostics n = row_count;
  perform cx_auditar(p_event, auth.uid(), 'admin', 'misiones_agregadas', jsonb_build_object('cantidad', cardinality(p_plantillas)));
  return cardinality(p_plantillas);
end $f$;

-- ── accesos (QR) ────────────────────────────────────────────────────
-- Devuelve cada token UNA sola vez, en claro. En la base queda el hash.
-- Si se pierde, no se recupera: se regenera y el QR viejo deja de andar.
create or replace function public.cx_generar_tokens_interno(p_event uuid, p_mesas int[], p_user uuid)
returns table(mesa int, token text) language plpgsql security definer set search_path = public as $f$
declare r record; v_tok text;
begin
  for r in select id, table_number from cx_teams
            where event_id = p_event and (p_mesas is null or table_number = any (p_mesas)) order by table_number
  loop
    update cx_team_access_tokens set revoked_at = now() where team_id = r.id and revoked_at is null;
    update cx_captain_sessions set revoked_at = now() where team_id = r.id and revoked_at is null;
    v_tok := cx_nuevo_secreto();
    insert into cx_team_access_tokens(event_id, team_id, token_hash) values (p_event, r.id, cx_hash(v_tok));
    mesa := r.table_number; token := v_tok; return next;
  end loop;
  perform cx_auditar(p_event, p_user, 'admin', 'accesos_generados',
          jsonb_build_object('mesas', coalesce(p_mesas, array(select table_number from cx_teams where event_id = p_event))));
end $f$;

create or replace function public.cx_generar_tokens(p_event uuid, p_mesas int[] default null)
returns table(mesa int, token text) language plpgsql security definer set search_path = public as $f$
begin
  perform cx_exigir_super();
  return query select * from cx_generar_tokens_interno(p_event, p_mesas, auth.uid());
end $f$;

create or replace function public.cx_revocar_acceso(p_event uuid, p_mesa int) returns jsonb
language plpgsql security definer set search_path = public as $f$
declare v_team uuid;
begin
  perform cx_exigir_super();
  select id into v_team from cx_teams where event_id = p_event and table_number = p_mesa;
  if v_team is null then raise exception 'mesa_inexistente'; end if;
  update cx_team_access_tokens set revoked_at = now() where team_id = v_team and revoked_at is null;
  update cx_captain_sessions set revoked_at = now() where team_id = v_team and revoked_at is null;
  perform cx_auditar(p_event, auth.uid(), 'admin', 'acceso_revocado', jsonb_build_object('mesa', p_mesa));
  return jsonb_build_object('ok', true);
end $f$;

-- ── estado del evento ───────────────────────────────────────────────
create or replace function public.cx_set_estado(p_event uuid, p_estado text, p_forzar boolean default false)
returns jsonb language plpgsql security definer set search_path = public as $f$
declare e public.cx_events; v_rol text := cx_rol_en(p_event); v_pend int; v_ok boolean;
begin
  if v_rol is null or v_rol not in ('superadmin','dj','operator') then raise exception 'sin_permiso' using errcode = '42501'; end if;
  select * into e from cx_events where id = p_event for update;
  if e.id is null then raise exception 'evento_inexistente'; end if;
  if p_estado not in ('borrador','programado','activo','pausado','finalizado','archivado') then raise exception 'estado_invalido'; end if;
  if e.status = p_estado then return jsonb_build_object('ok', true, 'estado', e.status); end if;

  v_ok := case when v_rol = 'superadmin' then not (e.status = 'archivado' and p_estado <> 'finalizado')
              else (e.status, p_estado) in (('programado','activo'),('activo','pausado'),('pausado','activo'),
                                            ('activo','finalizado'),('pausado','finalizado')) end;
  if not v_ok then return cx_err('transicion_no_permitida'); end if;

  if p_estado = 'finalizado' then
    select count(*) into v_pend from cx_mission_submissions where event_id = p_event and status = 'pendiente';
    if v_pend > 0 and not p_forzar then return cx_err('hay_pendientes', jsonb_build_object('cantidad', v_pend)); end if;
    if v_pend > 0 then
      update cx_team_missions tm set status = 'rechazada'
       where tm.event_id = p_event and tm.status = 'pendiente_aprobacion';
      update cx_mission_submissions set status = 'rechazada', reviewed_by = auth.uid(), reviewed_at = now(),
             rejection_reason = 'Cierre del evento' where event_id = p_event and status = 'pendiente';
    end if;
  end if;

  update cx_events set status = p_estado where id = p_event;
  update cx_live_state set paused = (p_estado = 'pausado'), updated_at = now() where event_id = p_event;
  perform cx_auditar(p_event, auth.uid(), v_rol, 'estado_' || p_estado, jsonb_build_object('antes', e.status));
  return jsonb_build_object('ok', true, 'estado', p_estado);
end $f$;

-- ── aprobar o rechazar un envío ─────────────────────────────────────
create or replace function public.cx_revisar_envio(p_envio uuid, p_aprobar boolean, p_motivo text default null)
returns jsonb language plpgsql security definer set search_path = public as $f$
declare
  sb public.cx_mission_submissions; m public.cx_missions; v_rol text; v_mot text := cx_limpiar(p_motivo, 300);
  v_stat text;
begin
  select * into sb from cx_mission_submissions where id = p_envio for update;
  if sb.id is null then raise exception 'envio_inexistente'; end if;
  perform cx_exigir_operar(sb.event_id);
  v_rol := cx_rol_en(sb.event_id);
  select status into v_stat from cx_events where id = sb.event_id;
  if v_stat in ('borrador','archivado') then return cx_err('evento_cerrado'); end if;
  if sb.status <> 'pendiente' then return cx_err('ya_revisado'); end if;
  select * into m from cx_missions where id = sb.mission_id;
  if not p_aprobar and v_mot is null then return cx_err('falta_motivo'); end if;

  if p_aprobar then
    update cx_mission_submissions set status = 'aprobada', reviewed_by = auth.uid(), reviewed_at = now() where id = sb.id;
    update cx_team_missions set status = 'completada', completed_at = now() where team_id = sb.team_id and mission_id = sb.mission_id;
    update cx_media set moderation_status = 'aprobada', points = m.points where submission_id = sb.id;
    if m.points > 0 then
      insert into cx_points(event_id, team_id, amount, reason, source_type, source_id, idempotency_key, created_by)
      values (sb.event_id, sb.team_id, m.points, left('Misión: ' || m.title, 200), 'mision', m.id,
              'mision:' || sb.team_id || ':' || m.id, auth.uid())
      on conflict do nothing;
      insert into cx_notifications(event_id, team_id, title, message, type)
      values (sb.event_id, sb.team_id, '¡Misión aprobada!', '+' || m.points || ' puntos por «' || left(m.title, 60) || '»', 'puntos');
    end if;
  else
    update cx_mission_submissions set status = 'rechazada', reviewed_by = auth.uid(), reviewed_at = now(), rejection_reason = v_mot where id = sb.id;
    update cx_team_missions set status = 'rechazada' where team_id = sb.team_id and mission_id = sb.mission_id;
    update cx_media set moderation_status = 'rechazada' where submission_id = sb.id;
    insert into cx_notifications(event_id, team_id, title, message, type)
    values (sb.event_id, sb.team_id, 'Misión rechazada', left('«' || m.title || '»: ' || v_mot, 300), 'mision');
  end if;
  perform cx_auditar(sb.event_id, auth.uid(), v_rol, case when p_aprobar then 'envio_aprobado' else 'envio_rechazado' end,
          jsonb_build_object('envio', sb.id, 'mision', m.id, 'team', sb.team_id, 'motivo', v_mot));
  return jsonb_build_object('ok', true);
end $f$;

-- ── sumar o descontar puntos a mano, siempre con motivo ─────────────
create or replace function public.cx_ajustar_puntos(p_event uuid, p_mesa int, p_monto int, p_motivo text, p_idem text)
returns jsonb language plpgsql security definer set search_path = public as $f$
declare v_team uuid; v_mot text := cx_limpiar(p_motivo, 200); v_n int;
begin
  perform cx_exigir_operar(p_event);
  if p_monto is null or p_monto = 0 or abs(p_monto) > 5000 then return cx_err('monto_invalido'); end if;
  if v_mot is null or length(v_mot) < 3 then return cx_err('falta_motivo'); end if;
  if p_idem is null or length(p_idem) not between 8 and 80 then return cx_err('falta_clave_envio'); end if;
  select id into v_team from cx_teams where event_id = p_event and table_number = p_mesa;
  if v_team is null then return cx_err('mesa_inexistente'); end if;
  insert into cx_points(event_id, team_id, amount, reason, source_type, idempotency_key, created_by)
  values (p_event, v_team, p_monto, v_mot, 'ajuste', 'ajuste:' || p_idem, auth.uid())
  on conflict (event_id, idempotency_key) do nothing;
  get diagnostics v_n = row_count;
  if v_n > 0 then
    insert into cx_notifications(event_id, team_id, title, message, type)
    values (p_event, v_team, case when p_monto > 0 then '¡Puntos extra!' else 'Ajuste de puntos' end,
            (case when p_monto > 0 then '+' else '' end) || p_monto || ' puntos: ' || v_mot, 'puntos');
    perform cx_auditar(p_event, auth.uid(), cx_rol_en(p_event), 'puntos_ajustados',
            jsonb_build_object('mesa', p_mesa, 'monto', p_monto, 'motivo', v_mot));
  end if;
  return jsonb_build_object('ok', true, 'repetido', v_n = 0);
end $f$;

-- ── moderar fotos y videos ──────────────────────────────────────────
create or replace function public.cx_moderar_media(p_media uuid, p_decision text, p_pantalla boolean default false)
returns jsonb language plpgsql security definer set search_path = public as $f$
declare md public.cx_media;
begin
  select * into md from cx_media where id = p_media;
  if md.id is null then raise exception 'archivo_inexistente'; end if;
  perform cx_exigir_operar(md.event_id);
  if p_decision not in ('aprobada','rechazada','eliminado') then raise exception 'decision_invalida'; end if;
  if p_decision = 'eliminado' then
    update cx_media set status = 'eliminado', moderation_status = 'rechazada', screen_ok = false where id = md.id;
  else
    update cx_media set moderation_status = p_decision, screen_ok = (p_decision = 'aprobada' and coalesce(p_pantalla, false)) where id = md.id;
  end if;
  perform cx_auditar(md.event_id, auth.uid(), cx_rol_en(md.event_id), 'media_' || p_decision,
          jsonb_build_object('media', md.id, 'pantalla', p_pantalla));
  return jsonb_build_object('ok', true);
end $f$;

-- ── ranking visible / oculto (modalidad "lo muestra el DJ") ─────────
create or replace function public.cx_ranking_mostrar(p_event uuid, p_visible boolean) returns jsonb
language plpgsql security definer set search_path = public as $f$
begin
  perform cx_exigir_operar(p_event);
  update cx_live_state set ranking_visible = coalesce(p_visible, false), updated_at = now() where event_id = p_event;
  perform cx_auditar(p_event, auth.uid(), cx_rol_en(p_event), case when p_visible then 'ranking_visible' else 'ranking_oculto' end);
  return jsonb_build_object('ok', true);
end $f$;

-- ── avisos para las mesas ───────────────────────────────────────────
create or replace function public.cx_avisar(p_event uuid, p_mesa int, p_titulo text, p_mensaje text, p_tipo text default 'info')
returns jsonb language plpgsql security definer set search_path = public as $f$
declare v_team uuid; v_tit text := cx_limpiar(p_titulo, 80);
begin
  perform cx_exigir_operar(p_event);
  if v_tit is null then return cx_err('falta_titulo'); end if;
  if p_tipo not in ('info','puntos','mision','alerta','premio') then return cx_err('tipo_invalido'); end if;
  if p_mesa is not null then
    select id into v_team from cx_teams where event_id = p_event and table_number = p_mesa;
    if v_team is null then return cx_err('mesa_inexistente'); end if;
  end if;
  insert into cx_notifications(event_id, team_id, title, message, type)
  values (p_event, v_team, v_tit, cx_limpiar(p_mensaje, 300), p_tipo);
  perform cx_auditar(p_event, auth.uid(), cx_rol_en(p_event), 'aviso', jsonb_build_object('mesa', p_mesa, 'titulo', v_tit));
  return jsonb_build_object('ok', true);
end $f$;

-- ── el tablero del DJ / operador: todo en una llamada ───────────────
create or replace function public.cx_panel(p_event uuid) returns jsonb
language plpgsql security definer set search_path = public as $f$
declare e public.cx_events; l public.cx_live_state; v_pend jsonb; v_rank jsonb; v_act jsonb; v_eq jsonb; v_cnt jsonb;
begin
  perform cx_exigir_operar(p_event);
  select * into e from cx_events where id = p_event;
  select * into l from cx_live_state where event_id = p_event;

  select coalesce(jsonb_agg(x order by x->>'fecha'), '[]'::jsonb) into v_pend from (
    select jsonb_build_object('id', sb.id, 'mesa', t.table_number, 'equipo', coalesce(t.team_name, 'Mesa ' || t.table_number),
             'mision', m.title, 'tipo', m.response_type, 'puntos', m.points, 'respuesta', sb.response_data, 'fecha', sb.created_at,
             'media', coalesce((select jsonb_agg(jsonb_build_object('id', md.id, 'ruta', md.storage_path, 'tipo', md.media_type, 'mime', md.mime))
                                 from cx_media md where md.submission_id = sb.id and md.status = 'subido'), '[]'::jsonb)) x
      from cx_mission_submissions sb
      join cx_teams t on t.id = sb.team_id and t.event_id = sb.event_id
      join cx_missions m on m.id = sb.mission_id and m.event_id = sb.event_id
     where sb.event_id = p_event and sb.status = 'pendiente'
     order by sb.created_at limit 100) q;

  select coalesce(jsonb_agg(jsonb_build_object('pos', r.pos, 'mesa', r.table_number, 'equipo', r.team_name,
           'avatar', r.avatar, 'color', r.color, 'puntos', r.points, 'misiones', r.completed, 'variacion', r.delta) order by r.pos), '[]'::jsonb)
    into v_rank from cx_ranking_filas(p_event) r;

  select coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'accion', a.action, 'actor', a.actor, 'datos', a.metadata, 'fecha', a.created_at)
           order by a.id desc), '[]'::jsonb)
    into v_act from (select * from cx_audit_logs where event_id = p_event order by id desc limit 40) a;

  select coalesce(jsonb_agg(jsonb_build_object('mesa', t.table_number, 'nombre', t.team_name, 'capitan', t.captain_name,
           'estado', t.status, 'primer_acceso', t.first_access_at,
           'conectado', exists (select 1 from cx_captain_sessions cs where cs.team_id = t.id and cs.revoked_at is null
                                  and cs.last_seen_at > now() - interval '2 minutes'),
           'puntos', coalesce((select sum(amount) from cx_points p where p.team_id = t.id), 0))
           order by t.table_number), '[]'::jsonb)
    into v_eq from cx_teams t where t.event_id = p_event;

  select jsonb_build_object(
      'mesas', (select count(*) from cx_teams where event_id = p_event),
      'equipos', (select count(*) from cx_teams where event_id = p_event and status = 'activo'),
      'conectados', (select count(distinct team_id) from cx_captain_sessions where event_id = p_event and revoked_at is null and last_seen_at > now() - interval '2 minutes'),
      'pendientes', (select count(*) from cx_mission_submissions where event_id = p_event and status = 'pendiente'),
      'completadas', (select count(*) from cx_team_missions where event_id = p_event and status = 'completada'),
      'fotos', (select count(*) from cx_media where event_id = p_event and status = 'subido'))
    into v_cnt;

  return jsonb_build_object('ok', true, 'ahora', now(),
    'evento', jsonb_build_object('id', e.id, 'slug', e.slug, 'nombre', e.name, 'estado', e.status, 'tipo', e.event_type,
        'ranking_modo', coalesce(e.settings->>'ranking_mode', 'siempre'), 'ranking_visible', l.ranking_visible),
    'conteos', v_cnt, 'pendientes', v_pend, 'ranking', v_rank, 'actividad', v_act, 'equipos', v_eq);
end $f$;

-- ── listado de eventos para el superadmin / DJ ──────────────────────
create or replace function public.cx_mis_eventos() returns jsonb
language plpgsql security definer set search_path = public as $f$
begin
  if auth.uid() is null then raise exception 'sin_sesion' using errcode = '42501'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object(
      'id', e.id, 'slug', e.slug, 'nombre', e.name, 'estado', e.status, 'tipo', e.event_type, 'fecha', e.event_date,
      'paquete', e.package_id, 'tema', e.theme_id, 'rol', cx_rol_en(e.id),
      'mesas', (select count(*) from cx_teams t where t.event_id = e.id),
      'activados', (select count(*) from cx_teams t where t.event_id = e.id and t.accepted_at is not null),
      'pendientes', (select count(*) from cx_mission_submissions s where s.event_id = e.id and s.status = 'pendiente'),
      'fotos', (select count(*) from cx_media md where md.event_id = e.id and md.status = 'subido'))
    order by e.created_at desc) from cx_events e where cx_puede_ver(e.id)), '[]'::jsonb);
end $f$;

-- ── permisos ────────────────────────────────────────────────────────
revoke all on function public.cx_exigir_super(), public.cx_exigir_operar(uuid),
  public.cx_crear_evento_interno(text, text, text, text, date, text, text, int, uuid, jsonb),
  public.cx_generar_tokens_interno(uuid, int[], uuid) from public, anon, authenticated;
revoke all on function public.cx_mi_perfil(), public.cx_crear_evento(text, text, text, text, date, text, text, int, jsonb),
  public.cx_agregar_misiones(uuid, uuid[], boolean), public.cx_generar_tokens(uuid, int[]),
  public.cx_revocar_acceso(uuid, int), public.cx_set_estado(uuid, text, boolean),
  public.cx_revisar_envio(uuid, boolean, text), public.cx_ajustar_puntos(uuid, int, int, text, text),
  public.cx_moderar_media(uuid, text, boolean), public.cx_ranking_mostrar(uuid, boolean),
  public.cx_avisar(uuid, int, text, text, text), public.cx_panel(uuid), public.cx_mis_eventos()
  from public, anon;
grant execute on function public.cx_mi_perfil(), public.cx_crear_evento(text, text, text, text, date, text, text, int, jsonb),
  public.cx_agregar_misiones(uuid, uuid[], boolean), public.cx_generar_tokens(uuid, int[]),
  public.cx_revocar_acceso(uuid, int), public.cx_set_estado(uuid, text, boolean),
  public.cx_revisar_envio(uuid, boolean, text), public.cx_ajustar_puntos(uuid, int, int, text, text),
  public.cx_moderar_media(uuid, text, boolean), public.cx_ranking_mostrar(uuid, boolean),
  public.cx_avisar(uuid, int, text, text, text), public.cx_panel(uuid), public.cx_mis_eventos()
  to authenticated;

-- ── accesos de personas a un evento (cliente, DJ, operador) ─────────
-- La cuenta se crea en Supabase Auth (Authentication → Users); acá solo se la asigna al evento.
create or replace function public.cx_accesos_evento(p_event uuid) returns jsonb
language plpgsql security definer set search_path = public as $f$
begin
  perform cx_exigir_super();
  return coalesce((select jsonb_agg(jsonb_build_object('usuario', m.user_id, 'email', u.email, 'rol', m.role) order by m.created_at)
                     from cx_memberships m join auth.users u on u.id = m.user_id where m.event_id = p_event), '[]'::jsonb);
end $f$;

create or replace function public.cx_dar_acceso(p_event uuid, p_email text, p_rol text) returns jsonb
language plpgsql security definer set search_path = public as $f$
declare v_user uuid;
begin
  perform cx_exigir_super();
  if p_rol not in ('client','dj','operator') then return cx_err('rol_invalido'); end if;
  select id into v_user from auth.users where lower(email) = lower(btrim(p_email));
  if v_user is null then return cx_err('usuario_inexistente'); end if;
  insert into cx_memberships(event_id, user_id, role) values (p_event, v_user, p_rol)
  on conflict (event_id, user_id) do update set role = excluded.role;
  perform cx_auditar(p_event, auth.uid(), 'admin', 'acceso_persona', jsonb_build_object('rol', p_rol, 'usuario', v_user));
  return jsonb_build_object('ok', true);
end $f$;

create or replace function public.cx_quitar_acceso(p_event uuid, p_user uuid) returns jsonb
language plpgsql security definer set search_path = public as $f$
begin
  perform cx_exigir_super();
  delete from cx_memberships where event_id = p_event and user_id = p_user;
  perform cx_auditar(p_event, auth.uid(), 'admin', 'acceso_persona_quitado', jsonb_build_object('usuario', p_user));
  return jsonb_build_object('ok', true);
end $f$;

revoke all on function public.cx_accesos_evento(uuid), public.cx_dar_acceso(uuid, text, text), public.cx_quitar_acceso(uuid, uuid) from public, anon;
grant execute on function public.cx_accesos_evento(uuid), public.cx_dar_acceso(uuid, text, text), public.cx_quitar_acceso(uuid, uuid) to authenticated;
