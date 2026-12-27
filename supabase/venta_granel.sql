-- =====================================================================================
-- Tienda POS · Venta a granel (cantidades con decimales)
-- Ejecutar completo en Supabase → SQL Editor DESPUÉS de precio_temporal.sql. Es idempotente.
--
-- 1. venta_items.cantidad e inventario_tienda.stock_actual pasan de integer a numeric(12,3)
--    (hasta gramos). Las cantidades que ya existen no cambian.
-- 2. Vuelve a crear las funciones que usan esas tablas, para que tomen el tipo nuevo. Si
--    registrar_venta convierte la cantidad a entero, se corrige para que acepte decimales.
-- 3. Prueba interna: registra una venta de 0.255 y revisa que se guarde y se descuente
--    exacta. La prueba SIEMPRE se deshace: no queda venta ni cambia el inventario. Si algo
--    no cuadra, el script se detiene con un mensaje y no aplica nada.
-- 4. pos_registrar_venta_granel: la app la usa solo cuando el ticket lleva fracciones. Como
--    no existe hasta ejecutar este script, antes de eso no se puede cobrar una fracción y
--    guardarla redondeada por error.
-- Al final muestra un resumen.
-- =====================================================================================

begin;

-- ---------------------------------------------------------------- 1. Columnas

do $$
declare
  c record;
begin
  for c in
    select table_name, column_name from information_schema.columns
    where table_schema = 'public' and data_type in ('smallint', 'integer', 'bigint')
      and (table_name, column_name) in (('venta_items', 'cantidad'), ('inventario_tienda', 'stock_actual'))
  loop
    execute format('alter table public.%I alter column %I type numeric(12,3)', c.table_name, c.column_name);
  end loop;
end;
$$;

-- ---------------------------------------------------------------- 2. Funciones que usan esas tablas

-- Se vuelven a crear tal cual (conservan dueño y permisos): las conexiones que ya las habían usado
-- recuerdan el tipo anterior de la columna, y sin esto las ventas normales podrían fallar.
-- En registrar_venta, además, la cantidad convertida a entero pasa a numeric:
--   (x->>'cantidad')::int · cast(x->>'cantidad' as integer) · v_cantidad integer · cantidad int
do $$
declare
  f record;
  v_def text;
begin
  for f in
    select p.oid, p.proname from pg_proc p
    join pg_language l on l.oid = p.prolang
    where p.pronamespace = 'public'::regnamespace and p.prokind = 'f' and l.lanname = 'plpgsql'
      and (p.proname = 'registrar_venta' or p.prosrc ~* '(venta_items|inventario_tienda)')
  loop
    v_def := pg_get_functiondef(f.oid);
    if f.proname = 'registrar_venta' then
      v_def := regexp_replace(v_def,
        '(cantidad\w*["'')\s]*(::\s*|\s+as\s+|\s+))(integer|int4|int8|int2|int|smallint|bigint)\M', '\1numeric', 'gi');
    end if;
    execute v_def;
  end loop;
end;
$$;

-- ---------------------------------------------------------------- 3. Prueba que se deshace sola

do $$
declare
  t          public.turnos;
  v_producto uuid;
  v_antes    numeric;
  v_despues  numeric;
  v_cantidad numeric;
begin
  select * into t from turnos where tienda_id is not null and usuario_id is not null
  order by (estado::text = 'ABIERTO') desc, fecha_apertura desc limit 1;
  select producto_id into v_producto from inventario_tienda where tienda_id = t.tienda_id limit 1;
  if t.id is null or v_producto is null then
    raise notice 'Sin turnos o sin inventario: se omite la prueba';
    return;
  end if;

  begin
    update inventario_tienda set stock_actual = 5 where tienda_id = t.tienda_id and producto_id = v_producto
    returning stock_actual into v_antes;
    execute format(
      'select registrar_venta(p_tienda_id => %L, p_usuario_id => %L, p_turno_id => %L, p_total => %L, '
      'p_paga_con => %L, p_cambio => %L, p_metodo_pago => %L, p_items => %L)',
      t.tienda_id, t.usuario_id, t.id, 7654.32, 7654.32, 0, 'efectivo',
      jsonb_build_array(jsonb_build_object('producto_id', v_producto, 'cantidad', 0.255, 'precio_unitario', 30016.94,
                                           'costo_unitario_historico', 0, 'subtotal', 7654.32)));
    select vi.cantidad into v_cantidad
    from venta_items vi join ventas v on v.id = vi.venta_id
    where v.turno_id = t.id and v.total = 7654.32 and vi.producto_id = v_producto
    order by v.created_at desc limit 1;
    select stock_actual into v_despues from inventario_tienda where tienda_id = t.tienda_id and producto_id = v_producto;
    -- Este error deshace la venta de prueba; los valores quedan en las variables.
    raise exception using errcode = 'P0PRU', message = 'fin de la prueba';
  exception
    when sqlstate 'P0PRU' then null;
    when others then
      raise exception 'registrar_venta no acepta cantidades con decimales: %. No se aplicó ningún cambio.', sqlerrm;
  end;

  if v_cantidad is distinct from 0.255 then
    raise exception 'La venta de prueba guardó % en vez de 0.255. No se aplicó ningún cambio.', coalesce(v_cantidad::text, 'nada');
  end if;
  if v_antes - v_despues is distinct from 0.255 then
    raise exception 'La venta de prueba descontó % del inventario en vez de 0.255. No se aplicó ningún cambio.', v_antes - v_despues;
  end if;
end;
$$;

-- ---------------------------------------------------------------- 4. Cobro con fracciones

create or replace function public.pos_registrar_venta_granel(
  p_token uuid, p_turno_id uuid, p_total numeric, p_paga_con numeric, p_cambio numeric, p_metodo_pago text, p_items jsonb
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  -- pos_registrar_venta valida la sesión y el turno.
  perform pos_registrar_venta(p_token, p_turno_id, p_total, p_paga_con, p_cambio, p_metodo_pago, p_items);
end;
$$;

revoke all on function public.pos_registrar_venta_granel(uuid, uuid, numeric, numeric, numeric, text, jsonb) from public;
grant execute on function public.pos_registrar_venta_granel(uuid, uuid, numeric, numeric, numeric, text, jsonb) to anon, authenticated;

commit;

notify pgrst, 'reload schema';

select table_name || '.' || column_name as columna, data_type || coalesce('(' || numeric_precision || ',' || numeric_scale || ')', '') as tipo
from information_schema.columns
where table_schema = 'public'
  and (table_name, column_name) in (('venta_items', 'cantidad'), ('inventario_tienda', 'stock_actual'));
