-- El alumno crea sus propias tareas (en su agenda, botón "Nueva tarea").
--
--  * Solo para sí mismo: él es quien crea la tarea (creador_id) y la asignación es suya
--    (alumno_id y asignador_id son él). No puede poner tareas a otros alumnos.
--  * Sus tareas son de casa (tipo 'personal') y de un solo uso (no van a ningún banco). Lo decide la
--    base de datos, no la app, igual que con el tutor y la familia.
--  * Su familia y su tutor las ven en su agenda, pero no las pueden cambiar ni quitar: las políticas
--    asig_resp_cambiar y asig_resp_borrar exigen ser quien puso la tarea.
--  * Lo demás ya estaba: el alumno ve sus asignaciones (asig_ver), marca lo que hace (realizacion) y,
--    como creador de la tarea, puede guardar sus pasos (etapa_autor) y borrarla (tarea_borrar).


-- 1. Tipo y banco de las tareas del alumno -------------------------------------------------------
create or replace function public.fijar_tipo_tarea()
returns trigger language plpgsql set search_path = '' as $$
begin
  case public.mi_rol()
    when 'tutor' then new.tipo := 'escolar';
    when 'familiar' then new.tipo := 'personal';
    when 'alumno' then
      new.tipo := 'personal';
      new.en_banco := false;
    else null; -- el admin elige
  end case;
  return new;
end $$;


-- 2. tarea: el alumno también puede crear (siempre como creador él mismo) ------------------------
drop policy if exists "tarea_crear" on public.tarea;
create policy "tarea_crear" on public.tarea for insert with check (
  creador_id = auth.uid() and public.mi_rol() in ('tutor', 'familiar', 'alumno'));


-- 3. asignacion: el alumno pone sus tareas en su propia agenda ------------------------------------
drop policy if exists "asig_alumno_crear" on public.asignacion;
create policy "asig_alumno_crear" on public.asignacion for insert with check (
  public.mi_rol() = 'alumno'
  and alumno_id = auth.uid()
  and asignador_id = auth.uid()
  and exists (select 1 from public.tarea t
               where t.id = tarea_id and t.creador_id = auth.uid() and t.eliminada_en is null));
