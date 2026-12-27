-- =====================================================================================
-- Tienda POS · Historial de ventas del turno, cambio de método de pago y solicitudes de precio
-- Ejecutar completo en Supabase → SQL Editor DESPUÉS de seguridad.sql. Es idempotente.
-- Si se vuelve a correr, ejecutar después precio_temporal.sql, que actualiza dos de estas funciones.
--
-- 1. pos_ventas_turno: ventas del turno una por una, con productos y cambios de método.
-- 2. pos_cambiar_metodo_pago: corrige el método de una venta mientras su turno siga ABIERTO.
--    Cada cambio queda en cambios_metodo_pago. Los totales del corte se calculan desde
--    ventas, así que se actualizan solos. Un turno cerrado ya no se puede modificar.
-- 3. solicitudes_precio: OPERACION reporta un precio y queda 'pendiente'; ADMIN lo aprueba
--    (cambia productos.precio_venta) o lo descarta. Si ADMIN edita desde Inventario o
--    Vender se aplica de inmediato y queda registrado como 'aprobada'.
-- 4. La clave pública deja de poder modificar productos directamente: solo por las
--    funciones de la app. Sigue siendo legible.
-- =====================================================================================

begin;

-- ---------------------------------------------------------------- 1. Tablas

create table if not exists public.cambios_metodo_pago (
  id              uuid primary key default gen_random_uuid(),
  venta_id        uuid not null references public.ventas (id) on delete cascade,
  usuario_id      uuid not null references public.usuarios (id),
  metodo_anterior text not null,
  metodo_nuevo    text not null,
  creado_en       timestamptz not null default now()
);
create index if not exists cambios_metodo_pago_venta on public.cambios_metodo_pago (venta_id, creado_en);

create table if not exists public.solicitudes_precio (
  id              uuid primary key default gen_random_uuid(),
  producto_id     uuid not null references public.productos (id) on delete cascade,
  tienda_id       uuid references public.tiendas (id),
  usuario_id      uuid not null references public.usuarios (id),
  precio_actual   numeric not null,
  precio_sugerido numeric not null check (precio_sugerido > 0),
  motivo          text,
  estado          text not null default 'pendiente' check (estado in ('pendiente', 'aprobada', 'descartada')),
  creado_en       timestamptz not null default now(),
  revisado_por    uuid references public.usuarios (id),
  revisado_en     timestamptz
);
create index if not exists solicitudes_precio_pendientes on public.solicitudes_precio (creado_en) where estado = 'pendiente';

alter table public.cambios_metodo_pago enable row level security;
alter table public.solicitudes_precio enable row level security;
revoke all on table public.cambios_metodo_pago, public.solicitudes_precio from anon, authenticated;

-- ---------------------------------------------------------------- 2. Ventas del turno

create or replace function public.pos_ventas_turno(p_token uuid, p_turno_id uuid)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  u public.usuarios;
  r json;
begin
  select * into u from _pos_usuario(p_token);
  if not exists (
    select 1 from turnos
    where id = p_turno_id
      and (upper(u.rol::text) = 'ADMIN'
           or (estado = 'ABIERTO' and (usuario_id = u.id or tienda_id = u.tienda_id)))
  ) then
    raise exception 'El turno no está abierto';
  end if;

  select coalesce(json_agg(json_build_object(
    'id', v.id,
    'hora', v.created_at,
    'total', v.total,
    'metodo', lower(v.metodo_pago::text),
    'productos', (
      select coalesce(json_agg(json_build_object('nombre', coalesce(p.nombre, 'Producto'), 'cantidad', vi.cantidad) order by p.nombre), '[]'::json)
      from venta_items vi left join productos p on p.id = vi.producto_id
      where vi.venta_id = v.id
    ),
    'cambios', (
      select coalesce(json_agg(json_build_object(
        'de', c.metodo_anterior, 'a', c.metodo_nuevo, 'hora', c.creado_en, 'usuario', cu.nombre) order by c.creado_en), '[]'::json)
      from cambios_metodo_pago c left join usuarios cu on cu.id = c.usuario_id
      where c.venta_id = v.id
    )
  ) order by v.created_at desc), '[]'::json) into r
  from ventas v
  where v.turno_id = p_turno_id;
  return r;
end;
$$;

