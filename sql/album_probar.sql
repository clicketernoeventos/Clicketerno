\pset tuples_only on
\pset format unaligned

/* ── EL ÁLBUM ENTERO ──
   Mide sql/album.sql: que estén todas, sin repetir, y nada antes de
   revelar. */

create or replace function verificar(titulo text, condicion boolean, detalle text default '')
returns text language sql as
$$ select case when coalesce(condicion,false) then '  ✓ ' else '  ✗ ' end || titulo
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
delete from ce_disparos; delete from ce_rollos; delete from ce_eventos where codigo like 'QUI-ALB%';
select set_config('request.headers','{"x-clave":"clave-alb"}',false);
insert into ce_eventos(codigo,nombre,fecha,camara,cupo_fotos,cupo_invitados,creado)
  values ('QUI-ALB01','Fiesta grande','2027-01-02',true,24,130,(extract(epoch from now())*1000)::bigint);
insert into ce_rollos(token,codigo,nombre) select 'token-alb-'||g,'QUI-ALB01','Inv '||g from generate_series(1,100) g;
-- de a tres por milisegundo, que es donde un orden flojo repite y saltea
insert into ce_disparos(id,codigo,token,filtro,ruta,ts)
  select 'd'||g,'QUI-ALB01','token-alb-'||(g%100+1),'bn','QUI-ALB01/token-alb-'||(g%100+1)||'/'||g||'.jpg',1000+g/3 from generate_series(1,2400) g;
select verificar('antes de revelar no entrega nada',
  intento(null,'select ce_album_mas(''QUI-ALB01'',''token-alb-1'',0,400)') like '%no se reveló%');
update ce_eventos set revelado=true where codigo='QUI-ALB01';
create temp table pag as select x->>'id' id,(x->>'mia')::boolean mia from generate_series(0,2000,400) d, json_array_elements(ce_album_mas('QUI-ALB01','token-alb-1',d,400)) x;
select verificar('entre todas las tandas están las 2.400, sin repetir',(select count(*)=2400 and count(distinct id)=2400 from pag),(select count(distinct id)::text from pag));
select verificar('marca cuáles son del invitado',(select count(*) from pag where mia)=24);
select verificar('no se puede pedir todo de una',json_array_length(ce_album_mas('QUI-ALB01','x',0,99999))=500);
select verificar('no muestra el token de nadie',ce_album_mas('QUI-ALB01','token-alb-1',0,3)::text not like '%"token"%');
select verificar('un código que no existe no entrega nada',intento(null,'select ce_album_mas(''QUI-NADA'',''x'',0,10)') like 'error%');
delete from ce_disparos where codigo='QUI-ALB01'; delete from ce_rollos where codigo='QUI-ALB01'; delete from ce_eventos where codigo='QUI-ALB01';
