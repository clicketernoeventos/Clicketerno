-- ══════════════════════════════════════════════════════════════════
--  PUESTA A PUNTO PARA LA PRIMERA FIESTA VENDIDA (30/12/2026)
--
--  1. Los SALUDOS DE VOZ no entraban: la app manda "audio" y la puerta
--     del muro solo aceptaba "voz". Ahora entran los dos.
--  2. Un índice para el muro: cada pantalla y cada panel preguntan cada
--     siete segundos, y la puerta cuenta los recuerdos en cada subida.
--  3. Las MINIATURAS del rollo: al revelar, la grilla del álbum baja
--     copias chicas en vez de la foto entera. Solo se acepta la
--     miniatura de una foto que ya tiene su lugar reservado.
--  4. Los cuatro filtros nuevos, para que la foto no necesite dos
--     pedidos por cada disparo.
--
--  Va al FINAL, después de rafaga.sql y camaras.sql: reemplaza
--  ce_items_puerta, ce_tomar_foto y ce_ruta_reservada enteras. Se puede
--  correr más de una vez. No borra nada ni toca ninguna política. La web
--  anda igual antes y después.
-- ══════════════════════════════════════════════════════════════════

-- por si la tabla tiene una lista cerrada de tipos, que incluya "audio"
do $ce$
declare r record;
begin
  for r in select conname from pg_constraint
            where conrelid = 'public.ce_items'::regclass and contype = 'c'
              and pg_get_constraintdef(oid) ilike '%kind%'
              and pg_get_constraintdef(oid) not ilike '%audio%' loop
    execute format('alter table public.ce_items drop constraint %I', r.conname);
  end loop;
end $ce$;

create or replace function ce_items_puerta() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_cuantos integer; v_rafaga integer; v_ahora bigint;
begin
  v_ahora := (extract(epoch from now()) * 1000)::bigint;

  -- a) el evento tiene que existir y estar abierto. Mismo criterio que
  --    usa el depósito para aceptar el archivo: si no, la foto entraba
  --    en la tabla y el archivo no, o al revés.
  if not ce_evento_existe(new.codigo) then
    raise exception 'No encontré esa fiesta' using errcode = 'P0002';
  end if;
  if not ce_evento_abierto(new.codigo) then
    raise exception 'El muro de esta fiesta está cerrado' using errcode = '28000';
  end if;

  -- b) el "cuándo" lo pone la base, no el teléfono. Con el ts en manos
  --    del que sube, poner 9999999999999 dejaba su foto primera en la
  --    proyección para siempre.
  new.ts := v_ahora;

  -- c) los largos. El navegador los corta en 26, 90 y 180; a la página
  --    no hay que creerle nada. Se recortan en vez de rechazar: que una
  --    dedicatoria larga entre cortada es mejor que perderla.
  new.autor := left(coalesce(new.autor, ''), 40);
  new.texto := left(coalesce(new.texto, ''), 400);
  if length(coalesce(new.url, '')) > 600 then
    raise exception 'La dirección del archivo es demasiado larga' using errcode = '22023';
  end if;

  -- d) que sea una de las cuatro cosas que el muro sabe mostrar. La app
  --    llama "audio" al saludo de voz: se guarda con ese nombre.
  if new.kind = 'voz' then new.kind := 'audio'; end if;
  if coalesce(new.kind, '') not in ('foto', 'video', 'mensaje', 'audio') then
    raise exception 'Tipo de recuerdo desconocido' using errcode = '22023';
  end if;

  -- e) tope por fiesta. Doscientos invitados con diez recuerdos cada uno
  --    son dos mil: ninguna fiesta de verdad llega, un script sí.
  select count(*) into v_cuantos from ce_items where codigo = new.codigo;
  if v_cuantos >= 2000 then
    raise exception 'Esta fiesta ya llegó al tope de recuerdos' using errcode = '28000';
  end if;

  -- f) ráfaga. En el brindis suben todos juntos. Estaba en 120 y se
  --    midió que en una fiesta de 200 eso rebota a partir de la 121:
  --    trescientos por minuto es una fiesta, no un script. Y va con
  --    PT429 para que el navegador reciba "muchos pedidos" y no "no
  --    podés": con eso la app espera y vuelve sola.
  select count(*) into v_rafaga from ce_items
   where codigo = new.codigo and ts > v_ahora - 60000;
  if v_rafaga >= 300 then
    raise exception 'Están llegando muchas juntas, probá de nuevo en un minuto'
      using errcode = 'PT429';
  end if;

  return new;
