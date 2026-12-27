\pset tuples_only on
\pset format unaligned

/* ── SUBIDA A MANO AL ROLLO ──
   Mide lo que hace subida_manual.sql: con la clave del evento se reserva
   un camino y se puede subir; sin clave, con la de otro evento o con un
   camino torcido, no. Y no gasta el cupo de ningún invitado. */

create or replace function verificar(titulo text, condicion boolean, detalle text default '')
returns text language sql as
$$ select case when condicion then '  ✓ ' else '  ✗ ' end || titulo
   || case when condicion or detalle='' then '' else '   ['||detalle||']' end $$;

create or replace function intento(clave text, sql text) returns text
language plpgsql as $$
begin
  perform set_config('request.headers',
    case when clave is null then '{}' else json_build_object('x-clave',clave)::text end, false);
  begin
    execute sql;
    return 'ok';
  exception when others then
    return 'error: '||substr(sqlerrm,1,80);
  end;
end $$;

set role postgres;
delete from ce_disparos; delete from ce_rollos;
delete from ce_eventos where codigo like 'QUI-MAN%';

select set_config('request.headers','{"x-clave":"clave-man"}',false);
insert into ce_eventos(codigo,nombre,fecha,camara,cupo_fotos,cupo_invitados,creado)
  values ('QUI-MAN01','Fiesta manual','2026-12-20',true,24,10,(extract(epoch from now())*1000)::bigint);
select set_config('request.headers','{"x-clave":"otra-clave"}',false);
insert into ce_eventos(codigo,nombre,fecha,camara,cupo_fotos,cupo_invitados,creado)
  values ('QUI-MAN02','Otra fiesta','2026-12-20',true,24,10,(extract(epoch from now())*1000)::bigint);

\echo ''
\echo '── el organizador sube una foto a mano ──'

select verificar('existe ce_reservar_manual',
  exists(select 1 from pg_proc where proname='ce_reservar_manual'));

select verificar('con la clave del evento reserva el camino',
  intento('clave-man','select ce_reservar_manual(''QUI-MAN01'',''QUI-MAN01/manual-QUI-MAN01/f1.jpg'')')='ok');

select verificar('y ese camino queda reservado: Storage dejaría subir',
  ce_ruta_reservada('QUI-MAN01/manual-QUI-MAN01/f1.jpg'));

select verificar('pedirlo dos veces no rompe (un reintento)',
  intento('clave-man','select ce_reservar_manual(''QUI-MAN01'',''QUI-MAN01/manual-QUI-MAN01/f1.jpg'')')='ok'
  and (select count(*) from ce_disparos where ruta='QUI-MAN01/manual-QUI-MAN01/f1.jpg')=1);

select verificar('queda en un solo rollo "Subida a mano"',
  (select count(*) from ce_rollos where codigo='QUI-MAN01')=1
  and (select nombre from ce_rollos where codigo='QUI-MAN01')='Subida a mano');

select verificar('no gasta cupo de nadie',
  (select disparos from ce_rollos where codigo='QUI-MAN01')=0);

\echo ''
\echo '── y nadie más puede ──'

select verificar('sin clave se niega',
  intento(null,'select ce_reservar_manual(''QUI-MAN01'',''QUI-MAN01/manual-QUI-MAN01/f2.jpg'')') like '%clave%');

select verificar('con la clave de OTRO evento se niega',
  intento('otra-clave','select ce_reservar_manual(''QUI-MAN01'',''QUI-MAN01/manual-QUI-MAN01/f3.jpg'')') like '%clave%');

select verificar('un camino de otro evento se niega',
  intento('clave-man','select ce_reservar_manual(''QUI-MAN01'',''QUI-MAN02/manual-QUI-MAN02/f4.jpg'')') like '%inválido%');

select verificar('un camino con ".." se niega',
  intento('clave-man','select ce_reservar_manual(''QUI-MAN01'',''QUI-MAN01/manual-QUI-MAN01/..jpg'')') like '%inválido%');

select verificar('un camino a nombre de un invitado real se niega',
  intento('clave-man','select ce_reservar_manual(''QUI-MAN01'',''QUI-MAN01/token-ajeno-0001/f5.jpg'')') like '%inválido%');

select verificar('nada de eso dejó caminos de más',
  (select count(*) from ce_disparos where codigo='QUI-MAN01')=1
  and (select count(*) from ce_disparos where codigo='QUI-MAN02')=0);
