-- ══════════════════════════════════════════════════════════════════
--  SUBIDA A MANO AL ROLLO  (14/12/2026)
--
--  Para cuando a un invitado no le subió una foto (o te la mandó por
--  WhatsApp): el organizador, con la clave de su evento, la suma él.
--
--  Una foto del rollo solo puede subirse a un camino que ya fue
--  reservado (la política de Storage lo exige), y la reserva la hace
--  ce_tomar_foto con el cupo de UN invitado. Esta función reserva el
--  camino a nombre de un invitado especial, "Subida a mano" (un solo
--  rollo por fiesta, sin cupo), y SOLO la deja usar con la clave del
--  evento: sin clave —o con la de otro evento— no hace nada.
--
--  Va después de claves.sql, rollo.sql y blindaje.sql. No cambia nada
--  de lo que ya anda: es una función nueva. Si no se corre, el botón
--  de la app avisa "todavía no está activado" y el resto sigue igual.
-- ══════════════════════════════════════════════════════════════════

create or replace function ce_reservar_manual(p_codigo text, p_ruta text)
returns json language plpgsql security definer set search_path = public as $$
declare v_token text; v_camara boolean;
begin
  if not ce_permitido(p_codigo) then
    raise exception 'Hace falta la clave de este evento' using errcode = '28000';
  end if;

  select camara into v_camara from ce_eventos where codigo = p_codigo;
  if not found or not coalesce(v_camara, false) then
    raise exception 'Esta fiesta no tiene cámara' using errcode = 'P0002';
  end if;

  v_token := 'manual-' || p_codigo;

  -- el camino: CODIGO/manual-CODIGO/algo.jpg, nada más
  if p_ruta is null
     or p_ruta !~ '^[A-Za-z0-9._-]{1,48}/[A-Za-z0-9._-]{1,64}/[A-Za-z0-9._-]{1,80}\.jpg$'
     or position('..' in p_ruta) > 0
     or split_part(p_ruta, '/', 1) <> p_codigo
     or split_part(p_ruta, '/', 2) <> v_token then
    raise exception 'Camino de archivo inválido' using errcode = '22023';
  end if;

  insert into ce_rollos(token, codigo, nombre)
    values (v_token, p_codigo, 'Subida a mano')
    on conflict (token) do nothing;

  insert into ce_disparos(id, codigo, token, filtro, ruta, ts)
    values (gen_random_uuid()::text, p_codigo, v_token, 'natural', p_ruta,
            (extract(epoch from now()) * 1000)::bigint)
    on conflict (ruta) do nothing;

  return json_build_object('ruta', p_ruta);
end $$;

grant execute on function ce_reservar_manual(text, text) to anon, authenticated;

notify pgrst, 'reload schema';
