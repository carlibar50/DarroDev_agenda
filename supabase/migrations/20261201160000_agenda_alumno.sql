-- Agenda del alumno: sus ajustes y marcar las tareas como empezadas o terminadas.
--
--  * Ajustes (boceto "Ajustes"): el alumno puede cambiar sus propias preferencias de cómo ve la
--    agenda. Antes solo podía leerlas. Se añade el tema "suave" y si prefiere ver pictogramas o fotos.
--  * Las tareas pueden tener además una foto real (foto_url), que es la que ve el alumno que
--    elige "Fotos reales". Si la tarea no tiene foto, sale su imagen normal.
--  * realizacion ya dejaba al alumno apuntar lo que hace (puede_ver_alumno incluye al propio
--    alumno). Lo que no puede es tocar la corrección del tutor (corregida_por / corregida_en).


-- 1. Tema "suave" (colores crema, menos brillo) ---------------------------------------------------
alter type public.tema_interfaz add value if not exists 'suave';


-- 2. Pictogramas o fotos reales ---------------------------------------------------------------------
alter table public.preferencias
  add column imagenes text not null default 'pictogramas'
  check (imagenes in ('pictogramas', 'fotos'));

alter table public.tarea add column foto_url text;


-- 3. El alumno cambia sus propios ajustes ------------------------------------------------------------
--    (el trigger crear_perfil ya le crea su fila de preferencias al darlo de alta; el insert es por
--    si a algún alumno antiguo le falta)
create policy "pref_alumno_cambia" on public.preferencias for update
  using (alumno_id = auth.uid())
  with check (alumno_id = auth.uid());

create policy "pref_alumno_crea" on public.preferencias for insert
  with check (alumno_id = auth.uid() and public.mi_rol() = 'alumno');


-- 4. El alumno no puede tocar la corrección de una realización ------------------------------------
create or replace function public.proteger_correccion()
returns trigger language plpgsql set search_path = '' as $$
begin
  if public.mi_rol() = 'alumno' then
    if tg_op = 'INSERT' then
      new.corregida_por := null;
      new.corregida_en := null;
    else
      new.corregida_por := old.corregida_por;
      new.corregida_en := old.corregida_en;
    end if;
  end if;
  return new;
end $$;

create trigger realizacion_proteger_correccion before insert or update on public.realizacion
  for each row execute function public.proteger_correccion();
