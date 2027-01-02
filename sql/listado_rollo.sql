-- QUE NADIE PUEDA PEDIR LA LISTA DE ROLLOS REVELADOS (01/01/2027)
-- Ver y bajar las fotos (por dirección firmada) sigue igual; lo que se niega
-- es la operación "listar". Le agrega esa condición a la regla que ya está,
-- sin reescribirla. No borra ninguna foto. Se puede correr más de una vez.
do $ce$
declare v text;
begin
  select qual into v from pg_policies
   where schemaname = 'storage' and tablename = 'objects' and policyname = 'ce rollos leer';
  if v is null then raise exception 'no encontré la regla "ce rollos leer": no toqué nada'; end if;
  if v not like '%storage.operation%' then
    execute format('alter policy "ce rollos leer" on storage.objects using ((%s)
      and coalesce(current_setting(''storage.operation'', true), '''') not like ''%%list%%'')', v);
  end if;
end $ce$;

select policyname as regla, qual like '%storage.operation%' as cerrada
  from pg_policies
 where schemaname = 'storage' and tablename = 'objects' and policyname = 'ce rollos leer';
