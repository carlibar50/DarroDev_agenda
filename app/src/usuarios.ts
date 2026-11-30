// Consultas de la gestión de usuarios del admin
import { llamarFuncion, supabase } from "./supabase";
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
type FilaAula = { id: number; nombre: string; tutor_id: string };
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
    return alumnos.length ? `Familiar de ${unirNombres(alumnos)}` : "Sin alumnos vinculados";
  }

  return filas.map(({ aula_id, ...u }) => ({ ...u, detalle: detalle({ aula_id, ...u }) }));
}

// La cuenta la borra la Edge Function eliminar-usuario (hace falta la service key).
// Si no se puede, lanza el error con el mensaje que manda la función (por ejemplo, un tutor que lleva un aula).
export async function eliminarUsuario(id: string) {
  const { error } = await llamarFuncion("eliminar-usuario", { id });
  if (error) throw new Error(error);
}
