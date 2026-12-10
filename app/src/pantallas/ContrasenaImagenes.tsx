// Contraseña de imágenes de un alumno: el panel (4, 6 o 9 imágenes) que verá al entrar y la secuencia
// de 3 o 4 que tiene que pulsar. Cada alumno puede tener sus propias imágenes en el panel.
// Esta pantalla solo cambia el borrador; se guarda todo junto al pulsar "Guardar usuario".
import { useState } from "react";
import { AccessibilityInfo, Image, Pressable, StyleSheet, Text, View } from "react-native";
import BotonIcono from "../componentes/BotonIcono";
import Pictograma from "../componentes/Pictograma";
import { Nota } from "../componentes/Seleccion";
import { ImagenContrasena, esPictogramaArasaac } from "../imagenes";
import { colores } from "../tema";
import AnadirImagen from "./AnadirImagen";

export default function ContrasenaImagenes({
  nombreAlumno,
  panel,
  secuencia,
  comunes,
  ancha,
  cambiarPanel,
  cambiarSecuencia,
}: {
  nombreAlumno: string;
  panel: ImagenContrasena[]; // 4, 6 o 9, según lo que se haya elegido en el paso anterior
  secuencia: number[]; // posiciones del panel (0 a 8) en el orden de la contraseña
  comunes: ImagenContrasena[];
  ancha: boolean;
  cambiarPanel: (panel: ImagenContrasena[]) => void;
  cambiarSecuencia: (secuencia: number[]) => void;
}) {
  const [anadiendo, setAnadiendo] = useState(false);
  const [huecoInicial, setHuecoInicial] = useState<number | null>(null);

  function pulsar(i: number) {
    if (secuencia.includes(i)) {
      AccessibilityInfo.announceForAccessibility(`${panel[i].nombre} ya está en la contraseña.`);
      return;
    }
    if (secuencia.length >= 4) {
      AccessibilityInfo.announceForAccessibility("La contraseña ya tiene 4 imágenes. Borra la última para cambiarla.");
      return;
    }
    cambiarSecuencia([...secuencia, i]);
    AccessibilityInfo.announceForAccessibility(`${secuencia.length + 1}: ${panel[i].nombre}`);
  }

  function abrir(hueco: number | null) {
    setHuecoInicial(hueco);
    setAnadiendo(true);
  }

  function anadir(hueco: number, imagen: ImagenContrasena) {
    const nuevo = [...panel];
    nuevo[hueco] = imagen;
    cambiarPanel(nuevo);
    // Si la imagen cambiada estaba en la contraseña, sale de ella
    if (secuencia.includes(hueco)) {
      cambiarSecuencia(secuencia.filter((s) => s !== hueco));
      AccessibilityInfo.announceForAccessibility("La imagen cambiada estaba en la contraseña y se ha quitado de ella.");
    }
    setAnadiendo(false);
  }

  return (
    <View style={[estilos.cuerpo, ancha && { flexDirection: "row" }]}>
      <View style={[{ gap: 20 }, ancha && { width: 380 }]}>
        <Text style={estilos.instrucciones}>
          Pulsa en orden de 3 a 4 imágenes del panel. {nombreAlumno} las pulsará así para entrar.
        </Text>

        <View style={{ gap: 10 }}>
          <Text style={estilos.subtitulo}>Su contraseña</Text>
          <View style={estilos.huecos} accessible accessibilityLabel={`Contraseña: ${secuencia.map((s) => panel[s].nombre).join(", ") || "vacía"}`}>
            {[0, 1, 2, 3].map((n) => {
              const pos = secuencia[n];
              const imagen = pos !== undefined ? panel[pos] : null;
              return (
                <View key={n} style={[estilos.hueco, !imagen && estilos.huecoVacio]}>
                  {imagen ? (
                    <>
                      <Image source={{ uri: imagen.imagen_url }} style={estilos.imagenHueco} resizeMode="contain" />
                      <Text style={estilos.nombreHueco} numberOfLines={1}>
                        {imagen.nombre}
                      </Text>
                    </>
                  ) : (
                    <Text style={estilos.textoVacio}>{n === 3 ? "4\n(opcional)" : n + 1}</Text>
                  )}
                </View>
              );
            })}
          </View>
          <Pressable
            onPress={() => cambiarSecuencia(secuencia.slice(0, -1))}
            disabled={!secuencia.length}
            accessibilityRole="button"
            accessibilityState={{ disabled: !secuencia.length }}
            style={({ pressed }) => [
              estilos.botonBorrar,
              !secuencia.length && { opacity: 0.5 },
              pressed && { backgroundColor: colores.seleccionado },
            ]}
          >
            <Text style={estilos.textoBorrar}>⌫ Borrar la última</Text>
          </Pressable>
        </View>

        <Nota>
          Las imágenes que no están en la contraseña también salen al entrar. Así no es tan fácil de adivinar.
        </Nota>
        <Nota>
          Después de 5 intentos fallidos seguidos, la entrada de {nombreAlumno} se bloquea 10 minutos.
        </Nota>
      </View>

      <View style={{ flex: 1, gap: 14 }}>
        <View style={estilos.cabeceraPanel}>
          <View style={{ flex: 1, minWidth: 220 }}>
            <Text style={estilos.subtitulo}>
              Panel de {nombreAlumno} <Text style={estilos.ayuda}>({panel.length} imágenes)</Text>
            </Text>
            <Text style={estilos.ayuda}>Son las imágenes que verá {nombreAlumno} al entrar. Toca el lápiz para cambiar una.</Text>
          </View>
          <Pressable
            onPress={() => abrir(null)}
            accessibilityRole="button"
            style={({ pressed }) => [estilos.botonAnadir, pressed && { backgroundColor: colores.seleccionado }]}
          >
            <Text style={estilos.textoAnadir}>+ Añadir imagen propia</Text>
          </Pressable>
        </View>

        <View style={estilos.rejilla}>
          {panel.map((imagen, i) => {
            const orden = secuencia.indexOf(i);
            const propia = !esPictogramaArasaac(imagen.imagen_url);
            return (
              <View key={i} style={[estilos.casilla, ancha ? { width: "31.5%" } : { width: "48%" }]}>
                <Pressable
                  onPress={() => pulsar(i)}
                  accessibilityRole="button"
                  accessibilityLabel={
                    orden >= 0 ? `${imagen.nombre}, número ${orden + 1} de la contraseña` : `Añadir ${imagen.nombre} a la contraseña`
                  }
                  style={({ pressed }) => [
                    estilos.tarjeta,
                    orden >= 0 && estilos.tarjetaElegida,
                    pressed && orden < 0 && { backgroundColor: colores.seleccionado },
                  ]}
                >
                  <View>
                    <Image source={{ uri: imagen.imagen_url }} style={estilos.imagen} resizeMode="contain" />
                    {propia ? (
                      <View style={estilos.insignia} aria-hidden>
                        <Pictograma nombre="camara" tamano={16} />
                      </View>
                    ) : null}
                  </View>
                  <Text style={estilos.nombre} numberOfLines={2}>
                    {imagen.nombre}
                  </Text>
                </Pressable>
                {orden >= 0 ? (
                  <View style={estilos.numero} aria-hidden>
                    <Text style={estilos.textoNumero}>{orden + 1}</Text>
                  </View>
                ) : null}
                <View style={estilos.lapiz}>
                  <BotonIcono etiqueta={`Cambiar ${imagen.nombre}`} pictograma="editar" onPress={() => abrir(i)} />
                </View>
              </View>
            );
          })}
        </View>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <Pictograma nombre="camara" tamano={22} />
          <Text style={[estilos.ayuda, { flex: 1 }]}>Imagen subida por el centro o la familia · Sin marca: pictograma de ARASAAC</Text>
        </View>
      </View>

      <AnadirImagen
        visible={anadiendo}
        nombreAlumno={nombreAlumno}
        panel={panel}
        comunes={comunes}
        huecoInicial={huecoInicial}
        cerrar={() => setAnadiendo(false)}
        anadir={anadir}
      />
    </View>
  );
}

