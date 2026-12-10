-- Deja quitar de la agenda una tarea que hoy solo se ha marcado como empezada.
-- Hasta ahora realizacion no tenía política de borrado, así que en cuanto el alumno o un adulto
-- marcaba la tarea como empezada (fila en_curso), la asignación ya no se podía borrar
-- (FK ON DELETE RESTRICT) y la app decía «Ya la ha hecho hoy».
-- Solo se pueden borrar realizaciones sin completar (lo hecho se sigue guardando) y solo de
-- asignaciones que uno mismo ha creado, igual que asig_resp_borrar en asignacion.

create policy "Borrar realizaciones sin completar"
  on public.realizacion
  for delete
  to authenticated
  using (
    estado <> 'completada'
    and exists (
      select 1
        from public.asignacion a
       where a.id = realizacion.asignacion_id
         and a.asignador_id = (select auth.uid())
         and public.es_responsable_de(a.alumno_id)
    )
  );
