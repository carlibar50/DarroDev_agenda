// Consultas de la gestión de aulas del admin. La RLS solo deja crear, cambiar y borrar aulas al admin.
// Un aula puede no tener tutor todavía: se le pone después, al crear el tutor o editando el aula.
import { supabase } from "./supabase";

// Colores para reconocer cada aula (en el login del alumno y en las listas)
export const COLORES_AULA = ["#FFC236", "#20B49E", "#8E80E0", "#F26A5A", "#5A9BD5", "#E07A9B"];

export type AulaAdmin = {
  id: number;
  nombre: string;
  curso: string;
  color: string;
  tutor_id: string | null;
  tutor: string | null; // nombre y apellidos del tutor, o null si aún no tiene
  alumnos: number; // cuántos alumnos tiene
};

export type Tutor = { id: string; nombre: string; apellidos: string; foto_url: string | null };

type FilaAula = Omit<AulaAdmin, "tutor" | "alumnos">;

export async function cargarAulas(): Promise<AulaAdmin[]> {
  const [aulas, personas] = await Promise.all([
    supabase.from("aula").select("id, nombre, curso, color, tutor_id").order("nombre"),
    supabase.from("usuario").select("id, nombre, apellidos, rol, aula_id").in("rol", ["tutor", "alumno"]),
  ]);
  if (aulas.error) throw aulas.error;
  if (personas.error) throw personas.error;
  const filas = personas.data as { id: string; nombre: string; apellidos: string; rol: string; aula_id: number | null }[];
  return (aulas.data as FilaAula[]).map((a) => {
    const tutor = filas.find((p) => p.id === a.tutor_id);
    return {
      ...a,
      tutor: tutor ? `${tutor.nombre} ${tutor.apellidos}` : null,
      alumnos: filas.filter((p) => p.rol === "alumno" && p.aula_id === a.id).length,
    };
  });
}

export async function cargarTutores(): Promise<Tutor[]> {
  const { data, error } = await supabase
    .from("usuario")
    .select("id, nombre, apellidos, foto_url")
    .eq("rol", "tutor")
    .order("nombre")
    .order("apellidos");
  if (error) throw error;
  return data as Tutor[];
}

export type DatosAula = { nombre: string; curso: string; color: string; tutor_id: string | null };

// Sin id crea un aula nueva; con id cambia la que ya existe
export async function guardarAula(datos: DatosAula, id?: number) {
  const { error } = id
    ? await supabase.from("aula").update(datos).eq("id", id)
    : await supabase.from("aula").insert(datos);
  if (error) throw new Error("No se ha podido guardar el aula. Revisa la conexión y vuelve a intentarlo.");
}

// La base de datos no deja borrar un aula con alumnos (se quedarían sin aula y no podrían entrar).
// Si tiene alumnos, primero se pasan al aula "destino".
export async function eliminarAula(aula: AulaAdmin, destino?: number) {
  if (destino) {
    const { error } = await supabase.from("usuario").update({ aula_id: destino }).eq("aula_id", aula.id);
    if (error) throw new Error("No se han podido cambiar de aula los estudiantes. No se ha eliminado nada.");
  }
  const { error } = await supabase.from("aula").delete().eq("id", aula.id);
  if (error) {
    throw new Error(
      error.code === "23503"
        ? `${aula.nombre} todavía tiene estudiantes. Elige a qué aula pasan antes de eliminarla.`
        : `No se ha podido eliminar ${aula.nombre}.`
    );
  }
}
