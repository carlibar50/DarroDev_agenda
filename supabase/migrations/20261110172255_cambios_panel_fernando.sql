create type "public"."modo_contenido" as enum ('texto_y_pictograma', 'solo_pictograma');

create type "public"."tamano_texto" as enum ('normal', 'grande', 'muy_grande');

create type "public"."tema_interfaz" as enum ('claro', 'oscuro', 'alto_contraste');

create type "public"."tipo_aviso" as enum ('sonido', 'vibracion', 'pictograma');

create type "public"."tipo_contrasena" as enum ('texto', 'imagenes');

drop trigger if exists "vinculo_valido" on "public"."vinculo";

drop policy "perfil_admin" on "public"."perfil";

drop policy "perfil_ver" on "public"."perfil";

drop policy "vinc_admin" on "public"."vinculo";

drop policy "vinc_ver" on "public"."vinculo";

drop policy "asig_estado" on "public"."asignacion";

drop policy "asig_resp" on "public"."asignacion";

drop policy "asig_ver" on "public"."asignacion";

drop policy "etapa_autor" on "public"."etapa";

drop policy "pref_propio" on "public"."preferencias";

drop policy "pref_resp" on "public"."preferencias";

drop policy "tarea_borrar" on "public"."tarea";

drop policy "tarea_crear" on "public"."tarea";

drop policy "tarea_editar" on "public"."tarea";

drop policy "tarea_ver" on "public"."tarea";

revoke delete on table "public"."perfil" from "anon";

revoke insert on table "public"."perfil" from "anon";

revoke references on table "public"."perfil" from "anon";

revoke select on table "public"."perfil" from "anon";

revoke trigger on table "public"."perfil" from "anon";

revoke truncate on table "public"."perfil" from "anon";

revoke update on table "public"."perfil" from "anon";

revoke delete on table "public"."perfil" from "authenticated";

revoke insert on table "public"."perfil" from "authenticated";

revoke references on table "public"."perfil" from "authenticated";

revoke select on table "public"."perfil" from "authenticated";

revoke trigger on table "public"."perfil" from "authenticated";

revoke truncate on table "public"."perfil" from "authenticated";

revoke update on table "public"."perfil" from "authenticated";

revoke delete on table "public"."perfil" from "service_role";

revoke insert on table "public"."perfil" from "service_role";

revoke references on table "public"."perfil" from "service_role";

revoke select on table "public"."perfil" from "service_role";

revoke trigger on table "public"."perfil" from "service_role";

revoke truncate on table "public"."perfil" from "service_role";

revoke update on table "public"."perfil" from "service_role";

revoke delete on table "public"."vinculo" from "anon";

revoke insert on table "public"."vinculo" from "anon";

revoke references on table "public"."vinculo" from "anon";

revoke select on table "public"."vinculo" from "anon";

revoke trigger on table "public"."vinculo" from "anon";

revoke truncate on table "public"."vinculo" from "anon";

revoke update on table "public"."vinculo" from "anon";

revoke delete on table "public"."vinculo" from "authenticated";

revoke insert on table "public"."vinculo" from "authenticated";

revoke references on table "public"."vinculo" from "authenticated";

revoke select on table "public"."vinculo" from "authenticated";

revoke trigger on table "public"."vinculo" from "authenticated";

revoke truncate on table "public"."vinculo" from "authenticated";

revoke update on table "public"."vinculo" from "authenticated";

revoke delete on table "public"."vinculo" from "service_role";

revoke insert on table "public"."vinculo" from "service_role";

revoke references on table "public"."vinculo" from "service_role";

revoke select on table "public"."vinculo" from "service_role";

revoke trigger on table "public"."vinculo" from "service_role";

revoke truncate on table "public"."vinculo" from "service_role";

revoke update on table "public"."vinculo" from "service_role";

alter table "public"."perfil" drop constraint "adulto_con_email";

alter table "public"."perfil" drop constraint "perfil_apellidos_check";

alter table "public"."perfil" drop constraint "perfil_dni_check";

alter table "public"."perfil" drop constraint "perfil_dni_key";

alter table "public"."perfil" drop constraint "perfil_email_check";

alter table "public"."perfil" drop constraint "perfil_email_key";

alter table "public"."perfil" drop constraint "perfil_id_fkey";

alter table "public"."perfil" drop constraint "perfil_nombre_check";

alter table "public"."preferencias" drop constraint "preferencias_tamano_letra_check";

alter table "public"."vinculo" drop constraint "vinculo_estudiante_id_fkey";

alter table "public"."vinculo" drop constraint "vinculo_responsable_id_fkey";

alter table "public"."asignacion" drop constraint "asignacion_asignada_por_fkey";

alter table "public"."asignacion" drop constraint "asignacion_estudiante_id_fkey";

alter table "public"."preferencias" drop constraint "preferencias_estudiante_id_fkey";

alter table "public"."preferencias" drop constraint "preferencias_tareas_en_pantalla_check";

