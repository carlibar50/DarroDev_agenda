// Ventana para confirmar una acción importante (eliminar una tarea, cerrar sesión).
// Cancelar, tocar fuera de la ventana o el botón atrás de Android la cierran sin hacer nada.
import { useEffect } from "react";
import { AccessibilityInfo, Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { colores } from "../tema";
import Pictograma from "./Pictograma";

export default function Confirmacion({
  visible,
  titulo,
  texto,
  textoConfirmar,
  textoOcupado,
  peligro = false,
  ocupado = false,
  confirmar,
  cancelar,
}: {
  visible: boolean;
  titulo: string;
  texto: string;
  textoConfirmar: string; // "Sí, eliminar"
  textoOcupado: string; // "Eliminando..." mientras se hace
  peligro?: boolean; // en rojo, para acciones que borran algo
  ocupado?: boolean;
  confirmar: () => void;
  cancelar: () => void;
}) {
  useEffect(() => {
    if (visible) AccessibilityInfo.announceForAccessibility(`${titulo} ${texto}`);
  }, [visible, titulo, texto]);

  const cerrar = () => {
    if (!ocupado) cancelar();
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={cerrar}>
      <View style={estilos.velo}>
        {/* Tocar fuera de la ventana es como pulsar Cancelar */}
        <Pressable style={StyleSheet.absoluteFill} onPress={cerrar} accessible={false} focusable={false} />
        <View style={estilos.ventana} role="alertdialog" aria-modal aria-label={titulo}>
          <View style={[estilos.icono, { backgroundColor: peligro ? colores.peligroSuave : colores.seleccionado }]}>
            <Pictograma nombre={peligro ? "papelera" : "salir"} tamano={44} />
          </View>
          <Text style={estilos.titulo} accessibilityRole="header">
            {titulo}
          </Text>
          <Text style={estilos.texto}>{texto}</Text>
          <View style={estilos.botones}>
            <Pressable
              onPress={cerrar}
              disabled={ocupado}
              accessibilityRole="button"
              style={({ pressed }) => [estilos.boton, estilos.botonCancelar, pressed && { backgroundColor: colores.seleccionado }]}
            >
              <Text style={estilos.textoCancelar}>Cancelar</Text>
            </Pressable>
            <Pressable
              onPress={confirmar}
              disabled={ocupado}
              accessibilityRole="button"
              accessibilityState={{ disabled: ocupado, busy: ocupado }}
              style={({ pressed }) => [
                estilos.boton,
                { backgroundColor: peligro ? colores.error : colores.primario },
                (pressed || ocupado) && { opacity: 0.8 },
              ]}
            >
              <Text style={estilos.textoConfirmar}>{ocupado ? textoOcupado : textoConfirmar}</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const estilos = StyleSheet.create({
  velo: { flex: 1, alignItems: "center", justifyContent: "center", padding: 20, backgroundColor: colores.velo },
  ventana: {
    width: "100%",
    maxWidth: 480,
    alignItems: "center",
    gap: 12,
    paddingVertical: 32,
    paddingHorizontal: 32,
    borderRadius: 28,
    backgroundColor: colores.tarjeta,
  },
  icono: { width: 72, height: 72, borderRadius: 36, alignItems: "center", justifyContent: "center", marginBottom: 4 },
  titulo: { fontSize: 26, fontWeight: "800", color: colores.texto, textAlign: "center" },
  texto: { fontSize: 17, lineHeight: 24, color: colores.textoSuave, textAlign: "center" },
  botones: { flexDirection: "row", flexWrap: "wrap", gap: 14, alignSelf: "stretch", marginTop: 12 },
  boton: {
    flexGrow: 1,
    flexBasis: 160,
    minHeight: 56,
    paddingHorizontal: 16,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 16,
  },
  botonCancelar: { borderWidth: 2, borderColor: colores.primario, backgroundColor: colores.tarjeta },
  textoCancelar: { fontSize: 19, fontWeight: "700", color: colores.primario },
  textoConfirmar: { fontSize: 19, fontWeight: "800", color: colores.primarioTexto },
});
