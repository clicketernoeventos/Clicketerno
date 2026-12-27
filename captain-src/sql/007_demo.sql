-- ════════════════════════════════════════════════════════════════════
--  CAPTAIN EXPERIENCE — 007: evento de DEMOSTRACIÓN
--  Diez mesas, diez misiones y nombres marcados como PRUEBA. Se puede
--  volver a correr: si ya existe, solo regenera los accesos.
--  Al final devuelve los diez tokens (una sola vez): armá los QR con
--  el panel de administración o probá a mano con
--     /captain/#/demo/m/1/<token>
-- ════════════════════════════════════════════════════════════════════
do $demo$
declare v_id uuid; v_m uuid;
begin
  select id into v_id from public.cx_events where slug = 'demo';
  if v_id is null then
    v_id := public.cx_crear_evento_interno('demo', 'DEMO — datos de prueba', 'Homenajeada Demo', 'quince',
              (current_date + 30), 'live', 'luxury', 10, null,
              jsonb_build_object('ranking_mode', 'siempre', 'copy', jsonb_build_object('marca', 'DEMO')));
    update public.cx_teams set captain_name = 'Capitán Demo ' || lpad(table_number::text, 2, '0')
     where event_id = v_id;
    update public.cx_events set status = 'activo' where id = v_id;

    insert into public.cx_missions(event_id, title, description, icon, category, difficulty, points, response_type,
                                   validation_type, max_attempts, settings, status, sort_order, time_limit_seconds, unlock_at, prereq_ids)
    select v_id, x.t, x.d, x.i, x.c, x.f, x.p, x.r, x.v, x.a, x.s::jsonb, 'publicada', x.o, x.tl, x.ua, '{}'
      from (values
        ('Selfie con toda la mesa', 'DEMO: que entren todos en la foto.', 'camera', 'fotografica', 'facil', 100, 'foto', 'operador', 3, '{}', 1, null::int, null::timestamptz),
        ('Videoclip de 15 segundos', 'DEMO: graben un clip cortito.', 'video', 'musical', 'media', 150, 'video', 'operador', 3, '{}', 2, null, null),
        ('Descríbanlo en tres palabras', 'DEMO: tres palabras para la homenajeada.', 'heart', 'emotiva', 'facil', 100, 'texto', 'operador', 2, '{"placeholder":"Tres palabras"}', 3, null, null),
        ('Presentación del equipo', 'DEMO: preséntense frente al animador.', 'trophy', 'grupal', 'media', 150, 'animador', 'operador', 1, '{}', 4, null, null),
        ('Trivia: ¿cuántos años cumple?', 'DEMO: una pregunta con cuatro opciones.', 'puzzle', 'secreta', 'facil', 100, 'opcion', 'auto', 1,
           '{"pregunta":"¿Cuántos años cumple la homenajeada?","opciones":["14","15","16","17"]}', 5, null, null),
        ('Cuántos globos hay', 'DEMO: respuesta numérica con tolerancia.', 'search', 'secreta', 'media', 150, 'numero', 'auto', 3, '{"unidad":"globos"}', 6, null, null),
        ('La palabra oculta', 'DEMO: la palabra está en el salón (es CAPITAN).', 'key', 'secreta', 'media', 150, 'codigo', 'auto', 5, '{"pista":"Empieza con C"}', 7, null, null),
        ('La contraseña final', 'DEMO: se desbloquea al descubrir la palabra oculta.', 'lock', 'secreta', 'dificil', 250, 'codigo', 'auto', 3, '{}', 8, null, null),
        ('Presentación relámpago', 'DEMO: tienen 2 minutos para escribirla.', 'clock', 'grupal', 'media', 150, 'texto', 'operador', 1, '{}', 9, 120, null),
        ('Misión de la medianoche', 'DEMO: se desbloquea más tarde.', 'sparkles', 'sorpresa', 'dificil', 300, 'confirmacion', 'operador', 1, '{}', 10, null, now() + interval '3 hours')
      ) as x(t, d, i, c, f, p, r, v, a, s, o, tl, ua);

    insert into public.cx_mission_keys(mission_id, answer)
      select id, case title
        when 'Trivia: ¿cuántos años cumple?' then '{"correcta":1}'::jsonb
        when 'Cuántos globos hay' then '{"valor":120,"tolerancia":5}'::jsonb
        when 'La palabra oculta' then '{"valor":"capitan","valores":["capitán"]}'::jsonb
        when 'La contraseña final' then '{"valor":"nunca-sin-mi-mesa"}'::jsonb end
      from public.cx_missions where event_id = v_id
       and title in ('Trivia: ¿cuántos años cumple?','Cuántos globos hay','La palabra oculta','La contraseña final');

    select id into v_m from public.cx_missions where event_id = v_id and title = 'La palabra oculta';
    update public.cx_missions set prereq_ids = array[v_m] where event_id = v_id and title = 'La contraseña final';
  end if;
end $demo$;

-- los tokens salen una sola vez y en claro
select * from public.cx_generar_tokens_interno((select id from public.cx_events where slug = 'demo'), null, null);
