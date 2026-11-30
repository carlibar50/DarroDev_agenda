// Consultas y cambios de las tareas de la agenda
import { diaSemana, fechaISO } from "./fechas";
import { supabase } from "./supabase";

export type TipoTarea = "personal" | "escolar"; // dónde se hace: personal = en casa, escolar = en el cole

// Horario del colegio: las tareas de la familia no pueden caer dentro
export const HORARIO_ESCOLAR = {
  dias: [1, 2, 3, 4, 5],
  inicio: "09:00",
  fin: "14:00",
  texto: "de lunes a viernes, de 9:00 a 14:00",
};

export function chocaConHorarioEscolar(fecha: Date, inicio: string, fin: string) {
  return HORARIO_ESCOLAR.dias.includes(diaSemana(fecha)) && inicio < HORARIO_ESCOLAR.fin && fin > HORARIO_ESCOLAR.inicio;
}

export type TareaDelDia = {
  asignacionId: number;
  tareaId: number;
  alumnoId: string;
  creadorId: string | null;
  nombre: string;
  horaInicio: string; // "17:00"
  horaFin: string;
};

type FilaAsignacion = {
  id: number;
  alumno_id: string;
  hora_inicio: string;
  hora_fin: string;
  dias_semana: number[] | null;
  fecha_inicio: string;
  fecha_fin: string | null;
  tarea: { id: number; nombre: string; creador_id: string | null };
};

// Cuándo toca una asignación un día concreto:
//  - sin dias_semana: todos los días de fecha_inicio a fecha_fin (si no hay fecha_fin, solo el día fecha_inicio)
//  - con dias_semana: esos días de la semana (1 = lunes ... 7 = domingo) desde fecha_inicio hasta fecha_fin (o sin fin)
function tocaEseDia(a: FilaAsignacion, fecha: string, dia: number) {
  if (a.fecha_inicio > fecha) return false;
  if (!a.dias_semana) return (a.fecha_fin ?? a.fecha_inicio) >= fecha;
  return (a.fecha_fin === null || a.fecha_fin >= fecha) && a.dias_semana.includes(dia);
}

// Tareas de un día para varios alumnos, ordenadas por hora. Sin tipo, salen todas (en casa y en el cole).
// Las tareas borradas (eliminada_en) no salen. La RLS ya hace que cada adulto solo reciba las de sus alumnos.
export async function tareasDelDia(alumnos: string[], fecha: Date, tipo?: TipoTarea): Promise<TareaDelDia[]> {
  if (alumnos.length === 0) return [];
  const dia = fechaISO(fecha);

  let consulta = supabase
    .from("asignacion")
    .select("id, alumno_id, hora_inicio, hora_fin, dias_semana, fecha_inicio, fecha_fin, tarea!inner(id, nombre, creador_id)")
    .in("alumno_id", alumnos)
    .is("tarea.eliminada_en", null)
    .lte("fecha_inicio", dia)
    .order("hora_inicio");
  if (tipo) consulta = consulta.eq("tarea.tipo", tipo);
  const { data, error } = await consulta;
  if (error) throw error;

  return (data as unknown as FilaAsignacion[])
    .filter((a) => tocaEseDia(a, dia, diaSemana(fecha)))
    .map((a) => ({
      asignacionId: a.id,
      tareaId: a.tarea.id,
      alumnoId: a.alumno_id,
      creadorId: a.tarea.creador_id,
      nombre: a.tarea.nombre,
      horaInicio: a.hora_inicio.slice(0, 5),
      horaFin: a.hora_fin.slice(0, 5),
    }));
}

export function tareasDeHoy(alumnos: string[], tipo?: TipoTarea) {
  return tareasDelDia(alumnos, new Date(), tipo);
}

// Categorías que elige la familia en el formulario ("Tipo"), en el orden en que salen
export type Categoria = { id: number; nombre: string };
const CATEGORIAS_FAMILIA = ["Ocio", "Educativa"];

export async function categoriasFamilia(): Promise<Categoria[]> {
  const { data, error } = await supabase.from("categoria").select("id, nombre").in("nombre", CATEGORIAS_FAMILIA);
  if (error) throw error;
  return (data as Categoria[]).sort((a, b) => CATEGORIAS_FAMILIA.indexOf(a.nombre) - CATEGORIAS_FAMILIA.indexOf(b.nombre));
}

