/*
 * Eliminar un usuario. Solo lo puede hacer el admin.
 * Borrar la cuenta de Auth necesita la service key, por eso se hace aquí y no en la app.
 * Al borrar la cuenta se borra en cascada su fila de usuario y lo que cuelga de ella
 * (vínculos con familiares, panel y contraseña de imágenes, preferencias, asignaciones del alumno...).
 *
 * Recibe { id }.
 */
import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const responder = (cuerpo: unknown, estado = 200) =>
  new Response(JSON.stringify(cuerpo), { status: estado, headers: { ...cors, "Content-Type": "application/json" } });

// "Aula Sol", "Aula Sol y Aula Luna", "Aula Sol, Aula Luna y Aula Mar"
const unir = (n: string[]) => (n.length <= 1 ? n.join("") : `${n.slice(0, -1).join(", ")} y ${n[n.length - 1]}`);

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return responder({ error: "Método no permitido" }, 405);

  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
    auth: { persistSession: false },
  });

  // Comprobamos que el que llama es admin
  const jwt = (req.headers.get("Authorization") ?? "").replace("Bearer ", "");
  const { data: quien } = await admin.auth.getUser(jwt);
  if (!quien.user) return responder({ error: "Sesión no válida" }, 401);
  const { data: perfil } = await admin.from("usuario").select("rol").eq("id", quien.user.id).maybeSingle();
  if (perfil?.rol !== "admin") return responder({ error: "Solo el administrador puede eliminar usuarios" }, 403);

  let id: unknown;
  try {
    ({ id } = await req.json());
  } catch {
    return responder({ error: "Petición no válida" }, 400);
  }
  if (typeof id !== "string" || !id) return responder({ error: "Falta el usuario" }, 400);
  if (id === quien.user.id) return responder({ error: "No puedes eliminar tu propia cuenta" }, 400);

  const { data: usuario } = await admin.from("usuario").select("nombre, apellidos, rol").eq("id", id).maybeSingle();
  if (!usuario) return responder({ error: "Ese usuario ya no existe" }, 404);
  // Así nunca se queda el centro sin administrador por un error
  if (usuario.rol === "admin") return responder({ error: "No se puede eliminar a un administrador desde la aplicación" }, 400);

  // Un aula no puede quedarse sin tutor (aula.tutor_id es obligatorio)
  if (usuario.rol === "tutor") {
    const { data: aulas } = await admin.from("aula").select("nombre").eq("tutor_id", id).order("nombre");
    if (aulas?.length) {
      const nombres = aulas.map((a) => a.nombre);
      return responder(
        {
          error: `${usuario.nombre} ${usuario.apellidos} es responsable de ${unir(nombres)}. Asigna otro tutor a ${
            nombres.length === 1 ? "esa aula" : "esas aulas"
          } antes de eliminar su cuenta.`,
        },
        409
      );
    }
  }

  const { error } = await admin.auth.admin.deleteUser(id);
  if (error) {
    console.error("eliminar-usuario", id, error.message);
    return responder({ error: `No se ha podido eliminar a ${usuario.nombre} ${usuario.apellidos}.` }, 500);
  }
  return responder({ ok: true });
});
