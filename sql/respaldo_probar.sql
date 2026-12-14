\pset tuples_only on
\pset format unaligned

/* ── EL RESPALDO DE LAS FOTOS (respaldo.sql) ──
   Se mide como el que importa: el teléfono (anon). Tiene que poder
   ESCRIBIR donde ya podía escribir en el álbum, y NADA más: ni leer
   (una foto del rollo es secreta hasta el revelado), ni pisar, ni borrar.
   Un UPDATE o DELETE bloqueado por RLS no da error, no toca nada: por
   eso también se mira el estado después. */

create or replace function como(clave text, sql text) returns text
language plpgsql as $$
begin
  perform set_config('request.headers',
    case when clave is null then '{}' else json_build_object('x-clave',clave)::text end, true);
  execute 'set local role anon';
  begin execute sql; execute 'set local role postgres'; return 'ok';
  exception when others then execute 'set local role postgres'; return 'error: '||substr(sqlerrm,1,70); end;
end $$;
create or replace function pido(clave text, sql text) returns text
language plpgsql as $$
declare r text;
begin
  perform set_config('request.headers',
    case when clave is null then '{}' else json_build_object('x-clave',clave)::text end, true);
  execute 'set local role anon';
  begin execute sql into r; execute 'set local role postgres'; return coalesce(r,'(nulo)');
  exception when others then execute 'set local role postgres'; return 'error: '||substr(sqlerrm,1,70); end;
end $$;
create or replace function verificar(titulo text, condicion boolean, detalle text default '')
returns text language sql as
$$ select case when condicion then '  ✓ ' else '  ✗ ' end || titulo
   || case when condicion or detalle='' then '' else '   ['||detalle||']' end $$;

set role postgres;
delete from ce_disparos; delete from ce_rollos; delete from ce_items;
delete from ce_eventos; delete from ce_claves; delete from storage.objects;

select como('clave-resp','insert into ce_eventos(codigo,nombre) values (''QUI-RES01'',''Con respaldo'')');
select como('clave-resp','update ce_eventos set camara=true, cupo_fotos=3 where codigo=''QUI-RES01''');
select como('clave-resp','insert into ce_eventos(codigo,nombre,cerrado) values (''QUI-RES02'',''Cerrado'',true)');
select pido(null,'select ce_mi_rollo(''QUI-RES01'',''tok-ana-001'',''Ana'')::text');
select pido(null,'select ce_tomar_foto(''QUI-RES01'',''tok-ana-001'',''natural'',''QUI-RES01/tok-ana-001/1.jpg'')::text');

select '── el depósito existe y es privado ──';
select verificar('ce-respaldo existe y NO es público',
  (select count(*) from storage.buckets where id='ce-respaldo' and public=false)=1);

select '── el teléfono puede ESCRIBIR donde ya podía ──';
select verificar('muro: un archivo en la carpeta de un evento abierto',
  (select como(null,'insert into storage.objects(bucket_id,name) values (''ce-respaldo'',''QUI-RES01/abc123.jpg'')'))='ok');
select verificar('muro: y su fichita .json',
  (select como(null,'insert into storage.objects(bucket_id,name) values (''ce-respaldo'',''QUI-RES01/abc123.json'')'))='ok');
select verificar('rollo: una foto en un camino que ya reservó ce_tomar_foto',
  (select como(null,'insert into storage.objects(bucket_id,name) values (''ce-respaldo'',''QUI-RES01/tok-ana-001/1.jpg'')'))='ok');

select '── y nada más ──';
select verificar('rollo: un camino NO reservado se niega',
  (select como(null,'insert into storage.objects(bucket_id,name) values (''ce-respaldo'',''QUI-RES01/tok-ana-001/colado.jpg'')')) like 'error%');
select verificar('muro: un evento CERRADO se niega',
  (select como(null,'insert into storage.objects(bucket_id,name) values (''ce-respaldo'',''QUI-RES02/abc.jpg'')')) like 'error%');
