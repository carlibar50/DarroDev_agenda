-- Row Level Security: cada usuario ve solo lo que le corresponde (criterio HU56)

create function es_admin() returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from perfil where id = auth.uid() and rol = 'admin')
$$;

create function es_responsable_de(alumno uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from vinculo where responsable_id = auth.uid() and estudiante_id = alumno)
$$;

alter table perfil       enable row level security;
alter table preferencias enable row level security;
alter table vinculo      enable row level security;
alter table tarea        enable row level security;
alter table etapa        enable row level security;
alter table asignacion   enable row level security;

-- perfil: el admin gestiona todo; cada uno ve el suyo y el de sus alumnos
create policy perfil_admin on perfil for all using (es_admin()) with check (es_admin());
create policy perfil_ver   on perfil for select using (id = auth.uid() or es_responsable_de(id));

-- preferencias: el admin y los responsables del alumno las editan; el alumno las lee
create policy pref_admin  on preferencias for all using (es_admin()) with check (es_admin());
create policy pref_resp   on preferencias for all using (es_responsable_de(estudiante_id)) with check (es_responsable_de(estudiante_id));
create policy pref_propio on preferencias for select using (estudiante_id = auth.uid());

-- vínculos: solo el admin los crea; cada parte ve los suyos
create policy vinc_admin on vinculo for all using (es_admin()) with check (es_admin());
create policy vinc_ver   on vinculo for select using (responsable_id = auth.uid() or estudiante_id = auth.uid());

-- tareas: cualquiera autenticado ve las del banco y las que creó o tiene asignadas
create policy tarea_admin on tarea for all using (es_admin()) with check (es_admin());
create policy tarea_ver on tarea for select using (
  en_banco or creada_por = auth.uid()
  or exists (select 1 from asignacion a where a.tarea_id = tarea.id
             and (a.estudiante_id = auth.uid() or es_responsable_de(a.estudiante_id))));
create policy tarea_crear  on tarea for insert with check (creada_por = auth.uid());
create policy tarea_editar on tarea for update using (creada_por = auth.uid());
create policy tarea_borrar on tarea for delete using (creada_por = auth.uid());

create policy etapa_admin on etapa for all using (es_admin()) with check (es_admin());
create policy etapa_ver on etapa for select using (exists (select 1 from tarea t where t.id = tarea_id));
create policy etapa_autor on etapa for all
  using (exists (select 1 from tarea t where t.id = tarea_id and t.creada_por = auth.uid()))
  with check (exists (select 1 from tarea t where t.id = tarea_id and t.creada_por = auth.uid()));

-- asignaciones: admin y responsables las gestionan; el alumno ve las suyas y cambia su estado
create policy asig_admin on asignacion for all using (es_admin()) with check (es_admin());
create policy asig_resp  on asignacion for all using (es_responsable_de(estudiante_id)) with check (es_responsable_de(estudiante_id));
create policy asig_ver   on asignacion for select using (estudiante_id = auth.uid());
create policy asig_estado on asignacion for update using (estudiante_id = auth.uid()) with check (estudiante_id = auth.uid());

-- lista de alumnos para la pantalla de login con foto (HU14): solo nombre y foto, sin datos sensibles
create view alumnos_login with (security_invoker = false) as
  select id, nombre, foto_url from perfil where rol = 'estudiante';
grant select on alumnos_login to anon, authenticated;