// Lo que se rellena en el formulario de crear o editar tarea
export type DatosTarea = {
  alumnoId: string;
  nombre: string;
  categoriaId: number | null;
  fecha: string; // "AAAA-MM-DD"
  horaInicio: string; // "18:30"
  horaFin: string;
  pasos: string[];
};

export async function cargarTarea(asignacionId: number): Promise<DatosTarea & { tareaId: number }> {
  const { data, error } = await supabase
    .from("asignacion")
    .select("alumno_id, fecha_inicio, hora_inicio, hora_fin, tarea!inner(id, nombre, categoria_id, etapa(orden, texto))")
    .eq("id", asignacionId)
    .single();
  if (error) throw error;
  const fila = data as unknown as {
    alumno_id: string;
    fecha_inicio: string;
    hora_inicio: string;
    hora_fin: string;
    tarea: { id: number; nombre: string; categoria_id: number | null; etapa: { orden: number; texto: string }[] };
  };
  return {
    tareaId: fila.tarea.id,
    alumnoId: fila.alumno_id,
    nombre: fila.tarea.nombre,
    categoriaId: fila.tarea.categoria_id,
    fecha: fila.fecha_inicio,
    horaInicio: fila.hora_inicio.slice(0, 5),
    horaFin: fila.hora_fin.slice(0, 5),
    pasos: [...fila.tarea.etapa].sort((a, b) => a.orden - b.orden).map((e) => e.texto),
  };
}

// Tarea de la familia: se hace en casa (tipo personal) y ocurre un solo día
export async function crearTarea(d: DatosTarea, creadorId: string) {
  const { data: tarea, error } = await supabase
    .from("tarea")
    .insert({ nombre: d.nombre, tipo: "personal", categoria_id: d.categoriaId, creador_id: creadorId })
    .select("id")
    .single();
  if (error) throw error;
  try {
    const { error: errAsignacion } = await supabase.from("asignacion").insert({
      tarea_id: tarea.id,
      alumno_id: d.alumnoId,
      asignador_id: creadorId,
      fecha_inicio: d.fecha,
      hora_inicio: d.horaInicio,
      hora_fin: d.horaFin,
    });
    if (errAsignacion) throw errAsignacion;
    await guardarPasos(tarea.id, d.pasos);
  } catch (e) {
    // Si falla a medias se borra la tarea (y con ella su asignación y sus pasos) para no dejarla incompleta
    await supabase.from("tarea").delete().eq("id", tarea.id);
    throw e;
  }
}

export async function editarTarea(asignacionId: number, tareaId: number, d: DatosTarea) {
  // La RLS solo deja editar la tarea a quien la creó: si no devuelve la fila es que no se ha cambiado
  const { data, error } = await supabase
    .from("tarea")
    .update({ nombre: d.nombre, categoria_id: d.categoriaId })
    .eq("id", tareaId)
    .select("id");
  if (error) throw error;
  if (!data?.length) throw new Error("No se puede editar esta tarea");

  const { error: errAsignacion } = await supabase
    .from("asignacion")
    .update({ fecha_inicio: d.fecha, hora_inicio: d.horaInicio, hora_fin: d.horaFin })
    .eq("id", asignacionId);
  if (errAsignacion) throw errAsignacion;
  await guardarPasos(tareaId, d.pasos);
}

// Las tareas no se borran de verdad: se marcan con eliminada_en y dejan de salir en la agenda.
// Así se conserva lo que el alumno ya hizo (realizacion no deja borrar asignaciones que tengan registros).
// Como al editar, la RLS solo deja hacerlo a quien creó la tarea.
export async function borrarTarea(tareaId: number) {
  const { data, error } = await supabase
    .from("tarea")
    .update({ eliminada_en: new Date().toISOString() })
    .eq("id", tareaId)
    .select("id");
  if (error) throw error;
  if (!data?.length) throw new Error("No se puede borrar esta tarea");
}

// Los pasos se guardan de nuevo enteros: se borran los que había y se insertan en el orden del formulario
async function guardarPasos(tareaId: number, pasos: string[]) {
  const { error } = await supabase.from("etapa").delete().eq("tarea_id", tareaId);
  if (error) throw error;
  if (pasos.length === 0) return;
  const { error: errInsertar } = await supabase
    .from("etapa")
    .insert(pasos.map((texto, i) => ({ tarea_id: tareaId, orden: i + 1, texto })));
  if (errInsertar) throw errInsertar;
}
