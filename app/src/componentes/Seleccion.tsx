// Piezas comunes de los formularios del admin: el título numerado de cada paso, las tarjetas
// grandes para elegir una opción (rol, cómo entra) y los chips (aulas, parentesco).
// Lo elegido se marca con borde morado, fondo claro y un círculo con ✓, no solo con el color.
import { ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { colores } from "../tema";
import Pictograma from "./Pictograma";
import { NombrePictograma } from "../pictogramas";

export function TituloPaso({ numero, texto }: { numero: number; texto: string }) {
  return (
    <View style={estilos.titulo}>
      <View style={estilos.numero}>
        <Text style={estilos.textoNumero}>{numero}</Text>
      </View>
      <Text style={estilos.textoTitulo} accessibilityRole="header">
        {texto}
      </Text>
    </View>
  );
}

// Círculo morado con ✓ en la esquina de lo que está elegido
export function MarcaElegido() {
  return (
    <View style={estilos.marca} aria-hidden>
      <Text style={estilos.textoMarca}>✓</Text>
    </View>
  );
}

export function TarjetaOpcion({
  titulo,
  subtitulo,
  color,
  pictograma,
  elegida,
  onPress,
  vertical = false,
  multiple = false,
}: {
  titulo: string;
  subtitulo?: string;
  color: string; // fondo del círculo del pictograma
  pictograma?: NombrePictograma;
  elegida: boolean;
  onPress: () => void;
  vertical?: boolean; // pictograma encima del texto ("Con texto" / "Con imágenes")
  multiple?: boolean; // casilla en vez de opción única
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole={multiple ? "checkbox" : "radio"}
      accessibilityState={{ checked: elegida }}
      accessibilityLabel={subtitulo ? `${titulo}. ${subtitulo}` : titulo}
      style={({ pressed }) => [
        estilos.tarjeta,
        vertical && estilos.tarjetaVertical,
        elegida && estilos.tarjetaElegida,
        pressed && !elegida && { backgroundColor: colores.seleccionado },
      ]}
    >
      <View style={[estilos.circulo, { backgroundColor: color }]}>
        <Pictograma nombre={pictograma} tamano={30} />
      </View>
      <View style={vertical ? { alignItems: "center" } : { flex: 1 }}>
        <Text style={[estilos.tituloTarjeta, vertical && { textAlign: "center" }]}>{titulo}</Text>
        {subtitulo ? (
          <Text style={[estilos.subtitulo, vertical && { textAlign: "center" }]}>{subtitulo}</Text>
        ) : null}
      </View>
      {elegida ? <MarcaElegido /> : null}
    </Pressable>
  );
}

export function ChipOpcion({
  texto,
  elegido,
  onPress,
  color,
  multiple = false,
  detalle,
}: {
  texto: string;
  elegido: boolean;
  onPress: () => void;
  color?: string; // punto de color delante (el color del aula)
  multiple?: boolean;
  detalle?: string; // lo que lee el lector de pantalla además del texto
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole={multiple ? "checkbox" : "radio"}
      accessibilityState={{ checked: elegido }}
      accessibilityLabel={detalle ? `${texto}. ${detalle}` : texto}
      style={({ pressed }) => [
        estilos.chip,
        elegido && estilos.chipElegido,
        pressed && !elegido && { backgroundColor: colores.seleccionado },
      ]}
    >
      {color ? <View style={[estilos.punto, { backgroundColor: color }]} /> : null}
      <Text style={estilos.textoChip}>{texto}</Text>
      {elegido ? <Text style={estilos.checkChip}>✓</Text> : null}
    </Pressable>
  );
}

// Recuadro con información o un aviso suave dentro de un formulario
export function Nota({ children }: { children: ReactNode }) {
  return (
    <View style={estilos.nota}>
      <Text style={estilos.textoNota}>{children}</Text>
    </View>
  );
}

const estilos = StyleSheet.create({
  titulo: { flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 4 },
  numero: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colores.alumno,
    alignItems: "center",
    justifyContent: "center",
  },
  textoNumero: { fontSize: 18, fontWeight: "800", color: colores.texto },
  textoTitulo: { flexShrink: 1, fontSize: 24, fontWeight: "800", color: colores.texto },
  marca: {
    position: "absolute",
    top: -10,
    right: -10,
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: colores.primario,
    borderWidth: 2,
    borderColor: colores.tarjeta,
    alignItems: "center",
    justifyContent: "center",
  },
  textoMarca: { fontSize: 16, fontWeight: "800", color: colores.primarioTexto },
  tarjeta: {
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
    minHeight: 84,
    padding: 14,
    borderRadius: 20,
    borderWidth: 2,
    borderColor: colores.borde,
    backgroundColor: colores.tarjeta,
  },
  tarjetaVertical: { flex: 1, flexDirection: "column", justifyContent: "center", gap: 10, minHeight: 150, paddingVertical: 20 },
  tarjetaElegida: { borderWidth: 3, borderColor: colores.primario, backgroundColor: colores.seleccionado },
  circulo: { width: 56, height: 56, borderRadius: 28, alignItems: "center", justifyContent: "center" },
  tituloTarjeta: { fontSize: 20, fontWeight: "800", color: colores.texto },
  subtitulo: { fontSize: 15, color: colores.textoSuave, marginTop: 2 },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    minHeight: 50,
    paddingHorizontal: 18,
    borderRadius: 25,
    borderWidth: 2,
    borderColor: colores.borde,
    backgroundColor: colores.tarjeta,
  },
  chipElegido: { borderWidth: 3, borderColor: colores.primario, backgroundColor: colores.seleccionado },
  punto: { width: 22, height: 22, borderRadius: 11 },
  textoChip: { fontSize: 17, fontWeight: "700", color: colores.texto },
  checkChip: { fontSize: 17, fontWeight: "800", color: colores.primario },
  nota: {
    padding: 16,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: colores.borde,
    backgroundColor: colores.tarjeta,
  },
  textoNota: { fontSize: 16, lineHeight: 23, color: colores.textoSuave },
});
