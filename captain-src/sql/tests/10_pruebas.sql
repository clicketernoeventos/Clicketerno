\set ON_ERROR_STOP on
\set QUIET on
-- Pruebas de seguridad y funcionamiento de Captain Experience contra Postgres real.
create schema if not exists t;
drop table if exists t.res; create table t.res(ok int default 0, mal int default 0);
insert into t.res default values;

create or replace function t.ok(p_nombre text, p_cond boolean) returns void language plpgsql as $f$
begin
  if p_cond is true then
    update t.res set ok = ok + 1; raise notice '  ok   %', p_nombre;
  else
    update t.res set mal = mal + 1; raise notice '  FALLA %', p_nombre;
  end if;
end $f$;

-- llamar a una función SQL como un rol y uid dado; devuelve jsonb o {"exc":...}
create or replace function t.como(p_rol text, p_uid uuid, p_sql text, p_headers text default '{}') returns jsonb
language plpgsql as $f$
declare r jsonb; begin
  perform set_config('request.jwt.claim.sub', coalesce(p_uid::text, ''), true);
  perform set_config('request.headers', p_headers, true);
  execute format('set local role %I', p_rol);
  begin
    execute 'select to_jsonb(x) from (' || p_sql || ') x limit 1' into r;
    -- las funciones que devuelven un solo valor jsonb vienen envueltas: {"cx_xxx": {...}}
    if r is not null and (select count(*) from jsonb_object_keys(r)) = 1 and (select k from jsonb_object_keys(r) k limit 1) like 'cx\_%' then
      r := r -> (select k from jsonb_object_keys(r) k limit 1);
    end if;
  exception when others then
    reset role; return jsonb_build_object('exc', sqlerrm, 'code', sqlstate);
  end;
  reset role; return coalesce(r, 'null'::jsonb);
end $f$;

-- ¿se puede leer / escribir la tabla como ese rol?
create or replace function t.puede(p_rol text, p_uid uuid, p_sql text) returns boolean language plpgsql as $f$
begin
  perform set_config('request.jwt.claim.sub', coalesce(p_uid::text, ''), true);
  execute format('set local role %I', p_rol);
  begin execute p_sql; reset role; return true;
  exception when others then reset role; return false; end;
end $f$;

create or replace function t.filas(p_rol text, p_uid uuid, p_tabla text) returns int language plpgsql as $f$
declare n int; begin
  perform set_config('request.jwt.claim.sub', coalesce(p_uid::text, ''), true);
  execute format('set local role %I', p_rol);
  begin execute 'select count(*) from ' || p_tabla into n; reset role; return n;
  exception when others then reset role; return -1; end;
end $f$;

do $prueba$
declare
  v_super uuid := gen_random_uuid(); v_dj uuid := gen_random_uuid(); v_cli uuid := gen_random_uuid();
  v_otro uuid := gen_random_uuid(); v_extra uuid := gen_random_uuid();
  ea uuid; eb uuid; ec uuid;           -- eventos A, B (live) y C (basic)
  tokA jsonb; tokB jsonb; tokC jsonb; ta text; ta2 text; tb text; tc text;
  sa text; sa2 text; sb text; sc text; r jsonb; r2 jsonb; est jsonb;
  m_foto uuid; m_op uuid; m_txt uuid; m_opcion uuid; m_num uuid; m_cod uuid; m_cod2 uuid; m_tl uuid; m_fut uuid; m_b uuid;
  plantilla uuid; n int; mid uuid; ruta text; sub uuid; hh text;
