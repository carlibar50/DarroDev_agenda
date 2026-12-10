// Consultas y cambios de las tareas: el banco de cada usuario, asignar tareas a alumnos y
// las tareas que tocan un día.
//
// Cómo está montado en la base de datos (migración 20261201140000_banco_de_tareas):
//  - tarea: lo que hay que hacer (nombre, imagen, descripción, categoría, pasos en etapa).
//    Cada usuario tiene su banco: las tareas que ha creado con en_banco = true.
//  - asignacion: una tarea puesta en la agenda de UN alumno, con su horario. Asignar a toda la
//    clase es crear una asignación por alumno.
//  - La RLS hace que cada uno vea solo su banco y asigne solo a sus alumnos.
import { diaSemana, desdeISO, fechaISO } from "./fechas";
import { Rol, supabase } from "./supabase";

export type TipoTarea = "personal" | "escolar"; // dónde se hace: personal = en casa, escolar = en el cole

// Horario del colegio: las tareas de la familia no pueden caer dentro
export const HORARIO_ESCOLAR = {
  dias: [1, 2, 3, 4, 5],
  inicio: "09:00",
  fin: "14:00",
  texto: "de lunes a viernes, de 9:00 a 14:00",
};

export const MAX_PASOS = 8;

// =============================================================================== Banco de tareas

export type Explicacion = "texto" | "audio" | "imagenes";
export type Categoria = { id: number; nombre: string };
export type Paso = { texto: string; imagen_url: string | null };

export type TareaBanco = {
  id: number;
  nombre: string;
  descripcion: string | null;
  imagen_url: string | null;
  categoria: Categoria | null;
  explicacion: Explicacion;
  pasos: number;
};

// Lo que se rellena en "Crear tarea"
export type DatosTarea = {
  nombre: string;
  descripcion: string;
  imagenUrl: string | null;
  fotoUrl: string | null; // foto real, para los alumnos que eligen "Fotos reales"
  categoriaId: number | null;
  explicacion: Explicacion;
  enBanco: boolean;
  pasos: Paso[];
};

export async function cargarCategorias(): Promise<Categoria[]> {
  const { data, error } = await supabase.from("categoria").select("id, nombre").order("nombre");
  if (error) throw error;
  return data as Categoria[];
}

type FilaTarea = {
  id: number;
  nombre: string;
  descripcion: string | null;
  imagen_url: string | null;
  explicacion: Explicacion;
  categoria: Categoria | null;
  etapa: { count: number }[];
};

// Mi banco: las tareas que he creado para reutilizar y que no he eliminado
export async function cargarBanco(miId: string): Promise<TareaBanco[]> {
  const { data, error } = await supabase
    .from("tarea")
    .select("id, nombre, descripcion, imagen_url, explicacion, categoria(id, nombre), etapa(count)")
    .eq("creador_id", miId)
    .eq("en_banco", true)
    .is("eliminada_en", null)
    .order("nombre");
  if (error) throw error;
  return (data as unknown as FilaTarea[]).map((t) => ({
    id: t.id,
    nombre: t.nombre,
    descripcion: t.descripcion,
    imagen_url: t.imagen_url,
    categoria: t.categoria,
    explicacion: t.explicacion,
    pasos: t.etapa[0]?.count ?? 0,
  }));
}

export async function cargarTarea(id: number): Promise<DatosTarea> {
  const { data, error } = await supabase
    .from("tarea")
    .select("nombre, descripcion, imagen_url, foto_url, categoria_id, explicacion, en_banco, etapa(orden, texto, imagen_url)")
    .eq("id", id)
    .single();
  if (error) throw error;
  const t = data as unknown as {
    nombre: string;
    descripcion: string | null;
    imagen_url: string | null;
    foto_url: string | null;
    categoria_id: number | null;
    explicacion: Explicacion;
    en_banco: boolean;
    etapa: { orden: number; texto: string; imagen_url: string | null }[];
  };
  return {
    nombre: t.nombre,
    descripcion: t.descripcion ?? "",
    imagenUrl: t.imagen_url,
    fotoUrl: t.foto_url,
    categoriaId: t.categoria_id,
    explicacion: t.explicacion,
    enBanco: t.en_banco,
    pasos: [...t.etapa].sort((a, b) => a.orden - b.orden).map((e) => ({ texto: e.texto, imagen_url: e.imagen_url })),
  };
}

