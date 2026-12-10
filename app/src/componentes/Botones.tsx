// Botones comunes de las pantallas de tareas: el principal (morado), el secundario (borde morado),
// "Volver" arriba a la izquierda y la barra de abajo con Cancelar / Guardar.
import { ReactNode } from "react";
import { Pressable, StyleProp, StyleSheet, Text, View, ViewStyle } from "react-native";
import { colores } from "../tema";
import Pictograma from "./Pictograma";

type PropsBoton = {
  texto: string;
  onPress: () => void;
  etiqueta?: string; // lo que lee el lector de pantalla si es distinto del texto
  desactivado?: boolean;
  ocupado?: boolean;
  peligro?: boolean;
  pequeno?: boolean;
  estilo?: StyleProp<ViewStyle>;
};

export function BotonPrincipal({ texto, onPress, etiqueta, desactivado, ocupado, peligro, pequeno, estilo }: PropsBoton) {
  const apagado = !!desactivado || !!ocupado;
  return (
    <Pressable
      onPress={onPress}
      disabled={apagado}
      accessibilityRole="button"
      accessibilityLabel={etiqueta ?? texto}
      accessibilityState={{ disabled: apagado, busy: !!ocupado }}
      style={({ pressed }) => [
        estilos.principal,
        pequeno && estilos.pequeno,
        peligro && { backgroundColor: colores.error },
        (pressed || apagado) && { opacity: 0.7 },
        estilo,
      ]}
    >
      <Text style={[estilos.textoPrincipal, pequeno && { fontSize: 17 }]}>{texto}</Text>
    </Pressable>
  );
}

export function BotonSecundario({ texto, onPress, etiqueta, desactivado, peligro, pequeno, estilo }: PropsBoton) {
  const color = peligro ? colores.error : colores.primario;
  return (
    <Pressable
      onPress={onPress}
      disabled={desactivado}
      accessibilityRole="button"
      accessibilityLabel={etiqueta ?? texto}
      accessibilityState={{ disabled: !!desactivado }}
      style={({ pressed }) => [
        estilos.secundario,
        pequeno && estilos.pequeno,
        { borderColor: color },
        pressed && { backgroundColor: peligro ? colores.peligroSuave : colores.seleccionado },
        desactivado && { opacity: 0.45 },
        estilo,
      ]}
    >
      <Text style={[estilos.textoSecundario, pequeno && { fontSize: 16 }, { color }]}>{texto}</Text>
    </Pressable>
  );
}

export function Volver({ onPress, texto = "Volver" }: { onPress: () => void; texto?: string }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={texto} style={estilos.volver}>
      <Pictograma nombre="volver" tamano={28} />
      <Text style={estilos.textoVolver}>← {texto}</Text>
    </Pressable>
  );
}

// Barra fija abajo del formulario
export function Pie({ ancha, izquierda, children }: { ancha: boolean; izquierda?: ReactNode; children: ReactNode }) {
  return (
    <View style={[estilos.pie, { paddingHorizontal: ancha ? 44 : 20 }]}>
      <View style={[{ flex: 1 }, !ancha && { flexBasis: "100%" }]}>{izquierda}</View>
      {children}
    </View>
  );
}

const estilos = StyleSheet.create({
  principal: {
    minHeight: 56,
    paddingHorizontal: 28,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 16,
    backgroundColor: colores.primario,
  },
  textoPrincipal: { fontSize: 19, fontWeight: "800", color: colores.primarioTexto, textAlign: "center" },
  secundario: {
    minHeight: 56,
    paddingHorizontal: 24,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 16,
    borderWidth: 2,
    backgroundColor: colores.tarjeta,
  },
  textoSecundario: { fontSize: 19, fontWeight: "700", textAlign: "center" },
  pequeno: { minHeight: 48, paddingHorizontal: 16, borderRadius: 14 },
  volver: { flexDirection: "row", alignItems: "center", gap: 8, minHeight: 48, alignSelf: "flex-start" },
  textoVolver: { fontSize: 19, fontWeight: "700", color: colores.primario },
  pie: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 16,
    paddingVertical: 16,
    borderTopWidth: 2,
    borderColor: colores.borde,
    backgroundColor: colores.tarjeta,
  },
});
