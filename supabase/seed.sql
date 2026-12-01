-- Datos de prueba SOLO para el entorno local (supabase start / db reset).
-- No cargar en el proyecto remoto: las contraseñas son públicas.
--
--   Adultos (correo / contraseña darrodev-test):
--     felipe.admin@purisima.test     admin
--     alejandro.tutor@purisima.test  tutor del Aula Arcoíris
--     maria.familia@purisima.test    familiar de Andrea
--   Alumnos (Aula Arcoíris, contraseña de imágenes, ids de imagen_contrasena):
--     Andrea  -> perro, sol, coche        (1, 3, 5)
--     Emilio  -> gato, casa, flor, pelota (2, 4, 8, 6)

do $$
declare
  u record;
begin
  for u in select * from (values
    ('a0000000-0000-0000-0000-000000000001'::uuid, 'felipe.admin@purisima.test', 'darrodev-test',
     '{"nombre":"Felipe","apellidos":"Administrador","rol":"admin"}'::jsonb),
    ('a0000000-0000-0000-0000-000000000002'::uuid, 'alejandro.tutor@purisima.test', 'darrodev-test',
     '{"nombre":"Alejandro","apellidos":"Tutor","rol":"tutor"}'::jsonb),
    ('a0000000-0000-0000-0000-000000000003'::uuid, 'maria.familia@purisima.test', 'darrodev-test',
     '{"nombre":"María","apellidos":"Familia","rol":"familiar"}'::jsonb)
  ) as t(uid, correo, clave, meta)
  loop
    insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
                            raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
                            confirmation_token, email_change, email_change_token_new, recovery_token)
    values ('00000000-0000-0000-0000-000000000000', u.uid, 'authenticated', 'authenticated', u.correo,
            extensions.crypt(u.clave, extensions.gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}', u.meta,
            now(), now(), '', '', '', '');
    insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
    values (gen_random_uuid(), u.uid, u.uid::text, jsonb_build_object('sub', u.uid::text, 'email', u.correo), 'email', now(), now(), now());
  end loop;

  insert into public.aula (id, nombre, curso, tutor_id) overriding system value
  values (1, 'Aula Arcoíris', 'PTVAL 1', 'a0000000-0000-0000-0000-000000000002');

  for u in select * from (values
    ('b0000000-0000-0000-0000-000000000001'::uuid,
     '{"nombre":"Andrea","apellidos":"Alumna","rol":"alumno","aula_id":1,"foto_url":"https://static.arasaac.org/pictograms/2484/2484_300.png"}'::jsonb),
    ('b0000000-0000-0000-0000-000000000002'::uuid,
     '{"nombre":"Emilio","apellidos":"Alumno","rol":"alumno","aula_id":1,"foto_url":"https://static.arasaac.org/pictograms/2485/2485_300.png"}'::jsonb)
  ) as t(uid, meta)
  loop
    insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
                            raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
                            confirmation_token, email_change, email_change_token_new, recovery_token)
    values ('00000000-0000-0000-0000-000000000000', u.uid, 'authenticated', 'authenticated',
            'alumno-' || u.uid || '@alumnos.agenda-ptval.local',
            extensions.crypt(gen_random_uuid()::text, extensions.gen_salt('bf')), now(),
            '{"provider":"email","providers":["email"]}', u.meta, now(), now(), '', '', '', '');
    insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
    values (gen_random_uuid(), u.uid, u.uid::text,
            jsonb_build_object('sub', u.uid::text, 'email', 'alumno-' || u.uid || '@alumnos.agenda-ptval.local'),
            'email', now(), now(), now());
  end loop;
end $$;


insert into public.familiar_alumno (familiar_id, alumno_id, parentesco)
values ('a0000000-0000-0000-0000-000000000003', 'b0000000-0000-0000-0000-000000000001', 'madre');

-- Imágenes comunes para las contraseñas (pictogramas de ARASAAC, CC BY-NC-SA).
insert into public.imagen_contrasena (id, nombre, imagen_url) overriding system value values
  (1, 'perro',    'https://static.arasaac.org/pictograms/2517/2517_300.png'),
  (2, 'gato',     'https://static.arasaac.org/pictograms/2406/2406_300.png'),
  (3, 'sol',      'https://static.arasaac.org/pictograms/2798/2798_300.png'),
  (4, 'casa',     'https://static.arasaac.org/pictograms/2317/2317_300.png'),
  (5, 'coche',    'https://static.arasaac.org/pictograms/2339/2339_300.png'),
  (6, 'pelota',   'https://static.arasaac.org/pictograms/3241/3241_300.png'),
  (7, 'manzana',  'https://static.arasaac.org/pictograms/2462/2462_300.png'),
  (8, 'flor',     'https://static.arasaac.org/pictograms/3102/3102_300.png'),
  (9, 'estrella', 'https://static.arasaac.org/pictograms/2752/2752_300.png')
-- La migración 20261201100000 ya crea estas 9 imágenes con los mismos ids
on conflict (id) do nothing;
select setval(pg_get_serial_sequence('public.imagen_contrasena', 'id'), 9);
select setval(pg_get_serial_sequence('public.aula', 'id'), 1);

-- Panel de 9 imágenes de cada alumno (el de Emilio en otro orden).
insert into public.panel_contrasena (alumno_id, imagen_id, posicion)
select 'b0000000-0000-0000-0000-000000000001'::uuid, g, g from generate_series(1, 9) g;
insert into public.panel_contrasena (alumno_id, imagen_id, posicion)
select 'b0000000-0000-0000-0000-000000000002'::uuid, 10 - g, g from generate_series(1, 9) g;

insert into public.contrasena_alumno (alumno_id, hash) values
  ('b0000000-0000-0000-0000-000000000001', extensions.crypt('1-3-5', extensions.gen_salt('bf'))),
  ('b0000000-0000-0000-0000-000000000002', extensions.crypt('2-4-8-6', extensions.gen_salt('bf')));
update public.usuario set tipo_contrasena = 'imagenes' where rol = 'alumno';

