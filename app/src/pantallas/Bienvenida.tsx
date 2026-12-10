// Primera pantalla de la app: bienvenida y botón para entrar
import { Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import Cabecera from "../componentes/Cabecera";
import Pictograma from "../componentes/Pictograma";
import { colores } from "../tema";

export default function Bienvenida({ entrar }: { entrar: () => void }) {
  const { width, height } = useWindowDimensions();
  const compacta = width < 700 || height < 600;
  const logo = compacta ? 130 : 180;

  return (
    <View style={[estilos.pantalla, { paddingHorizontal: compacta ? 20 : 64 }]}>
      <Cabecera conMarca={false} textoVoz="Te damos la bienvenida a Mi agenda. Pulsa Entrar para empezar." />
      <ScrollView contentContainerStyle={estilos.centro}>
        <View style={[estilos.logo, { width: logo, height: logo, borderRadius: logo / 2 }]}>
          <Pictograma tamano={logo * 0.55} />
        </View>
        <Text style={[estilos.saludo, compacta && { fontSize: 20 }]}>Te damos la bienvenida a</Text>
        <Text style={[estilos.titulo, compacta && { fontSize: 44 }]} accessibilityRole="header">
          Mi agenda
        </Text>
        <Pressable
          onPress={entrar}
          accessibilityRole="button"
          accessibilityLabel="Entrar"
          style={({ pressed }) => [estilos.boton, pressed && { opacity: 0.8 }]}
        >
          <Text style={estilos.textoBoton}>Entrar</Text>
        </Pressable>
      </ScrollView>
    </View>
  );
}

const estilos = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: colores.fondo, paddingTop: 40, paddingBottom: 40 },
  centro: { flexGrow: 1, alignItems: "center", justifyContent: "center", paddingVertical: 24 },
  logo: { backgroundColor: colores.primario, alignItems: "center", justifyContent: "center", marginBottom: 32 },
  saludo: { fontSize: 24, color: colores.textoSuave, textAlign: "center" },
  titulo: { fontSize: 60, fontWeight: "800", color: colores.texto, textAlign: "center", marginTop: 4 },
  boton: {
    marginTop: 48,
    minWidth: 260,
    minHeight: 72,
    paddingHorizontal: 48,
    borderRadius: 36,
    backgroundColor: colores.primario,
    alignItems: "center",
    justifyContent: "center",
  },
  textoBoton: { fontSize: 28, fontWeight: "800", color: colores.primarioTexto },
});
