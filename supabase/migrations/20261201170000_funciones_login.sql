-- Vuelve a crear las funciones del login del alumno por si en el proyecto remoto falta alguna
-- (la pantalla "¿Quién eres?" no cargaba los alumnos del aula). Es idempotente: si ya existen,
-- las deja igual. Al final se avisa a la API para que vuelva a leer las funciones.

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

revoke all on function public.alumnos_de_aula(bigint) from public;
revoke all on function public.panel_login(uuid) from public;
grant execute on function public.alumnos_de_aula(bigint) to anon, authenticated;
grant execute on function public.panel_login(uuid) to anon, authenticated;
grant execute on function public.aulas_login() to anon, authenticated;

notify pgrst, 'reload schema';
