// Fuegos artificiales para el móvil (en el navegador se usa Fuegos.web.tsx, que dibuja más
// detalle). Cada estallido son muchas chispas finas que salen hacia fuera y caen un poco.
// No hay cohetes dibujados.
import { useEffect, useRef } from "react";
import { Animated, Easing, StyleSheet, View, useWindowDimensions } from "react-native";

const ESTALLIDOS = [
  { t: 150, x: 0.3, y: 0.28, color: "#FFD27A", punta: "#FF5C7A" },
  { t: 700, x: 0.72, y: 0.36, color: "#FFC24B", punta: "#FF8A4B" },
  { t: 1250, x: 0.5, y: 0.2, color: "#FFE08A", punta: "#FF4F9A" },
  { t: 1900, x: 0.2, y: 0.45, color: "#7FD8FF", punta: "#B38CFF" },
  { t: 2500, x: 0.8, y: 0.25, color: "#FF7AC8", punta: "#C77CFF" },
  { t: 3200, x: 0.45, y: 0.4, color: "#FFD27A", punta: "#FF6A3D" },
  { t: 3900, x: 0.65, y: 0.2, color: "#8CFF8C", punta: "#FFE066" },
  { t: 4600, x: 0.28, y: 0.24, color: "#FFE08A", punta: "#FF5C7A" },
];
const RAYOS = 44;

export default function Fuegos({ quieto }: { quieto?: boolean }) {
  const { width, height } = useWindowDimensions();
  const valores = useRef(ESTALLIDOS.map(() => new Animated.Value(0))).current;

  useEffect(() => {
    if (quieto) return;
    ESTALLIDOS.forEach((e, i) =>
      Animated.sequence([
        Animated.delay(e.t),
        Animated.timing(valores[i], { toValue: 1, duration: 1900, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      ]).start()
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quieto]);

  if (quieto) return null;
  const radio = Math.min(width, height) * 0.3;
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {ESTALLIDOS.map((e, i) => {
        const v = valores[i];
        const cx = e.x * width;
        const cy = e.y * height;
        return (
          <View key={i} style={StyleSheet.absoluteFill}>
            {Array.from({ length: RAYOS }, (_, k) => {
              const ang = (k / RAYOS) * Math.PI * 2;
              const dist = radio * (0.7 + 0.3 * ((k * 7) % 5) / 4);
              const largo = 16 + ((k * 3) % 4) * 5;
              return (
                <Animated.View
                  key={k}
                  style={{
                    position: "absolute",
                    left: cx - 1.5,
                    top: cy - largo / 2,
                    width: 3,
                    height: largo,
                    borderRadius: 2,
                    backgroundColor: k % 3 === 0 ? e.punta : e.color,
                    opacity: v.interpolate({ inputRange: [0, 0.03, 0.6, 1], outputRange: [0, 1, 0.9, 0] }),
                    transform: [
                      { translateX: v.interpolate({ inputRange: [0, 1], outputRange: [0, Math.sin(ang) * dist] }) },
                      { translateY: v.interpolate({ inputRange: [0, 0.65, 1], outputRange: [0, -Math.cos(ang) * dist * 0.92, -Math.cos(ang) * dist * 0.92 + 40] }) },
                      { rotate: `${(ang * 180) / Math.PI}deg` },
                    ],
                  }}
                />
              );
            })}
          </View>
        );
      })}
    </View>
  );
}
