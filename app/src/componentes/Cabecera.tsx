// Cabecera de las pantallas: botón Volver a la izquierda (opcional), "Mi agenda" en el centro
// y a la derecha el botón que lee la pantalla en voz alta
import * as Speech from "expo-speech";
import { useEffect } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { colores } from "../tema";
import Pictograma from "./Pictograma";

export default function Cabecera({
  textoVoz,
  conMarca = true,
  volver,
}: {
  textoVoz: string;
  conMarca?: boolean;
  volver?: () => void;
}) {
  // Si se cambia de pantalla mientras habla, se calla
  useEffect(() => {
    return () => {
      Speech.stop();
    };
  }, []);

  async function leer() {
    await Speech.stop();
    Speech.speak(textoVoz, { language: "es-ES" });
  }

  return (
    <View style={estilos.cabecera}>
      {volver ? (
        <Pressable
          onPress={volver}
          accessibilityRole="button"
          accessibilityLabel="Volver"
          style={({ pressed }) => [estilos.botonVolver, pressed && { borderColor: colores.primario }]}
        >
          <Pictograma nombre="volver" tamano={28} />
          <Text style={estilos.textoVolver}>Volver</Text>
        </Pressable>
      ) : null}
      {conMarca ? (
        <View style={estilos.marca}>
          <Pictograma nombre="agenda" tamano={28} />
          <Text style={estilos.textoMarca}>Mi agenda</Text>
        </View>
      ) : null}
      <Pressable
        onPress={leer}
        accessibilityRole="button"
        accessibilityLabel="Escuchar pantalla"
        style={({ pressed }) => [estilos.botonVoz, pressed && { borderColor: colores.primario }]}
      >
        <Pictograma nombre="escuchar" tamano={28} />
        <Text style={estilos.textoBoton}>Escuchar</Text>
      </Pressable>
    </View>
  );
}

const estilos = StyleSheet.create({
  cabecera: { height: 64, alignItems: "center", justifyContent: "center" },
  marca: { flexDirection: "row", alignItems: "center", gap: 10 },
  textoMarca: { fontSize: 22, fontWeight: "700", color: colores.primario },
  botonVolver: {
    position: "absolute",
    left: 0,
    height: 64,
    paddingHorizontal: 24,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderRadius: 32,
    borderWidth: 2,
    borderColor: colores.borde,
    backgroundColor: colores.tarjeta,
  },
  textoVolver: { fontSize: 22, fontWeight: "700", color: colores.primario },
  botonVoz: {
    position: "absolute",
    right: 0,
    height: 64,
    paddingHorizontal: 24,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderRadius: 32,
    borderWidth: 2,
    borderColor: colores.borde,
    backgroundColor: colores.tarjeta,
  },
  textoBoton: { fontSize: 22, fontWeight: "700", color: colores.primario },
});