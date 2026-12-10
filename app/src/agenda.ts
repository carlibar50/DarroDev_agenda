// Todo lo del alumno: entrar (login con imágenes o texto), su día y sus ajustes.
import { diaSemana, fechaISO } from "./fechas";
import { AlumnoLogin, ImagenPanel, Perfil, cargarPerfil, llamarFuncion, supabase } from "./supabase";
import { Explicacion, Repeticion, tocaEseDia } from "./tareas";

// =============================================================================== Login

export type AulaLogin = { id: number; nombre: string; curso: string; color: string };

// Estas tres funciones se pueden llamar sin sesión y nunca devuelven contraseñas
export async function aulasLogin(): Promise<AulaLogin[]> {
  const { data, error } = await supabase.rpc("aulas_login");
  if (error) throw error;
  return data as AulaLogin[];
}

export async function alumnosDeAula(aulaId: number): Promise<AlumnoLogin[]> {
  const { data, error } = await supabase.rpc("alumnos_de_aula", { p_aula: aulaId });
  if (error) throw error;
  return data as AlumnoLogin[];
}

// Cuántas imágenes tiene su contraseña (3 o 4); null si todavía no se sabe
export async function longitudContrasena(alumnoId: string): Promise<number | null> {
  const { data, error } = await supabase.rpc("longitud_contrasena", { p_alumno: alumnoId });
  if (error) return null; // no es imprescindible: sin ella se enseñan 4 círculos
  return typeof data === "number" ? data : null;
}

export async function panelLogin(alumnoId: string): Promise<ImagenPanel[]> {
  const { data, error } = await supabase.rpc("panel_login", { p_alumno: alumnoId });
  if (error) throw error;
  return data as ImagenPanel[];
}

// aciertos: con la contraseña de imágenes mal, qué posiciones estaban bien (si se sabe)
export type ResultadoLogin =
  | { perfil: Perfil }
  | { fallo: "incorrecta"; aciertos?: boolean[] }
  | { fallo: "bloqueado" | "conexion" };

// La edge function login-alumno comprueba la contraseña (y cuenta los fallos). Si es correcta
// devuelve un token que se canjea por una sesión normal de Supabase.
export async function entrarAlumno(alumnoId: string, contrasena: { secuencia: number[] } | { texto: string }): Promise<ResultadoLogin> {
  const { data, error, detalle } = await llamarFuncion<{ token_hash: string }>("login-alumno", { alumno_id: alumnoId, ...contrasena });
  if (error === "incorrecta") {
    const aciertos = Array.isArray(detalle?.aciertos) ? (detalle.aciertos as boolean[]) : undefined;
    return { fallo: "incorrecta", aciertos };
  }
  if (error === "bloqueado") return { fallo: "bloqueado" };
  if (error || !data?.token_hash) return { fallo: "conexion" };

  const { error: errSesion } = await supabase.auth.verifyOtp({ type: "magiclink", token_hash: data.token_hash });
  if (errSesion) return { fallo: "conexion" };
  const perfil = await cargarPerfil();
  if (!perfil) return { fallo: "conexion" };
  return { perfil };
}

// =============================================================================== Ajustes

export type Tema = "claro" | "oscuro" | "alto_contraste" | "suave";
export type TamanoTexto = "normal" | "grande" | "muy_grande";

export type Ajustes = {
  tema: Tema;
  tamano_texto: TamanoTexto;
  imagenes: "pictogramas" | "fotos";
  avisos_activos: boolean;
  minutos_aviso: number; // avisa estos minutos antes de cada tarea
  lectura_automatica: boolean; // lee la tarea al abrirla
  num_tareas_visibles: number; // cuántas tarjetas caben a la vez en la línea del tiempo
};

export const AJUSTES_INICIALES: Ajustes = {
  tema: "claro",
  tamano_texto: "normal",
  imagenes: "pictogramas",
  avisos_activos: true,
  minutos_aviso: 5,
  lectura_automatica: false,
  num_tareas_visibles: 5,
};

const COLUMNAS_AJUSTES = "tema, tamano_texto, imagenes, avisos_activos, minutos_aviso, lectura_automatica, num_tareas_visibles";

export async function cargarAjustes(alumnoId: string): Promise<Ajustes> {
  const { data, error } = await supabase.from("preferencias").select(COLUMNAS_AJUSTES).eq("alumno_id", alumnoId).maybeSingle();
  if (error) throw error;
  return { ...AJUSTES_INICIALES, ...(data as Partial<Ajustes> | null) };
}

// Solo se guarda lo que se cambia en la pantalla de ajustes
export async function guardarAjustes(alumnoId: string, a: Pick<Ajustes, "tema" | "tamano_texto" | "imagenes" | "avisos_activos">) {
  const { error } = await supabase.from("preferencias").upsert({ alumno_id: alumnoId, ...a }, { onConflict: "alumno_id" });
  if (error) throw error;
}

// =============================================================================== Mi día

export type Estado = "pendiente" | "en_curso" | "hecha";
export type PasoAlumno = { texto: string; imagen_url: string | null };