end $$;

create index if not exists ce_items_codigo_ts on ce_items(codigo, ts, id);

create or replace function ce_tomar_foto(p_codigo text, p_token text, p_filtro text, p_ruta text)
returns json language plpgsql security definer set search_path = public as $$
declare v_disparos integer; v_cupo integer; v_cerrado boolean; v_camara boolean;
begin
  if p_filtro not in ('natural','clasico','bn','flash','dorado',
                      'descartable','polaroid','cine','verano') then
    raise exception 'Filtro inválido' using errcode = '22023';
  end if;

  -- El camino tiene que ser exactamente CODIGO/TOKEN/algo.jpg, con el
  -- código y el token de quien está sacando la foto. Tres partes, sin
  -- barras de más, sin ".." y sin caracteres raros.
  if p_ruta is null
     or p_ruta !~ '^[A-Za-z0-9._-]{1,48}/[A-Za-z0-9._-]{1,64}/[A-Za-z0-9._-]{1,80}\.jpg$'
     or position('..' in p_ruta) > 0
     or p_ruta like '%-min.jpg'          -- ese nombre es de las miniaturas
     or split_part(p_ruta, '/', 1) <> p_codigo
     or split_part(p_ruta, '/', 2) <> p_token then
    raise exception 'Camino de archivo inválido' using errcode = '22023';
  end if;

  select cupo_fotos, cerrado, camara into v_cupo, v_cerrado, v_camara
    from ce_eventos where codigo = p_codigo;
  if not found or not coalesce(v_camara,false) then
    raise exception 'Esta fiesta no tiene cámara' using errcode = 'P0002';
  end if;
  if coalesce(v_cerrado,false) then
    raise exception 'La cámara ya cerró' using errcode = '28000';
  end if;

  select disparos into v_disparos from ce_rollos
    where token = p_token and codigo = p_codigo for update;
  if not found then
    raise exception 'Ese rollo no existe' using errcode = '28000';
  end if;
  if v_disparos >= coalesce(v_cupo, 24) then
    raise exception 'Ya usaste todas tus fotos' using errcode = '28000';
  end if;

  insert into ce_disparos(id, codigo, token, filtro, ruta, ts)
    values (gen_random_uuid()::text, p_codigo, p_token, p_filtro, p_ruta,
            (extract(epoch from now())*1000)::bigint);
  update ce_rollos set disparos = disparos + 1 where token = p_token;

  return json_build_object('restantes', coalesce(v_cupo, 24) - v_disparos - 1);
end $$;

create or replace function ce_ruta_reservada(p_ruta text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists(select 1 from ce_disparos
                 where ruta = p_ruta
                    or (p_ruta like '%-min.jpg'
                        and ruta = left(p_ruta, length(p_ruta) - 8) || '.jpg'));
$$;

notify pgrst, 'reload schema';

-- ══ las comprobaciones: las cuatro tienen que decir true ══
select 'entran los saludos de voz' as que,
       (select prosrc like '%''audio''%' from pg_proc where proname = 'ce_items_puerta') as bien
union all select 'índice del muro',
       to_regclass('public.ce_items_codigo_ts') is not null
union all select 'filtros nuevos del rollo',
       (select prosrc like '%descartable%' from pg_proc where proname = 'ce_tomar_foto')
union all select 'miniaturas del rollo',
       (select prosrc like '%-min.jpg%' from pg_proc where proname = 'ce_ruta_reservada');
