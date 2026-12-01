-- Un aula puede estar un tiempo sin tutor.
-- Antes aula.tutor_id era obligatorio: para crear un aula hacía falta un tutor, y para poner a un tutor
-- con su aula hacía falta el aula. Ahora el aula se crea sin tutor y se le pone después (al crear el
-- tutor o editando el aula), en el orden que se quiera.
-- Si se elimina a un tutor, sus aulas se quedan sin tutor en vez de impedir el borrado.

alter table public.aula alter column tutor_id drop not null;

alter table public.aula drop constraint if exists aula_tutor_id_fkey;
alter table public.aula
  add constraint aula_tutor_id_fkey foreign key (tutor_id) references public.usuario (id) on delete set null;

-- El tutor, si lo hay, tiene que tener rol tutor
create or replace function public.comprobar_tutor_aula()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.tutor_id is not null
     and (select rol from public.usuario where id = new.tutor_id) is distinct from 'tutor' then
    raise exception 'El usuario % no es un tutor', new.tutor_id;
  end if;
  return new;
end $$;
