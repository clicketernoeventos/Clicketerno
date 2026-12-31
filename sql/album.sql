-- ══════════════════════════════════════════════════════════════════
--  EL ÁLBUM ENTERO DEL ROLLO (01/01/2027)
--
--  ce_album_de le manda al invitado las 400 fotos más nuevas. Una fiesta de
--  cien personas con 24 cada una son 2.400: seis de cada siete no se veían.
--  Esta función entrega las que siguen, de a tandas, a medida que el
--  invitado baja. Mismo candado que ce_album_de: antes del revelado, nada.
--
--  Solo agrega una función y un índice. No cambia ni borra nada de lo que
--  hay, y se puede correr más de una vez.
-- ══════════════════════════════════════════════════════════════════
create index if not exists ce_disparos_codigo_ts on ce_disparos(codigo, ts desc, id desc);

create or replace function ce_album_mas(p_codigo text, p_token text, p_desde integer, p_cuanto integer)
returns json language plpgsql stable security definer set search_path = public as $$
begin
  if not ce_camara_revelada(p_codigo) then
    raise exception 'Todavía no se reveló' using errcode = '28000';
  end if;
  return (
    select coalesce(json_agg(json_build_object(
             'id', t.id, 'ruta', t.ruta, 'filtro', t.filtro, 'ts', t.ts,
             'nombre', t.nombre, 'mia', t.token = p_token
           ) order by t.ts desc, t.id desc), '[]'::json)
      from (select d.id, d.ruta, d.filtro, d.ts, d.token, r.nombre
              from ce_disparos d join ce_rollos r on r.token = d.token
             where d.codigo = p_codigo
             order by d.ts desc, d.id desc
            offset greatest(coalesce(p_desde, 0), 0)
             limit least(greatest(coalesce(p_cuanto, 400), 1), 500)) t);
end $$;
grant execute on function ce_album_mas(text, text, integer, integer) to anon, authenticated;

notify pgrst, 'reload schema';

-- ══ la comprobación: tiene que decir true ══
select 'el álbum completo se ve entero' as que,
       to_regprocedure('public.ce_album_mas(text,text,integer,integer)') is not null as bien;
