-- HU15: Permitir al estudiante eliminar de su agenda las tareas creadas por él mismo
-- y borrar realizaciones no completadas asociadas a esas asignaciones.

create policy "asig_alumno_borrar"
  on public.asignacion
  for delete
  to authenticated
  using (
    public.mi_rol() = 'alumno'
    and alumno_id = auth.uid()
    and asignador_id = auth.uid()
  );

create policy "realizacion_alumno_borrar"
  on public.realizacion
  for delete
  to authenticated
  using (
    public.mi_rol() = 'alumno'
    and estado <> 'completada'
    and exists (
      select 1
        from public.asignacion a
       where a.id = realizacion.asignacion_id
         and a.alumno_id = auth.uid()
         and a.asignador_id = auth.uid()
    )
  );