alter table "public"."tarea" drop constraint "tarea_creada_por_fkey";

drop view if exists "public"."alumnos_login";

alter table "public"."perfil" drop constraint "perfil_pkey";

alter table "public"."vinculo" drop constraint "vinculo_pkey";

alter table "public"."preferencias" drop constraint "preferencias_pkey";

drop index if exists "public"."perfil_dni_key";

drop index if exists "public"."perfil_email_key";

drop index if exists "public"."asignacion_estudiante_id_fecha_hora_inicio_idx";

drop index if exists "public"."perfil_pkey";

drop index if exists "public"."preferencias_pkey";

drop index if exists "public"."vinculo_estudiante_id_idx";

drop index if exists "public"."vinculo_pkey";

drop table "public"."perfil";

drop table "public"."vinculo";

alter type "public"."estado_tarea" rename to "estado_tarea__old_version_to_be_dropped";

create type "public"."estado_tarea" as enum ('pendiente', 'iniciada', 'hecha', 'en_curso', 'completada', 'no_realizada');

alter type "public"."rol_usuario" rename to "rol_usuario__old_version_to_be_dropped";

create type "public"."rol_usuario" as enum ('admin', 'tutor', 'familiar', 'alumno');


  create table "public"."aula" (
    "id" bigint generated always as identity not null,
    "nombre" text not null,
    "curso" text not null,
    "tutor_id" uuid not null
      );


alter table "public"."aula" enable row level security;


  create table "public"."categoria" (
    "id" bigint generated always as identity not null,
    "nombre" text not null,
    "pictograma_url" text not null
      );


alter table "public"."categoria" enable row level security;


  create table "public"."contrasena_alumno" (
    "alumno_id" uuid not null,
    "hash" text not null,
    "actualizada_en" timestamp with time zone not null default now()
      );


alter table "public"."contrasena_alumno" enable row level security;


  create table "public"."familiar_alumno" (
    "familiar_id" uuid not null,
    "alumno_id" uuid not null,
    "parentesco" text not null
      );


alter table "public"."familiar_alumno" enable row level security;


  create table "public"."imagen_contrasena" (
    "id" bigint generated always as identity not null,
    "nombre" text not null,
    "imagen_url" text not null
      );


alter table "public"."imagen_contrasena" enable row level security;


  create table "public"."panel_contrasena" (
    "alumno_id" uuid not null,
    "imagen_id" bigint not null,
    "posicion" smallint not null
      );


alter table "public"."panel_contrasena" enable row level security;


  create table "public"."realizacion" (
    "id" bigint generated always as identity not null,
    "asignacion_id" bigint not null,
    "fecha" date not null,
    "estado" public.estado_tarea not null default 'pendiente'::public.estado_tarea,
    "etapa_actual" smallint not null default 1,
    "completada_en" timestamp with time zone,
    "corregida_por" uuid,
    "corregida_en" timestamp with time zone
      );


alter table "public"."realizacion" enable row level security;


  create table "public"."usuario" (
    "id" uuid not null,
    "nombre" text not null,
    "apellidos" text not null,
    "rol" public.rol_usuario not null,
    "foto_url" text,
    "creado_en" timestamp with time zone not null default now(),
    "tipo_contrasena" public.tipo_contrasena not null default 'texto'::public.tipo_contrasena,
    "aula_id" bigint
      );


alter table "public"."usuario" enable row level security;



alter table "public"."asignacion" drop column "asignada_por";

alter table "public"."asignacion" drop column "estado";

alter table "public"."asignacion" drop column "estudiante_id";

alter table "public"."asignacion" drop column "fecha";

alter table "public"."asignacion" add column "alumno_id" uuid not null;

alter table "public"."asignacion" add column "asignador_id" uuid;

alter table "public"."asignacion" add column "dias_semana" smallint[];

alter table "public"."asignacion" add column "fecha_fin" date;

alter table "public"."asignacion" add column "fecha_inicio" date not null;

alter table "public"."preferencias" drop column "estudiante_id";

alter table "public"."preferencias" drop column "modo_tiempo";

alter table "public"."preferencias" drop column "tamano_letra";

alter table "public"."preferencias" drop column "tareas_en_pantalla";

alter table "public"."preferencias" drop column "tema_color";

alter table "public"."preferencias" drop column "usar_pictogramas";

alter table "public"."preferencias" drop column "vista";

alter table "public"."preferencias" add column "alumno_id" uuid not null;

alter table "public"."preferencias" add column "avisos_activos" boolean not null default true;

alter table "public"."preferencias" add column "formas_tiempo" public.modo_tiempo[] not null default ARRAY[enum_first(NULL::public.modo_tiempo)];

alter table "public"."preferencias" add column "lectura_automatica" boolean not null default false;

alter table "public"."preferencias" add column "minutos_aviso" smallint not null default 5;

