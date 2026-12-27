-- =====================================================================================
-- Tienda POS · Cambios de nombre de producto con aprobación de Dirección
-- Ejecutar completo en Supabase → SQL Editor DESPUÉS de ventas_y_precios.sql. Es idempotente.
--
-- 1. solicitudes_nombre: OPERACION sugiere un nombre y queda 'pendiente'; ADMIN lo aprueba
--    (cambia productos.nombre) o lo descarta. Si ADMIN edita el nombre desde Inventario se
--    aplica de inmediato y queda registrado como 'aprobada'.
-- 2. No se permite un nombre que ya tenga otro producto, activo o no, sin contar mayúsculas,
--    acentos, espacios ni signos (la misma regla del alta rápida). Se revisa al sugerir y
--    otra vez al aprobar.
-- 3. La tabla queda cerrada a la clave pública: solo se usa por estas funciones.
-- =====================================================================================

begin;

create table if not exists public.solicitudes_nombre (
  id              uuid primary key default gen_random_uuid(),
  producto_id     uuid not null references public.productos (id) on delete cascade,
  tienda_id       uuid references public.tiendas (id),
  usuario_id      uuid not null references public.usuarios (id),
  nombre_actual   text not null,
  nombre_sugerido text not null,
  motivo          text,
  estado          text not null default 'pendiente' check (estado in ('pendiente', 'aprobada', 'descartada')),
  creado_en       timestamptz not null default now(),
  revisado_por    uuid references public.usuarios (id),
  revisado_en     timestamptz
);
create index if not exists solicitudes_nombre_pendientes on public.solicitudes_nombre (creado_en) where estado = 'pendiente';

alter table public.solicitudes_nombre enable row level security;
revoke all on table public.solicitudes_nombre from anon, authenticated;

-- Detiene la operación si otro producto ya tiene ese nombre. Uso interno.
create or replace function public._pos_nombre_libre(p_producto_id uuid, p_nombre text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_otro   text;
  v_activo boolean;
begin
  -- El mismo candado del alta rápida: dos personas a la vez no dejan dos productos iguales.
  perform pg_advisory_xact_lock(hashtext('pos_alta_rapida'));

  select nombre, activo into v_otro, v_activo
  from productos
  where id <> p_producto_id
    and regexp_replace(translate(lower(nombre), 'áéíóúüñ', 'aeiouun'), '[^a-z0-9]', '', 'g')
      = regexp_replace(translate(lower(p_nombre), 'áéíóúüñ', 'aeiouun'), '[^a-z0-9]', '', 'g')
  order by activo desc nulls last
  limit 1;
  if found then
    raise exception 'Ya existe otro producto llamado "%"%. Usa un nombre distinto',
      v_otro, case when coalesce(v_activo, false) then '' else ' (está desactivado)' end;
  end if;
end;
$$;
revoke all on function public._pos_nombre_libre(uuid, text) from public, anon, authenticated;

-- OPERACION: guarda la solicitud (si ya tenía una pendiente del mismo producto, la reemplaza).
-- ADMIN: aplica el nombre de inmediato. Devuelve el estado en que quedó.
create or replace function public.pos_solicitar_nombre(p_token uuid, p_producto_id uuid, p_nombre text, p_motivo text)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  u        public.usuarios;
  v_actual text;
  v_nombre text := btrim(regexp_replace(coalesce(p_nombre, ''), '\s+', ' ', 'g'));
  v_motivo text := nullif(left(btrim(coalesce(p_motivo, '')), 120), '');
begin
  select * into u from _pos_usuario(p_token);
  if length(v_nombre) < 2 or length(v_nombre) > 80 or v_nombre !~* '[a-z0-9]' then
    raise exception 'Escribe el nombre del producto (de 2 a 80 letras)';
  end if;

  perform _pos_nombre_libre(p_producto_id, v_nombre);
  select nombre into v_actual from productos where id = p_producto_id for update;
  if not found then
    raise exception 'El producto no existe';
  end if;
  if v_actual = v_nombre then
    raise exception 'Ese ya es el nombre actual del producto';
  end if;

  if upper(u.rol::text) = 'ADMIN' then
    update productos set nombre = v_nombre where id = p_producto_id;
    insert into solicitudes_nombre (producto_id, tienda_id, usuario_id, nombre_actual, nombre_sugerido, motivo, estado, revisado_por, revisado_en)
    values (p_producto_id, u.tienda_id, u.id, v_actual, v_nombre, v_motivo, 'aprobada', u.id, now());
    return json_build_object('estado', 'aprobada', 'nombre', v_nombre);
  end if;

  update solicitudes_nombre
  set nombre_actual = v_actual, nombre_sugerido = v_nombre, motivo = v_motivo, creado_en = now()
  where producto_id = p_producto_id and usuario_id = u.id and estado = 'pendiente';
  if not found then
    insert into solicitudes_nombre (producto_id, tienda_id, usuario_id, nombre_actual, nombre_sugerido, motivo)
    values (p_producto_id, u.tienda_id, u.id, v_actual, v_nombre, v_motivo);
  end if;
  return json_build_object('estado', 'pendiente', 'nombre', v_nombre);
end;
$$;

-- Pendientes para Dirección, de la más antigua a la más reciente. nombre_actual es el de este momento.
create or replace function public.panel_solicitudes_nombre(p_token uuid, p_tienda_id uuid)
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
    'id', s.id, 'nombre_actual', p.nombre, 'nombre_sugerido', s.nombre_sugerido, 'motivo', s.motivo,
    'usuario_nombre', u.nombre, 'tienda_nombre', ti.nombre, 'creado_en', s.creado_en
  ) order by s.creado_en), '[]'::json) into r
  from solicitudes_nombre s
  join productos p on p.id = s.producto_id
  left join usuarios u on u.id = s.usuario_id
  left join tiendas ti on ti.id = s.tienda_id
  where s.estado = 'pendiente' and (p_tienda_id is null or s.tienda_id = p_tienda_id);
  return r;
end;
$$;

create or replace function public.panel_resolver_nombre(p_token uuid, p_solicitud_id uuid, p_aprobar boolean)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  u public.usuarios;
  s public.solicitudes_nombre;
begin
  select * into u from _pos_usuario(p_token, true);
  if p_aprobar is null then
    raise exception 'Falta indicar si se aprueba o se descarta';
  end if;
  select * into s from solicitudes_nombre where id = p_solicitud_id and estado = 'pendiente' for update;
  if not found then
    raise exception 'Esta solicitud ya fue revisada';
  end if;
  if p_aprobar then
    -- Pudo crearse otro producto con ese nombre después de la solicitud.
    perform _pos_nombre_libre(s.producto_id, s.nombre_sugerido);
    update productos set nombre = s.nombre_sugerido where id = s.producto_id;
  end if;
  update solicitudes_nombre
  set estado = case when p_aprobar then 'aprobada' else 'descartada' end, revisado_por = u.id, revisado_en = now()
  where id = s.id;
end;
$$;

revoke all on function public.pos_solicitar_nombre(uuid, uuid, text, text) from public;
revoke all on function public.panel_solicitudes_nombre(uuid, uuid) from public;
revoke all on function public.panel_resolver_nombre(uuid, uuid, boolean) from public;
grant execute on function public.pos_solicitar_nombre(uuid, uuid, text, text) to anon, authenticated;
grant execute on function public.panel_solicitudes_nombre(uuid, uuid) to anon, authenticated;
grant execute on function public.panel_resolver_nombre(uuid, uuid, boolean) to anon, authenticated;

commit;

-- Que la app encuentre las funciones de inmediato.
notify pgrst, 'reload schema';
