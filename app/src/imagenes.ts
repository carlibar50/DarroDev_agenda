// Fotos e imágenes: elegirlas de la galería o la cámara, subirlas al bucket "imagenes" de Supabase
// y buscar pictogramas en ARASAAC.
import * as ImagePicker from "expo-image-picker";
import { supabase } from "./supabase";

export type ImagenElegida = { uri: string; base64: string; tipo: string };

// Imagen del panel de la contraseña: una que ya está en la base de datos (id) o una nueva
// que todavía no se ha guardado (se guarda al crear el usuario)
export type ImagenContrasena = { id?: number; nombre: string; imagen_url: string };

export const esPictogramaArasaac = (url: string) => url.includes("arasaac.org");

// Abre la galería o la cámara. Devuelve null si se cancela o no hay permiso.
export async function elegirImagen(origen: "galeria" | "camara"): Promise<ImagenElegida | null> {
  const opciones: ImagePicker.ImagePickerOptions = {
    mediaTypes: ["images"],
    allowsEditing: true,
    aspect: [1, 1],
    quality: 0.6,
    base64: true,
  };
  if (origen === "camara") {
    const permiso = await ImagePicker.requestCameraPermissionsAsync();
    if (!permiso.granted) return null;
  }
  const resultado =
    origen === "camara" ? await ImagePicker.launchCameraAsync(opciones) : await ImagePicker.launchImageLibraryAsync(opciones);
  const imagen = resultado.canceled ? null : resultado.assets[0];
  if (!imagen?.base64) return null;
  return { uri: imagen.uri, base64: imagen.base64, tipo: imagen.mimeType ?? "image/jpeg" };
}

function aBytes(base64: string) {
  const binario = atob(base64);
  const bytes = new Uint8Array(binario.length);
  for (let i = 0; i < binario.length; i++) bytes[i] = binario.charCodeAt(i);
  return bytes;
}

// Sube la imagen con un nombre aleatorio (no se puede adivinar) y devuelve su dirección pública
// "tareas/<id del usuario>" es la carpeta de las fotos de las tareas: cada tutor o familiar solo puede subir a la suya
export async function subirImagen(carpeta: "usuarios" | "contrasenas" | `tareas/${string}`, imagen: ImagenElegida): Promise<string> {
  const extension = imagen.tipo === "image/png" ? "png" : imagen.tipo === "image/webp" ? "webp" : "jpg";
  const nombre = `${carpeta}/${Date.now()}-${Math.random().toString(36).slice(2, 10)}.${extension}`;
  const { error } = await supabase.storage
    .from("imagenes")
    .upload(nombre, aBytes(imagen.base64), { contentType: imagen.tipo, upsert: false });
  if (error) throw new Error("No se ha podido subir la imagen. Revisa la conexión y vuelve a intentarlo.");
  return supabase.storage.from("imagenes").getPublicUrl(nombre).data.publicUrl;
}

// Imágenes comunes del centro (las que no son propias de ningún alumno)
export async function cargarImagenesComunes(): Promise<ImagenContrasena[]> {
  const { data, error } = await supabase
    .from("imagen_contrasena")
    .select("id, nombre, imagen_url")
    .is("alumno_id", null)
    .order("id");
  if (error) throw error;
  return data as ImagenContrasena[];
}

// Busca pictogramas en ARASAAC (pictogramas de Sergio Palao, licencia CC BY-NC-SA)
export async function buscarPictogramas(texto: string): Promise<ImagenContrasena[]> {
  const q = texto.trim();
  if (q.length < 2) return [];
  const respuesta = await fetch(`https://api.arasaac.org/v1/pictograms/es/search/${encodeURIComponent(q)}`);
  if (respuesta.status === 404) return []; // ARASAAC contesta 404 cuando no encuentra nada
  if (!respuesta.ok) throw new Error("ARASAAC no responde");
  const lista = (await respuesta.json()) as { _id: number; keywords?: { keyword: string }[] }[];
  return lista.slice(0, 12).map((p) => ({
    nombre: mayuscula(p.keywords?.[0]?.keyword ?? q),
    imagen_url: `https://static.arasaac.org/pictograms/${p._id}/${p._id}_300.png`,
  }));
}

const mayuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
