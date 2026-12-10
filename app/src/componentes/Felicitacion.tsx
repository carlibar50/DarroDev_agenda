// Felicitación al terminar una tarea. Sale en "Mi día": el cielo se pone de noche, estallan fuegos
// artificiales y en el centro, bien grande, pone "¡Felicidades!" y "Se ha completado la tarea".
// El tamaño de las letras sigue la personalización del alumno (tamaño de letra). No tiene botón:
// se va sola a los pocos segundos (o al tocar la pantalla). Sin cohetes dibujados.
// Con "reducir movimiento" no hay fuegos: solo el cielo y el mensaje, quietos.
import { useEffect, useRef, useState } from "react";
import { AccessibilityInfo, Animated, Easing, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { Paleta } from "../temaAlumno";
import Fuegos from "./Fuegos";

const DURACION = 7000; // en milisegundos: a los 7 segundos se va sola
const DURACION_QUIETA = 4500;

export default function Felicitacion({
  tarea,
  p,
  escala,
  cerrar,
}: {
  tarea: string;
  siguiente?: string | null;
  p: Paleta;
  escala: number;
  cerrar: () => void;
}) {
  const s = (n: number) => Math.round(n * escala);
  const [quieto, setQuieto] = useState(false);
  const aparece = useRef(new Animated.Value(0)).current; // el cielo y el mensaje entran
  const mensaje = useRef(new Animated.Value(0)).current; // el mensaje crece un poquito al salir
  const sale = useRef(new Animated.Value(1)).current; // todo se desvanece al final

  useEffect(() => {
    let vivo = true;
    let t: ReturnType<typeof setTimeout> | undefined;
    AccessibilityInfo.isReduceMotionEnabled().then((reducir: boolean) => {
      if (!vivo) return;
      setQuieto(reducir);
      const total = reducir ? DURACION_QUIETA : DURACION;
      const nativo = Platform.OS !== "web";
      Animated.timing(aparece, { toValue: 1, duration: reducir ? 1 : 500, useNativeDriver: nativo }).start();
      Animated.timing(mensaje, { toValue: 1, duration: reducir ? 1 : 700, delay: reducir ? 0 : 250, easing: Easing.out(Easing.back(1.4)), useNativeDriver: nativo }).start();
      Animated.timing(sale, { toValue: 0, duration: 900, delay: total - 900, useNativeDriver: nativo }).start();
      t = setTimeout(cerrar, total);
    });
    return () => {
      vivo = false;
      if (t) clearTimeout(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const sombra = Platform.OS === "web" ? ({ textShadow: "0 0 18px rgba(255, 210, 120, 0.9), 0 2px 6px rgba(0,0,0,0.8)" } as object) : {};

  return (
    <Animated.View style={[estilos.capa, { opacity: sale }]}>
      <Pressable
        onPress={cerrar}
        style={StyleSheet.absoluteFill}
        accessibilityRole="button"
        accessibilityLabel={`¡Felicidades! Se ha completado la tarea ${tarea}. Toca para cerrar.`}
        accessibilityLiveRegion="assertive"
      >
        {/* cielo de noche */}
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: "rgba(4, 4, 18, 0.92)", opacity: aparece }]} />
        <Fuegos quieto={quieto} />
        {/* mensaje en el centro */}
        <View style={estilos.centro} pointerEvents="none">
          <Animated.View
            style={{
              alignItems: "center",
              gap: s(14),
              opacity: mensaje,
              transform: [{ scale: mensaje.interpolate({ inputRange: [0, 1], outputRange: [0.7, 1] }) }],
            }}
          >
            <CaraFeliz lado={s(140)} animar={!quieto} />
            <Text style={[{ color: "#FFFFFF", fontWeight: "900", fontSize: s(60), textAlign: "center", lineHeight: s(68) }, sombra]}>¡Felicidades!</Text>
            <Text style={[{ color: "#FFFFFF", fontWeight: "800", fontSize: s(34), textAlign: "center", lineHeight: s(42) }, sombra]}>Se ha completado la tarea</Text>
            <Text style={[{ color: "#FFD27A", fontWeight: "800", fontSize: s(26), textAlign: "center", lineHeight: s(34) }, sombra]}>«{tarea}»</Text>
          </Animated.View>
        </View>
      </Pressable>
    </Animated.View>
  );
}

// Cara sonriente dibujada con formas (los emoticonos de texto pueden salir como cuadrados).
// Tiene volumen (luz arriba a la izquierda y sombra abajo), cejas, ojos con brillo, mejillas,
// boca abierta con dientes y lengua. Si se puede mover, da saltitos y se balancea.
function CaraFeliz({ lado, animar }: { lado: number; animar: boolean }) {
  const salto = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!animar) return;
    const nativo = Platform.OS !== "web";
    const bucle = Animated.loop(
      Animated.sequence([
        Animated.timing(salto, { toValue: 1, duration: 520, easing: Easing.out(Easing.quad), useNativeDriver: nativo }),
        Animated.timing(salto, { toValue: 0, duration: 520, easing: Easing.in(Easing.quad), useNativeDriver: nativo }),
        Animated.timing(salto, { toValue: -1, duration: 520, easing: Easing.out(Easing.quad), useNativeDriver: nativo }),
        Animated.timing(salto, { toValue: 0, duration: 520, easing: Easing.in(Easing.quad), useNativeDriver: nativo }),
      ])
    );
    bucle.start();
    return () => bucle.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [animar]);

  const L = lado;
  const marron = "#4A2A00";
  const ojoAncho = L * 0.14;
  const ojoAlto = L * 0.22;
  const web = Platform.OS === "web";
  const brillo = (color: string, radio: number) => (web ? ({ boxShadow: `0 0 ${radio}px ${color}` } as object) : {});
  return (
    <Animated.View
      accessible={false}
      style={{
        width: L,
        height: L,
        transform: [
          { translateY: salto.interpolate({ inputRange: [-1, 0, 1], outputRange: [-L * 0.06, 0, -L * 0.06] }) },
          { rotate: salto.interpolate({ inputRange: [-1, 0, 1], outputRange: ["-7deg", "0deg", "7deg"] }) },
        ],
      }}
    >
      {/* cara: borde, color de fondo y sombra de abajo */}
      <View style={[{ width: L, height: L, borderRadius: L / 2, backgroundColor: "#F2A81D", borderWidth: Math.max(3, L * 0.035), borderColor: marron, overflow: "hidden" }, brillo("rgba(255, 200, 60, 0.7)", L * 0.35)]}>
        {/* parte iluminada: un círculo más claro desplazado hacia arriba a la izquierda */}
        <View style={{ position: "absolute", left: -L * 0.02, top: -L * 0.04, width: L * 0.92, height: L * 0.92, borderRadius: L, backgroundColor: "#FFD43B" }} />
        <View style={{ position: "absolute", left: L * 0.04, top: L * 0.02, width: L * 0.7, height: L * 0.7, borderRadius: L, backgroundColor: "#FFDF5E", opacity: 0.85 }} />
        {/* reflejo de luz */}
        <View style={{ position: "absolute", left: L * 0.15, top: L * 0.08, width: L * 0.3, height: L * 0.14, borderRadius: L, backgroundColor: "#FFFFFF", opacity: 0.45, transform: [{ rotate: "-28deg" }] }} />

        {/* cejas */}
        <View style={{ position: "absolute", left: L * 0.2, top: L * 0.2, width: L * 0.2, height: L * 0.09, borderTopLeftRadius: L, borderTopRightRadius: L, borderTopWidth: Math.max(3, L * 0.035), borderColor: marron, transform: [{ rotate: "-10deg" }] }} />
        <View style={{ position: "absolute", right: L * 0.2, top: L * 0.2, width: L * 0.2, height: L * 0.09, borderTopLeftRadius: L, borderTopRightRadius: L, borderTopWidth: Math.max(3, L * 0.035), borderColor: marron, transform: [{ rotate: "10deg" }] }} />

        {/* ojos con su brillito */}
        {[0, 1].map((k) => (
          <View key={k} style={[{ position: "absolute", top: L * 0.28, width: ojoAncho, height: ojoAlto, borderRadius: ojoAncho, backgroundColor: marron }, k === 0 ? { left: L * 0.25 } : { right: L * 0.25 }]}>
            <View style={{ position: "absolute", top: ojoAlto * 0.14, left: ojoAncho * 0.2, width: ojoAncho * 0.45, height: ojoAncho * 0.45, borderRadius: ojoAncho, backgroundColor: "#FFFFFF" }} />
            <View style={{ position: "absolute", bottom: ojoAlto * 0.14, right: ojoAncho * 0.18, width: ojoAncho * 0.2, height: ojoAncho * 0.2, borderRadius: ojoAncho, backgroundColor: "#FFFFFF", opacity: 0.8 }} />
          </View>
        ))}

        {/* mejillas */}
        <View style={[{ position: "absolute", left: L * 0.08, top: L * 0.52, width: L * 0.2, height: L * 0.12, borderRadius: L, backgroundColor: "#FF7A6B", opacity: 0.6 }, brillo("rgba(255, 110, 100, 0.8)", L * 0.06)]} />
        <View style={[{ position: "absolute", right: L * 0.08, top: L * 0.52, width: L * 0.2, height: L * 0.12, borderRadius: L, backgroundColor: "#FF7A6B", opacity: 0.6 }, brillo("rgba(255, 110, 100, 0.8)", L * 0.06)]} />

        {/* boca abierta: fondo oscuro, dientes arriba y lengua abajo */}
        <View
          style={{
            position: "absolute",
            left: L * 0.22,
            right: L * 0.22,
            top: L * 0.5,
            height: L * 0.33,
            borderTopLeftRadius: L * 0.05,
            borderTopRightRadius: L * 0.05,
            borderBottomLeftRadius: L * 0.3,
            borderBottomRightRadius: L * 0.3,
            backgroundColor: "#6B1F12",
            borderWidth: Math.max(2, L * 0.03),
            borderColor: marron,
            overflow: "hidden",
          }}
        >
          <View style={{ position: "absolute", left: 0, right: 0, top: 0, height: L * 0.1, backgroundColor: "#FFFFFF" }} />
          <View style={{ position: "absolute", left: "22%", right: "22%", bottom: -L * 0.07, height: L * 0.2, borderRadius: L, backgroundColor: "#FF6F7D" }} />
        </View>
      </View>
    </Animated.View>
  );
}

const estilos = StyleSheet.create({
  capa: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, zIndex: 10, overflow: "hidden" },
  centro: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, alignItems: "center", justifyContent: "center", paddingHorizontal: 24 },
});