function columnas(d: DatosTarea) {
  return {
    nombre: d.nombre.trim(),
    descripcion: d.descripcion.trim() || null,
    imagen_url: d.imagenUrl,
    foto_url: d.fotoUrl,
    categoria_id: d.categoriaId,
    explicacion: d.explicacion,
    en_banco: d.enBanco,
  };
}

// Crea la tarea (el tipo, escolar o personal, lo pone la base de datos según quién la crea).
// Devuelve su id para poder asignarla justo después.
export async function crearTarea(d: DatosTarea, creadorId: string): Promise<number> {
  const { data, error } = await supabase
    .from("tarea")
    .insert({ ...columnas(d), creador_id: creadorId })
    .select("id")
    .single();
  if (error) throw error;
  try {
    await guardarPasos(data.id, d.pasos);
  } catch (e) {
    // Si fallan los pasos se borra la tarea para no dejarla a medias
    await supabase.from("tarea").delete().eq("id", data.id);
    throw e;
  }
  return data.id;
}

// Cambiar una tarea la cambia en todas las agendas donde esté asignada
export async function editarTarea(id: number, d: DatosTarea) {
  // La RLS solo deja editar a quien la creó: si no devuelve la fila es que no se ha cambiado
  const { data, error } = await supabase.from("tarea").update(columnas(d)).eq("id", id).select("id");
  if (error) throw error;
  if (!data?.length) throw new Error("No se puede editar esta tarea");
  await guardarPasos(id, d.pasos);
}

// =============================================================================== Planes B (HU8 y HU37)
// Una tarea puede tener alternativas: otras tareas del mismo banco que el alumno puede hacer si la
// principal no sale (por ejemplo "Pasear" con "Hacer yoga en casa" por si llueve). El orden es el de preferencia.

export const MAX_ALTERNATIVAS = 5;
export type Alternativa = { id: number; nombre: string; imagen_url: string | null };

// Si la base de datos todavía no tiene la migración del plan B (tabla tarea_alternativa), no es un
// fallo de conexión: la pantalla sigue funcionando sin alternativas.
function faltaTablaAlternativas(error: { code?: string; message?: string } | null | undefined): boolean {
  if (!error) return false;
  if (error.code === "42P01" || error.code === "PGRST205") return true;
  return /tarea_alternativa/.test(error.message ?? "") && /does not exist|schema cache|could not find/i.test(error.message ?? "");
}

// ¿Está puesta la migración del plan B?
export async function alternativasDisponibles(): Promise<boolean> {
  const { error } = await supabase.from("tarea_alternativa").select("tarea_id", { head: true, count: "exact" }).limit(1);
  return !faltaTablaAlternativas(error);
}

export async function cargarAlternativas(tareaId: number): Promise<Alternativa[]> {
  const { data: filas, error } = await supabase
    .from("tarea_alternativa")
    .select("alternativa_id, orden")
    .eq("tarea_id", tareaId)
    .order("orden");
  if (faltaTablaAlternativas(error)) return [];
  if (error) throw error;
  const ids = (filas ?? []).map((f: { alternativa_id: number }) => f.alternativa_id);
  if (ids.length === 0) return [];
  const { data, error: e2 } = await supabase.from("tarea").select("id, nombre, imagen_url").in("id", ids).is("eliminada_en", null);
  if (e2) throw e2;
  const porId = new Map((data as Alternativa[]).map((t) => [t.id, t]));
  return ids.map((id: number) => porId.get(id)).filter((t: Alternativa | undefined): t is Alternativa => !!t);
}

