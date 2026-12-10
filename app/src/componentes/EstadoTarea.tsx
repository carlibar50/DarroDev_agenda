// Estado de una tarea para familia y tutor. Se dice con símbolo y con texto, no solo con el color:
// Pendiente, Empezada, Hecha y Retrasada (ámbar: ni verde ni rojo).
import { StyleSheet, Text, View } from "react-native";
import { EstadoVisible } from "../agenda";
import { colores } from "../tema";
import MarcaRetraso from "./MarcaRetraso";

export const ESTADO_VISIBLE: Record<EstadoVisible, { texto: string; simbolo: string; color: string; fondo?: string; borde?: string }> = {
  pendiente: { texto: "Pendiente", simbolo: "○", color: colores.textoSuave },
  en_curso: { texto: "Empezada", simbolo: "▶", color: colores.primario },
  hecha: { texto: "Hecha", simbolo: "✔", color: colores.ok },
  retrasada: { texto: "Retrasada", simbolo: "⚠", color: colores.retrasoTexto, fondo: colores.retraso, borde: colores.retrasoBorde },
};

export default function EstadoTarea({ estado }: { estado: EstadoVisible }) {
  const e = ESTADO_VISIBLE[estado];
  return (
    <View style={e.fondo ? [estilos.etiqueta, { backgroundColor: e.fondo, borderColor: e.borde }] : undefined}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
        {estado === "retrasada" ? <MarcaRetraso color={e.color} tamano={20} /> : null}
        <Text style={[estilos.texto, { color: e.color }]}>
          {estado === "retrasada" ? "" : `${e.simbolo} `}
          {e.texto}
        </Text>
      </View>
    </View>
  );
}

const estilos = StyleSheet.create({
  etiqueta: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: 10, borderWidth: 2 },
  texto: { fontSize: 17, fontWeight: "800" },
});