alter table "public"."preferencias" add column "modo_contenido" public.modo_contenido not null default 'texto_y_pictograma'::public.modo_contenido;

alter table "public"."preferencias" add column "num_tareas_visibles" smallint not null default 3;

alter table "public"."preferencias" add column "tamano_texto" public.tamano_texto not null default 'normal'::public.tamano_texto;

alter table "public"."preferencias" add column "tema" public.tema_interfaz not null default 'claro'::public.tema_interfaz;

alter table "public"."preferencias" add column "tipo_aviso" public.tipo_aviso not null default 'sonido'::public.tipo_aviso;

alter table "public"."preferencias" add column "vista_agenda" public.vista_agenda not null default 'diaria'::public.vista_agenda;

alter table "public"."tarea" drop column "creada_por";

alter table "public"."tarea" add column "categoria_id" bigint;

alter table "public"."tarea" add column "creador_id" uuid;

alter table "public"."tarea" add column "eliminada_en" timestamp with time zone;

alter table "public"."tarea" add column "modificada_en" timestamp with time zone not null default now();

drop type "public"."tipo_vinculo";

CREATE UNIQUE INDEX aula_nombre_curso_key ON public.aula USING btree (nombre, curso);

CREATE UNIQUE INDEX aula_pkey ON public.aula USING btree (id);

CREATE INDEX aula_tutor_id_idx ON public.aula USING btree (tutor_id);

CREATE UNIQUE INDEX categoria_nombre_key ON public.categoria USING btree (nombre);

CREATE UNIQUE INDEX categoria_pkey ON public.categoria USING btree (id);

CREATE UNIQUE INDEX contrasena_alumno_pkey ON public.contrasena_alumno USING btree (alumno_id);

CREATE UNIQUE INDEX imagen_contrasena_pkey ON public.imagen_contrasena USING btree (id);

CREATE UNIQUE INDEX panel_contrasena_alumno_id_posicion_key ON public.panel_contrasena USING btree (alumno_id, posicion);

CREATE UNIQUE INDEX panel_contrasena_pkey ON public.panel_contrasena USING btree (alumno_id, imagen_id);

CREATE UNIQUE INDEX realizacion_asignacion_id_fecha_key ON public.realizacion USING btree (asignacion_id, fecha);

CREATE UNIQUE INDEX realizacion_pkey ON public.realizacion USING btree (id);

CREATE INDEX tarea_categoria_id_idx ON public.tarea USING btree (categoria_id);

CREATE INDEX usuario_aula_id_idx ON public.usuario USING btree (aula_id);

CREATE INDEX asignacion_estudiante_id_fecha_hora_inicio_idx ON public.asignacion USING btree (alumno_id, fecha_inicio, hora_inicio);

CREATE UNIQUE INDEX perfil_pkey ON public.usuario USING btree (id);

CREATE UNIQUE INDEX preferencias_pkey ON public.preferencias USING btree (alumno_id);

CREATE INDEX vinculo_estudiante_id_idx ON public.familiar_alumno USING btree (alumno_id);

CREATE UNIQUE INDEX vinculo_pkey ON public.familiar_alumno USING btree (familiar_id, alumno_id);

alter table "public"."aula" add constraint "aula_pkey" PRIMARY KEY using index "aula_pkey";

alter table "public"."categoria" add constraint "categoria_pkey" PRIMARY KEY using index "categoria_pkey";

alter table "public"."contrasena_alumno" add constraint "contrasena_alumno_pkey" PRIMARY KEY using index "contrasena_alumno_pkey";

alter table "public"."familiar_alumno" add constraint "vinculo_pkey" PRIMARY KEY using index "vinculo_pkey";

alter table "public"."imagen_contrasena" add constraint "imagen_contrasena_pkey" PRIMARY KEY using index "imagen_contrasena_pkey";

alter table "public"."panel_contrasena" add constraint "panel_contrasena_pkey" PRIMARY KEY using index "panel_contrasena_pkey";

alter table "public"."realizacion" add constraint "realizacion_pkey" PRIMARY KEY using index "realizacion_pkey";

alter table "public"."usuario" add constraint "perfil_pkey" PRIMARY KEY using index "perfil_pkey";

alter table "public"."preferencias" add constraint "preferencias_pkey" PRIMARY KEY using index "preferencias_pkey";

alter table "public"."asignacion" add constraint "asignacion_dias_semana" CHECK (((dias_semana IS NULL) OR (((cardinality(dias_semana) >= 1) AND (cardinality(dias_semana) <= 7)) AND (dias_semana <@ ARRAY[(1)::smallint, (2)::smallint, (3)::smallint, (4)::smallint, (5)::smallint, (6)::smallint, (7)::smallint])))) not valid;

alter table "public"."asignacion" validate constraint "asignacion_dias_semana";

alter table "public"."asignacion" add constraint "asignacion_fechas" CHECK (((fecha_fin IS NULL) OR (fecha_fin >= fecha_inicio))) not valid;