// Sustituye las alternativas de la tarea por esta lista (en este orden)
export async function guardarAlternativas(tareaId: number, alternativas: number[]) {
  const borrar = await supabase.from("tarea_alternativa").delete().eq("tarea_id", tareaId);
  if (faltaTablaAlternativas(borrar.error)) return; // sin migración y sin alternativas elegidas: no hay nada que guardar
  if (borrar.error) throw borrar.error;
  if (alternativas.length === 0) return;
  const filas = alternativas.slice(0, MAX_ALTERNATIVAS).map((alternativa_id, i) => ({ tarea_id: tareaId, alternativa_id, orden: i + 1 }));
  const { error } = await supabase.from("tarea_alternativa").insert(filas);
  if (error) throw error;
}

export async function duplicarTarea(id: number, creadorId: string): Promise<number> {
  const d = await cargarTarea(id);
  return crearTarea({ ...d, nombre: `${d.nombre} (copia)`, enBanco: true }, creadorId);
}

// Las tareas no se borran de verdad: se marcan con eliminada_en, salen del banco y dejan de
// salir en las agendas. Así se conserva lo que los alumnos ya hicieron.
export async function eliminarTarea(id: number) {
  const { data, error } = await supabase
    .from("tarea")
    .update({ eliminada_en: new Date().toISOString() })
    .eq("id", id)
    .select("id");
  if (error) throw error;
  if (!data?.length) throw new Error("No se puede eliminar esta tarea");
}

// Los pasos se guardan de nuevo enteros: se borran los que había y se insertan en orden
async function guardarPasos(tareaId: number, pasos: Paso[]) {
  const { error } = await supabase.from("etapa").delete().eq("tarea_id", tareaId);
  if (error) throw error;
  const limpios = pasos.filter((p) => p.texto.trim()).slice(0, MAX_PASOS);
  if (limpios.length === 0) return;
  const { error: errInsertar } = await supabase
    .from("etapa")
    .insert(limpios.map((p, i) => ({ tarea_id: tareaId, orden: i + 1, texto: p.texto.trim(), imagen_url: p.imagen_url })));
  if (errInsertar) throw errInsertar;
}

// =============================================================================== Horarios

// Cuándo se hace una tarea asignada
export type Horario = {
  horaInicio: string; // "10:00"
  horaFin: string;
  fechaInicio: string; // "AAAA-MM-DD"
  fechaFin: string | null;
  diasSemana: number[] | null; // null = solo el día fechaInicio; si no, se repite esos días (1 = lunes)
};

export type Repeticion = { fecha_inicio: string; fecha_fin: string | null; dias_semana: number[] | null };

// Cuándo toca una asignación un día concreto:
//  - sin dias_semana: todos los días de fecha_inicio a fecha_fin (si no hay fecha_fin, solo el día fecha_inicio)
//  - con dias_semana: esos días de la semana desde fecha_inicio hasta fecha_fin (o sin fin)
export function tocaEseDia(a: Repeticion, fecha: string, dia: number) {
  if (a.fecha_inicio > fecha) return false;
  if (!a.dias_semana) return (a.fecha_fin ?? a.fecha_inicio) >= fecha;
  return (a.fecha_fin === null || a.fecha_fin >= fecha) && a.dias_semana.includes(dia);
}

function ultimoDia(a: Repeticion) {
  if (!a.dias_semana) return a.fecha_fin ?? a.fecha_inicio;
  return a.fecha_fin; // null = sin fin
}

function sumarDias(iso: string, n: number) {
  const d = desdeISO(iso);
  d.setDate(d.getDate() + n);
  return fechaISO(d);
}

// Primer día en el que tocan a la vez dos repeticiones (o null si nunca coinciden).
// Como se repiten cada semana, basta con mirar los 7 primeros días en los que las dos están activas.
function primerDiaComun(a: Repeticion, b: Repeticion): string | null {
  const desde = a.fecha_inicio > b.fecha_inicio ? a.fecha_inicio : b.fecha_inicio;
  const finA = ultimoDia(a);
  const finB = ultimoDia(b);
  const hasta = finA === null ? finB : finB === null ? finA : finA < finB ? finA : finB;
  for (let i = 0; i < 7; i++) {
    const dia = sumarDias(desde, i);
    if (hasta !== null && dia > hasta) return null;
    const n = diaSemana(desdeISO(dia));
    if (tocaEseDia(a, dia, n) && tocaEseDia(b, dia, n)) return dia;
  }
  return null;
}

