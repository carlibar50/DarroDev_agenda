// Ventana para elegir la imagen de una tarea o de un paso: un pictograma de ARASAAC (lo normal)
// o una foto de la galería o de la cámara (se sube a la carpeta del usuario en Storage).
import { useEffect, useState } from "react";
import { AccessibilityInfo, ActivityIndicator, Image, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions } from "react-native";
import Aviso from "../componentes/Aviso";
import { BotonPrincipal, BotonSecundario } from "../componentes/Botones";
import { sinContornoWeb } from "../componentes/Campo";
import { TarjetaOpcion } from "../componentes/Seleccion";
import { ImagenContrasena, ImagenElegida, buscarPictogramas, elegirImagen, subirImagen } from "../imagenes";
import { colores } from "../tema";

type Origen = "pictograma" | "galeria" | "camara";

export default function ImagenTarea({
  visible,
  titulo,
  busquedaInicial,
  miId,
  cerrar,
  elegida,
}: {
  visible: boolean;
  titulo: string;
  busquedaInicial: string; // el nombre de la tarea o del paso, para empezar ya buscando
  miId: string;
  cerrar: () => void;
  elegida: (url: string) => void;
}) {
  const { width } = useWindowDimensions();
  const ancha = width >= 760;
  const [origen, setOrigen] = useState<Origen>("pictograma");
  const [busqueda, setBusqueda] = useState("");
  const [resultados, setResultados] = useState<ImagenContrasena[]>([]);
  const [buscando, setBuscando] = useState(false);
  const [pictograma, setPictograma] = useState<string | null>(null);
  const [foto, setFoto] = useState<ImagenElegida | null>(null);
  const [subiendo, setSubiendo] = useState(false);
  const [fallo, setFallo] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) return;
    setOrigen("pictograma");
    setBusqueda(busquedaInicial.trim());
    setPictograma(null);
    setFoto(null);
    setFallo(null);
  }, [visible, busquedaInicial]);

  // Búsqueda en ARASAAC medio segundo después de dejar de escribir
  useEffect(() => {
    if (!visible || origen !== "pictograma" || busqueda.trim().length < 2) {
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
  }, [busqueda, origen, visible]);

  async function elegirOrigen(o: Origen) {
    setOrigen(o);
    setFallo(null);
    if (o === "pictograma") return;
    const imagen = await elegirImagen(o);
    if (imagen) {
      setFoto(imagen);
      setPictograma(null);
    } else if (o === "camara") {
      setFallo("No se ha podido usar la cámara. Revisa que la aplicación tenga permiso.");
    }
  }

  async function confirmar() {
    if (subiendo) return;
    if (pictograma) return elegida(pictograma);
    if (!foto) {
      const texto = "Elige una imagen.";
      setFallo(texto);
      AccessibilityInfo.announceForAccessibility(texto);
      return;
    }
    setSubiendo(true);
    try {
      elegida(await subirImagen(`tareas/${miId}`, foto));
    } catch (e) {
      setFallo(e instanceof Error ? e.message : "No se ha podido subir la foto.");
    } finally {
      setSubiendo(false);
    }
  }

  const previa = foto?.uri ?? pictograma;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={() => { if (!subiendo) cerrar(); }}>
      <View style={estilos.velo}>
        <View style={estilos.ventana} role="dialog" aria-modal aria-label={titulo}>
          <ScrollView contentContainerStyle={{ gap: 20, padding: ancha ? 36 : 20 }} keyboardShouldPersistTaps="handled">
            <Text style={estilos.titulo} accessibilityRole="header">
              {titulo}
            </Text>

            <View style={[{ flexDirection: "row", gap: 14 }, !ancha && { flexDirection: "column" }]} accessibilityRole="radiogroup">
              <TarjetaOpcion vertical pictograma="buscar" titulo="Pictograma" subtitulo="Buscar en ARASAAC" color={colores.alumno} elegida={origen === "pictograma"} onPress={() => elegirOrigen("pictograma")} />
              <TarjetaOpcion vertical pictograma="galeria" titulo="De la galería" subtitulo="Una foto guardada" color={colores.okFondo} elegida={origen === "galeria"} onPress={() => elegirOrigen("galeria")} />
              <TarjetaOpcion vertical pictograma="camara" titulo="Hacer una foto" subtitulo="Con la cámara" color={colores.okFondo} elegida={origen === "camara"} onPress={() => elegirOrigen("camara")} />
            </View>

            {origen === "pictograma" ? (
              <View style={{ gap: 12 }}>
                <TextInput
                  value={busqueda}
                  onChangeText={setBusqueda}
                  placeholder="Escribe una palabra: lavar, comer, mochila..."
                  placeholderTextColor={colores.bordeCampo}
                  accessibilityLabel="Buscar pictograma en ARASAAC"
                  autoCorrect={false}
                  style={[estilos.buscador, sinContornoWeb]}
                />
                <Text style={estilos.ayuda}>
                  {busqueda.trim().length < 2
                    ? "Escribe al menos dos letras."
                    : buscando
                      ? "Buscando..."
                      : resultados.length
                        ? "Pulsa el pictograma que quieras."
                        : "No hay pictogramas con esa palabra."}
                </Text>
                <View style={estilos.rejilla}>
                  {resultados.map((p) => {
                    const marcada = pictograma === p.imagen_url;
                    return (
                      <Pressable
                        key={p.imagen_url}
                        onPress={() => {
                          setPictograma(p.imagen_url);
                          setFoto(null);
                          setFallo(null);
                        }}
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
                <Text style={estilos.ayuda}>Pictogramas de Sergio Palao para ARASAAC (CC BY-NC-SA).</Text>
              </View>
            ) : null}

            {previa ? (
              <View style={{ gap: 8 }}>
                <Text style={estilos.etiqueta}>Vista previa</Text>
                <Image source={{ uri: previa }} style={estilos.previa} resizeMode="cover" />
              </View>
            ) : null}

            {fallo ? <Aviso titulo={fallo} /> : null}

            <View style={estilos.botones}>
              <BotonSecundario pictograma="no" texto="Cancelar" onPress={cerrar} desactivado={subiendo} />
              <BotonPrincipal pictograma="correcto" texto={subiendo ? "Subiendo..." : "Usar esta imagen"} onPress={confirmar} ocupado={subiendo} />
              {subiendo ? <ActivityIndicator color={colores.primario} /> : null}
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const estilos = StyleSheet.create({
  velo: { flex: 1, alignItems: "center", justifyContent: "center", padding: 16, backgroundColor: colores.velo },
  ventana: { width: "100%", maxWidth: 900, maxHeight: "100%", borderRadius: 28, backgroundColor: colores.fondo },
  titulo: { fontSize: 30, fontWeight: "800", color: colores.texto },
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
  previa: { width: 160, height: 160, borderRadius: 20, backgroundColor: colores.tarjeta },
  ayuda: { fontSize: 15, color: colores.textoSuave },
  botones: { flexDirection: "row", flexWrap: "wrap", gap: 14, justifyContent: "flex-end", alignItems: "center" },
});