alter table "public"."asignacion" validate constraint "asignacion_fechas";

alter table "public"."aula" add constraint "aula_nombre_curso_key" UNIQUE using index "aula_nombre_curso_key";

alter table "public"."aula" add constraint "aula_tutor_id_fkey" FOREIGN KEY (tutor_id) REFERENCES public.usuario(id) ON DELETE RESTRICT not valid;

alter table "public"."aula" validate constraint "aula_tutor_id_fkey";

alter table "public"."categoria" add constraint "categoria_nombre_key" UNIQUE using index "categoria_nombre_key";

alter table "public"."contrasena_alumno" add constraint "contrasena_alumno_alumno_id_fkey" FOREIGN KEY (alumno_id) REFERENCES public.usuario(id) ON DELETE CASCADE not valid;

alter table "public"."contrasena_alumno" validate constraint "contrasena_alumno_alumno_id_fkey";

alter table "public"."familiar_alumno" add constraint "vinculo_estudiante_id_fkey" FOREIGN KEY (alumno_id) REFERENCES public.usuario(id) ON DELETE CASCADE not valid;

alter table "public"."familiar_alumno" validate constraint "vinculo_estudiante_id_fkey";

alter table "public"."familiar_alumno" add constraint "vinculo_responsable_id_fkey" FOREIGN KEY (familiar_id) REFERENCES public.usuario(id) ON DELETE CASCADE not valid;

alter table "public"."familiar_alumno" validate constraint "vinculo_responsable_id_fkey";

alter table "public"."panel_contrasena" add constraint "panel_contrasena_alumno_id_fkey" FOREIGN KEY (alumno_id) REFERENCES public.usuario(id) ON DELETE CASCADE not valid;

alter table "public"."panel_contrasena" validate constraint "panel_contrasena_alumno_id_fkey";

alter table "public"."panel_contrasena" add constraint "panel_contrasena_alumno_id_posicion_key" UNIQUE using index "panel_contrasena_alumno_id_posicion_key";

alter table "public"."panel_contrasena" add constraint "panel_contrasena_imagen_id_fkey" FOREIGN KEY (imagen_id) REFERENCES public.imagen_contrasena(id) ON DELETE RESTRICT not valid;

alter table "public"."panel_contrasena" validate constraint "panel_contrasena_imagen_id_fkey";

alter table "public"."panel_contrasena" add constraint "panel_contrasena_posicion_check" CHECK (((posicion >= 1) AND (posicion <= 9))) not valid;

alter table "public"."panel_contrasena" validate constraint "panel_contrasena_posicion_check";

alter table "public"."preferencias" add constraint "preferencias_formas_tiempo" CHECK (((cardinality(formas_tiempo) >= 1) AND (cardinality(formas_tiempo) <= 3))) not valid;

alter table "public"."preferencias" validate constraint "preferencias_formas_tiempo";

alter table "public"."preferencias" add constraint "preferencias_minutos_aviso" CHECK ((minutos_aviso = ANY (ARRAY[5, 10, 15]))) not valid;

alter table "public"."preferencias" validate constraint "preferencias_minutos_aviso";

alter table "public"."realizacion" add constraint "realizacion_asignacion_id_fecha_key" UNIQUE using index "realizacion_asignacion_id_fecha_key";

alter table "public"."realizacion" add constraint "realizacion_asignacion_id_fkey" FOREIGN KEY (asignacion_id) REFERENCES public.asignacion(id) ON DELETE RESTRICT not valid;

alter table "public"."realizacion" validate constraint "realizacion_asignacion_id_fkey";

alter table "public"."realizacion" add constraint "realizacion_correccion" CHECK (((corregida_por IS NULL) = (corregida_en IS NULL))) not valid;

alter table "public"."realizacion" validate constraint "realizacion_correccion";

alter table "public"."realizacion" add constraint "realizacion_corregida_por_fkey" FOREIGN KEY (corregida_por) REFERENCES public.usuario(id) not valid;

alter table "public"."realizacion" validate constraint "realizacion_corregida_por_fkey";

alter table "public"."realizacion" add constraint "realizacion_etapa_actual_check" CHECK ((etapa_actual >= 1)) not valid;

alter table "public"."realizacion" validate constraint "realizacion_etapa_actual_check";

alter table "public"."tarea" add constraint "tarea_categoria_id_fkey" FOREIGN KEY (categoria_id) REFERENCES public.categoria(id) ON DELETE SET NULL not valid;

alter table "public"."tarea" validate constraint "tarea_categoria_id_fkey";

alter table "public"."usuario" add constraint "perfil_apellidos_check" CHECK ((length(TRIM(BOTH FROM apellidos)) > 0)) not valid;

alter table "public"."usuario" validate constraint "perfil_apellidos_check";

alter table "public"."usuario" add constraint "perfil_id_fkey" FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE CASCADE not valid;

alter table "public"."usuario" validate constraint "perfil_id_fkey";