select verificar('un evento que no existe se niega',
  (select como(null,'insert into storage.objects(bucket_id,name) values (''ce-respaldo'',''QUI-NOEXISTE/abc.jpg'')')) like 'error%');
select verificar('un nombre de tres partes sin reservar se niega (no sirve para colar basura)',
  (select como(null,'insert into storage.objects(bucket_id,name) values (''ce-respaldo'',''QUI-RES01/a/b/c.jpg'')')) like 'error%');

select '── el teléfono NO puede leer, pisar ni borrar ──';
select verificar('NO puede leer lo respaldado (una foto del rollo es secreta hasta el revelado)',
  (select pido(null,'select count(*)::text from storage.objects where bucket_id=''ce-respaldo'''))='0');
select como(null,'update storage.objects set name=''QUI-RES01/pisada.jpg'' where bucket_id=''ce-respaldo'' and name=''QUI-RES01/abc123.jpg''');
select verificar('NO puede pisar un archivo respaldado',
  (select count(*) from storage.objects where name='QUI-RES01/abc123.jpg')=1
  and (select count(*) from storage.objects where name='QUI-RES01/pisada.jpg')=0);
select como(null,'delete from storage.objects where bucket_id=''ce-respaldo''');
select verificar('NO puede borrar lo respaldado de un evento que existe',
  (select count(*) from storage.objects where bucket_id='ce-respaldo')=3);

select '── si el evento se borra, el respaldo se puede limpiar ──';
delete from ce_eventos where codigo='QUI-RES02';
insert into storage.objects(bucket_id,name) values ('ce-respaldo','QUI-RES02/huerfano.jpg');
select verificar('de un evento que YA NO existe se puede listar',
  (select pido(null,'select count(*)::text from storage.objects where bucket_id=''ce-respaldo'' and name like ''QUI-RES02/%'''))='1');
select como(null,'delete from storage.objects where bucket_id=''ce-respaldo'' and name like ''QUI-RES02/%''');
select verificar('y borrar',
  (select count(*) from storage.objects where name like 'QUI-RES02/%')=0);

select '── el botón "Revisar el respaldo" ──';
-- un recuerdo del muro que está respaldado y llegó, y otro que NO llegó
insert into ce_items(id,codigo,kind,estado,ts,autor) values ('abc123','QUI-RES01','foto','aprobado',1,'Ana');
insert into storage.objects(bucket_id,name) values ('ce-respaldo','QUI-RES01/perdida9.jpg'),('ce-respaldo','QUI-RES01/perdida9.json');
insert into storage.objects(bucket_id,name) values ('ce-rollos','QUI-RES01/tok-ana-001/1.jpg');
select verificar('con la clave del evento cuenta lo que falta en el muro (1)',
  (select pido('clave-resp','select (ce_respaldo_estado(''QUI-RES01'')->>''faltan_en_el_muro'')'))='1',
  (select pido('clave-resp','select ce_respaldo_estado(''QUI-RES01'')::text')));
select verificar('y lo que NO falta en el rollo (la foto 1 ya está en ce-rollos)',
  (select pido('clave-resp','select (ce_respaldo_estado(''QUI-RES01'')->>''faltan_en_el_rollo'')'))='0');
delete from storage.objects where bucket_id='ce-rollos' and name='QUI-RES01/tok-ana-001/1.jpg';
select verificar('si la foto del rollo se perdió, lo dice (1)',
  (select pido('clave-resp','select (ce_respaldo_estado(''QUI-RES01'')->>''faltan_en_el_rollo'')'))='1');
select verificar('sin la clave se niega',
  (select pido(null,'select ce_respaldo_estado(''QUI-RES01'')::text')) like 'error%');
select verificar('con la clave de OTRO evento se niega',
  (select pido('clave-ajena','select ce_respaldo_estado(''QUI-RES01'')::text')) like 'error%');