export type TareaAlumno = {
  asignacionId: number;
  nombre: string;
  descripcion: string | null;
  imagen: string | null; // la que toca según sus ajustes (pictograma o foto real)
  categoria: string | null;
  explicacion: Explicacion;
  horaInicio: string; // "09:30"
  horaFin: string;
  pasos: PasoAlumno[];
  estado: Estado;
  pasoActual: number; // 1 = el primero
};

type Fila = Repeticion & {
  id: number;
  hora_inicio: string;
  hora_fin: string;
  tarea: {
    nombre: string;
    descripcion: string | null;
    imagen_url: string | null;
    foto_url: string | null;
    explicacion: Explicacion;
    categoria: { nombre: string } | null;
    etapa: { orden: number; texto: string; imagen_url: string | null }[];
  };
  realizacion: { estado: string; etapa_actual: number }[];
};

// Las tareas del alumno para un día, ordenadas por hora, con lo que ya ha hecho ese día
export async function cargarDia(alumnoId: string, fecha: Date, imagenes: Ajustes["imagenes"]): Promise<TareaAlumno[]> {
  const dia = fechaISO(fecha);
  const { data, error } = await supabase
    .from("asignacion")
    .select(
      "id, hora_inicio, hora_fin, dias_semana, fecha_inicio, fecha_fin, " +
        "tarea!inner(nombre, descripcion, imagen_url, foto_url, explicacion, categoria(nombre), etapa(orden, texto, imagen_url)), " +
        "realizacion(estado, etapa_actual)"
    )
    .eq("alumno_id", alumnoId)
    .is("tarea.eliminada_en", null)
    .lte("fecha_inicio", dia)
    .eq("realizacion.fecha", dia)
    .order("hora_inicio");
  if (error) throw error;

  return (data as unknown as Fila[])
    .filter((a) => tocaEseDia(a, dia, diaSemana(fecha)))
    .map((a) => {
      const r = a.realizacion[0];
      const estado: Estado = !r
        ? "pendiente"
        : ["completada", "hecha"].includes(r.estado)
          ? "hecha"
          : ["en_curso", "iniciada"].includes(r.estado)
            ? "en_curso"
            : "pendiente";
      return {
        asignacionId: a.id,
        nombre: a.tarea.nombre,
        descripcion: a.tarea.descripcion,
        imagen: (imagenes === "fotos" && a.tarea.foto_url) || a.tarea.imagen_url || a.tarea.foto_url,
        categoria: a.tarea.categoria?.nombre ?? null,
        explicacion: a.tarea.explicacion,
        horaInicio: a.hora_inicio.slice(0, 5),
        horaFin: a.hora_fin.slice(0, 5),
        pasos: [...a.tarea.etapa].sort((x, y) => x.orden - y.orden).map((e) => ({ texto: e.texto, imagen_url: e.imagen_url })),
        estado,
        pasoActual: r?.etapa_actual ?? 1,
      };
    });
}

// Apunta lo que hace el alumno hoy con una tarea (una fila de realizacion por tarea y día)
export async function apuntar(asignacionId: number, cambios: { estado?: Estado; pasoActual?: number }) {
  const fila: Record<string, unknown> = { asignacion_id: asignacionId, fecha: fechaISO(new Date()) };
  if (cambios.estado) {
    fila.estado = cambios.estado === "hecha" ? "completada" : cambios.estado;
    fila.completada_en = cambios.estado === "hecha" ? new Date().toISOString() : null;
  }
  if (cambios.pasoActual !== undefined) fila.etapa_actual = cambios.pasoActual;
  const { error } = await supabase.from("realizacion").upsert(fila, { onConflict: "asignacion_id,fecha" });
  if (error) throw error;
}

// =============================================================================== Momento del día

export type Momento = "hecha" | "ahora" | "despues" | "mas_tarde" | "sin_hacer";

export const horaActual = () => {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
};

export const aMinutos = (hora: string) => Number(hora.slice(0, 2)) * 60 + Number(hora.slice(3, 5));

// En qué momento está cada tarea, como en el boceto: Hecho, AHORA, Después y Más tarde.
// "Ahora" es la que está en su hora (o la que ya ha empezado el alumno); "Después" la siguiente.
export function momentos(tareas: TareaAlumno[], ahora: string): Momento[] {
  const enCurso = tareas.findIndex((t) => t.estado === "en_curso");
  const actual = enCurso >= 0 ? enCurso : tareas.findIndex((t) => t.estado !== "hecha" && t.horaInicio <= ahora && t.horaFin > ahora);
  const desde = actual >= 0 ? actual + 1 : 0;
  const siguiente = tareas.findIndex((t, i) => i >= desde && t.estado !== "hecha" && t.horaFin > ahora);
  return tareas.map((t, i) => {
    if (t.estado === "hecha") return "hecha";
    if (i === actual) return "ahora";
    if (i === siguiente) return "despues";
    if (t.horaInicio <= ahora) return "sin_hacer"; // ya ha llegado su hora y no se está haciendo
    return "mas_tarde";
  });
}

export const TEXTO_MOMENTO: Record<Momento, string> = {
  hecha: "Hecho",
  ahora: "AHORA",
  despues: "Después",
  mas_tarde: "Más tarde",
  sin_hacer: "Sin hacer",
};
