# Agenda accesible PTVAL - Darro Dev

App de agenda accesible para el alumnado PTVAL del Colegio Fundación Purísima Concepción (proyecto DGP/MDA 2026-27). Stack: React Native + Supabase.

## Base de datos (`supabase/`)

| Archivo | Contenido |
|---|---|
| `migrations/20261022000000_esquema_inicial.sql` | Esquema inicial: tablas `perfil`, `preferencias`, `vinculo`, `tarea`, `etapa`, `asignacion`, tipos y validaciones (triggers) |
| `migrations/20261022000100_seguridad_rls.sql` | Row Level Security inicial: cada rol ve solo lo suyo |
| `migrations/20261110172255_cambios_panel_fernando.sql` | Renombra `perfil` → `usuario`, `vinculo` → `familiar_alumno` y el rol `estudiante` → `alumno`. Rehace `preferencias` y añade `aula`, `categoria`, `realizacion` y la contraseña de imágenes (`imagen_contrasena`, `panel_contrasena`, `contrasena_alumno`) |
| `migrations/20261110180000_arreglar_funciones.sql` | Actualiza funciones y triggers a los nombres nuevos y comprueba que el tutor de un aula tenga rol tutor |
| `migrations/20261119120000_login_alumno.sql` | Funciones del login del alumno (`aulas_login`, `alumnos_de_aula`, `panel_login`) y tabla `intento_login` |
| `migrations/20261130200000_categorias_tarea.sql` | Categorías `Ocio` y `Educativa`, que la familia elige como "Tipo" al crear una tarea (`tarea.tipo` sigue diciendo si es en casa o en el colegio) |
| `seed.sql` | Datos de prueba **solo para entorno local** (contraseñas conocidas) |

Proyecto remoto: Supabase "DGP MDA" (ya tiene aplicadas las migraciones).

```sh
supabase link --project-ref bujkngsqjytihmazfgck   # una vez
supabase migration new <nombre>                     # cambios nuevos, siempre como migración
supabase db push                                    # aplicar al remoto
```

No cambiar tablas a mano desde el panel: todo cambio va en una migración para que el repo y la base de datos coincidan.

## Edge Functions y acceso

- Sin sesión solo se puede llamar a `aulas_login`, `alumnos_de_aula` y `panel_login`, que nunca devuelven contraseñas.
- La contraseña del alumno la comprueba la Edge Function `login-alumno` con la clave de servicio. Guarda cada intento en `intento_login` y rechaza el login si los 5 últimos intentos de los últimos 10 minutos han fallado (riesgo de la propuesta técnica). Si es correcta devuelve un `token_hash` que la app canjea con `supabase.auth.verifyOtp({ type: "magiclink", token_hash })`, y así el alumno tiene una sesión normal de Supabase sin escribir nada.
- Las cuentas las crea la Edge Function `crear-usuario`, que comprueba que quien llama es admin. Al crear la cuenta, el trigger `crear_perfil` añade su fila en `usuario`. Los alumnos reciben un correo interno que nunca ven.
- Las cuentas las elimina la Edge Function `eliminar-usuario`, también solo para el admin. Al borrar la cuenta de Auth se borra en cascada su fila de `usuario` y lo que depende de ella. No deja eliminar la propia cuenta, a otro admin ni a un tutor que todavía lleve un aula (`aula.tutor_id` es obligatorio).

Subir al proyecto de Supabase:

```bash
supabase db push
supabase functions deploy login-alumno --no-verify-jwt
supabase functions deploy crear-usuario
supabase functions deploy eliminar-usuario
```

`login-alumno` se despliega sin verificar JWT porque el alumno todavía no tiene sesión cuando la llama.

## App (`app/`)

App en React Native con Expo (se puede probar en el móvil con Expo Go o en web).

La interfaz se está diseñando de nuevo desde cero, así que de momento no tiene pantallas: `App.tsx` muestra una vista vacía. Lo que se mantiene es `src/supabase.ts`:

- `supabase`: el cliente, con la sesión guardada en el dispositivo (AsyncStorage en el móvil, localStorage en web).
- Tipos `Rol`, `Perfil`, `Aula`, `AlumnoLogin` e `ImagenPanel`.
- `cargarPerfil()`: devuelve la fila de `usuario` de quien tiene la sesión abierta, o `null`.
- `llamarFuncion(nombre, cuerpo)`: llama a una Edge Function y, si falla, devuelve el mensaje de error que manda la función.

Si se usan pictogramas de ARASAAC hay que mostrar los créditos en la app (licencia CC BY-NC-SA): "Pictogramas: Sergio Palao. Origen: ARASAAC (arasaac.org). Licencia: CC BY-NC-SA. Propiedad: Gobierno de Aragón."

## Probar en local

```bash
supabase start -x vector,logflare   # migraciones + supabase/seed.sql
supabase functions serve            # en otra terminal
cd app && cp .env.example .env      # pon API_URL y ANON_KEY de `supabase status`
npm install && npx expo start --web # o escanea el QR con Expo Go
```

Usuarios de prueba: los de la cabecera de `supabase/seed.sql`.
