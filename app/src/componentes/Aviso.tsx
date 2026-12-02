// Aviso dentro de la pantalla: rojo para errores y verde para confirmar que algo ha ido bien
import { StyleSheet, Text, View } from "react-native";
import { colores } from "../tema";
import Pictograma from "./Pictograma";

export default function Aviso({ titulo, detalle, tipo = "error" }: { titulo: string; detalle?: string; tipo?: "error" | "ok" }) {
  const color = tipo === "error" ? colores.error : colores.ok;
  return (
    <View
      style={[estilos.aviso, { borderColor: color, backgroundColor: tipo === "error" ? colores.errorFondo : colores.okFondo }]}
      accessibilityRole="alert"
      accessibilityLiveRegion={tipo === "error" ? "assertive" : "polite"}
    >
      <Pictograma nombre={tipo === "error" ? "no" : "correcto"} tamano={32} />
      <View style={{ flex: 1, gap: 4 }}>
        <Text style={[estilos.titulo, { color }]}>{titulo}</Text>
        {detalle ? <Text style={estilos.detalle}>{detalle}</Text> : null}
      </View>
    </View>
  );
}

const estilos = StyleSheet.create({
  aviso: { flexDirection: "row", alignItems: "center", gap: 12, padding: 18, borderRadius: 16, borderWidth: 2 },
  titulo: { fontSize: 19, fontWeight: "700" },
  detalle: { fontSize: 16, color: colores.texto },
});
