/*
 * Alta de usuarios, solo la puede usar el admin.
 * Para crear usuarios en Auth hace falta la service key y esa no puede ir en la app.
 * El trigger crear_perfil mete los datos en public.usuario (y las preferencias si es alumno).
 *
 * Común a todos: { rol, nombre, apellidos, foto_url? }
 * Admin:    + { email, password }
 * Tutor:    + { email, password, aulas?: number[] }        aulas que pasa a llevar
 * Familiar: + { email, password, alumnos: string[], parentesco }
 * Alumno:   + { aula_id } y una de estas dos contraseñas:
 *             - de texto:    { password }
 *             - de imágenes: { panel, secuencia_posiciones }
 *               panel: 4, 6 o 9 imágenes en orden. Cada una es el id de una imagen común
 *                      o { nombre, imagen_url } si es una imagen propia nueva (se guarda para ese alumno).
 *               secuencia_posiciones: de 3 a 4 posiciones del panel (de 1 al tamaño del panel) en el orden de la contraseña.
 *             (Se sigue aceptando el formato antiguo: panel con 9 ids y secuencia con 3 o 4 ids.)
 *
 * Si algo falla después de crear la cuenta, se borra la cuenta para no dejar un usuario a medias.
 */
import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const responder = (cuerpo: unknown, estado = 200) =>
  new Response(JSON.stringify(cuerpo), { status: estado, headers: { ...cors, "Content-Type": "application/json" } });

const ROLES = ["admin", "tutor", "familiar", "alumno"];
const CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type ImagenNueva = { nombre: string; imagen_url: string };
type HuecoPanel = number | ImagenNueva;

