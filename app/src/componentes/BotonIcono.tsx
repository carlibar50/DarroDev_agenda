// Botón cuadrado solo con pictograma (editar, borrar...). La etiqueta es lo que lee el lector de pantalla
import { Pressable, StyleSheet } from "react-native";
import { colores } from "../tema";
import Pictograma from "./Pictograma";
import { NombrePictograma } from "../pictogramas";

export default function BotonIcono({ etiqueta, pictograma, onPress }: { etiqueta: string; pictograma: NombrePictograma; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={etiqueta}
      style={({ pressed }) => [estilos.boton, pressed && { borderColor: colores.primario }]}
    >
      <Pictograma nombre={pictograma} tamano={22} />
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  boton: {
    width: 48,
    height: 48,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: colores.borde,
    backgroundColor: colores.tarjeta,
    alignItems: "center",
    justifyContent: "center",
  },
});
