// Menú de las pantallas de los adultos.
// En pantallas anchas (tablet, ordenador) es una columna a la izquierda: "Mi agenda", las opciones,
// y abajo quién ha entrado y el botón de cerrar sesión. En el móvil se queda en una barra arriba.
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { colores } from "../tema";
import Avatar from "./Avatar";
import Confirmacion from "./Confirmacion";
import Pictograma from "./Pictograma";
import { NombrePictograma } from "../pictogramas";

export type OpcionMenu = { texto: string; pictograma?: NombrePictograma; activa?: boolean; onPress: () => void };

export default function MenuLateral({
  opciones,
  nombre,
  detalle,
  colorAvatar,
  fotoUrl,
  cerrarSesion,
}: {
  opciones: OpcionMenu[];
  nombre: string;
  detalle: string;
  colorAvatar: string;
  fotoUrl?: string | null;
  cerrarSesion: () => void | Promise<void>;
}) {
  return (
    <View style={estilos.menu}>
      <Marca />
      <View style={estilos.opciones}>
        {opciones.map((o) => (
          <Pressable
            key={o.texto}
            onPress={o.onPress}
            accessibilityRole="button"
            accessibilityState={{ selected: !!o.activa }}
            style={({ pressed }) => [estilos.opcion, o.activa && estilos.opcionActiva, pressed && { opacity: 0.7 }]}
          >
            <Pictograma nombre={o.pictograma} tamano={22} />
            <Text style={[estilos.textoOpcion, o.activa && estilos.textoOpcionActiva]}>{o.texto}</Text>
          </Pressable>
        ))}
      </View>

      <View style={{ flex: 1 }} />

      <View style={estilos.usuario}>
        <Avatar tamano={48} color={colorAvatar} fotoUrl={fotoUrl} />
        <View style={{ flex: 1 }}>
          <Text style={estilos.nombre} numberOfLines={2}>
            {nombre}
          </Text>
          <Text style={estilos.detalle} numberOfLines={2}>
            {detalle}
          </Text>
        </View>
      </View>
      <BotonCerrarSesion onPress={cerrarSesion} />
    </View>
  );
}

// Versión para el móvil: "Mi agenda" y cerrar sesión en una fila
export function BarraSuperior({ cerrarSesion }: { cerrarSesion: () => void | Promise<void> }) {
  return (
    <View style={estilos.barra}>
      <Marca />
      <BotonCerrarSesion onPress={cerrarSesion} />
    </View>
  );
}

function Marca() {
  return (
    <View style={estilos.marca}>
      <Pictograma nombre="agenda" tamano={26} />
      <Text style={estilos.textoMarca}>Mi agenda</Text>
    </View>
  );
}

// Antes de cerrar la sesión se pregunta, para no salir sin querer
function BotonCerrarSesion({ onPress }: { onPress: () => void | Promise<void> }) {
  const [preguntando, setPreguntando] = useState(false);
  const [cerrando, setCerrando] = useState(false);

  async function confirmar() {
    setCerrando(true);
    try {
      await onPress();
    } finally {
      setCerrando(false);
      setPreguntando(false);
    }
  }

  return (
    <>
      <Pressable
        onPress={() => setPreguntando(true)}
        accessibilityRole="button"
        accessibilityLabel="Cerrar sesión"
        style={({ pressed }) => [estilos.salir, pressed && { borderColor: colores.primario }]}
      >
        <Pictograma nombre="salir" tamano={26} />
        <Text style={estilos.textoSalir}>Cerrar sesión</Text>
      </Pressable>
      <Confirmacion
        visible={preguntando}
        titulo="¿Quieres cerrar sesión?"
        texto="Para volver a entrar tendrás que escribir tu correo y tu contraseña."
        textoConfirmar="Sí, cerrar sesión"
        textoOcupado="Cerrando sesión..."
        ocupado={cerrando}
        confirmar={confirmar}
        cancelar={() => setPreguntando(false)}
      />
    </>
  );
}

const estilos = StyleSheet.create({
  menu: {
    width: 240,
    paddingTop: 40,
    paddingBottom: 20,
    paddingHorizontal: 14,
    backgroundColor: colores.tarjeta,
    borderRightWidth: 2,
    borderColor: colores.borde,
  },
  barra: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingTop: 40,
    paddingHorizontal: 20,
  },
  marca: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 14 },
  textoMarca: { fontSize: 22, fontWeight: "800", color: colores.primario },
  opciones: { gap: 8, marginTop: 28 },
  opcion: { flexDirection: "row", alignItems: "center", gap: 14, minHeight: 50, paddingHorizontal: 14, borderRadius: 14 },
  opcionActiva: { backgroundColor: colores.seleccionado },
  textoOpcion: { fontSize: 18, color: colores.textoSuave },
  textoOpcionActiva: { color: colores.primario, fontWeight: "700" },
  usuario: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingTop: 16,
    paddingHorizontal: 8,
    marginBottom: 16,
    borderTopWidth: 2,
    borderColor: colores.borde,
  },
  nombre: { fontSize: 16, fontWeight: "700", color: colores.texto },
  detalle: { fontSize: 14, color: colores.textoSuave },
  salir: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    minHeight: 48,
    paddingHorizontal: 16,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: colores.borde,
    backgroundColor: colores.tarjeta,
  },
  textoSalir: { fontSize: 17, fontWeight: "700", color: colores.primario },
});
