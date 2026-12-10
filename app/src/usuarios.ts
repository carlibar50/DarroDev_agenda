// Consultas de la gestión de usuarios del admin
import { Rol, llamarFuncion, supabase } from "./supabase";
import { unirNombres } from "./texto";

export type RolGestionado = "alumno" | "tutor" | "familiar"; // los admins no salen en la lista

export type UsuarioLista = {
  id: string;
  nombre: string;
  apellidos: string;
  rol: RolGestionado;
  foto_url: string | null;
  detalle: string; // "Aula Sol", "Aula Sol y Aula Luna", "Familiar de Lucía Martín"...
};

type FilaUsuario = Omit<UsuarioLista, "detalle"> & { aula_id: number | null };
type FilaAula = { id: number; nombre: string; tutor_id: string | null };
type FilaVinculo = { familiar_id: string; alumno_id: string };

// Todos los usuarios menos los admins, con el texto que va debajo del nombre.
// La RLS deja al admin leer todos los usuarios, aulas y vínculos familiar-alumno.
export async function cargarUsuarios(): Promise<UsuarioLista[]> {
  const [usuarios, aulas, vinculos] = await Promise.all([
    supabase
      .from("usuario")
      .select("id, nombre, apellidos, rol, foto_url, aula_id")
      .neq("rol", "admin")
      .order("nombre")
      .order("apellidos"),
    supabase.from("aula").select("id, nombre, tutor_id").order("nombre"),
    supabase.from("familiar_alumno").select("familiar_id, alumno_id"),
  ]);
  if (usuarios.error) throw usuarios.error;
  if (aulas.error) throw aulas.error;
  if (vinculos.error) throw vinculos.error;

  const filas = usuarios.data as FilaUsuario[];
  const listaAulas = aulas.data as FilaAula[];
  const listaVinculos = vinculos.data as FilaVinculo[];
  const nombreCompleto = new Map(filas.map((u) => [u.id, `${u.nombre} ${u.apellidos}`]));

  function detalle(u: FilaUsuario) {
    if (u.rol === "alumno") return listaAulas.find((a) => a.id === u.aula_id)?.nombre ?? "Sin aula";
    if (u.rol === "tutor") {
      const suyas = listaAulas.filter((a) => a.tutor_id === u.id).map((a) => a.nombre);
      return suyas.length ? unirNombres(suyas) : "Sin aula";
    }
    const alumnos = listaVinculos
      .filter((v) => v.familiar_id === u.id)
      .map((v) => nombreCompleto.get(v.alumno_id))
      .filter((n): n is string => !!n);
    return alumnos.length ? `Familiar de ${unirNombres(alumnos)}` : "Sin estudiantes vinculados";
  }

  return filas.map(({ aula_id, ...u }) => ({ ...u, detalle: detalle({ aula_id, ...u }) }));
}

// La cuenta la borra la Edge Function eliminar-usuario (hace falta la service key).
// Si no se puede, lanza el error con el mensaje que manda la función (por ejemplo, un tutor que lleva un aula).
export async function eliminarUsuario(id: string) {
  const { error } = await llamarFuncion("eliminar-usuario", { id });
  if (error) throw new Error(error);
}

// ---- Alta de usuarios ----

export type AlumnoBuscable = {
  id: string;
  nombre: string;
  apellidos: string;
  foto_url: string | null;
  aula: string; // nombre del aula
  color: string | null; // color del aula
};

// Alumnos para el buscador de "¿De quién es familiar?"
export async function cargarAlumnos(): Promise<AlumnoBuscable[]> {
  const [alumnos, aulas] = await Promise.all([
    supabase.from("usuario").select("id, nombre, apellidos, foto_url, aula_id").eq("rol", "alumno").order("nombre"),
    supabase.from("aula").select("id, nombre, color"),
  ]);
  if (alumnos.error) throw alumnos.error;
  if (aulas.error) throw aulas.error;
  const listaAulas = aulas.data as { id: number; nombre: string; color: string }[];
  return (alumnos.data as (Omit<AlumnoBuscable, "aula" | "color"> & { aula_id: number | null })[]).map(
    ({ aula_id, ...a }) => {
      const aula = listaAulas.find((x) => x.id === aula_id);
      return { ...a, aula: aula?.nombre ?? "Sin aula", color: aula?.color ?? null };
    }
  );
}

// Lo que se manda a la Edge Function crear-usuario (ver el comentario de la función)
export type DatosAlta = {
  rol: Rol;
  nombre: string;
  apellidos: string;
  foto_url?: string | null;
  email?: string;
  password?: string;
  aulas?: number[]; // tutor
  alumnos?: string[]; // familiar
  parentesco?: string; // familiar
  aula_id?: number; // alumno
  panel?: (number | { nombre: string; imagen_url: string })[]; // alumno con imágenes
  secuencia_posiciones?: number[]; // alumno con imágenes
};

export async function crearUsuario(datos: DatosAlta): Promise<string> {
  const { data, error } = await llamarFuncion<{ id: string }>("crear-usuario", datos);
  if (error || !data) throw new Error(error ?? "No se ha podido crear el usuario.");
  return data.id;
}
