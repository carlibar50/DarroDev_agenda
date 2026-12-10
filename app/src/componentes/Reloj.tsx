// La hora en grande (09:42) en las pantallas del alumno, con los colores de su tema
import { StyleSheet, Text, View } from "react-native";
import { Paleta } from "../temaAlumno";

export default function Reloj({ hora, p, escala }: { hora: string; p: Paleta; escala: number }) {
  return (
    <View style={[estilo, { backgroundColor: p.tarjeta, borderColor: p.borde }]} accessibilityLabel={`Son las ${hora}`}>
      <Text style={{ color: p.primario, fontSize: Math.round(18 * escala) }} aria-hidden>
        ◷
      </Text>
      <Text style={{ color: p.texto, fontWeight: "800", fontSize: Math.round(20 * escala), fontVariant: ["tabular-nums"] }}>{hora}</Text>
    </View>
  );
}

const estilo = StyleSheet.create({
  reloj: { flexDirection: "row", alignItems: "center", gap: 8, minHeight: 52, paddingHorizontal: 18, borderRadius: 26, borderWidth: 2 },
}).reloj;
