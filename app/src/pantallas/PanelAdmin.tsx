// Todo lo que ve el admin después de entrar: el menú y, a la derecha, la gestión de usuarios
import { View, useWindowDimensions } from "react-native";
import MenuLateral, { BarraSuperior } from "../componentes/MenuLateral";
import { Perfil, supabase } from "../supabase";
import { colores } from "../tema";
import UsuariosAdmin from "./UsuariosAdmin";

// La pantalla de crear usuario todavía no existe
const pendiente = () => {};

export default function PanelAdmin({ perfil, salir }: { perfil: Perfil; salir: () => void }) {
  const { width } = useWindowDimensions();
  const ancha = width >= 900;

  async function cerrarSesion() {
    await supabase.auth.signOut();
    salir();
  }

  return (
    <View style={{ flex: 1, flexDirection: ancha ? "row" : "column", backgroundColor: colores.fondo }}>
      {ancha ? (
        <MenuLateral
          opciones={[
            { texto: "Usuarios", activa: true, onPress: () => {} },
            { texto: "Crear usuario", onPress: pendiente },
          ]}
          nombre={`${perfil.nombre} ${perfil.apellidos}`}
          detalle="Administración"
          colorAvatar={colores.administracion}
          fotoUrl={perfil.foto_url}
          cerrarSesion={cerrarSesion}
        />
      ) : (
        <BarraSuperior cerrarSesion={cerrarSesion} />
      )}
      <View style={{ flex: 1 }}>
        <UsuariosAdmin ancha={ancha} crear={pendiente} />
      </View>
    </View>
  );
}
