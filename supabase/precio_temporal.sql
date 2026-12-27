-- =====================================================================================
-- Tienda POS · Precio temporal en el ticket y "Aprobar y fijar precio"
-- Ejecutar completo en Supabase → SQL Editor DESPUÉS de ventas_y_precios.sql. Es idempotente.
-- Si algún día se vuelve a correr ventas_y_precios.sql, hay que correr éste otra vez.
--
-- 1. ajustes_precio_venta: cada partida cobrada a un precio distinto al del catálogo queda
--    registrada: quién vendió, precio de catálogo, precio cobrado y la solicitud que lo
--    respalda. Lo hace un trigger en venta_items, sin tocar la función de cobro, que ya
--    guarda el precio_unitario de cada partida.
--    Una venta nunca se detiene por esto: si no hay solicitud (p. ej. el precio cambió con
--    el ticket abierto) se cobra igual y queda marcada "sin reporte" (solicitud_id vacío).
-- 2. pos_ventas_turno incluye el precio de cada producto y si fue ajustado.
-- 3. panel_resolver_precio: al aprobar, además marca el producto como precio fijo.
-- =====================================================================================

begin;

create table if not exists public.ajustes_precio_venta (
  id              uuid primary key default gen_random_uuid(),
  venta_id        uuid not null references public.ventas (id) on delete cascade,
  producto_id     uuid not null references public.productos (id) on delete cascade,
  usuario_id      uuid references public.usuarios (id),
  precio_catalogo numeric not null,
  precio_cobrado  numeric not null,
  cantidad        numeric not null,
  solicitud_id    uuid references public.solicitudes_precio (id) on delete set null,
  creado_en       timestamptz not null default now()
);
create index if not exists ajustes_precio_venta_venta on public.ajustes_precio_venta (venta_id);

alter table public.ajustes_precio_venta enable row level security;
revoke all on table public.ajustes_precio_venta from anon, authenticated;

create or replace function public._venta_items_ajuste_precio()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_catalogo numeric;
  v_usuario  uuid;
begin
  select coalesce(precio_venta, 0) into v_catalogo from productos where id = new.producto_id;
  if not found or new.precio_unitario is null or new.precio_unitario = v_catalogo then
    return null;
  end if;
  select usuario_id into v_usuario from ventas where id = new.venta_id;

  insert into ajustes_precio_venta (venta_id, producto_id, usuario_id, precio_catalogo, precio_cobrado, cantidad, solicitud_id)
  values (new.venta_id, new.producto_id, v_usuario, v_catalogo, new.precio_unitario, new.cantidad, (
    select s.id from solicitudes_precio s
    where s.producto_id = new.producto_id and s.usuario_id = v_usuario and s.precio_sugerido = new.precio_unitario
    order by s.creado_en desc
    limit 1
  ));
  return null;
exception when others then
  -- El registro no debe impedir un cobro.
  raise warning 'No se pudo registrar el ajuste de precio de la venta %: %', new.venta_id, sqlerrm;
  return null;
end;
$$;

revoke all on function public._venta_items_ajuste_precio() from public, anon, authenticated;

drop trigger if exists trg_venta_items_ajuste_precio on public.venta_items;
create trigger trg_venta_items_ajuste_precio
  after insert on public.venta_items
  for each row execute function public._venta_items_ajuste_precio();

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
      select coalesce(json_agg(json_build_object(
        'nombre', coalesce(p.nombre, 'Producto'), 'cantidad', vi.cantidad, 'precio', vi.precio_unitario,
        'ajuste', (
          select json_build_object('precio_catalogo', a.precio_catalogo, 'usuario', au.nombre, 'reportado', a.solicitud_id is not null)
          from ajustes_precio_venta a left join usuarios au on au.id = a.usuario_id
          where a.venta_id = v.id and a.producto_id = vi.producto_id and a.precio_cobrado = vi.precio_unitario
          limit 1
        )
      ) order by p.nombre), '[]'::json)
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
    -- Precio fijo: las compras futuras ya no lo recalculan.
    update productos set precio_venta = s.precio_sugerido, es_precio_fijo = true where id = s.producto_id;
  end if;
  update solicitudes_precio
  set estado = case when p_aprobar then 'aprobada' else 'descartada' end, revisado_por = u.id, revisado_en = now()
  where id = s.id;
end;
$$;

revoke all on function public.pos_ventas_turno(uuid, uuid) from public;
revoke all on function public.panel_resolver_precio(uuid, uuid, boolean) from public;
grant execute on function public.pos_ventas_turno(uuid, uuid) to anon, authenticated;
grant execute on function public.panel_resolver_precio(uuid, uuid, boolean) to anon, authenticated;

commit;

notify pgrst, 'reload schema';
