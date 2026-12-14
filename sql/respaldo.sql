-- ══════════════════════════════════════════════════════════════════
--  EL RESPALDO DE LAS FOTOS  (14/12/2026)
--
--  Un segundo depósito, "ce-respaldo", donde la foto cae PRIMERO (antes
--  de ir al álbum del muro o al rollo). Si al álbum no llega —por el
--  tráfico del brindis, un corte, lo que sea— la copia está acá.
--
--  Reglas (las dos son lo que lo hace un respaldo y no otro álbum):
--    · PRIVADO y de ESCRIBIR NOMÁS: el teléfono puede dejar un archivo
--      pero no leerlo, no pisarlo y no borrarlo. Por eso una foto del
--      rollo sigue siendo secreta hasta el revelado (a las 2 de la
--      mañana, por ejemplo) aunque ya esté respaldada desde las 9.
--      Se ve desde el panel de Supabase (Storage → ce-respaldo) y con
--      respaldo/reponer-fotos.js.
--    · Solo se puede escribir donde ya se podía escribir en el álbum:
--      en el muro, a la carpeta de un evento que existe y está abierto;
--      en el rollo, a un camino que ya reservó ce_tomar_foto.
--    · Cuando un evento se borra (los 90 días), su respaldo también:
--      con el evento borrado, la base deja listar y borrar esa carpeta.
--
--  Va después de claves.sql, rollo.sql y blindaje.sql. No cambia nada
--  de lo que ya anda. Si no se corre, la web sigue como antes (la
--  primera negativa del respaldo lo apaga y sigue con el álbum).
-- ══════════════════════════════════════════════════════════════════

do $ce$
declare v_faltan text := '';
begin
  -- el depósito: privado, hasta 60 MB por archivo (igual que el muro)
  begin
    insert into storage.buckets (id, name, public, file_size_limit)
      values ('ce-respaldo', 'ce-respaldo', false, 62914560)
      on conflict (id) do update set public = false;
    raise notice 'DEPÓSITO OK: ce-respaldo (privado).';
  exception when insufficient_privilege or undefined_table then
    v_faltan := v_faltan || ' crear el depósito (hacelo a mano: Storage → New bucket → ce-respaldo, privado);';
  end;

  begin
    execute 'alter table storage.objects enable row level security';
  exception when insufficient_privilege or undefined_table then null;
  end;

  -- ESCRIBIR: muro (CODIGO/archivo, evento abierto) o rollo (camino ya reservado)
  begin
    execute 'drop policy if exists "ce respaldo subir" on storage.objects';
    execute $pol$
      create policy "ce respaldo subir" on storage.objects for insert to anon, authenticated
        with check (
          bucket_id = 'ce-respaldo'
          and (
            public.ce_ruta_reservada(name)
            or (array_length(string_to_array(name, '/'), 1) = 2
                and public.ce_evento_abierto(split_part(name, '/', 1)))
          )
        )$pol$;
    raise notice 'REGLA OK: "ce respaldo subir".';
  exception when insufficient_privilege or undefined_table then
    v_faltan := v_faltan || ' la regla de escribir;';
  end;

  -- LEER y BORRAR: solo cuando el evento ya no existe (para poder limpiar).
  -- No hay regla de UPDATE: nadie pisa un archivo respaldado.
  begin
    execute 'drop policy if exists "ce respaldo leer" on storage.objects';
    execute $pol$
      create policy "ce respaldo leer" on storage.objects for select to anon, authenticated
        using (bucket_id = 'ce-respaldo'
               and not public.ce_evento_existe(split_part(name, '/', 1)))$pol$;
    execute 'drop policy if exists "ce respaldo borrar" on storage.objects';
    execute $pol$
      create policy "ce respaldo borrar" on storage.objects for delete to anon, authenticated
        using (bucket_id = 'ce-respaldo'
               and not public.ce_evento_existe(split_part(name, '/', 1)))$pol$;
    execute 'drop policy if exists "ce respaldo editar" on storage.objects';
    raise notice 'REGLAS OK: leer y borrar solo de eventos que ya no existen.';
  exception when insufficient_privilege or undefined_table then
    v_faltan := v_faltan || ' las reglas de leer/borrar;';
  end;

  if v_faltan <> '' then
    raise notice '── ATENCIÓN ──';
    raise notice 'Este proyecto no deja tocar el depósito desde el editor. Falta:%', v_faltan;
  end if;
end $ce$;

-- ── ¿qué hay en el respaldo que NO llegó al álbum? ──
-- Para el botón "Revisar el respaldo" del panel (con la clave del evento).
-- Cuenta, no muestra: nadie ve una foto por acá.
--   muro  → las fichitas .json del respaldo cuyo recuerdo no está en ce_items
--   rollo → las fotos respaldadas cuyo archivo no está en el rollo
create or replace function ce_respaldo_estado(p_codigo text)
returns json language plpgsql security definer set search_path = public as $$
declare v_resp int; v_falta_muro int; v_falta_rollo int; v_items int; v_disparos int;
begin
  if not ce_permitido(p_codigo) then
    raise exception 'Hace falta la clave de este evento' using errcode = '28000';
  end if;

  select count(*) into v_resp from storage.objects
   where bucket_id = 'ce-respaldo' and name like p_codigo || '/%' and name not like '%.json';

  select count(*) into v_items from ce_items where codigo = p_codigo;
  select count(*) into v_disparos from ce_disparos where codigo = p_codigo;

  select count(*) into v_falta_muro from storage.objects o
   where o.bucket_id = 'ce-respaldo' and o.name like p_codigo || '/%.json'
     and array_length(string_to_array(o.name, '/'), 1) = 2
     and not exists (select 1 from ce_items i
                      where i.codigo = p_codigo
                        and i.id = regexp_replace(split_part(o.name, '/', 2), '\.json$', ''));

  select count(*) into v_falta_rollo from storage.objects o
   where o.bucket_id = 'ce-respaldo' and o.name like p_codigo || '/%/%'
     and not exists (select 1 from storage.objects p
                      where p.bucket_id = 'ce-rollos' and p.name = o.name);

  return json_build_object(
    'en_respaldo', v_resp,
    'recuerdos_en_el_muro', v_items,
    'fotos_reservadas_rollo', v_disparos,
    'faltan_en_el_muro', v_falta_muro,
    'faltan_en_el_rollo', v_falta_rollo);
end $$;

grant execute on function ce_respaldo_estado(text) to anon, authenticated;

notify pgrst, 'reload schema';
