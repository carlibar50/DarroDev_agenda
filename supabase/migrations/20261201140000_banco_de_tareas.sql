-- Banco de tareas de cada usuario y asignación de tareas a alumnos.
--
-- Cómo queda:
--  * Cada tutor y cada familiar tiene SU banco: las tareas que ha creado con en_banco = true.
--    Nadie ve el banco de otro. Una tarea con en_banco = false es de un solo uso (se creó para
--    asignarla y ya está) y no sale en el banco.
--  * Una tarea se asigna a uno o varios alumnos con una fila de asignacion por alumno
--    (hora_inicio/hora_fin + fecha_inicio, y si se repite dias_semana y fecha_fin).
--  * Solo se pueden asignar tareas propias, y solo a alumnos de los que se es responsable:
--    el tutor a los alumnos de sus aulas y el familiar a los alumnos vinculados (es_responsable_de).
--  * Cada uno cambia o quita solo las asignaciones que ha hecho él: la familia no puede tocar las
--    tareas que pone el tutor ni al revés.


-- 1. Cómo se le explica la tarea al alumno ------------------------------------------------------
--    texto: se lee; audio: la app la lee en voz alta; imagenes: pasos con pictogramas.
alter table public.tarea
  add column explicacion text not null default 'texto'
  check (explicacion in ('texto', 'audio', 'imagenes'));

-- Como mucho 8 pasos por tarea (en el diseño). "not valid" para no fallar si ya hay tareas con más.
alter table public.etapa add constraint etapa_maximo_8 check (orden <= 8) not valid;


-- 2. Más categorías para el banco ---------------------------------------------------------------
--    El pictograma pasa a ser opcional: el admin lo puede poner luego.
alter table public.categoria alter column pictograma_url drop not null;

insert into public.categoria (nombre) values ('Rutina'), ('Aseo'), ('Comida'), ('Clase')
on conflict (nombre) do nothing;


-- 3. El tipo lo decide quién crea la tarea -------------------------------------------------------
--    El tutor crea tareas del colegio (escolar) y el familiar tareas de casa (personal).
create or replace function public.fijar_tipo_tarea()
returns trigger language plpgsql set search_path = '' as $$
begin
  case public.mi_rol()
    when 'tutor' then new.tipo := 'escolar';
    when 'familiar' then new.tipo := 'personal';
    else null; -- el admin elige
  end case;
  return new;
end $$;

create trigger tarea_fijar_tipo before insert on public.tarea
  for each row execute function public.fijar_tipo_tarea();


-- 4. tarea: cada uno ve su banco, no el de los demás ---------------------------------------------
--    Antes en_banco hacía la tarea visible para todos. Ahora se ve una tarea si la creaste tú o si
--    está asignada a ti o a un alumno tuyo (así el tutor ve en la agenda del alumno lo que pone la
--    familia, aunque no pueda cambiarlo).
drop policy if exists "tarea_ver" on public.tarea;
create policy "tarea_ver" on public.tarea for select using (
  creador_id = auth.uid()
  or exists (select 1 from public.asignacion a
              where a.tarea_id = tarea.id
                and (a.alumno_id = auth.uid() or public.es_responsable_de(a.alumno_id))));

-- Solo tutores y familiares crean tareas (el admin ya puede por tarea_admin; el alumno no)
drop policy if exists "tarea_crear" on public.tarea;
create policy "tarea_crear" on public.tarea for insert with check (
  creador_id = auth.uid() and public.mi_rol() in ('tutor', 'familiar'));

drop policy if exists "tarea_editar" on public.tarea;
create policy "tarea_editar" on public.tarea for update
  using (creador_id = auth.uid())
  with check (creador_id = auth.uid());


-- 5. asignacion: solo tareas propias, a alumnos propios --------------------------------------------
drop policy if exists "asig_resp" on public.asignacion;

-- Ver: todas las de sus alumnos (las del tutor y las de la familia), para enseñar la agenda completa
create policy "asig_resp_ver" on public.asignacion for select
  using (public.es_responsable_de(alumno_id));

create policy "asig_resp_crear" on public.asignacion for insert with check (
  public.es_responsable_de(alumno_id)
  and asignador_id = auth.uid()
  and exists (select 1 from public.tarea t
               where t.id = tarea_id and t.creador_id = auth.uid() and t.eliminada_en is null));

create policy "asig_resp_cambiar" on public.asignacion for update
  using (public.es_responsable_de(alumno_id) and asignador_id = auth.uid())
  with check (
    public.es_responsable_de(alumno_id)
    and asignador_id = auth.uid()
    and exists (select 1 from public.tarea t
                 where t.id = tarea_id and t.creador_id = auth.uid() and t.eliminada_en is null));

create policy "asig_resp_borrar" on public.asignacion for delete
  using (public.es_responsable_de(alumno_id) and asignador_id = auth.uid());


-- 6. Imágenes de las tareas -----------------------------------------------------------------------
--    Tutores y familiares suben fotos a tareas/<su id>/... del bucket "imagenes" (que es público
--    para verlas). Cada uno solo puede tocar su carpeta.
create policy "Adultos ven sus imágenes de tareas"
  on storage.objects for select to authenticated
  using (bucket_id = 'imagenes'
         and split_part(name, '/', 1) = 'tareas'
         and split_part(name, '/', 2) = auth.uid()::text);

create policy "Adultos suben imágenes de tareas"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'imagenes'
              and split_part(name, '/', 1) = 'tareas'
              and split_part(name, '/', 2) = auth.uid()::text
              and public.mi_rol() in ('tutor', 'familiar'));

create policy "Adultos borran sus imágenes de tareas"
  on storage.objects for delete to authenticated
  using (bucket_id = 'imagenes'
         and split_part(name, '/', 1) = 'tareas'
         and split_part(name, '/', 2) = auth.uid()::text);


-- 7. El trigger que comprueba que se asigna a un alumno lee el rol sin RLS -------------------------
--    Si no, al intentar asignar a un alumno que no es tuyo no lo ve y dice "Solo se pueden asignar
--    tareas a alumnos", que confunde. Así salta la RLS de asignacion, que es el motivo real.
create or replace function public.comprobar_asignacion()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if (select rol from public.usuario where id = new.alumno_id) is distinct from 'alumno' then
    raise exception 'Solo se pueden asignar tareas a alumnos';
  end if;
  return new;
end $$;
