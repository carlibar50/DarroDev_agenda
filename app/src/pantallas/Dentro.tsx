// Pantalla PROVISIONAL después de entrar, hasta que existan las pantallas de cada rol
import { Pressable, StyleSheet, Text, View } from "react-native";
import Cabecera from "../componentes/Cabecera";
import { Perfil, Rol, supabase } from "../supabase";
import { colores } from "../tema";

const NOMBRE_ROL: Record<Rol, string> = { admin: "Administración", tutor: "Tutor", familiar: "Familia", alumno: "Alumno" };

export default function Dentro({ perfil, salir }: { perfil: Perfil; salir: () => void }) {
  async function cerrarSesion() {
    await supabase.auth.signOut();
    salir();
  }

  const texto = `Has entrado con el perfil de ${NOMBRE_ROL[perfil.rol]}.`;

  return (
    <View style={estilos.pantalla}>
      <Cabecera textoVoz={`Hola, ${perfil.nombre}. ${texto}`} />
      <View style={estilos.centro}>
        <Text style={estilos.titulo} accessibilityRole="header">
          Hola, {perfil.nombre}
        </Text>
        <Text style={estilos.texto}>{texto}</Text>
        <Pressable
          onPress={cerrarSesion}
          accessibilityRole="button"
          accessibilityLabel="Salir"
          style={({ pressed }) => [estilos.boton, pressed && { opacity: 0.8 }]}
        >
          <Text style={estilos.textoBoton}>Salir</Text>
        </Pressable>
      </View>
    </View>
  );
}

const estilos = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: colores.fondo, paddingTop: 40, paddingHorizontal: 20 },
  centro: { flex: 1, alignItems: "center", justifyContent: "center", gap: 16 },
  titulo: { fontSize: 40, fontWeight: "800", color: colores.texto, textAlign: "center" },
  texto: { fontSize: 20, color: colores.textoSuave, textAlign: "center" },
  boton: {
    marginTop: 24,
    minWidth: 200,
    minHeight: 64,
    borderRadius: 32,
    backgroundColor: colores.primario,
    alignItems: "center",
    justifyContent: "center",
  },
  textoBoton: { fontSize: 24, fontWeight: "800", color: colores.primarioTexto },
});
