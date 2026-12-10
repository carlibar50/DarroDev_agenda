// Confirmación después de crear un usuario: resumen de lo guardado y qué hacer después
import { useEffect } from "react";
import { AccessibilityInfo, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { colores } from "../tema";

export type ResumenAlta = {
  nombre: string; // solo el nombre ("Lucas ya puede entrar")
  filas: { etiqueta: string; valor: string }[];
};

export default function UsuarioCreado({
  resumen,
  verLista,
  crearOtro,
}: {
  resumen: ResumenAlta;
  verLista: () => void;
  crearOtro: () => void;
}) {
  useEffect(() => {
    AccessibilityInfo.announceForAccessibility(`Usuario creado. ${resumen.nombre} ya puede entrar en la aplicación.`);
  }, [resumen.nombre]);

  return (
    <ScrollView contentContainerStyle={estilos.centro}>
      <View style={estilos.check} aria-hidden>
        <Text style={estilos.textoCheck}>✓</Text>
      </View>
      <Text style={estilos.titulo} accessibilityRole="header">
        Usuario creado
      </Text>
      <Text style={estilos.texto}>{resumen.nombre} ya puede entrar en la aplicación.</Text>

      <View style={estilos.tarjeta}>
        {resumen.filas.map((f, i) => (
          <View key={f.etiqueta} style={[estilos.fila, i > 0 && estilos.separador]}>
            <Text style={estilos.etiqueta}>{f.etiqueta}</Text>
            <Text style={estilos.valor}>{f.valor}</Text>
          </View>
        ))}
      </View>

      <View style={estilos.botones}>
        <Pressable
          onPress={verLista}
          accessibilityRole="button"
          style={({ pressed }) => [estilos.boton, estilos.botonLista, pressed && { backgroundColor: colores.seleccionado }]}
        >
          <Text style={estilos.textoLista}>Ver lista de usuarios</Text>
        </Pressable>
        <Pressable
          onPress={crearOtro}
          accessibilityRole="button"
          style={({ pressed }) => [estilos.boton, estilos.botonOtro, pressed && { opacity: 0.8 }]}
        >
          <Text style={estilos.textoOtro}>Crear otro usuario</Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}

const estilos = StyleSheet.create({
  centro: { flexGrow: 1, alignItems: "center", justifyContent: "center", gap: 14, padding: 24 },
  check: {
    width: 110,
    height: 110,
    borderRadius: 55,
    backgroundColor: colores.adulto,
    alignItems: "center",
    justifyContent: "center",
  },
  textoCheck: { fontSize: 56, fontWeight: "800", color: colores.primarioTexto },
  titulo: { fontSize: 36, fontWeight: "800", color: colores.texto, textAlign: "center", marginTop: 8 },
  texto: { fontSize: 18, color: colores.textoSuave, textAlign: "center" },
  tarjeta: {
    width: "100%",
    maxWidth: 640,
    marginTop: 16,
    paddingHorizontal: 24,
    paddingVertical: 8,
    borderRadius: 24,
    borderWidth: 2,
    borderColor: colores.borde,
    backgroundColor: colores.tarjeta,
  },
  fila: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", gap: 12, paddingVertical: 16 },
  separador: { borderTopWidth: 1, borderColor: colores.borde },
  etiqueta: { fontSize: 17, color: colores.textoSuave },
  valor: { flexShrink: 1, fontSize: 17, fontWeight: "800", color: colores.texto, textAlign: "right" },
  botones: { flexDirection: "row", flexWrap: "wrap", gap: 14, width: "100%", maxWidth: 640, marginTop: 12 },
  boton: { flexGrow: 1, flexBasis: 240, minHeight: 60, alignItems: "center", justifyContent: "center", borderRadius: 18 },
  botonLista: { borderWidth: 2, borderColor: colores.primario, backgroundColor: colores.tarjeta },
  textoLista: { fontSize: 19, fontWeight: "700", color: colores.primario },
  botonOtro: { backgroundColor: colores.primario },
  textoOtro: { fontSize: 19, fontWeight: "800", color: colores.primarioTexto },
});
