-- Alta de usuarios desde el panel del admin y gestión de aulas.
--
--   1. Cada aula tiene un color, que es como la reconoce el alumno en el login (RF2.3).
--   2. No se puede borrar un aula que tiene alumnos. Antes se quedaban sin aula sin avisar
--      y ya no podían entrar, porque el login del alumno empieza eligiendo su aula.
--   3. Imágenes propias de un alumno para su contraseña (una foto de su mascota, un dibujo...).
--      Las imágenes con alumno_id NULL son las comunes, que puede usar cualquier alumno.
--   4. Catálogo de imágenes comunes. Sin al menos 9 no se puede montar el panel de un alumno.
--   5. Bucket "imagenes" para las fotos de los usuarios y las imágenes de las contraseñas.
--   6. Se borra la vista alumnos_login, que no usaba nadie y dejaba ver a cualquiera,
--      sin iniciar sesión, el nombre y la foto de todos los alumnos.


-- 1. Color del aula -------------------------------------------------------------------------
alter table public.aula
  add column if not exists color text not null default '#FFC236'
  constraint aula_color_valido check (color ~ '^#[0-9A-Fa-f]{6}$');

-- El login del alumno necesita el color de cada aula. Cambia lo que devuelve la función,
-- así que hay que borrarla y crearla otra vez (y repetir los permisos).
drop function if exists public.aulas_login();
create function public.aulas_login()
returns table (id bigint, nombre text, curso text, color text)
language sql stable security definer set search_path = '' as $$
  select a.id, a.nombre, a.curso, a.color
    from public.aula a
   where exists (select 1 from public.usuario u where u.aula_id = a.id and u.rol = 'alumno')
   order by a.nombre;
$$;
revoke all on function public.aulas_login() from public;
grant execute on function public.aulas_login() to anon, authenticated;


-- 2. Un aula con alumnos no se puede borrar --------------------------------------------------
alter table public.usuario drop constraint if exists usuario_aula_id_fkey;
alter table public.usuario
  add constraint usuario_aula_id_fkey foreign key (aula_id) references public.aula (id) on delete restrict;


-- 3. Imágenes propias de un alumno ------------------------------------------------------------
alter table public.imagen_contrasena
  add column if not exists alumno_id uuid references public.usuario (id) on delete cascade;
create index if not exists imagen_contrasena_alumno_id on public.imagen_contrasena (alumno_id);

-- Antes era RESTRICT, que se comprueba al momento: al borrar un alumno, el borrado en cascada de
-- sus imágenes propias podía fallar si su panel aún no se había borrado. Sin acción (NO ACTION) se
-- comprueba al final, cuando el panel ya no existe. Sigue sin poder borrarse una imagen que está
-- en el panel de alguien.
alter table public.panel_contrasena drop constraint if exists panel_contrasena_imagen_id_fkey;
alter table public.panel_contrasena
  add constraint panel_contrasena_imagen_id_fkey foreign key (imagen_id) references public.imagen_contrasena (id);

-- Las comunes las ve cualquier usuario con sesión; las propias, solo quien puede ver a ese alumno.
drop policy if exists "Autenticados leen imágenes" on public.imagen_contrasena;
create policy "Leer imágenes comunes y propias"
  on public.imagen_contrasena for select to authenticated
  using (alumno_id is null or public.puede_ver_alumno(alumno_id));


-- 4. Catálogo de imágenes comunes -------------------------------------------------------------
-- Los mismos pictogramas de ARASAAC (CC BY-NC-SA) que usa seed.sql, y en el mismo orden, para que en
-- local tengan los mismos ids. Solo se añaden los que no están.
insert into public.imagen_contrasena (nombre, imagen_url)
select v.nombre, v.url
  from (values
    (1, 'Perro',    'https://static.arasaac.org/pictograms/2517/2517_300.png'),
    (2, 'Gato',     'https://static.arasaac.org/pictograms/2406/2406_300.png'),
    (3, 'Sol',      'https://static.arasaac.org/pictograms/2798/2798_300.png'),
    (4, 'Casa',     'https://static.arasaac.org/pictograms/2317/2317_300.png'),
    (5, 'Coche',    'https://static.arasaac.org/pictograms/2339/2339_300.png'),
    (6, 'Pelota',   'https://static.arasaac.org/pictograms/3241/3241_300.png'),
    (7, 'Manzana',  'https://static.arasaac.org/pictograms/2462/2462_300.png'),
    (8, 'Flor',     'https://static.arasaac.org/pictograms/3102/3102_300.png'),
    (9, 'Estrella', 'https://static.arasaac.org/pictograms/2752/2752_300.png')
  ) as v (orden, nombre, url)
 where not exists (select 1 from public.imagen_contrasena i where i.imagen_url = v.url)
 order by v.orden;


-- 5. Bucket de imágenes -----------------------------------------------------------------------
-- Público para que la app pueda enseñar las fotos en el login, cuando el alumno aún no tiene sesión.
-- Los nombres de archivo son aleatorios, así que no se pueden adivinar. Solo el admin sube y borra.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('imagenes', 'imagenes', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

-- Ver los archivos desde la API (no hace falta para enseñarlos: el bucket es público). Al subir uno,
-- Storage lo devuelve, y para eso el admin tiene que poder verlo.
create policy "Admin ve imágenes"
  on storage.objects for select to authenticated
  using (bucket_id = 'imagenes' and public.es_admin());

create policy "Admin sube imágenes"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'imagenes' and public.es_admin());

create policy "Admin cambia imágenes"
  on storage.objects for update to authenticated
  using (bucket_id = 'imagenes' and public.es_admin())
  with check (bucket_id = 'imagenes' and public.es_admin());

create policy "Admin borra imágenes"
  on storage.objects for delete to authenticated
  using (bucket_id = 'imagenes' and public.es_admin());


-- 6. Vista que exponía a todos los alumnos ----------------------------------------------------
drop view if exists public.alumnos_login;
