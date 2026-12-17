// Todo lo del alumno: entrar (login con imágenes o texto), su día y sus ajustes.
import { diaSemana, fechaISO } from "./fechas";
import { AlumnoLogin, ImagenPanel, Perfil, cargarPerfil, llamarFuncion, supabase } from "./supabase";
import {
  Choque,
  Explicacion,
  Horario,
  Repeticion,
  TareaDelDia,
  buscarChoques,
  crearTarea,
  tareasDelDia,
  tocaEseDia,
} from "./tareas";
import { normalizar } from "./texto";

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
export type ColorPrimario = "azul" | "rojo" | "amarillo"; // null = el de su tema

export type Ajustes = {
  tema: Tema;
  tamano_texto: TamanoTexto;
  imagenes: "pictogramas" | "fotos";
  avisos_activos: boolean;
  minutos_aviso: number; // avisa estos minutos antes de cada tarea
  lectura_automatica: boolean; // lee la tarea al abrirla
  num_tareas_visibles: number; // cuántas tarjetas caben a la vez en la línea del tiempo
  color_primario: ColorPrimario | null; // color de botones y de "AHORA"; null = el de su tema
};

export const AJUSTES_INICIALES: Ajustes = {
  tema: "claro",
  tamano_texto: "normal",
  imagenes: "pictogramas",
  avisos_activos: true,
  minutos_aviso: 5,
  lectura_automatica: false,
  num_tareas_visibles: 5,
  color_primario: null,
};

const COLUMNAS_AJUSTES = "tema, tamano_texto, imagenes, avisos_activos, minutos_aviso, lectura_automatica, num_tareas_visibles, color_primario";

export async function cargarAjustes(alumnoId: string): Promise<Ajustes> {
  const { data, error } = await supabase.from("preferencias").select(COLUMNAS_AJUSTES).eq("alumno_id", alumnoId).maybeSingle();
  if (error) throw error;
  return { ...AJUSTES_INICIALES, ...(data as Partial<Ajustes> | null) };
}

// Solo se guarda lo que se cambia en la pantalla de ajustes del alumno
export type AjustesDelAlumno = Pick<Ajustes, "tema" | "tamano_texto" | "imagenes" | "avisos_activos" | "color_primario">;

export async function guardarAjustes(alumnoId: string, a: AjustesDelAlumno) {
  const { error } = await supabase.from("preferencias").upsert({ alumno_id: alumnoId, ...a }, { onConflict: "alumno_id" });
  if (error) throw error;
}

// El tutor (HU36) cambia todas las preferencias de visualización de un alumno suyo. La política
// "pref_resp" de la base de datos solo se lo deja hacer con los alumnos de sus aulas.
export async function guardarAjustesDeAlumno(alumnoId: string, a: Ajustes) {
  const { error } = await supabase.from("preferencias").upsert({ alumno_id: alumnoId, ...a }, { onConflict: "alumno_id" });
  if (error) throw error;
}

// =============================================================================== Mi día

export type Estado = "pendiente" | "en_curso" | "hecha";
export type PasoAlumno = { texto: string; imagen_url: string | null };