const esEntero = (v: unknown): v is number => Number.isInteger(v) && (v as number) > 0;
const esImagenNueva = (v: unknown): v is ImagenNueva =>
  typeof v === "object" &&
  v !== null &&
  typeof (v as ImagenNueva).nombre === "string" &&
  (v as ImagenNueva).nombre.trim().length > 0 &&
  (v as ImagenNueva).nombre.trim().length <= 40 &&
  typeof (v as ImagenNueva).imagen_url === "string" &&
  (v as ImagenNueva).imagen_url.startsWith("https://");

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
  const fotoUrl = typeof d.foto_url === "string" && d.foto_url.startsWith("https://") ? d.foto_url : null;
  if (!ROLES.includes(rol)) return responder({ error: "Rol no válido" }, 400);
  if (!nombre) return responder({ error: "El nombre es obligatorio" }, 400);
  if (!apellidos) return responder({ error: "Los apellidos son obligatorios" }, 400);

  const esAlumno = rol === "alumno";
  const password = typeof d.password === "string" ? d.password : undefined;

  // ---- Comprobaciones antes de crear nada ----
  let aulaId: number | null = null;
  let aulasTutor: number[] = [];
  let alumnosFamiliar: string[] = [];
  let parentesco = "";
  let panel: HuecoPanel[] | null = null;
  let posiciones: number[] | null = null;

  if (!esAlumno) {
    if (typeof d.email !== "string" || !CORREO.test(d.email.trim())) {
      return responder({ error: "El correo no es válido. Ejemplo: nombre@colegio.es" }, 400);
    }
    if (!password || password.length < 8) return responder({ error: "La contraseña debe tener al menos 8 caracteres" }, 400);
  }

  if (rol === "tutor" && d.aulas !== undefined) {
    if (!Array.isArray(d.aulas) || !d.aulas.every(esEntero)) return responder({ error: "Aulas no válidas" }, 400);
    aulasTutor = [...new Set(d.aulas as number[])];
    if (aulasTutor.length) {
      const { count } = await admin.from("aula").select("id", { count: "exact", head: true }).in("id", aulasTutor);
      if (count !== aulasTutor.length) return responder({ error: "Alguna de las aulas ya no existe" }, 400);
    }
  }

  if (rol === "familiar") {
    if (!Array.isArray(d.alumnos) || !d.alumnos.length || !d.alumnos.every((a) => typeof a === "string")) {
      return responder({ error: "Elige al menos un alumno del que sea familiar" }, 400);
    }
    alumnosFamiliar = [...new Set(d.alumnos as string[])];
    parentesco = String(d.parentesco ?? "").trim();
    if (!parentesco || parentesco.length > 30) return responder({ error: "Elige el parentesco" }, 400);
    const { count } = await admin
      .from("usuario")
      .select("id", { count: "exact", head: true })
      .in("id", alumnosFamiliar)
      .eq("rol", "alumno");
    if (count !== alumnosFamiliar.length) return responder({ error: "Alguno de los alumnos ya no existe" }, 400);
  }

  if (esAlumno) {
    if (!esEntero(d.aula_id)) return responder({ error: "El alumno necesita un aula" }, 400);
    aulaId = d.aula_id;
    const { count } = await admin.from("aula").select("id", { count: "exact", head: true }).eq("id", aulaId);
    if (!count) return responder({ error: "Esa aula ya no existe" }, 400);

    if (Array.isArray(d.panel)) {
      panel = d.panel as HuecoPanel[];
      if (![4, 6, 9].includes(panel.length) || !panel.every((h) => esEntero(h) || esImagenNueva(h))) {
        return responder({ error: "El panel debe tener 4, 6 o 9 imágenes" }, 400);
      }
      const ids = panel.filter(esEntero);
      if (new Set(ids).size !== ids.length) return responder({ error: "El panel no puede repetir imágenes" }, 400);
      if (ids.length) {
        // Solo imágenes comunes: las propias de otro alumno no se pueden usar
        const { count: comunes } = await admin
          .from("imagen_contrasena")
          .select("id", { count: "exact", head: true })
          .in("id", ids)
          .is("alumno_id", null);
        if (comunes !== ids.length) return responder({ error: "Alguna imagen del panel no es válida" }, 400);
      }

      if (Array.isArray(d.secuencia_posiciones)) {
        posiciones = d.secuencia_posiciones as number[];
      } else if (Array.isArray(d.secuencia)) {
        // Formato antiguo: ids de imagen en vez de posiciones
        posiciones = (d.secuencia as number[]).map((id) => panel!.indexOf(id) + 1);
      }
      if (!posiciones || posiciones.length < 3 || posiciones.length > 4) {
        return responder({ error: "La contraseña debe tener 3 o 4 imágenes" }, 400);
      }
      if (!posiciones.every((p) => Number.isInteger(p) && p >= 1 && p <= panel!.length) || new Set(posiciones).size !== posiciones.length) {
        return responder({ error: "Las imágenes de la contraseña tienen que estar en el panel y no repetirse" }, 400);
      }
    } else if (!password || password.length < 8) {
      return responder({ error: "Elige una contraseña de imágenes o una de texto de al menos 8 caracteres" }, 400);
    }
  }

  // ---- Crear la cuenta ----
  // Los alumnos no tienen correo, así que les ponemos uno interno que nunca ven
  const email = esAlumno ? `alumno-${crypto.randomUUID()}@alumnos.agenda-ptval.local` : String(d.email).trim().toLowerCase();
  const { data: creado, error } = await admin.auth.admin.createUser({
    email,
    password: password ?? crypto.randomUUID() + crypto.randomUUID(),
    email_confirm: true,
    user_metadata: { rol, nombre, apellidos, foto_url: fotoUrl, aula_id: aulaId },
  });
  if (error || !creado.user) {
    const msg = error?.message?.includes("already") ? "Ya existe un usuario con ese correo" : "No se pudo crear el usuario";
    return responder({ error: msg }, 400);
  }
  const id = creado.user.id;

  // Si algo falla a partir de aquí se borra la cuenta (y en cascada lo que cuelga de ella)
  async function deshacer(mensaje: string, detalle?: string) {
    console.error("crear-usuario", id, detalle ?? mensaje);
    await admin.auth.admin.deleteUser(id);
    return responder({ error: mensaje }, 400);
  }

  if (rol === "tutor" && aulasTutor.length) {
    const { error: errAulas } = await admin.from("aula").update({ tutor_id: id }).in("id", aulasTutor);
    if (errAulas) return deshacer("No se pudieron asignar las aulas", errAulas.message);
  }

  if (rol === "familiar") {
    const filas = alumnosFamiliar.map((alumno_id) => ({ familiar_id: id, alumno_id, parentesco }));
    const { error: errVinculos } = await admin.from("familiar_alumno").insert(filas);
    if (errVinculos) return deshacer("No se pudieron vincular los alumnos", errVinculos.message);
  }

  if (esAlumno && panel && posiciones) {
    // Las imágenes propias nuevas se guardan para este alumno y se cambian por su id
    const idsPanel: number[] = [];
    for (const hueco of panel) {
      if (esEntero(hueco)) {
        idsPanel.push(hueco);
        continue;
      }
      const { data: imagen, error: errImagen } = await admin
        .from("imagen_contrasena")
        .insert({ nombre: hueco.nombre.trim(), imagen_url: hueco.imagen_url, alumno_id: id })
        .select("id")
        .single();
      if (errImagen || !imagen) return deshacer("No se pudieron guardar las imágenes del panel", errImagen?.message);
      idsPanel.push(imagen.id);
    }

    const filas = idsPanel.map((imagen_id, i) => ({ alumno_id: id, imagen_id, posicion: i + 1 }));
    const { error: errPanel } = await admin.from("panel_contrasena").insert(filas);
    if (errPanel) return deshacer("No se pudo guardar el panel de imágenes", errPanel.message);

    const secuencia = posiciones.map((p) => idsPanel[p - 1]);
    const { error: errPass } = await admin.rpc("establecer_contrasena_imagenes", { p_alumno: id, p_secuencia: secuencia });
    if (errPass) return deshacer("No se pudo guardar la contraseña de imágenes", errPass.message);
  }

  return responder({ id });
});
