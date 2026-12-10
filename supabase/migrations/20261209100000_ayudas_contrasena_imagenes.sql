-- Ayudas en el login con imágenes (correcciones de la profesora, 9 de diciembre):
--  * Debajo del panel salen tantos círculos como imágenes tiene la contraseña (3 o 4).
--  * Si se falla, se enseña lo que ha pulsado: en verde las imágenes que estaban bien en su
--    posición y en rojo las que no.
--
-- Para eso hace falta saber la secuencia, no solo su hash. Se guarda en contrasena_alumno, que no
-- tiene políticas de RLS: solo la leen el service role (la Edge Function login-alumno) y las
-- funciones security definer. La comprobación sigue siendo con el hash.
--
-- OJO, a cambio: decir qué posiciones están bien hace la contraseña más fácil de adivinar
-- probando (con 9 imágenes por posición se acierta en pocos intentos). El bloqueo de 10 minutos
-- tras 5 fallos sigue funcionando y frena a quien pruebe muchas veces.


-- 1. La secuencia en claro, junto al hash ---------------------------------------------------------
--    Las contraseñas que ya existían no la tienen: se rellena sola la primera vez que el alumno
--    entra bien (la Edge Function sabe entonces cuál es) o al cambiarle la contraseña.
alter table public.contrasena_alumno add column secuencia bigint[];


-- 2. Al poner la contraseña se guarda también la secuencia ---------------------------------------
create or replace function public.establecer_contrasena_imagenes(p_alumno uuid, p_secuencia bigint[])
returns void language plpgsql security definer set search_path = '' as $$
begin
  if coalesce(auth.jwt() ->> 'role', '') <> 'service_role'
     and public.mi_rol() is distinct from 'admin' then
    raise exception 'Solo el administrador puede cambiar contraseñas';
  end if;
  if cardinality(p_secuencia) not between 3 and 4 then
    raise exception 'La secuencia debe tener 3 o 4 imágenes';
  end if;
  if exists (select 1 from unnest(p_secuencia) s (imagen)
              where not exists (select 1 from public.panel_contrasena p
                                 where p.alumno_id = p_alumno and p.imagen_id = s.imagen)) then
    raise exception 'Todas las imágenes de la secuencia deben estar en el panel del alumno';
  end if;
  if not exists (select 1 from public.usuario where id = p_alumno and rol = 'alumno') then
    raise exception 'El usuario no es un alumno';
  end if;

  insert into public.contrasena_alumno (alumno_id, hash, secuencia)
  values (p_alumno, extensions.crypt(array_to_string(p_secuencia, '-'), extensions.gen_salt('bf')), p_secuencia)
  on conflict (alumno_id) do update
    set hash = excluded.hash, secuencia = excluded.secuencia, actualizada_en = now();

  update public.usuario set tipo_contrasena = 'imagenes' where id = p_alumno;
end $$;


-- 3. Cuántas imágenes tiene la contraseña (para pintar los círculos) ----------------------------
--    Se puede llamar sin sesión, como panel_login. Devuelve null si todavía no se sabe
--    (contraseña antigua sin secuencia guardada): la app enseña entonces 4 círculos.
create or replace function public.longitud_contrasena(p_alumno uuid)
returns integer language sql stable security definer set search_path = '' as $$
  select cardinality(c.secuencia)
    from public.contrasena_alumno c
    join public.usuario u on u.id = c.alumno_id
   where c.alumno_id = p_alumno and u.rol = 'alumno' and u.tipo_contrasena = 'imagenes';
$$;

revoke all on function public.longitud_contrasena(uuid) from public;
grant execute on function public.longitud_contrasena(uuid) to anon, authenticated;

notify pgrst, 'reload schema';
