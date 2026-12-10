// Ventana para poner una imagen en el panel de la contraseña de un alumno, en lugar de otra.
// La imagen puede ser una foto de la galería o de la cámara (su mascota, algo que le gusta...),
// un pictograma de ARASAAC o una de las imágenes comunes del centro.
import { useEffect, useState } from "react";
import {
  AccessibilityInfo,
  ActivityIndicator,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from "react-native";
import Aviso from "../componentes/Aviso";
import Campo, { sinContornoWeb } from "../componentes/Campo";
import { ChipOpcion, TarjetaOpcion } from "../componentes/Seleccion";
import { ImagenContrasena, ImagenElegida, buscarPictogramas, elegirImagen, subirImagen } from "../imagenes";
import { colores } from "../tema";

type Origen = "galeria" | "camara" | "pictograma";

export default function AnadirImagen({
  visible,
  nombreAlumno,
  panel,
  comunes,
  huecoInicial,
  cerrar,
  anadir,
}: {
  visible: boolean;
  nombreAlumno: string;
  panel: ImagenContrasena[];
  comunes: ImagenContrasena[]; // imágenes comunes del centro
  huecoInicial: number | null; // posición del panel que se cambia (0 a 8), si se ha pulsado su lápiz
  cerrar: () => void;
  anadir: (hueco: number, imagen: ImagenContrasena) => void;
}) {
  const { width } = useWindowDimensions();
  const ancha = width >= 760;
  const [origen, setOrigen] = useState<Origen | null>(null);
  const [foto, setFoto] = useState<ImagenElegida | null>(null); // de la galería o la cámara, aún sin subir
  const [elegida, setElegida] = useState<ImagenContrasena | null>(null); // pictograma o imagen común
  const [nombre, setNombre] = useState("");
  const [hueco, setHueco] = useState<number | null>(huecoInicial);
  const [busqueda, setBusqueda] = useState("");
  const [resultados, setResultados] = useState<ImagenContrasena[]>([]);
  const [buscando, setBuscando] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [fallo, setFallo] = useState<string | null>(null);

  // Cada vez que se abre empieza de cero
  useEffect(() => {
    if (!visible) return;
    setOrigen(null);
    setFoto(null);
    setElegida(null);
    setNombre("");
    setHueco(huecoInicial);
    setBusqueda("");
    setResultados([]);
    setFallo(null);
  }, [visible, huecoInicial]);

  // Búsqueda en ARASAAC medio segundo después de dejar de escribir
  useEffect(() => {
    if (origen !== "pictograma" || busqueda.trim().length < 2) {
      setResultados([]);
      return;
    }
    let vigente = true;
    setBuscando(true);
    const t = setTimeout(async () => {
      try {
        const r = await buscarPictogramas(busqueda);
        if (vigente) setResultados(r);
      } catch {
        if (vigente) setFallo("No se ha podido buscar en ARASAAC. Revisa la conexión.");
      } finally {
        if (vigente) setBuscando(false);
      }
    }, 500);
    return () => {
      vigente = false;
      clearTimeout(t);
    };
  }, [busqueda, origen]);

  async function elegirOrigen(o: Origen) {
    setOrigen(o);
    setFallo(null);
    if (o === "pictograma") return;
    const imagen = await elegirImagen(o);
    if (imagen) {
      setFoto(imagen);
      setElegida(null);
    } else if (o === "camara") {
      setFallo("No se ha podido usar la cámara. Revisa que la aplicación tenga permiso.");
    }
  }

  function elegirPictograma(p: ImagenContrasena) {
    setElegida(p);
    setFoto(null);
    setNombre(p.nombre);
  }

  const vistaPrevia = foto?.uri ?? elegida?.imagen_url ?? null;
  const esComun = !!elegida?.id; // las comunes se comparten entre alumnos: su nombre no se cambia aquí

  async function confirmar() {
    if (guardando) return;
    let error: string | null = null;
    if (!vistaPrevia) error = "Elige una imagen.";
    else if (!esComun && !nombre.trim()) error = "Escribe el nombre de la imagen.";
    else if (hueco === null) error = "Elige qué imagen del panel cambia.";
    else if (elegida && panel.some((p, i) => i !== hueco && p.imagen_url === elegida.imagen_url)) {
      error = "Esa imagen ya está en el panel.";
    }
    if (error) {
      setFallo(error);
      AccessibilityInfo.announceForAccessibility(error);
      return;
    }

    setGuardando(true);
    try {
      let imagen: ImagenContrasena;
      if (foto) imagen = { nombre: nombre.trim(), imagen_url: await subirImagen("contrasenas", foto) };
      else if (esComun) imagen = elegida!;
      else imagen = { nombre: nombre.trim(), imagen_url: elegida!.imagen_url };
      anadir(hueco!, imagen);
    } catch (e) {
      setFallo(e instanceof Error ? e.message : "No se ha podido añadir la imagen.");
    } finally {
      setGuardando(false);
    }
  }

  // Imágenes comunes que todavía no están en el panel, para cuando no se ha buscado nada
  const comunesLibres = comunes.filter((c) => !panel.some((p) => p.imagen_url === c.imagen_url));
  const lista = busqueda.trim().length >= 2 ? resultados : comunesLibres;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={() => { if (!guardando) cerrar(); }}>
      <View style={estilos.velo}>
        <View style={estilos.ventana} role="dialog" aria-modal aria-label="Añadir imagen propia">
          <ScrollView contentContainerStyle={{ gap: 20, padding: ancha ? 36 : 20 }} keyboardShouldPersistTaps="handled">
            <View style={{ gap: 6 }}>
              <Text style={estilos.titulo} accessibilityRole="header">
                Añadir imagen propia
              </Text>
              <Text style={estilos.texto}>Puede ser una foto de su mascota, de algo que le guste o un dibujo.</Text>
            </View>

            <View style={[estilos.origenes, !ancha && { flexDirection: "column" }]} accessibilityRole="radiogroup">
              <TarjetaOpcion
                vertical
                titulo="De la galería"
                pictograma="galeria"
                subtitulo="Fotos de la tablet"
                color={colores.alumno}
                elegida={origen === "galeria"}
                onPress={() => elegirOrigen("galeria")}
              />
              <TarjetaOpcion
                vertical
                titulo="Hacer una foto"
                pictograma="camara"
                subtitulo="Con la cámara"
                color={colores.okFondo}
                elegida={origen === "camara"}
                onPress={() => elegirOrigen("camara")}
              />
              <TarjetaOpcion
                vertical
                titulo="Pictograma"
                pictograma="buscar"
                subtitulo="Buscar en ARASAAC"
                color={colores.okFondo}
                elegida={origen === "pictograma"}
                onPress={() => elegirOrigen("pictograma")}
              />
            </View>

            {origen === "pictograma" ? (
              <View style={{ gap: 12 }}>
                <TextInput
                  value={busqueda}
                  onChangeText={setBusqueda}
                  placeholder="Escribe una palabra: perro, bici, playa..."
                  placeholderTextColor={colores.bordeCampo}
                  accessibilityLabel="Buscar pictograma en ARASAAC"
                  autoCorrect={false}
                  style={[estilos.buscador, sinContornoWeb]}
                />
                <Text style={estilos.ayuda}>
                  {busqueda.trim().length >= 2
                    ? buscando
                      ? "Buscando..."
                      : resultados.length
                        ? "Pulsa el pictograma que quieras."
                        : "No hay pictogramas con esa palabra."
                    : "O elige una de las imágenes del centro:"}
                </Text>
                <View style={estilos.rejilla}>
                  {lista.map((p) => {
                    const marcada = elegida?.imagen_url === p.imagen_url;
                    return (
                      <Pressable
                        key={p.imagen_url}
                        onPress={() => elegirPictograma(p)}
                        accessibilityRole="radio"
                        accessibilityState={{ checked: marcada }}
                        accessibilityLabel={p.nombre}
                        style={[estilos.pictograma, marcada && estilos.pictogramaElegido]}
                      >
                        <Image source={{ uri: p.imagen_url }} style={{ width: 64, height: 64 }} resizeMode="contain" />
                        <Text style={estilos.nombrePictograma} numberOfLines={1}>
                          {p.nombre}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            ) : null}

            <View style={[{ gap: 20 }, ancha && { flexDirection: "row" }]}>
              <View style={{ gap: 8 }}>
                <Text style={estilos.etiqueta}>Vista previa</Text>
                <View style={estilos.previa}>
                  {vistaPrevia ? (
                    <Image source={{ uri: vistaPrevia }} style={estilos.imagenPrevia} resizeMode="cover" />
                  ) : (
                    <Text style={[estilos.ayuda, { textAlign: "center" }]}>Elige una imagen</Text>
                  )}
                </View>
              </View>

              <View style={{ flex: 1, gap: 16 }}>
                <Campo
                  etiqueta="Nombre de la imagen"
                  obligatorio
                  value={esComun ? elegida!.nombre : nombre}
                  onChangeText={setNombre}
                  editable={!esComun}
                  maxLength={40}
                  placeholder="Mi bici"
                />
                <Text style={estilos.ayuda}>
                  {esComun
                    ? "Es una imagen común del centro: su nombre no se cambia."
                    : `Se leerá en voz alta cuando ${nombreAlumno || "el estudiante"} la pulse.`}
                </Text>

                <Text style={estilos.etiqueta}>¿Qué imagen del panel cambia? *</Text>
                <View style={estilos.chips} accessibilityRole="radiogroup">
                  {panel.map((p, i) => (
                    <ChipOpcion key={i} texto={p.nombre} elegido={hueco === i} onPress={() => setHueco(i)} />
                  ))}
                </View>
                <Text style={estilos.ayuda}>El panel siempre tiene 9 imágenes.</Text>
              </View>
            </View>

            {fallo ? <Aviso titulo={fallo} /> : null}

            <View style={estilos.botones}>
              <Pressable
                onPress={cerrar}
                disabled={guardando}
                accessibilityRole="button"
                style={({ pressed }) => [estilos.boton, estilos.botonCancelar, pressed && { backgroundColor: colores.seleccionado }]}
              >
                <Text style={estilos.textoCancelar}>Cancelar</Text>
              </Pressable>
              <Pressable
                onPress={confirmar}
                disabled={guardando}
                accessibilityRole="button"
                accessibilityState={{ disabled: guardando, busy: guardando }}
                style={({ pressed }) => [estilos.boton, estilos.botonAnadir, (pressed || guardando) && { opacity: 0.8 }]}
              >
                {guardando ? <ActivityIndicator color={colores.primarioTexto} /> : null}
                <Text style={estilos.textoAnadir}>{guardando ? "Añadiendo..." : "Añadir al panel"}</Text>
              </Pressable>
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const estilos = StyleSheet.create({
  velo: { flex: 1, alignItems: "center", justifyContent: "center", padding: 16, backgroundColor: colores.velo },
  ventana: { width: "100%", maxWidth: 960, maxHeight: "100%", borderRadius: 28, backgroundColor: colores.fondo },
  titulo: { fontSize: 30, fontWeight: "800", color: colores.texto },
  texto: { fontSize: 17, color: colores.textoSuave },
  origenes: { flexDirection: "row", gap: 14 },
  buscador: {
    minHeight: 56,
    paddingHorizontal: 18,
    fontSize: 18,
    color: colores.texto,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: colores.bordeCampo,
    backgroundColor: colores.tarjeta,
  },
  rejilla: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  pictograma: {
    width: 104,
    alignItems: "center",
    gap: 6,
    padding: 10,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: colores.borde,
    backgroundColor: colores.tarjeta,
  },
  pictogramaElegido: { borderWidth: 3, borderColor: colores.primario, backgroundColor: colores.seleccionado },
  nombrePictograma: { fontSize: 14, fontWeight: "700", color: colores.texto },
  etiqueta: { fontSize: 18, fontWeight: "700", color: colores.texto },
  previa: {
    width: 180,
    height: 180,
    borderRadius: 24,
    borderWidth: 2,
    borderStyle: "dashed",
    borderColor: colores.borde,
    backgroundColor: colores.tarjeta,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
  },
  imagenPrevia: { width: 180, height: 180 },
  ayuda: { fontSize: 15, color: colores.textoSuave },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  botones: { flexDirection: "row", flexWrap: "wrap", gap: 14, justifyContent: "flex-end" },
  boton: {
    flexDirection: "row",
    gap: 10,
    minHeight: 60,
    minWidth: 200,
    paddingHorizontal: 24,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 18,
  },
  botonCancelar: { borderWidth: 2, borderColor: colores.primario, backgroundColor: colores.tarjeta },
  textoCancelar: { fontSize: 19, fontWeight: "700", color: colores.primario },
  botonAnadir: { backgroundColor: colores.primario },
  textoAnadir: { fontSize: 19, fontWeight: "800", color: colores.primarioTexto },
});
