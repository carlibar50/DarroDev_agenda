// Primera pantalla de la app, "¿Quién eres?": el usuario elige si entra como alumno o como adulto.
// Abajo van los créditos de ARASAAC, que la licencia pide mostrar en la app.
import { Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import Cabecera from "../componentes/Cabecera";
import Pictograma from "../componentes/Pictograma";
import { NombrePictograma } from "../pictogramas";
import { colores } from "../tema";

export default function QuienEres({ alumno, adulto }: { alumno: () => void; adulto: () => void }) {
  const { width, height } = useWindowDimensions();
  const enColumna = width < 700; // en el móvil en vertical una tarjeta debajo de la otra
  const compacta = enColumna || height < 600;

  return (
    <View style={[estilos.pantalla, { paddingHorizontal: compacta ? 20 : 64 }]}>
      <Cabecera textoVoz="¡Hola! ¿Quién eres? Pulsa Soy estudiante o Soy adulto." />
      <ScrollView contentContainerStyle={{ flexGrow: 1 }}>
        <Text style={[estilos.titulo, compacta && { fontSize: 32 }]} accessibilityRole="header">
          ¡Hola! ¿Quién eres?
        </Text>
        <View style={[estilos.tarjetas, enColumna && { flexDirection: "column" }]}>
          <Tarjeta titulo="Soy estudiante" subtitulo="Entra con tu foto" pictograma="alumno" color={colores.alumno} compacta={compacta} onPress={alumno} />
          <Tarjeta titulo="Soy adulto" subtitulo="Tutor, familia o administración" pictograma="adulto" color={colores.adulto} compacta={compacta} onPress={adulto} />
        </View>
        <Text style={estilos.creditos}>
          Pictogramas: Sergio Palao. Origen: ARASAAC (arasaac.org). Licencia: CC BY-NC-SA. Propiedad: Gobierno de Aragón.
        </Text>
      </ScrollView>
    </View>
  );
}

function Tarjeta({
  titulo,
  subtitulo,
  pictograma,
  color,
  compacta,
  onPress,
}: {
  titulo: string;
  subtitulo: string;
  pictograma: NombrePictograma;
  color: string;
  compacta: boolean;
  onPress: () => void;
}) {
  const circulo = compacta ? 110 : 190;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${titulo}. ${subtitulo}`}
      style={({ pressed }) => [estilos.tarjeta, pressed && { borderColor: colores.primario }]}
    >
      <View style={[estilos.circulo, { width: circulo, height: circulo, borderRadius: circulo / 2, backgroundColor: color }]}>
        <Pictograma nombre={pictograma} tamano={circulo * 0.6} />
      </View>
      <Text style={[estilos.tituloTarjeta, compacta && { fontSize: 28 }]}>{titulo}</Text>
      <Text style={estilos.subtituloTarjeta}>{subtitulo}</Text>
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  creditos: { marginTop: 32, fontSize: 14, lineHeight: 20, color: colores.textoSuave, textAlign: "center", maxWidth: 640, alignSelf: "center" },
  pantalla: { flex: 1, backgroundColor: colores.fondo, paddingTop: 40, paddingBottom: 40 },
  titulo: { fontSize: 44, fontWeight: "800", color: colores.texto, textAlign: "center", marginTop: 24 },
  tarjetas: { flex: 1, flexDirection: "row", gap: 24, marginTop: 40, width: "100%", maxWidth: 1100, alignSelf: "center" },
  tarjeta: {
    flex: 1,
    padding: 24,
    borderRadius: 28,
    borderWidth: 2,
    borderColor: colores.borde,
    backgroundColor: colores.tarjeta,
    alignItems: "center",
    justifyContent: "center",
  },
  circulo: { alignItems: "center", justifyContent: "center", marginBottom: 24 },
  tituloTarjeta: { fontSize: 34, fontWeight: "800", color: colores.texto, textAlign: "center" },
  subtituloTarjeta: { fontSize: 18, color: colores.textoSuave, textAlign: "center", marginTop: 8 },
});
