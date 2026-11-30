-- Las tablas se renombraron desde el panel (perfil -> usuario, vinculo -> familiar_alumno,
-- estudiante -> alumno) pero las funciones seguían apuntando a los nombres antiguos.
-- Consecuencias antes de este arreglo:
--   * crear un usuario en Auth fallaba (relation "perfil" does not exist);
--   * es_admin() y es_responsable_de() fallaban, y con ellas casi todas las políticas RLS;
--   * no se podía insertar en familiar_alumno ni en asignacion.

-- Al registrarse en Auth se crea la fila en usuario (y sus preferencias si es alumno).
create or replace function public.crear_perfil()
returns trigger language plpgsql security definer set search_path = '' as $$
declare r public.rol_usuario := (new.raw_user_meta_data ->> 'rol')::public.rol_usuario;
begin
  insert into public.usuario (id, nombre, apellidos, rol, foto_url, aula_id)
  values (
    new.id,
    new.raw_user_meta_data ->> 'nombre',
    new.raw_user_meta_data ->> 'apellidos',
    r,
    new.raw_user_meta_data ->> 'foto_url',
    case when r = 'alumno' then (new.raw_user_meta_data ->> 'aula_id')::bigint end
  );
  if r = 'alumno' then
    insert into public.preferencias (alumno_id) values (new.id);
  end if;
  return new;
end $$;

create or replace function public.es_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.usuario where id = auth.uid() and rol = 'admin');
$$;

-- Responsable de un alumno: un familiar vinculado o el tutor de su aula.
create or replace function public.es_responsable_de(alumno uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.familiar_alumno fa
                  where fa.familiar_id = auth.uid() and fa.alumno_id = alumno)
      or exists (select 1 from public.usuario u
                   join public.aula a on a.id = u.aula_id
                  where u.id = alumno and a.tutor_id = auth.uid());
$$;

-- familiar_alumno: el primero tiene que ser familiar y el segundo alumno.
create or replace function public.comprobar_vinculo()
returns trigger language plpgsql set search_path = '' as $$
begin
  if (select rol from public.usuario where id = new.alumno_id) is distinct from 'alumno' then
    raise exception 'El usuario % no es un alumno', new.alumno_id;
  end if;
  if (select rol from public.usuario where id = new.familiar_id) is distinct from 'familiar' then
    raise exception 'El usuario % no es un familiar', new.familiar_id;
  end if;
  return new;
end $$;

create or replace function public.comprobar_asignacion()
returns trigger language plpgsql set search_path = '' as $$
begin
  if (select rol from public.usuario where id = new.alumno_id) is distinct from 'alumno' then
    raise exception 'Solo se pueden asignar tareas a alumnos';
  end if;
  return new;
end $$;

-- El tutor de un aula tiene que tener rol tutor.
create or replace function public.comprobar_tutor_aula()
returns trigger language plpgsql set search_path = '' as $$
begin
  if (select rol from public.usuario where id = new.tutor_id) is distinct from 'tutor' then
    raise exception 'El usuario % no es un tutor', new.tutor_id;
  end if;
  return new;
end $$;

drop trigger if exists aula_tutor_valido on public.aula;
create trigger aula_tutor_valido before insert or update of tutor_id on public.aula
  for each row execute function public.comprobar_tutor_aula();