const comoRepeticion = (h: Horario): Repeticion => ({
  fecha_inicio: h.fechaInicio,
  fecha_fin: h.fechaFin,
  dias_semana: h.diasSemana,
});

// ¿Algún día del horario cae en horario escolar? (las tareas de casa no pueden)
export function chocaConHorarioEscolar(h: Horario) {
  if (h.horaInicio >= HORARIO_ESCOLAR.fin || h.horaFin <= HORARIO_ESCOLAR.inicio) return false;
  const cole: Repeticion = { fecha_inicio: h.fechaInicio, fecha_fin: null, dias_semana: HORARIO_ESCOLAR.dias };
  return primerDiaComun(comoRepeticion(h), cole) !== null;
}

export type Choque = { alumnoId: string; nombre: string; fecha: string; horaInicio: string; horaFin: string };

// Tareas que ya tienen esos alumnos y que coinciden con el horario nuevo (mismo día y horas que se
// solapan). Sirve también al editar: excluir es la asignación que se está cambiando.
export async function buscarChoques(alumnos: string[], h: Horario, excluir?: number): Promise<Choque[]> {
  if (alumnos.length === 0) return [];
  const { data, error } = await supabase
    .from("asignacion")
    .select("id, alumno_id, hora_inicio, hora_fin, dias_semana, fecha_inicio, fecha_fin, tarea!inner(nombre)")
    .in("alumno_id", alumnos)
    .is("tarea.eliminada_en", null)
    .lt("hora_inicio", h.horaFin)
    .gt("hora_fin", h.horaInicio);
  if (error) throw error;
  const nuevo = comoRepeticion(h);
  const choques: Choque[] = [];
  for (const a of data as unknown as (FilaAsignacion & { tarea: { nombre: string } })[]) {
    if (a.id === excluir) continue;
    const fecha = primerDiaComun(nuevo, a);
    if (fecha) {
      choques.push({
        alumnoId: a.alumno_id,
        nombre: a.tarea.nombre,
        fecha,
        horaInicio: a.hora_inicio.slice(0, 5),
        horaFin: a.hora_fin.slice(0, 5),
      });
    }
  }
  return choques;
}

// "Todos los lunes y miércoles, de 10:00 a 10:30, desde el 01/12/2026"
const NOMBRES_DIA = ["", "lunes", "martes", "miércoles", "jueves", "viernes", "sábados", "domingos"];

export function describirHorario(h: Horario) {
  const fecha = (iso: string) => iso.split("-").reverse().join("/");
  const horas = `de ${h.horaInicio} a ${h.horaFin}`;
  if (!h.diasSemana) return `El ${fecha(h.fechaInicio)}, ${horas}`;
  const dias = [...h.diasSemana].sort();
  let cuando: string;
  if (dias.length === 7) cuando = "Todos los días";
  else if (dias.join() === "1,2,3,4,5") cuando = "De lunes a viernes";
  else if (dias.join() === "6,7") cuando = "Los fines de semana";
  else {
    const nombres = dias.map((d) => NOMBRES_DIA[d]);
    cuando = `Los ${nombres.length > 1 ? `${nombres.slice(0, -1).join(", ")} y ${nombres[nombres.length - 1]}` : nombres[0]}`;
  }
  const hasta = h.fechaFin ? ` hasta el ${fecha(h.fechaFin)}` : ", sin fecha de fin";
  return `${cuando}, ${horas}, desde el ${fecha(h.fechaInicio)}${hasta}`;
}

// =============================================================================== Asignaciones

