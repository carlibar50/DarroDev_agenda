-- Iteración 3 (Lucía y Jose).
--
--  * Color principal de la interfaz del alumno (acuerdo del 3 de diciembre): el alumno elige entre
--    los colores primarios (azul, rojo, amarillo). Sin elegir (null) se queda con el de su tema.
--  * HU8 (familia) y HU37 (tutor): alternativas a una tarea, los «planes B» por si sale mal o cambia.
--    Una alternativa es otra tarea del mismo banco. El alumno puede ver las alternativas de las
--    tareas que tiene asignadas (HU22, la hace Paula) y la familia y el tutor, las de sus alumnos.
--  * HU36 (tutor cambia las preferencias de un alumno): no hace falta nada nuevo, la política
--    "pref_resp" ya deja a los responsables del alumno cambiar su fila de preferencias.


-- 1. Color principal --------------------------------------------------------------------------------
alter table public.preferencias
  add column color_primario text
  check (color_primario is null or color_primario in ('azul', 'rojo', 'amarillo'));


-- 2. Alternativas a una tarea (plan B) --------------------------------------------------------------
create table public.tarea_alternativa (
  tarea_id       bigint not null references public.tarea (id) on delete cascade,
  alternativa_id bigint not null references public.tarea (id) on delete cascade,
  orden          smallint not null check (orden > 0),
  primary key (tarea_id, alternativa_id),
  check (tarea_id <> alternativa_id)
);

alter table public.tarea_alternativa enable row level security;
grant select, insert, update, delete on public.tarea_alternativa to authenticated;

-- Se consulta con una función "security definer" para que la política de tarea y la de esta tabla
-- no se llamen una a otra sin fin.
create or replace function public.es_creador_de_tarea(p_tarea bigint)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.tarea t where t.id = p_tarea and t.creador_id = auth.uid());
$$;

-- Ver: quien creó la tarea, el alumno que la tiene asignada y los responsables de ese alumno
create policy "alt_ver" on public.tarea_alternativa for select using (
  public.es_creador_de_tarea(tarea_id)
  or exists (select 1 from public.asignacion a
              where a.tarea_id = tarea_alternativa.tarea_id
                and (a.alumno_id = auth.uid() or public.es_responsable_de(a.alumno_id)))
);

-- Cambiar: solo quien creó la tarea y solo con alternativas que también son suyas
create policy "alt_crear" on public.tarea_alternativa for insert with check (
  public.es_creador_de_tarea(tarea_id) and public.es_creador_de_tarea(alternativa_id)
);
create policy "alt_editar" on public.tarea_alternativa for update
  using (public.es_creador_de_tarea(tarea_id))
  with check (public.es_creador_de_tarea(tarea_id) and public.es_creador_de_tarea(alternativa_id));
create policy "alt_borrar" on public.tarea_alternativa for delete using (public.es_creador_de_tarea(tarea_id));

-- Ver una tarea: también las que son alternativa de una tarea que tengo asignada (o mis alumnos)
drop policy if exists "tarea_ver" on public.tarea;
create policy "tarea_ver" on public.tarea for select using (
  creador_id = auth.uid()
  or exists (select 1 from public.asignacion a
              where a.tarea_id = tarea.id
                and (a.alumno_id = auth.uid() or public.es_responsable_de(a.alumno_id)))
  or exists (select 1 from public.tarea_alternativa ta
              join public.asignacion a on a.tarea_id = ta.tarea_id
              where ta.alternativa_id = tarea.id
                and (a.alumno_id = auth.uid() or public.es_responsable_de(a.alumno_id)))
);
