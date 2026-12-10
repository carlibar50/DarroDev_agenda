// Botones comunes de las pantallas de tareas: el principal (morado), el secundario (borde morado),
// "Volver" arriba a la izquierda y la barra de abajo con Cancelar / Guardar.
import { ReactNode } from "react";
import { Pressable, StyleProp, StyleSheet, Text, View, ViewStyle } from "react-native";
import { colores } from "../tema";
import Pictograma from "./Pictograma";
import { NombrePictograma } from "../pictogramas";

type PropsBoton = {
  texto: string;
  onPress: () => void;
  etiqueta?: string; // lo que lee el lector de pantalla si es distinto del texto
  desactivado?: boolean;
  ocupado?: boolean;
  peligro?: boolean;
  pequeno?: boolean;
  pictograma?: NombrePictograma; // dibujo ARASAAC a la izquierda del texto
  estilo?: StyleProp<ViewStyle>;
};

// El pictograma va sobre una ficha blanca para que se vea igual sobre cualquier color de botón
function Ficha({ nombre, pequeno }: { nombre: NombrePictograma; pequeno?: boolean }) {
  const lado = pequeno ? 34 : 40;
  return (
    <View style={[estilos.ficha, { width: lado, height: lado }]} aria-hidden>
      <Pictograma nombre={nombre} tamano={lado - 6} />
    </View>
  );
}

export function BotonPrincipal({ texto, onPress, etiqueta, desactivado, ocupado, peligro, pequeno, pictograma, estilo }: PropsBoton) {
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
      <View style={estilos.contenido}>
        {pictograma ? <Ficha nombre={pictograma} pequeno={pequeno} /> : null}
        <Text style={[estilos.textoPrincipal, pequeno && { fontSize: 17 }]}>{texto}</Text>
      </View>
    </Pressable>
  );
}

export function BotonSecundario({ texto, onPress, etiqueta, desactivado, peligro, pequeno, pictograma, estilo }: PropsBoton) {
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
      <View style={estilos.contenido}>
        {pictograma ? <Ficha nombre={pictograma} pequeno={pequeno} /> : null}
        <Text style={[estilos.textoSecundario, pequeno && { fontSize: 16 }, { color }]}>{texto}</Text>
      </View>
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
  contenido: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10 },
  ficha: { borderRadius: 10, backgroundColor: "#FFFFFF", borderWidth: 1, borderColor: "#D9D6F5", alignItems: "center", justifyContent: "center" },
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