// Pone la tarea en la agenda de cada alumno (una asignación por alumno, todas a la vez)
export async function asignarTarea(tareaId: number, alumnos: string[], h: Horario, asignadorId: string) {
  const { error } = await supabase.from("asignacion").insert(
    alumnos.map((alumnoId) => ({
      tarea_id: tareaId,
      alumno_id: alumnoId,
      asignador_id: asignadorId,
      hora_inicio: h.horaInicio,
      hora_fin: h.horaFin,
      fecha_inicio: h.fechaInicio,
      fecha_fin: h.fechaFin,
      dias_semana: h.diasSemana,
    }))
  );
  if (error) throw error;
}

export type AsignacionGuardada = { tareaId: number; alumnoId: string; horario: Horario };

export async function cargarAsignacion(id: number): Promise<AsignacionGuardada> {
  const { data, error } = await supabase
    .from("asignacion")
    .select("tarea_id, alumno_id, hora_inicio, hora_fin, fecha_inicio, fecha_fin, dias_semana")
    .eq("id", id)
    .single();
  if (error) throw error;
  return {
    tareaId: data.tarea_id,
    alumnoId: data.alumno_id,
    horario: {
      horaInicio: data.hora_inicio.slice(0, 5),
      horaFin: data.hora_fin.slice(0, 5),
      fechaInicio: data.fecha_inicio,
      fechaFin: data.fecha_fin,
      diasSemana: data.dias_semana,
    },
  };
}

export async function editarAsignacion(id: number, h: Horario) {
  // La RLS solo deja cambiar las asignaciones que ha hecho uno mismo
  const { data, error } = await supabase
    .from("asignacion")
    .update({
      hora_inicio: h.horaInicio,
      hora_fin: h.horaFin,
      fecha_inicio: h.fechaInicio,
      fecha_fin: h.fechaFin,
      dias_semana: h.diasSemana,
    })
    .eq("id", id)
    .select("id");
  if (error) throw error;
  if (!data?.length) throw new Error("No se puede cambiar esta tarea");
}

// Quita la tarea de la agenda de un alumno. Si tiene registros en realizacion (que no dejan borrarla):
// - Si empezó antes de hoy, se termina ayer: desaparece desde hoy y se guarda lo hecho.
// - Si empieza hoy y nunca se ha completado, se borran sus marcas de «empezada» y luego la tarea.
// - Si empieza hoy y ya se ha completado, no se quita hasta mañana para no perder lo hecho.
export async function quitarAsignacion(id: number) {
  const borrar = () => supabase.from("asignacion").delete().eq("id", id).select("id");
  const { data, error } = await borrar();
  if (!error) {
    if (!data?.length) throw new Error("No se puede quitar esta tarea");
    return;
  }
  if (error.code !== "23503") throw error;
  const ayer = sumarDias(fechaISO(new Date()), -1);
  const { data: fila, error: errLeer } = await supabase.from("asignacion").select("fecha_inicio").eq("id", id).single();
  if (errLeer) throw errLeer;
  if (fila.fecha_inicio <= ayer) {
    const { error: errFin } = await supabase.from("asignacion").update({ fecha_fin: ayer }).eq("id", id);
    if (errFin) throw errFin;
    return;
  }
  const { data: hechas, error: errHechas } = await supabase
    .from("realizacion")
    .select("id")
    .eq("asignacion_id", id)
    .eq("estado", "completada")
    .limit(1);
  if (errHechas) throw errHechas;
  if (hechas?.length) throw new Error("Ya la ha hecho hoy: no se puede quitar hasta mañana");
  const { error: errMarcas } = await supabase.from("realizacion").delete().eq("asignacion_id", id).neq("estado", "completada");
  if (errMarcas) throw errMarcas;
  const { data: borrada, error: errBorrar } = await borrar();
  if (errBorrar) throw errBorrar;
  if (!borrada?.length) throw new Error("No se puede quitar esta tarea");
}

