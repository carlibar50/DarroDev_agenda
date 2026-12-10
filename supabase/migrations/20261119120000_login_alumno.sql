-- Login del alumno
-- Antes de entrar el alumno no tiene sesion (es anon) y no puede leer aula, usuario ni imagen_contrasena.
-- Estas funciones devuelven solo lo que hace falta para las pantallas del login (aulas, fotos y panel),
-- nunca la contraseña.

create or replace function public.aulas_login()
returns table (id bigint, nombre text, curso text)
language sql stable security definer set search_path = '' as $$
  select a.id, a.nombre, a.curso
    from public.aula a
   where exists (select 1 from public.usuario u where u.aula_id = a.id and u.rol = 'alumno')
   order by a.nombre;
$$;

create or replace function public.alumnos_de_aula(p_aula bigint)
returns table (id uuid, nombre text, foto_url text, tipo_contrasena public.tipo_contrasena)
language sql stable security definer set search_path = '' as $$
  select u.id, u.nombre, u.foto_url, u.tipo_contrasena
    from public.usuario u
   where u.aula_id = p_aula and u.rol = 'alumno'
   order by u.nombre;
$$;

create or replace function public.panel_login(p_alumno uuid)
returns table (posicion smallint, imagen_id bigint, nombre text, imagen_url text)
language sql stable security definer set search_path = '' as $$
  select p.posicion, i.id, i.nombre, i.imagen_url
    from public.panel_contrasena p
    join public.imagen_contrasena i on i.id = p.imagen_id
   where p.alumno_id = p_alumno
   order by p.posicion;
$$;

revoke all on function public.aulas_login() from public;
revoke all on function public.alumnos_de_aula(bigint) from public;
revoke all on function public.panel_login(uuid) from public;
grant execute on function public.aulas_login() to anon, authenticated;
grant execute on function public.alumnos_de_aula(bigint) to anon, authenticated;
grant execute on function public.panel_login(uuid) to anon, authenticated;

-- La contraseña solo la puede comprobar la edge function login-alumno, asi se cuentan los fallos
revoke all on function public.comprobar_contrasena_imagenes(uuid, bigint[]) from public, anon, authenticated;
grant execute on function public.comprobar_contrasena_imagenes(uuid, bigint[]) to service_role;

create table if not exists public.intento_login (
  alumno_id uuid not null references public.usuario(id) on delete cascade,
  fecha timestamptz not null default now(),
  correcto boolean not null
);
create index if not exists intento_login_alumno_fecha on public.intento_login (alumno_id, fecha desc);
alter table public.intento_login enable row level security;

-- Los intentos los pueden ver el tutor, los familiares y el admin
create policy "Ver intentos de login"
  on public.intento_login for select to authenticated
  using (public.puede_ver_alumno(alumno_id));