export type TareaAlumno = {
  asignacionId: number;
  tareaId: number;
  esPropia: boolean;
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
  tarea_id: number;
  hora_inicio: string;
  hora_fin: string;
  tarea: {
    creador_id: string | null;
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

export async function cargarDia(alumnoId: string, fecha: Date, imagenes: Ajustes["imagenes"]): Promise<TareaAlumno[]> {
  const dia = fechaISO(fecha);
  const { data, error } = await supabase
    .from("asignacion")
    .select(
      "id, tarea_id, hora_inicio, hora_fin, dias_semana, fecha_inicio, fecha_fin, " +
        "tarea!inner(creador_id, nombre, descripcion, imagen_url, foto_url, explicacion, categoria(nombre), etapa(orden, texto, imagen_url)), " +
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
        tareaId: a.tarea_id,
        esPropia: a.tarea.creador_id === alumnoId,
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

// =============================================================================== Tareas que se pone el alumno
// El alumno se pone tareas en su propia agenda (migraciones 20261215120000_alumno_crea_tareas y
// 20261215130000_banco_alumno), uno o varios días de esta semana a la misma hora. Cada día es
// una asignación aparte, así que si la quita de un día (HU15) los demás se quedan. La base de datos
// les pone tipo 'personal' (de casa) y las guarda en su banco para que pueda repetirlas (HU26).

export type CuandoAlumno = {
  fechas: string[]; // "AAAA-MM-DD": los días que ha elegido (al menos uno)
  horaInicio: string; // "17:30"
  horaFin: string;
};

export type NuevaTareaAlumno = CuandoAlumno & {
  nombre: string;
  imagenUrl: string | null; // pictograma de ARASAAC
};

export type TareaGuardada = { id: number; nombre: string; imagenUrl: string | null };

// Un solo día, sin repetirse: así se guarda cada día que elige
const unDia = (c: CuandoAlumno, fecha: string): Horario => ({
  horaInicio: c.horaInicio,
  horaFin: c.horaFin,
  fechaInicio: fecha,
  fechaFin: null,
  diasSemana: null,
});

// Lo que ya tiene a esa hora alguno de los días elegidos, por orden de día
async function choquesAlumno(alumnoId: string, c: CuandoAlumno): Promise<Choque[]> {
  const porDia = await Promise.all(c.fechas.map((fecha) => buscarChoques([alumnoId], unDia(c, fecha))));
  return porDia.flat().sort((a, b) => a.fecha.localeCompare(b.fecha) || a.horaInicio.localeCompare(b.horaInicio));
}

// Una asignación por día, todas en la misma inserción: o se guardan todas o ninguna
async function ponerEnSuAgenda(alumnoId: string, tareaId: number, c: CuandoAlumno) {
  const { error } = await supabase.from("asignacion").insert(
    c.fechas.map((fecha) => ({
      tarea_id: tareaId,
      alumno_id: alumnoId,
      asignador_id: alumnoId,
      hora_inicio: c.horaInicio,
      hora_fin: c.horaFin,
      fecha_inicio: fecha,
      fecha_fin: null,
      dias_semana: null,
    }))
  );
  if (error) throw error;
}

// Su banco (HU26): las tareas que se ha puesto él y que no se han eliminado, por orden alfabético
export async function cargarBancoAlumno(alumnoId: string): Promise<TareaGuardada[]> {
  const { data, error } = await supabase
    .from("tarea")
    .select("id, nombre, imagen_url")
    .eq("creador_id", alumnoId)
    .eq("en_banco", true)
    .is("eliminada_en", null)
    .order("nombre");
  if (error) throw error;
  return (data as { id: number; nombre: string; imagen_url: string | null }[]).map((t) => ({
    id: t.id,
    nombre: t.nombre,
    imagenUrl: t.imagen_url,
  }));
}

// Repetir una tarea del banco (HU26): se pone otra vez en su agenda, con una asignación nueva por día.
// La tarea no se cambia ni se borra, y las veces anteriores se quedan como estaban.
// Si alguno de esos días ya tiene otra tarea a esa hora, no guarda nada y devuelve lo que choca;
// si se ha guardado, devuelve una lista vacía.
export async function repetirTareaAlumno(alumnoId: string, tareaId: number, c: CuandoAlumno): Promise<Choque[]> {
  if (c.fechas.length === 0) throw new Error("Falta elegir el día");
  const choques = await choquesAlumno(alumnoId, c);
  if (choques.length > 0) return choques;
  await ponerEnSuAgenda(alumnoId, tareaId, c);
  return [];
}

// Nueva tarea: si en su banco ya tiene una igual (mismo nombre y mismo dibujo) se repite esa, para
// no llenar el banco de tareas repetidas; si no, se crea y se pone en su agenda.
// Igual que al repetir: si choca con algo, no guarda nada y devuelve lo que choca.
export async function crearTareaAlumno(alumnoId: string, t: NuevaTareaAlumno): Promise<Choque[]> {
  if (t.fechas.length === 0) throw new Error("Falta elegir el día");
  const nombre = normalizar(t.nombre);
  const igual = (await cargarBancoAlumno(alumnoId)).find((g) => normalizar(g.nombre) === nombre && g.imagenUrl === t.imagenUrl);
  if (igual) return repetirTareaAlumno(alumnoId, igual.id, t);

  const choques = await choquesAlumno(alumnoId, t);
  if (choques.length > 0) return choques;

  const tareaId = await crearTarea(
    { nombre: t.nombre, descripcion: "", imagenUrl: t.imagenUrl, fotoUrl: null, categoriaId: null, explicacion: "texto", enBanco: true, pasos: [] },
    alumnoId
  );
  try {
    await ponerEnSuAgenda(alumnoId, tareaId, t);
  } catch (e) {
    // Si no se ha podido poner en la agenda se borra la tarea, para no dejarla suelta en el banco
    await supabase.from("tarea").delete().eq("id", tareaId);
    throw e;
  }
  return [];
}

// =============================================================================== Planes B y eliminación (HU22 y HU15)

export type PlanBAlumno = {
  id: number;
  orden: number;
  nombre: string;
  descripcion: string | null;
  imagen_url: string | null;
  foto_url: string | null;
  audio_url: string | null;
  explicacion: Explicacion;
  etapas: { orden: number; texto: string; imagen_url: string | null }[];
};

// HU22: Obtiene los planes B asociados a una tarea (configurados por tutor en HU37 o familiar en HU8).
export async function cargarPlanesB(tareaId: number): Promise<PlanBAlumno[]> {
  const { data, error } = await supabase
    .from("tarea_alternativa")
    .select(`
      orden,
      alternativa:tarea!tarea_alternativa_alternativa_id_fkey (
        id,
        nombre,
        descripcion,
        imagen_url,
        foto_url,
        audio_url,
        explicacion,
        etapa ( orden, texto, imagen_url )
      )
    `)
    .eq("tarea_id", tareaId)
    .order("orden", { ascending: true });

  if (error) throw error;

  return (data ?? [])
    .map((fila: any) => {
      const t = fila.alternativa;
      if (!t) return null;
      return {
        id: t.id,
        orden: fila.orden,
        nombre: t.nombre,
        descripcion: t.descripcion,
        imagen_url: t.imagen_url,
        foto_url: t.foto_url,
        audio_url: t.audio_url,
        explicacion: t.explicacion,
        etapas: (t.etapa ?? []).sort((a: any, b: any) => a.orden - b.orden),
      };
    })
    .filter((item): item is PlanBAlumno => item !== null);
}

// HU15: Quita de la agenda del alumno una asignación creada por él mismo.
// Primero elimina su realización de ese día si no está completada.
export async function quitarTareaAgendaAlumno(asignacionId: number, fecha?: string): Promise<void> {
  const dia = fecha ?? fechaISO(new Date());

  const { error: errReal } = await supabase
    .from("realizacion")
    .delete()
    .eq("asignacion_id", asignacionId)
    .eq("fecha", dia);

  if (errReal) throw errReal;

  const { error: errAsig } = await supabase
    .from("asignacion")
    .delete()
    .eq("id", asignacionId);

  if (errAsig) throw errAsig;
}

// HU15 + HU26: Elimina una tarea del banco personal del estudiante (soft-delete).
// Al marcar eliminada_en, desaparece de "Mi banco" sin romper historial pasado.
export async function eliminarTareaDeMiBanco(tareaId: number): Promise<void> {
  const { error } = await supabase
    .from("tarea")
    .update({ eliminada_en: new Date().toISOString() })
    .eq("id", tareaId);

  if (error) throw error;
}

// =============================================================================== Momento del día

export type Momento = "hecha" | "ahora" | "despues" | "mas_tarde" | "retrasada";

export const horaActual = () => {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
};

export const aMinutos = (hora: string) => Number(hora.slice(0, 2)) * 60 + Number(hora.slice(3, 5));

// En qué momento está cada tarea, como en el boceto: Hecho, AHORA, Después y Más tarde.
// "Ahora" es la que está en su hora (o la que ya ha empezado el alumno); "Después" la siguiente.
export function momentos(tareas: TareaAlumno[], ahora: string): Momento[] {
  // Retrasada: la misma regla para el alumno, la familia y el tutor (ver estaRetrasada)
  const viva = (t: TareaAlumno) => t.estado !== "hecha" && !estaRetrasada(t.estado, t.horaFin, ahora, "hoy");
  const enCurso = tareas.findIndex((t) => t.estado === "en_curso" && viva(t));
  const actual = enCurso >= 0 ? enCurso : tareas.findIndex((t) => viva(t) && t.horaInicio <= ahora);
  const desde = actual >= 0 ? actual + 1 : 0;
  const siguiente = tareas.findIndex((t, i) => i >= desde && viva(t));
  return tareas.map((t, i) => {
    if (t.estado === "hecha") return "hecha";
    if (estaRetrasada(t.estado, t.horaFin, ahora, "hoy")) return "retrasada";
    if (i === actual) return "ahora";
    if (i === siguiente) return "despues";
    return t.horaInicio <= ahora ? "despues" : "mas_tarde"; // si ya le ha llegado la hora pero hay otra en curso, es la siguiente
  });
}

export const TEXTO_MOMENTO: Record<Momento, string> = {
  hecha: "Hecho",
  ahora: "AHORA",
  despues: "Después",
  mas_tarde: "Más tarde",
  retrasada: "Retrasada",
};

// Lo que ven la familia y el tutor de una tarea de hoy: como en la agenda del alumno, una tarea que
// no está hecha y cuya hora ya ha pasado sale como "Retrasada" (no como "Pendiente").
export type EstadoVisible = Estado | "retrasada";

export type CuandoEs = "pasado" | "hoy" | "futuro";

// UNA SOLA REGLA para el alumno, la familia y el tutor: una tarea está RETRASADA cuando no está
// hecha y ya ha pasado su hora de fin (aunque el alumno la hubiera empezado). Un día que ya pasó
// cuenta igual: lo que no se hizo se quedó retrasado.
export function estaRetrasada(estado: Estado, horaFin: string, ahora: string, cuando: CuandoEs): boolean {
  if (estado === "hecha") return false;
  if (cuando === "pasado") return true;
  return cuando === "hoy" && horaFin <= ahora;
}

export function estadoVisible(estado: Estado, horaFin: string, ahora: string, cuando: CuandoEs): EstadoVisible {
  if (estado === "hecha") return "hecha";
  return estaRetrasada(estado, horaFin, ahora, cuando) ? "retrasada" : estado;
}

// HU10: lo que ve la familia (o el tutor) de un día: todas las tareas de sus alumnos, las de casa y
// las del cole (acuerdo 13 del acta del 3 de diciembre), cada una con su estado ese día.
export type TareaConEstado = TareaDelDia & { estado: Estado };

export async function agendaDeAlumnos(alumnos: string[], fecha: Date): Promise<TareaConEstado[]> {
  if (alumnos.length === 0) return [];
  const [lista, dias] = await Promise.all([
    tareasDelDia(alumnos, fecha),
    Promise.all(alumnos.map((a) => cargarDia(a, fecha, "pictogramas"))),
  ]);
  const estados = new Map<number, Estado>();
  for (const dia of dias) for (const t of dia) estados.set(t.asignacionId, t.estado);
  return lista.map((t) => ({ ...t, estado: estados.get(t.asignacionId) ?? "pendiente" }));
}