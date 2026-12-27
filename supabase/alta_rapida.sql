-- =====================================================================================
-- Tienda POS · Alta rápida de productos desde Vender
-- Ejecutar completo en Supabase → SQL Editor DESPUÉS de seguridad.sql. Es idempotente.
--
-- pos_alta_rapida crea el producto (activo, costo 0) y su renglón de inventario en 0 en
-- cada tienda, todo o nada, y lo devuelve para agregarlo al carrito.
--   · La puede usar cualquier usuario con sesión válida, también OPERACION.
--   · No permite un código (sin contar ceros a la izquierda) ni un nombre (sin contar
--     mayúsculas, acentos ni espacios) que ya tenga otro producto.
--   · Sin código de barras se le pone uno interno "SC-…", que la app trata como provisional.
-- =====================================================================================

begin;

create or replace function public.pos_alta_rapida(p_token uuid, p_nombre text, p_codigo text, p_precio numeric)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  u        public.usuarios;
  v_nombre text := regexp_replace(btrim(coalesce(p_nombre, '')), '\s+', ' ', 'g');
  v_codigo text := upper(regexp_replace(coalesce(p_codigo, ''), '\s', '', 'g'));
  v_precio numeric := round(p_precio, 2);
  v_id     uuid := gen_random_uuid();
  v_otro   text;
  v_activo boolean;
begin
  select * into u from _pos_usuario(p_token);

  if length(v_nombre) < 2 or length(v_nombre) > 80 then
    raise exception 'Escribe el nombre del producto (de 2 a 80 letras)';
  end if;
  if v_precio is null or v_precio <= 0 or v_precio > 99999.99 then
    raise exception 'El precio de venta no es válido';
  end if;
  if length(v_codigo) > 30 then
    raise exception 'El código de barras es demasiado largo';
  end if;

  -- Una alta a la vez: dos cajas dando de alta lo mismo no crean dos productos.
  perform pg_advisory_xact_lock(hashtext('pos_alta_rapida'));

  if v_codigo <> '' then
    select nombre, activo into v_otro, v_activo
    from productos
    where ltrim(upper(btrim(codigo_barras)), '0') = ltrim(v_codigo, '0')
    limit 1;
    if v_otro is not null then
      if coalesce(v_activo, false) then
        raise exception 'Ese código ya es de "%". Búscalo por nombre en Vender', v_otro;
      end if;
      raise exception 'Ese código es de "%", que está desactivado. Pide a Dirección que lo active', v_otro;
    end if;
  else
    v_codigo := 'SC-' || upper(substr(md5(v_id::text), 1, 8));
  end if;

  select nombre, activo into v_otro, v_activo
  from productos
  where regexp_replace(translate(lower(nombre), 'áéíóúüñ', 'aeiouun'), '[^a-z0-9]', '', 'g')
      = regexp_replace(translate(lower(v_nombre), 'áéíóúüñ', 'aeiouun'), '[^a-z0-9]', '', 'g')
  limit 1;
  if v_otro is not null then
    if coalesce(v_activo, false) then
      raise exception 'Ya existe "%". Búscalo por nombre en Vender, o usa un nombre distinto si es otro producto', v_otro;
    end if;
    raise exception 'Ya existe "%", pero está desactivado. Pide a Dirección que lo active', v_otro;
  end if;

  insert into productos (id, nombre, codigo_barras, precio_venta, costo_actual, activo, es_favorito, es_precio_fijo)
  values (v_id, v_nombre, v_codigo, v_precio, 0, true, false, false);

  insert into inventario_tienda (id, tienda_id, producto_id, stock_actual)
  select gen_random_uuid(), t.id, v_id, 0
  from tiendas t;

  return json_build_object(
    'id', v_id, 'nombre', v_nombre, 'codigo_barras', v_codigo, 'precio_venta', v_precio,
    'costo_actual', 0, 'es_favorito', false, 'proveedor_id', null, 'es_precio_fijo', false
  );
end;
$$;

revoke all on function public.pos_alta_rapida(uuid, text, text, numeric) from public;
grant execute on function public.pos_alta_rapida(uuid, text, text, numeric) to anon, authenticated;

commit;

-- Que la app la encuentre de inmediato.
notify pgrst, 'reload schema';
