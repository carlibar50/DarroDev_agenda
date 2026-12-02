// Todo lo que ve el admin después de entrar: el menú y, a la derecha, la pantalla elegida
// (lista de usuarios, crear usuario o aulas)
import { useState } from "react";
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import MenuLateral, { BarraSuperior } from "../componentes/MenuLateral";
import { Perfil, supabase } from "../supabase";
import { colores } from "../tema";
import AltaUsuario from "./AltaUsuario";
import AulasAdmin from "./AulasAdmin";
import UsuarioCreado, { ResumenAlta } from "./UsuarioCreado";
import UsuariosAdmin from "./UsuariosAdmin";

type Vista = "usuarios" | "alta" | "creado" | "aulas";

export default function PanelAdmin({ perfil, salir }: { perfil: Perfil; salir: () => void }) {
  const { width } = useWindowDimensions();
  const ancha = width >= 900;
  const [vista, setVista] = useState<Vista>("usuarios");
  const [resumen, setResumen] = useState<ResumenAlta | null>(null);
  // Cambia cada vez que se abre el formulario, para que "Crear otro usuario" empiece vacío
  const [altaN, setAltaN] = useState(0);

  async function cerrarSesion() {
    await supabase.auth.signOut();
    salir();
  }

  function abrirAlta() {
    setAltaN((n) => n + 1);
    setVista("alta");
  }

  let contenido;
  if (vista === "alta") {
    contenido = (
      <AltaUsuario
        key={altaN}
        volver={() => setVista("usuarios")}
        irAAulas={() => setVista("aulas")}
        creado={(r) => {
          setResumen(r);
          setVista("creado");
        }}
      />
    );
  } else if (vista === "creado" && resumen) {
    contenido = <UsuarioCreado resumen={resumen} verLista={() => setVista("usuarios")} crearOtro={abrirAlta} />;
  } else if (vista === "aulas") {
    contenido = <AulasAdmin ancha={ancha} irACrearUsuario={abrirAlta} />;
  } else {
    contenido = <UsuariosAdmin ancha={ancha} crear={abrirAlta} />;
  }

  // El formulario de alta ocupa toda la pantalla, como en el diseño
  if (vista === "alta") return <View style={{ flex: 1, backgroundColor: colores.fondo }}>{contenido}</View>;

  return (
    <View style={{ flex: 1, flexDirection: ancha ? "row" : "column", backgroundColor: colores.fondo }}>
      {ancha ? (
        <MenuLateral
          opciones={[
            { texto: "Usuarios", pictograma: "usuarios", activa: vista === "usuarios" || vista === "creado", onPress: () => setVista("usuarios") },
            { texto: "Crear usuario", pictograma: "nuevo", onPress: abrirAlta },
            { texto: "Aulas", pictograma: "aula", activa: vista === "aulas", onPress: () => setVista("aulas") },
          ]}
          nombre={`${perfil.nombre} ${perfil.apellidos}`}
          detalle="Administración"
          colorAvatar={colores.administracion}
          fotoUrl={perfil.foto_url}
          cerrarSesion={cerrarSesion}
        />
      ) : (
        <>
          <BarraSuperior cerrarSesion={cerrarSesion} />
          {/* En el móvil no hay menú lateral: pestañas para cambiar entre usuarios y aulas */}
          <View style={estilos.pestanas} accessibilityRole="tablist">
            {(["usuarios", "aulas"] as const).map((v) => {
              const activa = vista === v || (v === "usuarios" && vista === "creado");
              return (
                <Pressable
                  key={v}
                  onPress={() => setVista(v)}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: activa }}
                  style={[estilos.pestana, activa && estilos.pestanaActiva]}
                >
                  <Text style={[estilos.textoPestana, activa && { color: colores.primario, fontWeight: "800" }]}>
                    {v === "usuarios" ? "Usuarios" : "Aulas"}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </>
      )}
      <View style={{ flex: 1 }}>{contenido}</View>
    </View>
  );
}

const estilos = StyleSheet.create({
  pestanas: { flexDirection: "row", gap: 8, paddingHorizontal: 20, paddingTop: 16 },
  pestana: {
    flex: 1,
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 14,
    borderWidth: 2,
    borderColor: colores.borde,
    backgroundColor: colores.tarjeta,
  },
  pestanaActiva: { borderColor: colores.primario, backgroundColor: colores.seleccionado },
  textoPestana: { fontSize: 17, fontWeight: "700", color: colores.textoSuave },
});
