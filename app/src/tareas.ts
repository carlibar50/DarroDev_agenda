// Consultas de tareas de la agenda
import { supabase } from "./supabase";

export type TipoTarea = "personal" | "escolar"; // personal = en casa, escolar = en el cole

export type TareaDelDia = {
  asignacionId: number;
  alumnoId: string;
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
  tarea: { nombre: string };
};

// Fecha en formato "AAAA-MM-DD" con la hora del dispositivo (toISOString usaría UTC y de noche cambiaría de día)
export function fechaLocal(d: Date) {
  const mes = String(d.getMonth() + 1).padStart(2, "0");
  const dia = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${mes}-${dia}`;
}

// Cuándo toca una asignación un día concreto:
//  - sin dias_semana: todos los días de fecha_inicio a fecha_fin (si no hay fecha_fin, solo el día fecha_inicio)
//  - con dias_semana: esos días de la semana (1 = lunes ... 7 = domingo) desde fecha_inicio hasta fecha_fin (o sin fin)
function tocaEseDia(a: FilaAsignacion, fecha: string, diaSemana: number) {
  if (a.fecha_inicio > fecha) return false;
  if (!a.dias_semana) return (a.fecha_fin ?? a.fecha_inicio) >= fecha;
  return (a.fecha_fin === null || a.fecha_fin >= fecha) && a.dias_semana.includes(diaSemana);
}

// Tareas de hoy de un tipo para varios alumnos, ordenadas por hora. Las tareas borradas (eliminada_en) no salen.
// La RLS ya hace que cada adulto solo reciba las de sus alumnos.
export async function tareasDeHoy(alumnos: string[], tipo: TipoTarea): Promise<TareaDelDia[]> {
  if (alumnos.length === 0) return [];
  const ahora = new Date();
  const hoy = fechaLocal(ahora);
  const diaSemana = ahora.getDay() === 0 ? 7 : ahora.getDay();

  const { data, error } = await supabase
    .from("asignacion")
    .select("id, alumno_id, hora_inicio, hora_fin, dias_semana, fecha_inicio, fecha_fin, tarea!inner(nombre)")
    .in("alumno_id", alumnos)
    .eq("tarea.tipo", tipo)
    .is("tarea.eliminada_en", null)
    .lte("fecha_inicio", hoy)
    .order("hora_inicio");
  if (error) throw error;

  return (data as unknown as FilaAsignacion[])
    .filter((a) => tocaEseDia(a, hoy, diaSemana))
    .map((a) => ({
      asignacionId: a.id,
      alumnoId: a.alumno_id,
      nombre: a.tarea.nombre,
      horaInicio: a.hora_inicio.slice(0, 5),
      horaFin: a.hora_fin.slice(0, 5),
    }));
}