alter table "public"."usuario" add constraint "perfil_nombre_check" CHECK ((length(TRIM(BOTH FROM nombre)) > 0)) not valid;

alter table "public"."usuario" validate constraint "perfil_nombre_check";

alter table "public"."usuario" add constraint "usuario_aula_id_fkey" FOREIGN KEY (aula_id) REFERENCES public.aula(id) ON DELETE SET NULL not valid;

alter table "public"."usuario" validate constraint "usuario_aula_id_fkey";

alter table "public"."usuario" add constraint "usuario_aula_solo_alumnos" CHECK (((aula_id IS NULL) OR (rol = 'alumno'::public.rol_usuario))) not valid;

alter table "public"."usuario" validate constraint "usuario_aula_solo_alumnos";

alter table "public"."asignacion" add constraint "asignacion_asignada_por_fkey" FOREIGN KEY (asignador_id) REFERENCES public.usuario(id) ON DELETE SET NULL not valid;

alter table "public"."asignacion" validate constraint "asignacion_asignada_por_fkey";

alter table "public"."asignacion" add constraint "asignacion_estudiante_id_fkey" FOREIGN KEY (alumno_id) REFERENCES public.usuario(id) ON DELETE CASCADE not valid;

alter table "public"."asignacion" validate constraint "asignacion_estudiante_id_fkey";

alter table "public"."preferencias" add constraint "preferencias_estudiante_id_fkey" FOREIGN KEY (alumno_id) REFERENCES public.usuario(id) ON DELETE CASCADE not valid;

alter table "public"."preferencias" validate constraint "preferencias_estudiante_id_fkey";

alter table "public"."preferencias" add constraint "preferencias_tareas_en_pantalla_check" CHECK (((num_tareas_visibles >= 1) AND (num_tareas_visibles <= 10))) not valid;

alter table "public"."preferencias" validate constraint "preferencias_tareas_en_pantalla_check";

alter table "public"."tarea" add constraint "tarea_creada_por_fkey" FOREIGN KEY (creador_id) REFERENCES public.usuario(id) ON DELETE SET NULL not valid;

alter table "public"."tarea" validate constraint "tarea_creada_por_fkey";

set check_function_bodies = off;

CREATE OR REPLACE FUNCTION public.actualizar_modificada_en()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
  new.modificada_en := now();
  return new;
end;
$function$
;

CREATE OR REPLACE FUNCTION public.alumno_de_asignacion(p_asignacion bigint)
 RETURNS uuid
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select alumno_id from public.asignacion where id = p_asignacion;
$function$
;

CREATE OR REPLACE FUNCTION public.comprobar_contrasena_imagenes(p_alumno uuid, p_secuencia bigint[])
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select coalesce(
    (select c.hash = extensions.crypt(array_to_string(p_secuencia, '-'), c.hash)
       from public.contrasena_alumno c
      where c.alumno_id = p_alumno),
    false);
$function$
;

CREATE OR REPLACE FUNCTION public.establecer_contrasena_imagenes(p_alumno uuid, p_secuencia bigint[])
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if coalesce(auth.jwt() ->> 'role', '') <> 'service_role'
     and public.mi_rol() is distinct from 'admin' then
    raise exception 'Solo el administrador puede cambiar contraseñas';
  end if;
  if cardinality(p_secuencia) not between 3 and 4 then
    raise exception 'La secuencia debe tener 3 o 4 imágenes';
  end if;
  if exists (select 1 from unnest(p_secuencia) s (imagen)
              where not exists (select 1 from public.panel_contrasena p
                                 where p.alumno_id = p_alumno and p.imagen_id = s.imagen)) then
    raise exception 'Todas las imágenes de la secuencia deben estar en el panel del alumno';
  end if;
  if not exists (select 1 from public.usuario where id = p_alumno and rol = 'alumno') then
    raise exception 'El usuario no es un alumno';
  end if;

  insert into public.contrasena_alumno (alumno_id, hash)
  values (p_alumno, extensions.crypt(array_to_string(p_secuencia, '-'), extensions.gen_salt('bf')))
  on conflict (alumno_id) do update
    set hash = excluded.hash, actualizada_en = now();

  update public.usuario set tipo_contrasena = 'imagenes' where id = p_alumno;
end;
$function$
;

CREATE OR REPLACE FUNCTION public.mi_rol()
 RETURNS public.rol_usuario
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select rol from public.usuario where id = auth.uid();
$function$
;