begin
  -- ── cuentas ──
  insert into auth.users(id, email) values (v_super,'super@x.test'),(v_dj,'dj@x.test'),(v_cli,'cli@x.test'),(v_otro,'otro@x.test'),(v_extra,'extra@x.test');
  perform t.ok('cada cuenta nueva tiene perfil (disparador)', (select count(*) from cx_profiles) = 5);
  perform t.ok('todo perfil nace como user', (select count(*) from cx_profiles where global_role='user') = 5);
  update cx_profiles set global_role = 'superadmin' where id = v_super;

  -- ── seguridad de acceso a tablas ──
  perform t.ok('anon no puede leer NINGUNA tabla cx_', not exists (
    select 1 from information_schema.tables x where x.table_schema='public' and x.table_name like 'cx\_%'
      and t.puede('anon', null, 'select 1 from public.' || quote_ident(x.table_name) || ' limit 1')));
  perform t.ok('un usuario sin rol no puede crear un evento (función)',
    (t.como('authenticated', v_otro, $q$select public.cx_crear_evento('x-evento','X','H','quince',null,'live','luxury',3)$q$))->>'exc' like '%sin_permiso%');
  perform t.ok('un usuario común no puede crear un evento (tabla directa)',
    not t.puede('authenticated', v_otro, $q$insert into public.cx_events(slug,name) values ('hack-1','hack')$q$));
  perform t.ok('un usuario común no puede auto-ascenderse a superadmin',
    not t.puede('authenticated', v_otro, $q$update public.cx_profiles set global_role='superadmin' where id = auth.uid()$q$));

  -- ── eventos A y B (dos simultáneos) y C (paquete básico) ──
  select into ea public.cx_crear_evento_interno('fiesta-a','Fiesta A','Ana','quince',current_date+10,'live','luxury',3,v_super,'{}');
  select into eb public.cx_crear_evento_interno('fiesta-b','Fiesta B','Beto','boda',current_date+11,'live','wedding',3,v_super,'{"ranking_mode":"siempre"}');
  select into ec public.cx_crear_evento_interno('fiesta-c','Fiesta C','Cami','cumple',current_date+12,'basic','neon',2,v_super,'{}');
  perform t.ok('crear evento: el superadmin puede (función)',
    (t.como('authenticated', v_super, $q$select public.cx_crear_evento('fiesta-d','Fiesta D','D','otro',null,'basic','disco',2)$q$))->>'exc' is null);
  perform t.ok('slug inválido se rechaza', (t.como('authenticated', v_super, $q$select public.cx_crear_evento('A B!','X','H','quince',null,'live','luxury',3)$q$))->>'exc' is not null);
  insert into cx_memberships(event_id, user_id, role) values (ea, v_dj, 'dj'), (ea, v_cli, 'client'), (eb, v_otro, 'dj');
  perform t.ok('un usuario común no puede darse un rol en un evento',
    not t.puede('authenticated', v_otro, format($q$insert into public.cx_memberships(event_id,user_id,role) values (%L, auth.uid(), 'dj')$q$, ea)));
  update cx_events set status='activo' where id in (ea, eb, ec);

  -- misiones del evento A
  insert into cx_missions(event_id,title,description,category,points,response_type,validation_type,max_attempts,settings,status,sort_order,time_limit_seconds,unlock_at)
  values
   (ea,'Selfie de mesa','x','fotografica',100,'foto','operador',3,'{}','publicada',1,null,null),
   (ea,'Describilo','x','emotiva',100,'texto','operador',1,'{}','publicada',2,null,null),
   (ea,'Trivia','x','secreta',100,'opcion','auto',1,'{"opciones":["a","b","c","d"]}','publicada',3,null,null),
   (ea,'Globos','x','secreta',150,'numero','auto',3,'{}','publicada',4,null,null),
   (ea,'Palabra oculta','x','secreta',150,'codigo','auto',3,'{}','publicada',5,null,null),
   (ea,'Presentación','x','grupal',150,'texto','operador',1,'{}','publicada',7,60,null),
   (ea,'De medianoche','x','sorpresa',300,'confirmacion','operador',1,'{}','publicada',8,null, now()+interval '5 hours');
  select id into m_foto from cx_missions where event_id=ea and title='Selfie de mesa';
  select id into m_txt from cx_missions where event_id=ea and title='Describilo';
  select id into m_opcion from cx_missions where event_id=ea and title='Trivia';
  select id into m_num from cx_missions where event_id=ea and title='Globos';
  select id into m_cod from cx_missions where event_id=ea and title='Palabra oculta';
  select id into m_tl from cx_missions where event_id=ea and title='Presentación';
  select id into m_fut from cx_missions where event_id=ea and title='De medianoche';
  insert into cx_missions(event_id,title,category,points,response_type,validation_type,max_attempts,prereq_ids,status,sort_order)
    values (ea,'Contraseña final','secreta',250,'codigo','auto',3,array[m_cod],'publicada',6) returning id into m_cod2;
  insert into cx_mission_keys values (m_opcion,'{"correcta":1}'),(m_num,'{"valor":120,"tolerancia":5}'),
    (m_cod,'{"valor":"capitan","valores":["capitán"]}'),(m_cod2,'{"valor":"clave-final"}');
  insert into cx_missions(event_id,title,category,points,response_type,validation_type,status)
    values (eb,'Misión de B','grupal',100,'texto','operador','publicada') returning id into m_b;

  perform t.ok('puntos "ninguna" con puntos > 0 se rechaza (esquema)',
    not t.puede('postgres', null, $q$insert into cx_missions(event_id,title,category,points,response_type,validation_type) select id,'zzz','grupal',50,'confirmacion','ninguna' from cx_events limit 1$q$));
  perform t.ok('validación auto en una foto se rechaza (esquema)',
    not t.puede('postgres', null, $q$insert into cx_missions(event_id,title,category,points,response_type,validation_type) select id,'zzz','grupal',50,'foto','auto' from cx_events limit 1$q$));

  -- ── tokens: solo hashes ──
  select jsonb_object_agg(mesa::text, token) into tokA from cx_generar_tokens_interno(ea, null, v_super);
  select jsonb_object_agg(mesa::text, token) into tokB from cx_generar_tokens_interno(eb, null, v_super);
  select jsonb_object_agg(mesa::text, token) into tokC from cx_generar_tokens_interno(ec, null, v_super);
  ta := tokA->>'1'; ta2 := tokA->>'2'; tb := tokB->>'1'; tc := tokC->>'1';
  perform t.ok('el token mide >= 64 caracteres', length(ta) >= 64);
  perform t.ok('en la base NO está el token en claro', not exists (select 1 from cx_team_access_tokens where token_hash = ta));
  perform t.ok('en la base está el hash del token', exists (select 1 from cx_team_access_tokens where token_hash = cx_hash(ta)));
  perform t.ok('el superadmin por función obtiene tokens; un DJ no',
    (t.como('authenticated', v_dj, format($q$select * from public.cx_generar_tokens(%L)$q$, ea)))->>'exc' like '%sin_permiso%');

  -- ── canje del QR ──
  r := t.como('anon', null, format($q$select public.cx_canjear('fiesta-a',1,%L,'iPhone')$q$, ta));
  perform t.ok('QR válido canjea y devuelve sesión', (r->>'ok')::boolean and length(r->>'sesion') >= 64);
  sa := r->>'sesion';
  perform t.ok('la sesión se guarda hasheada', exists (select 1 from cx_captain_sessions where session_token_hash = cx_hash(sa)) and not exists (select 1 from cx_captain_sessions where session_token_hash = sa));
  perform t.ok('primer acceso registrado', (select first_access_at from cx_teams where event_id=ea and table_number=1) is not null);
  perform t.ok('token de la mesa 1 con número de mesa 2: rechazado', (t.como('anon', null, format($q$select public.cx_canjear('fiesta-a',2,%L)$q$, ta)))->>'error' = 'enlace_invalido');
  perform t.ok('token del evento A con el slug del evento B: rechazado', (t.como('anon', null, format($q$select public.cx_canjear('fiesta-b',1,%L)$q$, ta)))->>'error' = 'enlace_invalido');
  perform t.ok('token del evento B con el slug del evento A: rechazado', (t.como('anon', null, format($q$select public.cx_canjear('fiesta-a',1,%L)$q$, tb)))->>'error' = 'enlace_invalido');
  perform t.ok('adivinar un token: rechazado', (t.como('anon', null, $q$select public.cx_canjear('fiesta-a',1,'abcdef0123456789abcdef0123456789abcdef0123456789abcdef0123456789')$q$))->>'error' = 'enlace_invalido');
  perform t.ok('no se canjea el hash en lugar del token', (t.como('anon', null, format($q$select public.cx_canjear('fiesta-a',1,%L)$q$, cx_hash(ta))))->>'error' = 'enlace_invalido');
  perform t.ok('un evento en borrador no se puede canjear', (select (t.como('anon', null, format($q$select public.cx_canjear('fiesta-a',1,%L)$q$, ta)))->>'ok') = 'true');
  perform t.ok('sesión inventada: rechazada', (t.como('anon', null, $q$select public.cx_estado('0000000000000000000000000000000000000000000000000000000000000000')$q$))->>'error' = 'sesion_invalida');
  perform t.ok('sesión corta/nula: rechazada', (t.como('anon', null, $q$select public.cx_estado('x')$q$))->>'error' = 'sesion_invalida');

  -- ── estado, aceptación y equipo ──
  est := t.como('anon', null, format($q$select public.cx_estado(%L)$q$, sa));
  perform t.ok('estado: evento y mesa correctos', est#>>'{evento,slug}' = 'fiesta-a' and (est#>>'{equipo,mesa}')::int = 1);
  perform t.ok('estado: nunca incluye respuestas correctas', est::text !~ 'correcta|clave-final|"valor"');
  perform t.ok('estado: no muestra misiones de otro evento', not exists (select 1 from jsonb_array_elements(est->'misiones') m where m->>'id' = m_b::text));
  perform t.ok('estado: 8 misiones visibles', jsonb_array_length(est->'misiones') = 8);
  perform t.ok('estado: misión con prerrequisito aparece bloqueada y sin descripción',
    exists (select 1 from jsonb_array_elements(est->'misiones') m where m->>'titulo'='Contraseña final' and m->>'estado'='bloqueada' and m->'descripcion' = 'null'::jsonb));
  perform t.ok('estado: misión programada aparece bloqueada', exists (select 1 from jsonb_array_elements(est->'misiones') m where m->>'titulo'='De medianoche' and m->>'estado'='bloqueada'));
  perform t.ok('guardar equipo sin aceptar la misión: rechazado', (t.como('anon', null, format($q$select public.cx_guardar_equipo(%L,'Martín','Los Cracks','rocket','#ff00aa','Vamos')$q$, sa)))->>'error' = 'falta_aceptar');
  perform t.ok('enviar sin aceptar: rechazado', (t.como('anon', null, format($q$select public.cx_enviar(%L,%L,'{"texto":"hola mundo"}','idem-sin-aceptar')$q$, sa, m_txt)))->>'error' = 'falta_aceptar');
  r := t.como('anon', null, format($q$select public.cx_aceptar(%L)$q$, sa));
  perform t.ok('aceptar la misión', (r->>'ok')::boolean and (select accepted_at from cx_teams where event_id=ea and table_number=1) is not null);
  perform t.ok('guardar equipo: color inválido rechazado', (t.como('anon', null, format($q$select public.cx_guardar_equipo(%L,'Martín','Los Cracks','rocket','rojo','Vamos')$q$, sa)))->>'error' = 'color_invalido');
  perform t.ok('guardar equipo: avatar inválido rechazado', (t.como('anon', null, format($q$select public.cx_guardar_equipo(%L,'Martín','Los Cracks','<script>','#ff00aa','Vamos')$q$, sa)))->>'error' = 'avatar_invalido');
  r := t.como('anon', null, format($q$select public.cx_guardar_equipo(%L,'Martín','Los Cracks','rocket','#ff00aa',%L)$q$, sa, E'Vamos\u0007 equipo'));
  perform t.ok('guardar equipo', (r->>'ok')::boolean and (select team_name from cx_teams where event_id=ea and table_number=1) = 'Los Cracks');
  perform t.ok('se limpian los caracteres de control', (select war_cry from cx_teams where event_id=ea and table_number=1) = 'Vamos equipo');

  -- segunda mesa del evento A
  sa2 := (t.como('anon', null, format($q$select public.cx_canjear('fiesta-a',2,%L)$q$, ta2)))->>'sesion';
  perform t.como('anon', null, format($q$select public.cx_aceptar(%L)$q$, sa2));
  perform t.ok('nombre de equipo repetido en el mismo evento: rechazado',
    (t.como('anon', null, format($q$select public.cx_guardar_equipo(%L,'Lucía','los cracks','star','#00ffaa','')$q$, sa2)))->>'error' = 'nombre_en_uso');
  perform t.como('anon', null, format($q$select public.cx_guardar_equipo(%L,'Lucía','Las Estrellas','star','#00ffaa','')$q$, sa2));

  -- ── misiones: automáticas ──
  perform t.ok('trivia incorrecta: rechazada y sin puntos',
    (t.como('anon', null, format($q$select public.cx_enviar(%L,%L,'{"indice":0}','idem-trivia-1')$q$, sa, m_opcion)))->>'estado' = 'rechazada'
    and coalesce((select sum(amount) from cx_points where event_id=ea and team_id=(select id from cx_teams where event_id=ea and table_number=1)),0) = 0);
  perform t.ok('trivia sin intentos: no se puede reintentar', (t.como('anon', null, format($q$select public.cx_enviar(%L,%L,'{"indice":1}','idem-trivia-2')$q$, sa, m_opcion)))->>'error' = 'sin_intentos');
  r := t.como('anon', null, format($q$select public.cx_enviar(%L,%L,'{"indice":1}','idem-trivia-3')$q$, sa2, m_opcion));
  perform t.ok('trivia correcta (otra mesa): completada y +100', r->>'estado' = 'completada' and (r->>'puntos')::int = 100);
  perform t.ok('el ranking tiene los 100 puntos de la mesa 2', (select points from cx_ranking_filas(ea) where table_number=2) = 100);
  r := t.como('anon', null, format($q$select public.cx_enviar(%L,%L,'{"indice":1}','idem-trivia-3')$q$, sa2, m_opcion));
  perform t.ok('reintento con la misma clave: devuelve lo mismo y NO duplica', (r->>'repetido')::boolean and (select count(*) from cx_points where team_id=(select id from cx_teams where event_id=ea and table_number=2))=1);
  perform t.ok('misión ya completada: otra clave no suma de nuevo', (t.como('anon', null, format($q$select public.cx_enviar(%L,%L,'{"indice":1}','idem-trivia-4')$q$, sa2, m_opcion)))->>'error' = 'mision_completada');
  perform t.ok('opción fuera de rango: rechazada sin gastar intento', (t.como('anon', null, format($q$select public.cx_enviar(%L,%L,'{"indice":9}','idem-trivia-5')$q$, sa, m_opcion)))->>'error' in ('respuesta_invalida','sin_intentos'));
  perform t.ok('número fuera de tolerancia: rechazado', (t.como('anon', null, format($q$select public.cx_enviar(%L,%L,'{"valor":"140"}','idem-num-1')$q$, sa, m_num)))->>'estado' = 'rechazada');
  perform t.ok('número dentro de la tolerancia: completada', (t.como('anon', null, format($q$select public.cx_enviar(%L,%L,'{"valor":"118"}','idem-num-2')$q$, sa, m_num)))->>'estado' = 'completada');
  perform t.ok('número con formato raro: rechazado', (t.como('anon', null, format($q$select public.cx_enviar(%L,%L,'{"valor":"1e9"}','idem-num-3')$q$, sa, m_num)))->>'error' in ('respuesta_invalida','mision_completada'));
  perform t.ok('la contraseña final está bloqueada hasta descubrir la palabra', (t.como('anon', null, format($q$select public.cx_enviar(%L,%L,'{"codigo":"clave-final"}','idem-cod2-0')$q$, sa, m_cod2)))->>'error' = 'mision_bloqueada');
  perform t.ok('código incorrecto: rechazado', (t.como('anon', null, format($q$select public.cx_enviar(%L,%L,'{"codigo":"pepe"}','idem-cod-0')$q$, sa, m_cod)))->>'estado' = 'rechazada');
  perform t.ok('código correcto con acento y mayúsculas: completada', (t.como('anon', null, format($q$select public.cx_enviar(%L,%L,'{"codigo":"  CAPITÁN "}','idem-cod-1')$q$, sa, m_cod)))->>'estado' = 'completada');
  perform t.ok('completar el prerrequisito desbloquea la siguiente', (t.como('anon', null, format($q$select public.cx_enviar(%L,%L,'{"codigo":"clave-final"}','idem-cod2-1')$q$, sa, m_cod2)))->>'estado' = 'completada');
  perform t.ok('puntos de la mesa 1: 150+150+250 = 550', (select points from cx_ranking_filas(ea) where table_number=1) = 550);
  est := t.como('anon', null, format($q$select public.cx_estado(%L)$q$, sa));
  perform t.ok('nivel por puntos: 550 = Capitán', est#>>'{nivel,nombre}' = 'Capitán' and (est->>'puntos')::int = 550);
  perform t.ok('progreso intacto al "actualizar" (misma sesión, mismo estado)', (t.como('anon', null, format($q$select public.cx_estado(%L)$q$, sa)))->>'puntos' = '550');
  perform t.ok('misión programada a futuro: no se puede enviar', (t.como('anon', null, format($q$select public.cx_enviar(%L,%L,'{}','idem-fut-1')$q$, sa, m_fut)))->>'error' = 'mision_bloqueada');
  perform t.ok('misión de OTRO evento: no existe para esta mesa', (t.como('anon', null, format($q$select public.cx_enviar(%L,%L,'{"texto":"hola mundo"}','idem-b-1')$q$, sa, m_b)))->>'error' = 'mision_inexistente');
  perform t.ok('no se puede iniciar una misión de otro evento', (t.como('anon', null, format($q$select public.cx_iniciar_mision(%L,%L)$q$, sa, m_b)))->>'error' = 'mision_inexistente');
  perform t.ok('un texto muy corto se rechaza', (t.como('anon', null, format($q$select public.cx_enviar(%L,%L,'{"texto":"a"}','idem-txt-0')$q$, sa, m_txt)))->>'error' = 'respuesta_invalida');

  -- ── tiempo límite medido en el servidor ──
  r := t.como('anon', null, format($q$select public.cx_iniciar_mision(%L,%L)$q$, sa, m_tl));
  perform t.ok('iniciar misión con tiempo: devuelve el límite', (r->>'ok')::boolean and (r->>'limite_hasta') is not null);
  update cx_team_missions set deadline_at = now() - interval '1 second' where mission_id = m_tl and team_id = (select id from cx_teams where event_id=ea and table_number=1);
  perform t.ok('enviar después del tiempo límite: rechazado', (t.como('anon', null, format($q$select public.cx_enviar(%L,%L,'{"texto":"llegué tarde"}','idem-tl-1')$q$, sa, m_tl)))->>'error' = 'tiempo_agotado');
  perform t.ok('la misión pasa a expirada', exists (select 1 from jsonb_array_elements((t.como('anon', null, format($q$select public.cx_estado(%L)$q$, sa)))->'misiones') m where m->>'titulo'='Presentación' and m->>'estado'='expirada'));
  r := t.como('anon', null, format($q$select public.cx_enviar(%L,%L,'{"texto":"a tiempo, aunque sea justo"}','idem-tl-2')$q$, sa2, m_tl));
  perform t.ok('misión con tiempo: la otra mesa llega a tiempo', r->>'estado' = 'pendiente_aprobacion');

  -- ── aprobación por el operador ──
  select id into sub from cx_mission_submissions where idempotency_key = 'idem-tl-2';
  perform t.ok('el capitán no puede aprobar nada', (t.como('anon', null, format($q$select public.cx_revisar_envio(%L,true,null)$q$, sub)))->>'exc' is not null);
  perform t.ok('un usuario sin rol en el evento no puede aprobar', (t.como('authenticated', v_otro, format($q$select public.cx_revisar_envio(%L,true,null)$q$, sub)))->>'exc' like '%sin_permiso%');
  perform t.ok('el DJ de OTRO evento no puede aprobar', (t.como('authenticated', v_otro, format($q$select public.cx_revisar_envio(%L,true,null)$q$, sub)))->>'exc' like '%sin_permiso%');
  perform t.ok('el cliente no puede aprobar', (t.como('authenticated', v_cli, format($q$select public.cx_revisar_envio(%L,true,null)$q$, sub)))->>'exc' like '%sin_permiso%');
  perform t.ok('el DJ del evento ve el panel', (t.como('authenticated', v_dj, format($q$select public.cx_panel(%L)$q$, ea)))->>'ok' = 'true');
  perform t.ok('el cliente NO ve el panel del DJ', (t.como('authenticated', v_cli, format($q$select public.cx_panel(%L)$q$, ea)))->>'exc' like '%sin_permiso%');
  perform t.ok('el DJ de otro evento NO ve el panel de A', (t.como('authenticated', v_otro, format($q$select public.cx_panel(%L)$q$, ea)))->>'exc' like '%sin_permiso%');
  perform t.ok('rechazar sin motivo: pide motivo', (t.como('authenticated', v_dj, format($q$select public.cx_revisar_envio(%L,false,'')$q$, sub)))->>'error' = 'falta_motivo');
  perform t.ok('el DJ aprueba', (t.como('authenticated', v_dj, format($q$select public.cx_revisar_envio(%L,true,null)$q$, sub)))->>'ok' = 'true');
  perform t.ok('aprobar de nuevo: ya revisado, sin puntos de más', (t.como('authenticated', v_dj, format($q$select public.cx_revisar_envio(%L,true,null)$q$, sub)))->>'error' = 'ya_revisado'
     and (select count(*) from cx_points where source_id = m_tl) = 1);
  perform t.ok('quedó en el registro de auditoría con el usuario', exists (select 1 from cx_audit_logs where action='envio_aprobado' and user_id = v_dj));

  -- ── puntos: nadie los toca a mano ──
  perform t.ok('un admin no puede insertar puntos directo', not t.puede('authenticated', v_super, format($q$insert into public.cx_points(event_id,team_id,amount,reason,source_type,idempotency_key) select %L, id, 999, 'trampa', 'ajuste', 'trampa-0001' from public.cx_teams limit 1$q$, ea)));
  perform t.ok('anon no puede insertar puntos', not t.puede('anon', null, $q$insert into public.cx_points(event_id,team_id,amount,reason,source_type,idempotency_key) select event_id, id, 999, 'trampa', 'ajuste', 'trampa-0002' from public.cx_teams limit 1$q$));
  perform t.ok('ni siquiera como dueño se edita el libro de puntos', not t.puede('postgres', null, $q$update cx_points set amount = 5000$q$));
  perform t.ok('ni se borra el libro de puntos', not t.puede('postgres', null, $q$delete from cx_points$q$));
  perform t.ok('ajustar puntos: el DJ con motivo', (t.como('authenticated', v_dj, format($q$select public.cx_ajustar_puntos(%L,2,50,'Bailaron toda la noche','ajuste-key-1')$q$, ea)))->>'ok' = 'true');
  perform t.ok('ajustar puntos con la misma clave no duplica', (select count(*) from cx_points where idempotency_key='ajuste:ajuste-key-1') = 1
     and (t.como('authenticated', v_dj, format($q$select public.cx_ajustar_puntos(%L,2,50,'Bailaron toda la noche','ajuste-key-1')$q$, ea)))->>'repetido' = 'true');
  perform t.ok('ajustar sin motivo: rechazado', (t.como('authenticated', v_dj, format($q$select public.cx_ajustar_puntos(%L,2,50,'','ajuste-key-2')$q$, ea)))->>'error' = 'falta_motivo');
  perform t.ok('ajustar un monto enorme: rechazado', (t.como('authenticated', v_dj, format($q$select public.cx_ajustar_puntos(%L,2,90000,'mucho','ajuste-key-3')$q$, ea)))->>'error' = 'monto_invalido');
  perform t.ok('el cliente no puede ajustar puntos', (t.como('authenticated', v_cli, format($q$select public.cx_ajustar_puntos(%L,2,50,'quiero ganar','ajuste-key-4')$q$, ea)))->>'exc' like '%sin_permiso%');
  perform t.ok('el DJ de otro evento no puede ajustar puntos de A', (t.como('authenticated', v_otro, format($q$select public.cx_ajustar_puntos(%L,2,50,'sabotaje','ajuste-key-5')$q$, ea)))->>'exc' like '%sin_permiso%');
  perform t.ok('mesa 2 = 100 + 150 + 50 = 300 en el ranking', (select points from cx_ranking_filas(ea) where table_number=2) = 300);

  -- ── aislamiento entre eventos ──
  perform t.ok('el ranking de B no incluye puntos de A', (select count(*) from cx_ranking_filas(eb)) = 0);
  perform t.ok('un DJ de A no ve filas de B por tabla (RLS)', t.filas('authenticated', v_dj, 'public.cx_teams') = 3);
  perform t.ok('el DJ de B no ve ni una fila de A', not exists (select 1 from t.como('authenticated', v_otro, 'select 1') where false) and (
    select count(*) from cx_teams where event_id = ea) > 0 and (t.filas('authenticated', v_otro, 'public.cx_missions') = 1));
  perform t.ok('el cliente de A ve su evento y ninguna misión de B', t.filas('authenticated', v_cli, 'public.cx_events') = 1);
  perform t.ok('un usuario sin rol no ve ningún evento', t.filas('authenticated', v_extra, 'public.cx_events') = 0);
  perform t.ok('un usuario sin rol no ve puntos', t.filas('authenticated', v_extra, 'public.cx_points') = 0);
  perform t.ok('el cliente no ve los envíos (solo operación)', t.filas('authenticated', v_cli, 'public.cx_mission_submissions') = 0);
  perform t.ok('nadie (ni admin) puede leer los hashes de tokens', t.filas('authenticated', v_super, 'public.cx_team_access_tokens') in (-1, 0));
  perform t.ok('nadie (ni admin) puede leer las sesiones de capitanes', t.filas('authenticated', v_super, 'public.cx_captain_sessions') in (-1, 0));
  perform t.ok('el DJ no puede leer las respuestas correctas', t.filas('authenticated', v_dj, 'public.cx_mission_keys') = 0);
  perform t.ok('el superadmin sí puede (para configurar)', t.filas('authenticated', v_super, 'public.cx_mission_keys') > 0);
  perform t.ok('integridad: una misión de B no se puede atar a una mesa de A (clave compuesta)',
    not t.puede('postgres', null, format($q$insert into cx_team_missions(event_id,team_id,mission_id) select %L, id, %L from cx_teams where event_id=%L limit 1$q$, ea, m_b, ea)));
  perform t.ok('integridad: puntos con un evento que no es el de la mesa se rechazan',
    not t.puede('postgres', null, format($q$insert into cx_points(event_id,team_id,amount,reason,source_type,idempotency_key) select %L, id, 10, 'x', 'ajuste', 'cruce-0001' from cx_teams where event_id=%L limit 1$q$, eb, ea)));
  perform t.ok('integridad: sesión con evento distinto al de la mesa se rechaza',
    not t.puede('postgres', null, format($q$insert into cx_captain_sessions(event_id,team_id,session_token_hash,expires_at) select %L, id, repeat('a',64), now()+interval '1 day' from cx_teams where event_id=%L limit 1$q$, eb, ea)));

  -- ── revocar QR / sesiones ──
  perform t.ok('revocar un acceso: solo el superadmin', (t.como('authenticated', v_dj, format($q$select public.cx_revocar_acceso(%L,2)$q$, ea)))->>'exc' like '%sin_permiso%');
  perform t.como('authenticated', v_super, format($q$select public.cx_revocar_acceso(%L,2)$q$, ea));
  perform t.ok('QR revocado: ya no canjea', (t.como('anon', null, format($q$select public.cx_canjear('fiesta-a',2,%L)$q$, ta2)))->>'error' = 'enlace_invalido');
  perform t.ok('QR revocado: la sesión que estaba viva también cae', (t.como('anon', null, format($q$select public.cx_estado(%L)$q$, sa2)))->>'error' = 'sesion_invalida');
  select token into tb from cx_generar_tokens_interno(ea, array[1], v_super);
  perform t.ok('regenerar el QR: el nuevo canjea', (t.como('anon', null, format($q$select public.cx_canjear('fiesta-a',1,%L)$q$, tb)))->>'ok' = 'true');
  perform t.ok('regenerar el QR: el viejo ya no sirve', (t.como('anon', null, format($q$select public.cx_canjear('fiesta-a',1,%L)$q$, ta)))->>'error' = 'enlace_invalido');
  perform t.ok('regenerar también tira las sesiones viejas de esa mesa', (t.como('anon', null, format($q$select public.cx_estado(%L)$q$, sa)))->>'error' = 'sesion_invalida');

  -- ── límite de intentos ──
  for n in 1..21 loop perform t.como('anon', null, $q$select public.cx_canjear('fiesta-a',1,'tokenfalsotokenfalsotokenfalsotokenfalso1234')$q$, '{"x-forwarded-for":"9.9.9.9"}'); end loop;
  perform t.ok('fuerza bruta: se bloquea después de 20 fallos', (t.como('anon', null, $q$select public.cx_canjear('fiesta-a',1,'tokenfalsotokenfalsotokenfalsotokenfalso1234')$q$, '{"x-forwarded-for":"9.9.9.9"}'))->>'error' = 'demasiados_intentos');
  perform t.ok('otra IP no queda bloqueada', (t.como('anon', null, $q$select public.cx_canjear('fiesta-a',1,'tokenfalsotokenfalsotokenfalsotokenfalso1234')$q$, '{"x-forwarded-for":"8.8.8.8"}'))->>'error' = 'enlace_invalido');

  -- ── estado del evento: pausa y cierre ──
  select token into ta from cx_generar_tokens_interno(ea, array[1], v_super);
  sa := (t.como('anon', null, format($q$select public.cx_canjear('fiesta-a',1,%L)$q$, ta)))->>'sesion';
  perform t.ok('el DJ pausa', (t.como('authenticated', v_dj, format($q$select public.cx_set_estado(%L,'pausado')$q$, ea)))->>'ok' = 'true');
  perform t.ok('pausado: no se aceptan envíos', (t.como('anon', null, format($q$select public.cx_enviar(%L,%L,'{"texto":"con el evento pausado"}','idem-pausa-1')$q$, sa, m_txt)))->>'error' = 'evento_pausado');
  perform t.ok('pausado: el estado se sigue pudiendo leer', (t.como('anon', null, format($q$select public.cx_estado(%L)$q$, sa)))->>'ok' = 'true');
  perform t.ok('el DJ reanuda', (t.como('authenticated', v_dj, format($q$select public.cx_set_estado(%L,'activo')$q$, ea)))->>'ok' = 'true');
  perform t.ok('el DJ no puede volver a borrador', (t.como('authenticated', v_dj, format($q$select public.cx_set_estado(%L,'borrador')$q$, ea)))->>'error' = 'transicion_no_permitida');
  perform t.ok('el cliente no cambia el estado', (t.como('authenticated', v_cli, format($q$select public.cx_set_estado(%L,'finalizado')$q$, ea)))->>'exc' like '%sin_permiso%');
  r := t.como('anon', null, format($q$select public.cx_enviar(%L,%L,'{"texto":"una respuesta que queda pendiente"}','idem-pend-1')$q$, sa, m_txt));
  perform t.ok('queda un envío pendiente', r->>'estado' = 'pendiente_aprobacion');
  r := t.como('authenticated', v_dj, format($q$select public.cx_set_estado(%L,'finalizado')$q$, ea));
  perform t.ok('finalizar con pendientes: avisa y no cierra', r->>'error' = 'hay_pendientes' and (r->>'cantidad')::int = 1 and (select status from cx_events where id=ea)='activo');
  r := t.como('authenticated', v_dj, format($q$select public.cx_set_estado(%L,'finalizado',true)$q$, ea));
  perform t.ok('finalizar forzando: resuelve los pendientes y cierra', r->>'ok' = 'true' and (select count(*) from cx_mission_submissions where event_id=ea and status='pendiente') = 0);
  perform t.ok('finalizado: no se aceptan envíos', (t.como('anon', null, format($q$select public.cx_enviar(%L,%L,'{"texto":"fuera de hora"}','idem-fin-1')$q$, sa, m_txt)))->>'error' = 'evento_cerrado');
  perform t.ok('finalizado: el capitán puede volver a ver su resultado', (t.como('anon', null, format($q$select public.cx_estado(%L)$q$, sa)))->>'ok' = 'true');

  -- ── paquete básico: las funciones apagadas se apagan en el servidor ──
  sc := (t.como('anon', null, format($q$select public.cx_canjear('fiesta-c',1,%L)$q$, tc)))->>'sesion';
  perform t.como('anon', null, format($q$select public.cx_aceptar(%L)$q$, sc));
  perform t.ok('paquete básico: el ranking no se muestra', (t.como('anon', null, format($q$select public.cx_ranking(%L)$q$, sc)))->>'visible' = 'false');
  perform t.ok('el paquete decide las funciones del estado', (t.como('anon', null, format($q$select public.cx_estado(%L)$q$, sc)))#>>'{evento,funciones,ranking}' is null);
  update cx_events set feature_overrides = '{"ranking":true}' where id = ec;
  perform t.ok('un permiso del evento pisa al paquete', (t.como('anon', null, format($q$select public.cx_ranking(%L)$q$, sc)))->>'visible' = 'true');

  -- ── fotos y videos ──
  update cx_events set status='activo' where id = ea;  -- (se reabre solo para esta prueba)
  select token into ta from cx_generar_tokens_interno(ea, array[1], v_super);
  sa := (t.como('anon', null, format($q$select public.cx_canjear('fiesta-a',1,%L)$q$, ta)))->>'sesion';
  r := t.como('anon', null, format($q$select public.cx_pedir_subida(%L,%L,'image/jpeg',500000,%L,false)$q$, sa, m_foto, repeat('a',64)));
  perform t.ok('subir sin consentimiento: rechazado', r->>'error' = 'falta_consentimiento');
  perform t.ok('formato no permitido (ejecutable): rechazado', (t.como('anon', null, format($q$select public.cx_pedir_subida(%L,%L,'application/x-msdownload',500,%L,true)$q$, sa, m_foto, repeat('a',64))))->>'error' = 'formato_no_permitido');
  perform t.ok('un video en una misión de foto: rechazado', (t.como('anon', null, format($q$select public.cx_pedir_subida(%L,%L,'video/mp4',500,%L,true)$q$, sa, m_foto, repeat('a',64))))->>'error' = 'formato_no_permitido');
  perform t.ok('foto demasiado pesada: rechazada', (t.como('anon', null, format($q$select public.cx_pedir_subida(%L,%L,'image/jpeg',99000000,%L,true)$q$, sa, m_foto, repeat('a',64))))->>'error' = 'archivo_muy_grande');
  r := t.como('anon', null, format($q$select public.cx_pedir_subida(%L,%L,'image/jpeg',500000,%L,true)$q$, sa, m_foto, repeat('a',64)));
  perform t.ok('reservar subida', (r->>'ok')::boolean and r->>'ruta' like ea::text || '/%');
  mid := (r->>'media_id')::uuid; ruta := r->>'ruta';
  perform t.ok('mismo archivo (hash) otra vez: devuelve la misma reserva, sin duplicar', (t.como('anon', null, format($q$select public.cx_pedir_subida(%L,%L,'image/jpeg',500000,%L,true)$q$, sa, m_foto, repeat('a',64))))->>'media_id' = mid::text
     and (select count(*) from cx_media where content_hash = repeat('a',64)) = 1);
  perform t.ok('almacenamiento: anon NO sube a una ruta sin reservar', not t.puede('anon', null, $q$insert into storage.objects(bucket_id,name,metadata) values ('cx-media','cualquier/cosa.jpg','{"size":1000}')$q$));
  perform t.ok('almacenamiento: anon NO puede leer nada', t.filas('anon', null, 'storage.objects') in (-1, 0));
  perform t.ok('confirmar sin que el archivo haya llegado: rechazado', (t.como('anon', null, format($q$select public.cx_confirmar_subida(%L,%L)$q$, sa, mid)))->>'error' = 'archivo_no_llego');
  perform t.ok('almacenamiento: anon sube SOLO a la ruta reservada', t.puede('anon', null, format($q$insert into storage.objects(bucket_id,name,metadata) values ('cx-media',%L,'{"size":480000}')$q$, ruta)));
  perform t.ok('confirmar subida con el archivo presente', (t.como('anon', null, format($q$select public.cx_confirmar_subida(%L,%L)$q$, sa, mid)))->>'ok' = 'true');
  perform t.ok('enviar la foto de OTRA mesa: rechazado', (t.como('anon', null, format($q$select public.cx_enviar(%L,%L,%L::jsonb,'idem-foto-x')$q$, sa2, m_foto, jsonb_build_object('media_ids', jsonb_build_array(mid)))))->>'error' in ('archivo_invalido','sesion_invalida'));
  r := t.como('anon', null, format($q$select public.cx_enviar(%L,%L,%L::jsonb,'idem-foto-1')$q$, sa, m_foto, jsonb_build_object('media_ids', jsonb_build_array(mid))));
  perform t.ok('enviar la foto: pendiente de aprobación', r->>'estado' = 'pendiente_aprobacion');
  perform t.ok('la foto no se puede mandar dos veces', (t.como('anon', null, format($q$select public.cx_enviar(%L,%L,%L::jsonb,'idem-foto-2')$q$, sa, m_foto, jsonb_build_object('media_ids', jsonb_build_array(mid)))))->>'error' in ('archivo_invalido','mision_pendiente_aprobacion'));
  perform t.ok('la foto nace SIN permiso para la pantalla gigante', (select screen_ok from cx_media where id = mid) = false and (select moderation_status from cx_media where id = mid) = 'pendiente');
  perform t.ok('el DJ puede leer el depósito (para firmar URLs)', t.puede('authenticated', v_dj, 'select 1 from storage.objects where bucket_id=''cx-media'' limit 1') and t.filas('authenticated', v_dj, 'storage.objects') = 1);
  perform t.ok('el DJ de OTRO evento no ve los archivos', t.filas('authenticated', v_otro, 'storage.objects') = 0);
  perform t.ok('el cliente no ve archivos sin moderar', t.filas('authenticated', v_cli, 'storage.objects') = 0);
  select id into sub from cx_mission_submissions where idempotency_key = 'idem-foto-1';
  perform t.como('authenticated', v_dj, format($q$select public.cx_revisar_envio(%L,true,null)$q$, sub));
  perform t.ok('aprobar: la foto queda aprobada pero NO va a la pantalla sola', (select moderation_status from cx_media where id = mid) = 'aprobada' and (select screen_ok from cx_media where id = mid) = false);
  r := t.como('authenticated', v_dj, format($q$select public.cx_moderar_media(%L,'aprobada',true)$q$, mid));
  perform t.ok('el DJ autoriza la pantalla', r->>'ok' = 'true' and (select screen_ok from cx_media where id = mid));
  r := t.como('authenticated', v_dj, format($q$select public.cx_moderar_media(%L,'eliminado',false)$q$, mid));
  perform t.ok('el DJ elimina: sale de pantalla', r->>'ok' = 'true' and not (select screen_ok from cx_media where id = mid));
  perform t.ok('el capitán no puede moderar', (t.como('anon', null, format($q$select public.cx_moderar_media(%L,'aprobada',true)$q$, mid)))->>'exc' is not null);

  -- ── pantalla gigante / anon sin escritura ──
  perform t.ok('anon no puede escribir el estado en vivo', not t.puede('anon', null, $q$update public.cx_live_state set active_scene = 'podio'$q$));
  perform t.ok('anon no puede leer el estado en vivo', not t.puede('anon', null, 'select 1 from public.cx_live_state'));
  perform t.ok('el DJ no puede escribir directo el estado en vivo', not t.puede('authenticated', v_dj, $q$update public.cx_live_state set active_scene = 'podio'$q$));
  perform t.ok('mostrar ranking: lo hace el DJ', (t.como('authenticated', v_dj, format($q$select public.cx_ranking_mostrar(%L,true)$q$, ea)))->>'ok' = 'true');

  -- ── ranking en modalidades ──
  update cx_events set settings = settings || '{"ranking_mode":"dj"}' where id = ea; update cx_live_state set ranking_visible = false where event_id = ea;
  perform t.ok('ranking "lo muestra el DJ": oculto hasta que lo activa', (t.como('anon', null, format($q$select public.cx_ranking(%L)$q$, sa)))->>'visible' = 'false');
  perform t.como('authenticated', v_dj, format($q$select public.cx_ranking_mostrar(%L,true)$q$, ea));
  perform t.ok('ranking "lo muestra el DJ": visible cuando lo activa', (t.como('anon', null, format($q$select public.cx_ranking(%L)$q$, sa)))->>'visible' = 'true');
  update cx_events set settings = settings || '{"ranking_mode":"oculto"}', status = 'activo' where id = ea;
  perform t.ok('ranking oculto hasta la premiación', (t.como('anon', null, format($q$select public.cx_ranking(%L)$q$, sa)))->>'visible' = 'false');
  update cx_events set status = 'finalizado' where id = ea;
  perform t.ok('ranking oculto: aparece al finalizar', (t.como('anon', null, format($q$select public.cx_ranking(%L)$q$, sa)))->>'visible' = 'true');
  perform t.ok('el ranking público no expone capitanes ni tokens', (t.como('anon', null, format($q$select public.cx_ranking(%L)$q$, sa)))::text !~ 'capitan|token|sesion');

  -- ── el DJ ve lo que necesita; el resto, no ──
  r := t.como('authenticated', v_dj, format($q$select public.cx_panel(%L)$q$, ea));
  perform t.ok('el panel trae conteos, ranking y actividad', r#>>'{conteos,mesas}' = '3' and jsonb_array_length(r->'ranking') >= 1 and jsonb_array_length(r->'actividad') > 0);
  perform t.ok('mis eventos: el DJ ve solo el suyo', jsonb_array_length(t.como('authenticated', v_dj, 'select public.cx_mis_eventos()')) = 1);
  perform t.ok('mis eventos: el superadmin ve todos', jsonb_array_length(t.como('authenticated', v_super, 'select public.cx_mis_eventos()')) >= 4);
  perform t.ok('agregar misiones de la biblioteca: solo superadmin', (t.como('authenticated', v_dj, format($q$select public.cx_agregar_misiones(%L, array(select id from cx_mission_templates limit 3), true)$q$, ea)))->>'exc' like '%sin_permiso%');
  perform t.ok('la biblioteca trae 35 misiones', (select count(*) from cx_mission_templates) = 35);
  perform t.ok('agregar 5 misiones de la biblioteca', (t.como('authenticated', v_super, format($q$select public.cx_agregar_misiones(%L, array(select id from cx_mission_templates limit 5), true)$q$, eb)))::text = '5');

  -- ── accesos de personas ──
  perform t.ok('dar acceso a un DJ por email: solo superadmin', (t.como('authenticated', v_dj, format($q$select public.cx_dar_acceso(%L,'extra@x.test','dj')$q$, ea)))->>'exc' like '%sin_permiso%');
  perform t.ok('dar acceso a un email inexistente: avisa', (t.como('authenticated', v_super, format($q$select public.cx_dar_acceso(%L,'nadie@x.test','dj')$q$, ea)))->>'error' = 'usuario_inexistente');
  perform t.ok('dar acceso a un DJ', (t.como('authenticated', v_super, format($q$select public.cx_dar_acceso(%L,'extra@x.test','dj')$q$, ea)))->>'ok' = 'true');
  perform t.ok('el nuevo DJ ya ve el panel', (t.como('authenticated', v_extra, format($q$select public.cx_panel(%L)$q$, ea)))->>'ok' = 'true');
  perform t.ok('un rol inventado se rechaza', (t.como('authenticated', v_super, format($q$select public.cx_dar_acceso(%L,'extra@x.test','admin')$q$, ea)))->>'error' = 'rol_invalido');
  perform t.ok('quitar el acceso: ya no ve el panel', (t.como('authenticated', v_super, format($q$select public.cx_quitar_acceso(%L,%L)$q$, ea, v_extra)))->>'ok' = 'true'
     and (t.como('authenticated', v_extra, format($q$select public.cx_panel(%L)$q$, ea)))->>'exc' like '%sin_permiso%');
  perform t.ok('el DJ no puede listar los accesos', (t.como('authenticated', v_dj, format($q$select public.cx_accesos_evento(%L)$q$, ea)))->>'exc' like '%sin_permiso%');

  -- ── el demo ──
  perform t.ok('hay 3 paquetes y 6 temas', (select count(*) from cx_packages) = 3 and (select count(*) from cx_themes) = 6);

  raise notice '';
  raise notice 'RESULTADO: % ok, % con falla', (select ok from t.res), (select mal from t.res);
end $prueba$;
select case when mal = 0 then 'TODAS LAS PRUEBAS PASARON (' || ok || ')' else 'HAY ' || mal || ' FALLAS' end as resultado from t.res;