// El tutor o la familia apuntan por el alumno que una tarea de hoy está empezada o terminada.
// Se guarda quién lo ha apuntado (corregida_por) y cuándo, igual que cuando se corrige una realización.
// La RLS de realizacion solo deja hacerlo con los alumnos de sus aulas o sus hijos.
export async function apuntarComoAdulto(asignacionId: number, estado: "en_curso" | "hecha", adultoId: string) {
  const ahora = new Date().toISOString();
  const fila = {
    asignacion_id: asignacionId,
    fecha: fechaISO(new Date()),
    estado: estado === "hecha" ? "completada" : "en_curso",
    completada_en: estado === "hecha" ? ahora : null,
    corregida_por: adultoId,
    corregida_en: ahora,
  };
  const { error } = await supabase.from("realizacion").upsert(fila, { onConflict: "asignacion_id,fecha" });
  if (error) throw error;
}

// =============================================================================== Tareas del día

export type TareaDelDia = {
  asignacionId: number;
  tareaId: number;
  alumnoId: string;
  asignadorId: string | null; // quien la puso en la agenda: solo él la puede cambiar o quitar
  nombre: string;
  horaInicio: string; // "17:00"
  horaFin: string;
};

type FilaAsignacion = Repeticion & {
  id: number;
  alumno_id: string;
  asignador_id: string | null;
  hora_inicio: string;
  hora_fin: string;
};

// Tareas de un día para varios alumnos, ordenadas por hora. Sin tipo, salen todas (en casa y en el cole).
// Las tareas eliminadas (eliminada_en) no salen. La RLS ya hace que cada adulto solo reciba las de sus alumnos.
export async function tareasDelDia(alumnos: string[], fecha: Date, tipo?: TipoTarea): Promise<TareaDelDia[]> {
  if (alumnos.length === 0) return [];
  const dia = fechaISO(fecha);

  let consulta = supabase
    .from("asignacion")
    .select("id, alumno_id, asignador_id, hora_inicio, hora_fin, dias_semana, fecha_inicio, fecha_fin, tarea!inner(id, nombre)")
    .in("alumno_id", alumnos)
    .is("tarea.eliminada_en", null)
    .lte("fecha_inicio", dia)
    .order("hora_inicio");
  if (tipo) consulta = consulta.eq("tarea.tipo", tipo);
  const { data, error } = await consulta;
  if (error) throw error;

  return (data as unknown as (FilaAsignacion & { tarea: { id: number; nombre: string } })[])
    .filter((a) => tocaEseDia(a, dia, diaSemana(fecha)))
    .map((a) => ({
      asignacionId: a.id,
      tareaId: a.tarea.id,
      alumnoId: a.alumno_id,
      asignadorId: a.asignador_id,
      nombre: a.tarea.nombre,
      horaInicio: a.hora_inicio.slice(0, 5),
      horaFin: a.hora_fin.slice(0, 5),
    }));
}

export function tareasDeHoy(alumnos: string[], tipo?: TipoTarea) {
  return tareasDelDia(alumnos, new Date(), tipo);
}

// =============================================================================== Mis alumnos

export type MiAlumno = { id: string; nombre: string; apellidos: string; foto_url: string | null; aula_id: number | null };
export type MiAula = { id: number; nombre: string; color: string };

// Alumnos a los que puedo poner tareas: los de mis aulas si soy tutor, mis hijos si soy familiar.
// La RLS de usuario ya devuelve solo esos.
export async function cargarMisAlumnos(): Promise<MiAlumno[]> {
  const { data, error } = await supabase
    .from("usuario")
    .select("id, nombre, apellidos, foto_url, aula_id")
    .eq("rol", "alumno")
    .order("nombre");
  if (error) throw error;
  return data as MiAlumno[];
}

// Aulas de las que soy tutor (el familiar no tiene)
export async function cargarMisAulas(miId: string, rol: Rol): Promise<MiAula[]> {
  if (rol !== "tutor") return [];
  const { data, error } = await supabase.from("aula").select("id, nombre, color").eq("tutor_id", miId).order("nombre");
  if (error) throw error;
  return data as MiAula[];
}
