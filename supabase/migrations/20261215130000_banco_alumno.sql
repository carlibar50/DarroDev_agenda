-- HU26: el alumno tiene un banco de tareas para repetir las que quiera.
--
--  * Su banco son las tareas que se ha puesto él mismo (creador_id = él, en_banco = true), igual que
--    el banco de cada tutor y cada familiar. Desde ahora todas las que crea van a su banco (en la
--    migración 20261215120000 se quedaban fuera).
--  * Repetir una tarea es ponerla otra vez en su agenda: una asignación nueva de la misma tarea. La
--    política asig_alumno_crear ya lo permite (solo tareas suyas y solo en su agenda), y la tarea
--    original no se cambia ni se borra.


-- 1. Las tareas que crea el alumno van a su banco ------------------------------------------------
create or replace function public.fijar_tipo_tarea()
returns trigger language plpgsql set search_path = '' as $$
begin
  case public.mi_rol()
    when 'tutor' then new.tipo := 'escolar';
    when 'familiar' then new.tipo := 'personal';
    when 'alumno' then
      new.tipo := 'personal';
      new.en_banco := true;
    else null; -- el admin elige
  end case;
  return new;
end $$;


-- 2. Las que ya se había puesto algún alumno pasan a su banco ------------------------------------
update public.tarea t
   set en_banco = true
  from public.usuario u
 where u.id = t.creador_id
   and u.rol = 'alumno'
   and not t.en_banco;
