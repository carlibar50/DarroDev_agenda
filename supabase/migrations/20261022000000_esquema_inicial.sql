-- Agenda accesible PTVAL · Darro Dev · Iteración 1
-- Esquema inicial: usuarios y roles, vínculos tutor/familiar-alumno, tareas, etapas y asignaciones.
-- Sin tabla de aulas: el equipo decidió que la relación tutor-alumno ya agrupa a los alumnos.

-- ---------------------------------------------------------------- tipos
create type rol_usuario   as enum ('admin', 'tutor', 'familiar', 'estudiante');
create type tipo_vinculo  as enum ('docente', 'familiar');
create type tipo_tarea    as enum ('escolar', 'personal');
create type estado_tarea  as enum ('pendiente', 'iniciada', 'hecha');
create type vista_agenda  as enum ('diaria', 'semanal', 'mensual');
create type modo_tiempo   as enum ('reloj', 'franjas', 'cuenta_atras', 'avisos');

-- ---------------------------------------------------------------- perfiles (HU45, HU46, HU49, HU51)
create table perfil (
  id          uuid primary key references auth.users (id) on delete cascade,
  nombre      text not null check (length(trim(nombre)) > 0),
  apellidos   text not null check (length(trim(apellidos)) > 0),
  email       text unique check (email is null or email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  dni         text unique check (dni is null or dni ~* '^[0-9XYZ][0-9]{7}[A-Z]$'),
  rol         rol_usuario not null,
  foto_url    text,
  creado_en   timestamptz not null default now(),
  -- los adultos entran con email; el alumno entra eligiendo su foto
  constraint adulto_con_email check (rol = 'estudiante' or email is not null)
);

-- preferencias de accesibilidad del alumno (HU48, OBJ7)
create table preferencias (
  estudiante_id      uuid primary key references perfil (id) on delete cascade,
  usar_pictogramas   boolean not null default true,
  tema_color         text not null default 'alto_contraste',
  tamano_letra       smallint not null default 18 check (tamano_letra between 12 and 48),
  vista              vista_agenda not null default 'diaria',
  modo_tiempo        modo_tiempo not null default 'reloj',
  tareas_en_pantalla smallint not null default 3 check (tareas_en_pantalla between 1 and 10)
);

-- ---------------------------------------------------------------- vínculos (HU56)
create table vinculo (
  responsable_id uuid not null references perfil (id) on delete cascade,
  estudiante_id  uuid not null references perfil (id) on delete cascade,
  tipo           tipo_vinculo not null,
  primary key (responsable_id, estudiante_id)          -- no se duplica la misma asociación
);
create index on vinculo (estudiante_id);

-- solo se asocia un tutor/familiar existente a un alumno existente, y el tipo cuadra con el rol
create function comprobar_vinculo() returns trigger language plpgsql as $$
declare r rol_usuario; e rol_usuario;
begin
  select rol into r from perfil where id = new.responsable_id;
  select rol into e from perfil where id = new.estudiante_id;
  if e is distinct from 'estudiante' then
    raise exception 'El perfil % no es un estudiante', new.estudiante_id;
  end if;
  if not ((r = 'tutor' and new.tipo = 'docente') or (r = 'familiar' and new.tipo = 'familiar')) then
    raise exception 'El rol % no puede tener un vínculo de tipo %', r, new.tipo;
  end if;
  return new;
end $$;
create trigger vinculo_valido before insert or update on vinculo
  for each row execute function comprobar_vinculo();

-- ---------------------------------------------------------------- tareas (HU57, OBJ3, OBJ9)
create table tarea (
  id          bigint generated always as identity primary key,
  nombre      text not null check (length(trim(nombre)) > 0),
  descripcion text,
  imagen_url  text,
  audio_url   text,
  tipo        tipo_tarea not null default 'personal',
  en_banco    boolean not null default false,          -- banco de tareas reutilizables
  creada_por  uuid references perfil (id) on delete set null,
  creada_en   timestamptz not null default now()
);

create table etapa (
  id         bigint generated always as identity primary key,
  tarea_id   bigint not null references tarea (id) on delete cascade,
  orden      smallint not null check (orden > 0),
  texto      text not null,
  imagen_url text,
  unique (tarea_id, orden)
);

create table asignacion (
  id            bigint generated always as identity primary key,
  tarea_id      bigint not null references tarea (id) on delete cascade,
  estudiante_id uuid not null references perfil (id) on delete cascade,
  fecha         date not null,
  hora_inicio   time not null,
  hora_fin      time not null,
  estado        estado_tarea not null default 'pendiente',
  asignada_por  uuid references perfil (id) on delete set null,
  constraint horas_validas check (hora_fin > hora_inicio)
);
create index on asignacion (estudiante_id, fecha, hora_inicio);

create function comprobar_asignacion() returns trigger language plpgsql as $$
begin
  if (select rol from perfil where id = new.estudiante_id) is distinct from 'estudiante' then
    raise exception 'Solo se pueden asignar tareas a estudiantes';
  end if;
  return new;
end $$;
create trigger asignacion_a_estudiante before insert or update on asignacion
  for each row execute function comprobar_asignacion();

-- ---------------------------------------------------------------- alta automática del perfil
-- El administrador crea la cuenta en Supabase Auth con user_metadata {nombre, apellidos, rol, dni, foto_url}
create function crear_perfil() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into perfil (id, nombre, apellidos, email, dni, rol, foto_url)
  values (
    new.id,
    new.raw_user_meta_data ->> 'nombre',
    new.raw_user_meta_data ->> 'apellidos',
    case when new.raw_user_meta_data ->> 'rol' = 'estudiante' then null else new.email end,
    new.raw_user_meta_data ->> 'dni',
    (new.raw_user_meta_data ->> 'rol')::rol_usuario,
    new.raw_user_meta_data ->> 'foto_url'
  );
  if new.raw_user_meta_data ->> 'rol' = 'estudiante' then
    insert into preferencias (estudiante_id) values (new.id);
  end if;
  return new;
end $$;
create trigger al_crear_usuario after insert on auth.users
  for each row execute function crear_perfil();
