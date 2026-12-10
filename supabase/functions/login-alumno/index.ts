/*
 * Login del alumno con imagenes o con texto.
 * Recibe { alumno_id, secuencia } o { alumno_id, texto } y si esta bien devuelve { token_hash },
 * que la app usa con verifyOtp para tener la sesion.
 * Se comprueba aqui y no en la app para poder contar los fallos: con MAX_FALLOS seguidos
 * se bloquea BLOQUEO_MIN minutos. Los intentos se guardan en intento_login.
 * Si la contraseña de imágenes está mal, devuelve también { aciertos: [true, false, ...] }: qué
 * posiciones estaban bien, para que la app las pinte en verde y rojo.
 */
import { createClient } from "npm:@supabase/supabase-js@2";

const MAX_FALLOS = 5;
const BLOQUEO_MIN = 10;

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const responder = (cuerpo: unknown, estado = 200) =>
  new Response(JSON.stringify(cuerpo), { status: estado, headers: { ...cors, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return responder({ error: "Método no permitido" }, 405);

  let datos: { alumno_id?: string; secuencia?: number[]; texto?: string };
  try {
    datos = await req.json();
  } catch {
    return responder({ error: "Petición no válida" }, 400);
  }
  const { alumno_id, secuencia, texto } = datos;
  if (!alumno_id || (!Array.isArray(secuencia) && typeof texto !== "string")) {
    return responder({ error: "Faltan datos" }, 400);
  }

  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
    auth: { persistSession: false },
  });

  const { data: alumno } = await admin.from("usuario").select("id, rol").eq("id", alumno_id).maybeSingle();
  if (!alumno || alumno.rol !== "alumno") return responder({ error: "Alumno no encontrado" }, 404);

  // Miramos si lleva demasiados fallos seguidos
  const desde = new Date(Date.now() - BLOQUEO_MIN * 60_000).toISOString();
  const { data: recientes } = await admin
    .from("intento_login")
    .select("correcto")
    .eq("alumno_id", alumno_id)
    .gte("fecha", desde)
    .order("fecha", { ascending: false })
    .limit(MAX_FALLOS);
  const fallosSeguidos = (recientes ?? []).findIndex((i) => i.correcto);
  const bloqueado = (recientes?.length ?? 0) >= MAX_FALLOS && (fallosSeguidos === -1 || fallosSeguidos >= MAX_FALLOS);
  if (bloqueado) return responder({ error: "bloqueado" }, 429);

  const { data: authUser, error: errUser } = await admin.auth.admin.getUserById(alumno_id);
  if (errUser || !authUser.user?.email) return responder({ error: "Alumno sin cuenta" }, 404);
  const email = authUser.user.email;

  let correcto = false;
  if (Array.isArray(secuencia)) {
    const { data, error } = await admin.rpc("comprobar_contrasena_imagenes", {
      p_alumno: alumno_id,
      p_secuencia: secuencia,
    });
    if (error) return responder({ error: "No se pudo comprobar" }, 500);
    correcto = data === true;
  } else {
    // Si es de texto se comprueba con signInWithPassword sin guardar la sesion
    const anon = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
      auth: { persistSession: false },
    });
    const { error } = await anon.auth.signInWithPassword({ email, password: texto! });
    correcto = !error;
  }

  await admin.from("intento_login").insert({ alumno_id, correcto });

  // Secuencia guardada (las contraseñas antiguas no la tienen hasta que el alumno entra bien)
  let guardada: number[] | null = null;
  if (Array.isArray(secuencia)) {
    const { data } = await admin.from("contrasena_alumno").select("secuencia").eq("alumno_id", alumno_id).maybeSingle();
    guardada = (data?.secuencia as number[] | null) ?? null;
  }

  if (!correcto) {
    // Qué posiciones estaban bien. Solo si se sabe la secuencia; si no, la app lo pinta todo en rojo
    const aciertos =
      guardada && Array.isArray(secuencia) ? secuencia.map((id, i) => Number(guardada![i]) === Number(id)) : undefined;
    return responder({ error: "incorrecta", aciertos }, 401);
  }

  // Si ha entrado bien y no estaba guardada, se guarda ahora para las ayudas de la próxima vez
  if (Array.isArray(secuencia) && !guardada) {
    await admin.from("contrasena_alumno").update({ secuencia }).eq("alumno_id", alumno_id);
  }

  // Esta bien, generamos un magic link y le devolvemos el token a la app
  const { data: enlace, error: errEnlace } = await admin.auth.admin.generateLink({ type: "magiclink", email });
  if (errEnlace || !enlace.properties?.hashed_token) return responder({ error: "No se pudo iniciar sesión" }, 500);

  return responder({ token_hash: enlace.properties.hashed_token });
});