const estilos = StyleSheet.create({
  cuerpo: { gap: 32 },
  instrucciones: { fontSize: 18, lineHeight: 26, color: colores.textoSuave },
  subtitulo: { fontSize: 19, fontWeight: "800", color: colores.texto },
  ayuda: { fontSize: 15, fontWeight: "400", color: colores.textoSuave },
  huecos: {
    flexDirection: "row",
    gap: 10,
    padding: 14,
    borderRadius: 20,
    borderWidth: 2,
    borderColor: colores.borde,
    backgroundColor: colores.tarjeta,
  },
  hueco: {
    flex: 1,
    aspectRatio: 0.85,
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    padding: 6,
    borderRadius: 14,
    backgroundColor: colores.seleccionado,
  },
  huecoVacio: { borderWidth: 2, borderStyle: "dashed", borderColor: colores.borde, backgroundColor: colores.tarjeta },
  imagenHueco: { width: "70%", aspectRatio: 1 },
  nombreHueco: { fontSize: 14, fontWeight: "700", color: colores.texto },
  textoVacio: { fontSize: 15, color: colores.textoSuave, textAlign: "center" },
  botonBorrar: {
    alignSelf: "flex-end",
    minHeight: 50,
    paddingHorizontal: 20,
    justifyContent: "center",
    borderRadius: 25,
    borderWidth: 2,
    borderColor: colores.borde,
    backgroundColor: colores.tarjeta,
  },
  textoBorrar: { fontSize: 17, fontWeight: "700", color: colores.primario },
  cabeceraPanel: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 12 },
  botonAnadir: {
    minHeight: 50,
    paddingHorizontal: 20,
    justifyContent: "center",
    borderRadius: 25,
    borderWidth: 2,
    borderColor: colores.primario,
    backgroundColor: colores.tarjeta,
  },
  textoAnadir: { fontSize: 17, fontWeight: "700", color: colores.primario },
  rejilla: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  casilla: { position: "relative" },
  tarjeta: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    minHeight: 96,
    padding: 14,
    paddingRight: 60,
    borderRadius: 20,
    borderWidth: 2,
    borderColor: colores.borde,
    backgroundColor: colores.tarjeta,
  },
  tarjetaElegida: { borderWidth: 3, borderColor: colores.primario, backgroundColor: colores.seleccionado },
  imagen: { width: 64, height: 64, borderRadius: 14 },
  insignia: {
    position: "absolute",
    right: -6,
    bottom: -6,
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: colores.borde,
    backgroundColor: colores.tarjeta,
    alignItems: "center",
    justifyContent: "center",
  },
  nombre: { flex: 1, fontSize: 18, fontWeight: "800", color: colores.texto },
  numero: {
    position: "absolute",
    top: -10,
    left: -10,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colores.primario,
    borderWidth: 2,
    borderColor: colores.tarjeta,
    alignItems: "center",
    justifyContent: "center",
  },
  textoNumero: { fontSize: 16, fontWeight: "800", color: colores.primarioTexto },
  lapiz: { position: "absolute", top: 8, right: 8 },
});
