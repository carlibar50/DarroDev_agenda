/*
 * Alta de usuarios, solo la puede usar el admin.
 * Para crear usuarios en Auth hace falta la service key y esa no puede ir en la app.
 * El trigger crear_perfil ya mete los datos en public.usuario.
 *
 * Adulto: { rol, nombre, apellidos, email, password }
 * Alumno: { rol: "alumno", nombre, apellidos, aula_id, panel (9 ids), secuencia (3 o 4 ids) }
 *         o con password si entra con texto
 */
import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const responder = (cuerpo: unknown, estado = 200) =>
  new Response(JSON.stringify(cuerpo), { status: estado, headers: { ...cors, "Content-Type": "application/json" } });

const ROLES = ["admin", "tutor", "familiar", "alumno"];

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return responder({ error: "Método no permitido" }, 405);

  const url = Deno.env.get("SUPABASE_URL")!;
  const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });

  // Comprobamos que el que llama es admin
  const jwt = (req.headers.get("Authorization") ?? "").replace("Bearer ", "");
  const { data: quien } = await admin.auth.getUser(jwt);
  if (!quien.user) return responder({ error: "Sesión no válida" }, 401);
  const { data: perfil } = await admin.from("usuario").select("rol").eq("id", quien.user.id).maybeSingle();
  if (perfil?.rol !== "admin") return responder({ error: "Solo el administrador puede crear usuarios" }, 403);

  let d: Record<string, unknown>;
  try {
    d = await req.json();
  } catch {
    return responder({ error: "Petición no válida" }, 400);
  }

  const rol = String(d.rol ?? "");
  const nombre = String(d.nombre ?? "").trim();
  const apellidos = String(d.apellidos ?? "").trim();
  if (!ROLES.includes(rol)) return responder({ error: "Rol no válido" }, 400);
  if (!nombre) return responder({ error: "El nombre es obligatorio" }, 400);

  const esAlumno = rol === "alumno";
  const password = typeof d.password === "string" ? d.password : undefined;
  const panel = Array.isArray(d.panel) ? (d.panel as number[]) : undefined;
  const secuencia = Array.isArray(d.secuencia) ? (d.secuencia as number[]) : undefined;

  if (!esAlumno) {
    if (typeof d.email !== "string" || !d.email.includes("@")) return responder({ error: "Correo no válido" }, 400);
    if (!password || password.length < 8) return responder({ error: "La contraseña debe tener al menos 8 caracteres" }, 400);
  } else {
    if (!d.aula_id) return responder({ error: "El alumno necesita un aula" }, 400);
    if (secuencia) {
      if (!panel || panel.length !== 9 || new Set(panel).size !== 9) {
        return responder({ error: "El panel debe tener 9 imágenes distintas" }, 400);
      }
      if (secuencia.length < 3 || secuencia.length > 4) {
        return responder({ error: "La contraseña debe tener 3 o 4 imágenes" }, 400);
      }
      if (secuencia.some((s) => !panel.includes(s))) {
        return responder({ error: "Las imágenes de la contraseña tienen que estar en el panel" }, 400);
      }
    } else if (!password || password.length < 8) {
      return responder({ error: "Elige una contraseña de imágenes o una de texto de al menos 8 caracteres" }, 400);
    }
  }

  // Los alumnos no tienen correo asi que les ponemos uno interno
  const email = esAlumno ? `alumno-${crypto.randomUUID()}@alumnos.agenda-ptval.local` : String(d.email).trim().toLowerCase();
  const { data: creado, error } = await admin.auth.admin.createUser({
    email,
    password: password ?? crypto.randomUUID() + crypto.randomUUID(),
    email_confirm: true,
    user_metadata: {
      rol,
      nombre,
      apellidos,
      foto_url: d.foto_url ?? null,
      aula_id: esAlumno ? d.aula_id : null,
    },
  });
  if (error || !creado.user) {
    const msg = error?.message?.includes("already") ? "Ya existe un usuario con ese correo" : "No se pudo crear el usuario";
    return responder({ error: msg }, 400);
  }
  const id = creado.user.id;

  if (esAlumno && secuencia && panel) {
    const filas = panel.map((imagen_id, i) => ({ alumno_id: id, imagen_id, posicion: i + 1 }));
    const { error: errPanel } = await admin.from("panel_contrasena").insert(filas);
    const { error: errPass } = errPanel
      ? { error: errPanel }
      : await admin.rpc("establecer_contrasena_imagenes", { p_alumno: id, p_secuencia: secuencia });
    if (errPanel || errPass) {
      await admin.auth.admin.deleteUser(id); // si falla borramos el usuario para no dejarlo a medias
      return responder({ error: "No se pudo guardar la contraseña de imágenes" }, 400);
    }
  }

  return responder({ id });
});
