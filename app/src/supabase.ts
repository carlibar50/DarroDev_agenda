import AsyncStorage from "@react-native-async-storage/async-storage";
import { createClient } from "@supabase/supabase-js";
import { Platform } from "react-native";

// Las claves van en app/.env (ver .env.example)
// La anon key puede ir en la app, lo que protege los datos es la RLS
const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const clave = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

if (!url || !clave) {
  throw new Error("Faltan EXPO_PUBLIC_SUPABASE_URL y EXPO_PUBLIC_SUPABASE_ANON_KEY en app/.env");
}

export const supabase = createClient(url, clave, {
  auth: {
    storage: Platform.OS === "web" ? undefined : AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});

export type Rol = "admin" | "tutor" | "familiar" | "alumno";

export type Perfil = {
  id: string;
  nombre: string;
  apellidos: string;
  rol: Rol;
  foto_url: string | null;
  aula_id: number | null;
};

export type Aula = { id: number; nombre: string; curso: string };
export type Alumno = { id: string; nombre: string; apellidos: string; foto_url: string | null };
export type AlumnoLogin = {
  id: string;
  nombre: string;
  foto_url: string | null;
  tipo_contrasena: "imagenes" | "texto";
};
export type ImagenPanel = { posicion: number; imagen_id: number; nombre: string; imagen_url: string };

export async function cargarPerfil(): Promise<Perfil | null> {
  const { data: sesion } = await supabase.auth.getUser();
  if (!sesion.user) return null;
  const { data } = await supabase
    .from("usuario")
    .select("id, nombre, apellidos, rol, foto_url, aula_id")
    .eq("id", sesion.user.id)
    .maybeSingle();
  return (data as Perfil) ?? null;
}

// Llama a una edge function y si falla devuelve el mensaje de error que manda la funcion
// Si la función responde con error, "detalle" trae el resto de lo que ha contestado
export async function llamarFuncion<T>(
  nombre: string,
  cuerpo: Record<string, unknown>
): Promise<{ data?: T; error?: string; detalle?: Record<string, unknown> }> {
  const { data, error } = await supabase.functions.invoke(nombre, { body: cuerpo });
  if (!error) return { data: data as T };
  try {
    const detalle = await (error as { context?: Response }).context?.json();
    return { error: detalle?.error ?? error.message, detalle };
  } catch {
    return { error: error.message };
  }
}