CREATE OR REPLACE FUNCTION public.puede_ver_alumno(p_alumno uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select auth.uid() = p_alumno
      or public.mi_rol() = 'admin'
      or exists (select 1 from public.familiar_alumno fa
                  where fa.familiar_id = auth.uid() and fa.alumno_id = p_alumno)
      or exists (select 1 from public.usuario u
                   join public.aula a on a.id = u.aula_id
                  where u.id = p_alumno and a.tutor_id = auth.uid());
$function$
;

create or replace view "public"."alumnos_login" as  SELECT id,
    nombre,
    foto_url
   FROM public.usuario
  WHERE (rol = 'alumno'::public.rol_usuario);


grant delete on table "public"."aula" to "anon";

grant insert on table "public"."aula" to "anon";

grant references on table "public"."aula" to "anon";

grant select on table "public"."aula" to "anon";

grant trigger on table "public"."aula" to "anon";

grant truncate on table "public"."aula" to "anon";

grant update on table "public"."aula" to "anon";

grant delete on table "public"."aula" to "authenticated";

grant insert on table "public"."aula" to "authenticated";

grant references on table "public"."aula" to "authenticated";

grant select on table "public"."aula" to "authenticated";

grant trigger on table "public"."aula" to "authenticated";

grant truncate on table "public"."aula" to "authenticated";

grant update on table "public"."aula" to "authenticated";

grant delete on table "public"."aula" to "service_role";

grant insert on table "public"."aula" to "service_role";

grant references on table "public"."aula" to "service_role";

grant select on table "public"."aula" to "service_role";

grant trigger on table "public"."aula" to "service_role";

grant truncate on table "public"."aula" to "service_role";

grant update on table "public"."aula" to "service_role";

grant delete on table "public"."categoria" to "anon";

grant insert on table "public"."categoria" to "anon";

grant references on table "public"."categoria" to "anon";

grant select on table "public"."categoria" to "anon";

grant trigger on table "public"."categoria" to "anon";

grant truncate on table "public"."categoria" to "anon";

grant update on table "public"."categoria" to "anon";

grant delete on table "public"."categoria" to "authenticated";

grant insert on table "public"."categoria" to "authenticated";

grant references on table "public"."categoria" to "authenticated";

grant select on table "public"."categoria" to "authenticated";

grant trigger on table "public"."categoria" to "authenticated";

grant truncate on table "public"."categoria" to "authenticated";

grant update on table "public"."categoria" to "authenticated";

grant delete on table "public"."categoria" to "service_role";

grant insert on table "public"."categoria" to "service_role";

grant references on table "public"."categoria" to "service_role";

grant select on table "public"."categoria" to "service_role";

grant trigger on table "public"."categoria" to "service_role";

grant truncate on table "public"."categoria" to "service_role";

grant update on table "public"."categoria" to "service_role";

grant delete on table "public"."contrasena_alumno" to "service_role";

grant insert on table "public"."contrasena_alumno" to "service_role";

grant references on table "public"."contrasena_alumno" to "service_role";

grant select on table "public"."contrasena_alumno" to "service_role";

grant trigger on table "public"."contrasena_alumno" to "service_role";

grant truncate on table "public"."contrasena_alumno" to "service_role";

grant update on table "public"."contrasena_alumno" to "service_role";

grant delete on table "public"."familiar_alumno" to "anon";

grant insert on table "public"."familiar_alumno" to "anon";

grant references on table "public"."familiar_alumno" to "anon";

grant select on table "public"."familiar_alumno" to "anon";

grant trigger on table "public"."familiar_alumno" to "anon";

grant truncate on table "public"."familiar_alumno" to "anon";

grant update on table "public"."familiar_alumno" to "anon";

grant delete on table "public"."familiar_alumno" to "authenticated";

grant insert on table "public"."familiar_alumno" to "authenticated";

grant references on table "public"."familiar_alumno" to "authenticated";

grant select on table "public"."familiar_alumno" to "authenticated";

grant trigger on table "public"."familiar_alumno" to "authenticated";

grant truncate on table "public"."familiar_alumno" to "authenticated";

grant update on table "public"."familiar_alumno" to "authenticated";

grant delete on table "public"."familiar_alumno" to "service_role";

grant insert on table "public"."familiar_alumno" to "service_role";

grant references on table "public"."familiar_alumno" to "service_role";

grant select on table "public"."familiar_alumno" to "service_role";

grant trigger on table "public"."familiar_alumno" to "service_role";

grant truncate on table "public"."familiar_alumno" to "service_role";

grant update on table "public"."familiar_alumno" to "service_role";

grant delete on table "public"."imagen_contrasena" to "anon";

grant insert on table "public"."imagen_contrasena" to "anon";

grant references on table "public"."imagen_contrasena" to "anon";

grant select on table "public"."imagen_contrasena" to "anon";

grant trigger on table "public"."imagen_contrasena" to "anon";

grant truncate on table "public"."imagen_contrasena" to "anon";

grant update on table "public"."imagen_contrasena" to "anon";

grant delete on table "public"."imagen_contrasena" to "authenticated";

grant insert on table "public"."imagen_contrasena" to "authenticated";

grant references on table "public"."imagen_contrasena" to "authenticated";

grant select on table "public"."imagen_contrasena" to "authenticated";

grant trigger on table "public"."imagen_contrasena" to "authenticated";

grant truncate on table "public"."imagen_contrasena" to "authenticated";

grant update on table "public"."imagen_contrasena" to "authenticated";

grant delete on table "public"."imagen_contrasena" to "service_role";

grant insert on table "public"."imagen_contrasena" to "service_role";

grant references on table "public"."imagen_contrasena" to "service_role";

grant select on table "public"."imagen_contrasena" to "service_role";

grant trigger on table "public"."imagen_contrasena" to "service_role";

grant truncate on table "public"."imagen_contrasena" to "service_role";

grant update on table "public"."imagen_contrasena" to "service_role";

grant delete on table "public"."panel_contrasena" to "anon";

grant insert on table "public"."panel_contrasena" to "anon";

grant references on table "public"."panel_contrasena" to "anon";

grant select on table "public"."panel_contrasena" to "anon";

grant trigger on table "public"."panel_contrasena" to "anon";

grant truncate on table "public"."panel_contrasena" to "anon";

grant update on table "public"."panel_contrasena" to "anon";

grant delete on table "public"."panel_contrasena" to "authenticated";

grant insert on table "public"."panel_contrasena" to "authenticated";

grant references on table "public"."panel_contrasena" to "authenticated";

grant select on table "public"."panel_contrasena" to "authenticated";

grant trigger on table "public"."panel_contrasena" to "authenticated";

grant truncate on table "public"."panel_contrasena" to "authenticated";

grant update on table "public"."panel_contrasena" to "authenticated";

grant delete on table "public"."panel_contrasena" to "service_role";

grant insert on table "public"."panel_contrasena" to "service_role";

grant references on table "public"."panel_contrasena" to "service_role";

grant select on table "public"."panel_contrasena" to "service_role";

grant trigger on table "public"."panel_contrasena" to "service_role";

grant truncate on table "public"."panel_contrasena" to "service_role";

grant update on table "public"."panel_contrasena" to "service_role";

grant delete on table "public"."realizacion" to "anon";

grant insert on table "public"."realizacion" to "anon";

grant references on table "public"."realizacion" to "anon";

grant select on table "public"."realizacion" to "anon";

grant trigger on table "public"."realizacion" to "anon";

grant truncate on table "public"."realizacion" to "anon";

grant update on table "public"."realizacion" to "anon";

grant delete on table "public"."realizacion" to "authenticated";

grant insert on table "public"."realizacion" to "authenticated";

grant references on table "public"."realizacion" to "authenticated";

grant select on table "public"."realizacion" to "authenticated";

grant trigger on table "public"."realizacion" to "authenticated";

grant truncate on table "public"."realizacion" to "authenticated";

grant update on table "public"."realizacion" to "authenticated";

grant delete on table "public"."realizacion" to "service_role";

grant insert on table "public"."realizacion" to "service_role";

grant references on table "public"."realizacion" to "service_role";

grant select on table "public"."realizacion" to "service_role";

grant trigger on table "public"."realizacion" to "service_role";

grant truncate on table "public"."realizacion" to "service_role";

grant update on table "public"."realizacion" to "service_role";

grant delete on table "public"."usuario" to "anon";

grant insert on table "public"."usuario" to "anon";

grant references on table "public"."usuario" to "anon";

grant select on table "public"."usuario" to "anon";

grant trigger on table "public"."usuario" to "anon";

grant truncate on table "public"."usuario" to "anon";

grant update on table "public"."usuario" to "anon";

grant delete on table "public"."usuario" to "authenticated";

grant insert on table "public"."usuario" to "authenticated";

grant references on table "public"."usuario" to "authenticated";

grant select on table "public"."usuario" to "authenticated";

grant trigger on table "public"."usuario" to "authenticated";

grant truncate on table "public"."usuario" to "authenticated";

grant update on table "public"."usuario" to "authenticated";

grant delete on table "public"."usuario" to "service_role";

grant insert on table "public"."usuario" to "service_role";

grant references on table "public"."usuario" to "service_role";

grant select on table "public"."usuario" to "service_role";

grant trigger on table "public"."usuario" to "service_role";

grant truncate on table "public"."usuario" to "service_role";

grant update on table "public"."usuario" to "service_role";


  create policy "Admin gestiona aulas"
  on "public"."aula"
  as permissive
  for all
  to authenticated
using ((public.mi_rol() = 'admin'::public.rol_usuario))
with check ((public.mi_rol() = 'admin'::public.rol_usuario));



  create policy "Autenticados leen aulas"
  on "public"."aula"
  as permissive
  for select
  to authenticated
using (true);



  create policy "Admin gestiona categorías"
  on "public"."categoria"
  as permissive
  for all
  to authenticated
using ((public.mi_rol() = 'admin'::public.rol_usuario))
with check ((public.mi_rol() = 'admin'::public.rol_usuario));



  create policy "Autenticados leen categorías"
  on "public"."categoria"
  as permissive
  for select
  to authenticated
using (true);



  create policy "vinc_admin"
  on "public"."familiar_alumno"
  as permissive
  for all
  to public
using (public.es_admin())
with check (public.es_admin());



  create policy "vinc_ver"
  on "public"."familiar_alumno"
  as permissive
  for select
  to public
using (((familiar_id = auth.uid()) OR (alumno_id = auth.uid())));



  create policy "Admin gestiona imágenes"
  on "public"."imagen_contrasena"
  as permissive
  for all
  to authenticated
using ((public.mi_rol() = 'admin'::public.rol_usuario))
with check ((public.mi_rol() = 'admin'::public.rol_usuario));



  create policy "Autenticados leen imágenes"
  on "public"."imagen_contrasena"
  as permissive
  for select
  to authenticated
using (true);



  create policy "Admin gestiona paneles"
  on "public"."panel_contrasena"
  as permissive
  for all
  to authenticated
using ((public.mi_rol() = 'admin'::public.rol_usuario))
with check ((public.mi_rol() = 'admin'::public.rol_usuario));



  create policy "Ver panel del alumno"
  on "public"."panel_contrasena"
  as permissive
  for select
  to authenticated
using (public.puede_ver_alumno(alumno_id));



  create policy "Actualizar realizaciones"
  on "public"."realizacion"
  as permissive
  for update
  to authenticated
using (public.puede_ver_alumno(public.alumno_de_asignacion(asignacion_id)))
with check (public.puede_ver_alumno(public.alumno_de_asignacion(asignacion_id)));



  create policy "Crear realizaciones"
  on "public"."realizacion"
  as permissive
  for insert
  to authenticated
with check (public.puede_ver_alumno(public.alumno_de_asignacion(asignacion_id)));



  create policy "Ver realizaciones"
  on "public"."realizacion"
  as permissive
  for select
  to authenticated
using (public.puede_ver_alumno(public.alumno_de_asignacion(asignacion_id)));



  create policy "perfil_admin"
  on "public"."usuario"
  as permissive
  for all
  to public
using (public.es_admin())
with check (public.es_admin());



  create policy "perfil_ver"
  on "public"."usuario"
  as permissive
  for select
  to public
using (((id = auth.uid()) OR public.es_responsable_de(id)));



  create policy "asig_estado"
  on "public"."asignacion"
  as permissive
  for update
  to public
using ((alumno_id = auth.uid()))
with check ((alumno_id = auth.uid()));



  create policy "asig_resp"
  on "public"."asignacion"
  as permissive
  for all
  to public
using (public.es_responsable_de(alumno_id))
with check (public.es_responsable_de(alumno_id));



  create policy "asig_ver"
  on "public"."asignacion"
  as permissive
  for select
  to public
using ((alumno_id = auth.uid()));



  create policy "etapa_autor"
  on "public"."etapa"
  as permissive
  for all
  to public
using ((EXISTS ( SELECT 1
   FROM public.tarea t
  WHERE ((t.id = etapa.tarea_id) AND (t.creador_id = auth.uid())))))
with check ((EXISTS ( SELECT 1
   FROM public.tarea t
  WHERE ((t.id = etapa.tarea_id) AND (t.creador_id = auth.uid())))));



  create policy "pref_propio"
  on "public"."preferencias"
  as permissive
  for select
  to public
using ((alumno_id = auth.uid()));



  create policy "pref_resp"
  on "public"."preferencias"
  as permissive
  for all
  to public
using (public.es_responsable_de(alumno_id))
with check (public.es_responsable_de(alumno_id));



  create policy "tarea_borrar"
  on "public"."tarea"
  as permissive
  for delete
  to public
using ((creador_id = auth.uid()));



  create policy "tarea_crear"
  on "public"."tarea"
  as permissive
  for insert
  to public
with check ((creador_id = auth.uid()));



  create policy "tarea_editar"
  on "public"."tarea"
  as permissive
  for update
  to public
using ((creador_id = auth.uid()));



  create policy "tarea_ver"
  on "public"."tarea"
  as permissive
  for select
  to public
using ((en_banco OR (creador_id = auth.uid()) OR (EXISTS ( SELECT 1
   FROM public.asignacion a
  WHERE ((a.tarea_id = tarea.id) AND ((a.alumno_id = auth.uid()) OR public.es_responsable_de(a.alumno_id)))))));


CREATE TRIGGER vinculo_valido BEFORE INSERT OR UPDATE ON public.familiar_alumno FOR EACH ROW EXECUTE FUNCTION public.comprobar_vinculo();

CREATE TRIGGER tarea_actualizar_modificada_en BEFORE UPDATE ON public.tarea FOR EACH ROW EXECUTE FUNCTION public.actualizar_modificada_en();




-- Movido al final: los tipos antiguos se borran cuando ya no los usa ninguna columna.
drop type "public"."estado_tarea__old_version_to_be_dropped";
drop type "public"."rol_usuario__old_version_to_be_dropped";
