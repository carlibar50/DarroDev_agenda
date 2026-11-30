// Cabecera de las pantallas: "Mi agenda" en el centro y a la derecha el botón que lee la pantalla en voz alta
import * as Speech from "expo-speech";
import { useEffect } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { colores } from "../tema";
import Pictograma from "./Pictograma";

export default function Cabecera({ textoVoz, conMarca = true }: { textoVoz: string; conMarca?: boolean }) {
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
      {conMarca ? (
        <View style={estilos.marca}>
          <Pictograma tamano={28} />
          <Text style={estilos.textoMarca}>Mi agenda</Text>
        </View>
      ) : null}
      <Pressable
        onPress={leer}
        accessibilityRole="button"
        accessibilityLabel="Escuchar"
        style={({ pressed }) => [estilos.botonVoz, pressed && { borderColor: colores.primario }]}
      >
        <Pictograma tamano={28} />
      </Pressable>
    </View>
  );
}

const estilos = StyleSheet.create({
  cabecera: { height: 64, alignItems: "center", justifyContent: "center" },
  marca: { flexDirection: "row", alignItems: "center", gap: 10 },
  textoMarca: { fontSize: 22, fontWeight: "700", color: colores.primario },
  botonVoz: {
    position: "absolute",
    right: 0,
    width: 64,
    height: 64,
    borderRadius: 32,
    borderWidth: 2,
    borderColor: colores.borde,
    backgroundColor: colores.tarjeta,
    alignItems: "center",
    justifyContent: "center",
  },
});