create or replace function public.pos_cambiar_metodo_pago(p_token uuid, p_venta_id uuid, p_metodo text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  u          public.usuarios;
  t          public.turnos;
  v_turno    uuid;
  v_guardado text;
  v_nuevo    text := lower(btrim(coalesce(p_metodo, '')));
begin
  select * into u from _pos_usuario(p_token);
  if v_nuevo not in ('efectivo', 'tarjeta', 'transferencia') then
    raise exception 'Método de pago no válido';
  end if;

  select turno_id into v_turno from ventas where id = p_venta_id;
  if v_turno is null then
    raise exception 'La venta no existe';
  end if;

  -- Bloquea el turno: el corte no puede cerrarse a la mitad de un cambio, ni al revés.
  select * into t from turnos where id = v_turno for update;
  if t.usuario_id <> u.id and t.tienda_id is distinct from u.tienda_id and upper(u.rol::text) <> 'ADMIN' then
    raise exception 'Esta venta es de otra tienda';
  end if;
  if t.estado::text <> 'ABIERTO' then
    raise exception 'El turno ya se cerró; esta venta no se puede cambiar';
  end if;

  select metodo_pago::text into v_guardado from ventas where id = p_venta_id for update;
  if lower(v_guardado) = v_nuevo then
    raise exception 'La venta ya está en %', initcap(v_nuevo);
  end if;

  -- Con literal (%L) Postgres resuelve el tipo de la columna (texto o ENUM). Se respetan las
  -- mayúsculas o minúsculas con que registrar_venta guarda el método.
  execute format('update ventas set metodo_pago = %L where id = %L',
    case when v_guardado = upper(v_guardado) then upper(v_nuevo) else v_nuevo end, p_venta_id);

  insert into cambios_metodo_pago (venta_id, usuario_id, metodo_anterior, metodo_nuevo)
  values (p_venta_id, u.id, lower(v_guardado), v_nuevo);
end;
$$;

-- ---------------------------------------------------------------- 3. Solicitudes de precio

-- OPERACION: guarda la solicitud (si ya tenía una pendiente del mismo producto, la reemplaza).
-- ADMIN: aplica el precio de inmediato. Devuelve el estado en que quedó.
create or replace function public.pos_solicitar_precio(p_token uuid, p_producto_id uuid, p_precio numeric, p_motivo text)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  u        public.usuarios;
  v_admin  boolean;
  v_actual numeric;
  v_precio numeric := round(p_precio, 2);
  v_motivo text := nullif(left(btrim(coalesce(p_motivo, '')), 120), '');
begin
  select * into u from _pos_usuario(p_token);
  v_admin := upper(u.rol::text) = 'ADMIN';
  if v_precio is null or v_precio <= 0 or v_precio > 99999.99 then
    raise exception 'El precio no es válido';
  end if;

  select coalesce(precio_venta, 0) into v_actual from productos where id = p_producto_id for update;
  if not found then
    raise exception 'El producto no existe';
  end if;
  if v_actual = v_precio then
    raise exception 'Ese ya es el precio actual del producto';
  end if;

  if v_admin then
    update productos set precio_venta = v_precio where id = p_producto_id;
    insert into solicitudes_precio (producto_id, tienda_id, usuario_id, precio_actual, precio_sugerido, motivo, estado, revisado_por, revisado_en)
    values (p_producto_id, u.tienda_id, u.id, v_actual, v_precio, v_motivo, 'aprobada', u.id, now());
    return json_build_object('estado', 'aprobada', 'precio', v_precio);
  end if;

  update solicitudes_precio
  set precio_actual = v_actual, precio_sugerido = v_precio, motivo = v_motivo, creado_en = now()
  where producto_id = p_producto_id and usuario_id = u.id and estado = 'pendiente';
  if not found then
    insert into solicitudes_precio (producto_id, tienda_id, usuario_id, precio_actual, precio_sugerido, motivo)
    values (p_producto_id, u.tienda_id, u.id, v_actual, v_precio, v_motivo);
  end if;
  return json_build_object('estado', 'pendiente', 'precio', v_precio);
end;
$$;

-- Pendientes para Dirección, de la más antigua a la más reciente. precio_actual es el de este momento.
create or replace function public.panel_solicitudes_precio(p_token uuid, p_tienda_id uuid)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  r json;
begin
  perform _pos_usuario(p_token, true);
  select coalesce(json_agg(json_build_object(
    'id', s.id, 'producto_nombre', p.nombre, 'precio_actual', coalesce(p.precio_venta, 0),
    'precio_sugerido', s.precio_sugerido, 'costo_actual', p.costo_actual, 'motivo', s.motivo,
    'usuario_nombre', u.nombre, 'tienda_nombre', ti.nombre, 'creado_en', s.creado_en
  ) order by s.creado_en), '[]'::json) into r
  from solicitudes_precio s
  join productos p on p.id = s.producto_id
  left join usuarios u on u.id = s.usuario_id
  left join tiendas ti on ti.id = s.tienda_id
  where s.estado = 'pendiente' and (p_tienda_id is null or s.tienda_id = p_tienda_id);
  return r;
end;
$$;

create or replace function public.panel_resolver_precio(p_token uuid, p_solicitud_id uuid, p_aprobar boolean)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  u public.usuarios;
  s public.solicitudes_precio;
begin
  select * into u from _pos_usuario(p_token, true);
  if p_aprobar is null then
    raise exception 'Falta indicar si se aprueba o se descarta';
  end if;
  select * into s from solicitudes_precio where id = p_solicitud_id and estado = 'pendiente' for update;
  if not found then
    raise exception 'Esta solicitud ya fue revisada';
  end if;
  if p_aprobar then
    update productos set precio_venta = s.precio_sugerido where id = s.producto_id;
  end if;
  update solicitudes_precio
  set estado = case when p_aprobar then 'aprobada' else 'descartada' end, revisado_por = u.id, revisado_en = now()
  where id = s.id;
end;
$$;

-- ---------------------------------------------------------------- 4. Permisos

do $$
declare
  f regprocedure;
begin
  for f in
    select p.oid::regprocedure from pg_proc p
    where p.pronamespace = 'public'::regnamespace
      and p.proname in ('pos_ventas_turno', 'pos_cambiar_metodo_pago', 'pos_solicitar_precio',
                        'panel_solicitudes_precio', 'panel_resolver_precio')
  loop
    execute format('revoke all on function %s from public', f);
    execute format('grant execute on function %s to anon, authenticated', f);
  end loop;
end;
$$;

-- productos: solo lectura para la clave pública (no toca las políticas de lectura existentes).
revoke insert, update, delete, truncate on table public.productos from anon, authenticated;

commit;

-- Que la app encuentre las funciones de inmediato.
notify pgrst, 'reload schema';
