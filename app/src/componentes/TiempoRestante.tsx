// Reloj despertador de dibujos animados con la cuenta atrás de la tarea (iteración 3, Jose).
//  - Es grande y se mueve solo, cada segundo: la manecilla avanza y el "quesito" de color (el tiempo
//    que queda) se va comiendo hasta desaparecer.
//  - Tiene cara: parpadea, se mueve como si sonara y, en los últimos 5 minutos, se pone nervioso
//    y se agita más. Al acabar el tiempo pone cara de sorpresa.
//  - Al tocarlo da un saltito y dice en voz alta cuánto queda.
//  - Antes de su hora el quesito está entero y pone cuándo empieza.
// Está dibujado con formas (sin emoticonos ni librerías), y siempre lleva números y palabras.
import { useEffect, useRef, useState } from "react";
import { AccessibilityInfo, Animated, Easing, Platform, Pressable, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { Paleta } from "../temaAlumno";

const aSegundos = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 3600 + m * 60;
};
const segundosAhora = () => {
  const d = new Date();
  return d.getHours() * 3600 + d.getMinutes() * 60 + d.getSeconds();
};
const dos = (n: number) => String(n).padStart(2, "0");

// 1062 -> "17:42"; 3725 -> "1:02:05"
function digital(seg: number) {
  const h = Math.floor(seg / 3600);
  const m = Math.floor((seg % 3600) / 60);
  const s = seg % 60;
  return h > 0 ? `${h}:${dos(m)}:${dos(s)}` : `${dos(m)}:${dos(s)}`;
}

export function textoMinutos(m: number) {
  if (m < 60) return `${m} ${m === 1 ? "minuto" : "minutos"}`;
  const h = Math.floor(m / 60);
  const r = m % 60;
  const horas = `${h} ${h === 1 ? "hora" : "horas"}`;
  return r === 0 ? horas : `${horas} y ${r} ${r === 1 ? "minuto" : "minutos"}`;
}

// Lo que dice el reloj al tocarlo
export function frase(inicio: string, fin: string) {
  const ahora = segundosAhora();
  const ini = aSegundos(inicio);
  const fi = aSegundos(fin);
  if (ahora < ini) return `La tarea empieza a las ${inicio}`;
  if (ahora >= fi) return "Se acabó el tiempo de esta tarea";
  return `Te quedan ${textoMinutos(Math.ceil((fi - ahora) / 60))}`;
}

export default function TiempoRestante({
  inicio,
  fin,
  p,
  escala,
  alPulsar,
}: {
  inicio: string;
  fin: string;
  p: Paleta;
  escala: number;
  alPulsar?: (frase: string) => void;
}) {
  const { width } = useWindowDimensions();
  const [ahora, setAhora] = useState(segundosAhora());
  useEffect(() => {
    const t = setInterval(() => setAhora(segundosAhora()), 1000);
    return () => clearInterval(t);
  }, []);

  const s = (n: number) => Math.round(n * escala);
  const ini = aSegundos(inicio);
  const fi = aSegundos(fin);
  const total = Math.max(1, fi - ini);
  const antes = ahora < ini;
  const despues = ahora >= fi;
  const quedan = antes ? total : despues ? 0 : fi - ahora;
  const gastado = 1 - quedan / total; // 0 = todo el tiempo, 1 = acabado
  const grados = gastado * 360;
  const urgente = !antes && !despues && quedan <= 300; // los últimos 5 minutos
  const minutos = Math.ceil(quedan / 60);

  const color = despues ? p.retrasoBorde : urgente ? p.aviso : p.primario; // el quesito
  const marco = despues ? p.retrasoBorde : urgente ? p.aviso : "#FFC236"; // el cuerpo del despertador
  const contorno = p.texto;

  // Tamaños: grande, y que quepa en pantallas estrechas
  const ancha = width >= 640;
  const L = Math.max(150, Math.min(s(220), ancha ? 280 : width - 80));
  const cara = L * 0.8;
  const campana = L * 0.27;

  // --- Animaciones: se agita como si sonara, parpadea y salta al tocarlo ---
  const mueve = useRef(new Animated.Value(0)).current; // -1..1
  const parpadeo = useRef(new Animated.Value(1)).current; // 1 = ojos abiertos
  const salto = useRef(new Animated.Value(0)).current;
  const [quieto, setQuieto] = useState(false);
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then((r: boolean) => setQuieto(r));
  }, []);
  useEffect(() => {
    if (quieto || antes || despues) {
      mueve.setValue(0);
      return;
    }
    const nativo = Platform.OS !== "web";
    const ritmo = urgente ? 90 : 420;
    const lazo = Animated.loop(
      Animated.sequence([
        Animated.timing(mueve, { toValue: 1, duration: ritmo, easing: Easing.inOut(Easing.quad), useNativeDriver: nativo }),
        Animated.timing(mueve, { toValue: -1, duration: ritmo * 2, easing: Easing.inOut(Easing.quad), useNativeDriver: nativo }),
        Animated.timing(mueve, { toValue: 0, duration: ritmo, easing: Easing.inOut(Easing.quad), useNativeDriver: nativo }),
        Animated.delay(urgente ? 0 : 1400),
      ])
    );
    lazo.start();
    return () => lazo.stop();
  }, [quieto, antes, despues, urgente, mueve]);
  useEffect(() => {
    if (quieto) return;
    const nativo = Platform.OS !== "web";
    const t = setInterval(() => {
      Animated.sequence([
        Animated.timing(parpadeo, { toValue: 0.1, duration: 90, useNativeDriver: nativo }),
        Animated.timing(parpadeo, { toValue: 1, duration: 110, useNativeDriver: nativo }),
      ]).start();
    }, 3200);
    return () => clearInterval(t);
  }, [quieto, parpadeo]);

  function tocar() {
    if (!quieto) {
      salto.setValue(0);
      Animated.sequence([
        Animated.timing(salto, { toValue: 1, duration: 160, easing: Easing.out(Easing.quad), useNativeDriver: Platform.OS !== "web" }),
        Animated.spring(salto, { toValue: 0, friction: 3, tension: 140, useNativeDriver: Platform.OS !== "web" }),
      ]).start();
    }
    alPulsar?.(frase(inicio, fin));
  }

  const girar = mueve.interpolate({ inputRange: [-1, 1], outputRange: [urgente ? "-7deg" : "-3deg", urgente ? "7deg" : "3deg"] });
  const subir = salto.interpolate({ inputRange: [0, 1], outputRange: [0, -L * 0.12] });
  const crecer = salto.interpolate({ inputRange: [0, 1], outputRange: [1, 1.08] });

  const titulo = antes ? "Todavía no empieza" : despues ? "Se acabó el tiempo" : urgente ? "¡Ya casi!" : "Te quedan";
  const subtitulo = antes ? (ini - ahora <= 3600 ? `Empieza en ${digital(ini - ahora)}` : `Empieza a las ${inicio}`) : despues ? "¡Tiempo!" : null;

  const etiqueta = antes ? `La tarea empieza a las ${inicio}` : despues ? "Se acabó el tiempo de la tarea" : `Quedan ${textoMinutos(minutos)}`;

  return (
    <Pressable
      onPress={tocar}
      accessibilityRole="button"
      accessibilityLabel={`${etiqueta}. Púlsalo para oírlo`}
      style={[estilos.contenedor, ancha ? { flexDirection: "row", gap: 28 } : { flexDirection: "column", gap: 10 }, despues && { backgroundColor: p.retraso, borderColor: p.retrasoBorde }]}
    >
      <Animated.View style={{ width: L * 1.12, height: L * 1.16, alignItems: "center", transform: [{ translateY: subir }, { scale: crecer }, { rotate: girar }] }} aria-hidden>
        {/* campanas */}
        <View style={[estilos.campana, { width: campana, height: campana, borderRadius: campana / 2, left: L * 0.06, top: L * 0.02, borderColor: contorno, transform: [{ rotate: "-25deg" }] }]} />
        <View style={[estilos.campana, { width: campana, height: campana, borderRadius: campana / 2, right: L * 0.06, top: L * 0.02, borderColor: contorno, transform: [{ rotate: "25deg" }] }]} />
        {/* patitas */}
        <View style={[estilos.pata, { left: L * 0.2, bottom: 0, width: L * 0.16, height: L * 0.2, borderColor: contorno, transform: [{ rotate: "22deg" }] }]} />
        <View style={[estilos.pata, { right: L * 0.2, bottom: 0, width: L * 0.16, height: L * 0.2, borderColor: contorno, transform: [{ rotate: "-22deg" }] }]} />
        {/* cuerpo */}
        <View style={{ position: "absolute", top: L * 0.1, width: L, height: L, borderRadius: L / 2, backgroundColor: marco, borderWidth: 5, borderColor: contorno, alignItems: "center", justifyContent: "center" }}>
          {/* esfera con el quesito */}
          <View style={{ width: cara, height: cara, borderRadius: cara / 2, backgroundColor: p.tarjeta, borderWidth: 4, borderColor: contorno, overflow: "hidden" }}>
            <Quesito lado={cara - 8} grados={grados} color={color} fondo={p.tarjeta} />
            {/* marcas de las 12, 3, 6 y 9 */}
            {[0, 90, 180, 270].map((a) => (
              <View key={a} style={{ position: "absolute", left: 0, top: 0, width: cara - 8, height: cara - 8, alignItems: "center", transform: [{ rotate: `${a}deg` }] }}>
                <View style={{ marginTop: 4, width: 6, height: cara * 0.09, borderRadius: 3, backgroundColor: contorno }} />
              </View>
            ))}
            {/* manecilla */}
            <View style={{ position: "absolute", left: 0, top: 0, width: cara - 8, height: cara - 8, alignItems: "center", transform: [{ rotate: `${grados}deg` }] }}>
              <View style={{ marginTop: cara * 0.07, width: 7, height: (cara - 8) * 0.43, borderRadius: 4, backgroundColor: contorno }} />
            </View>
          </View>
          {/* la carita, en el centro */}
          <View style={{ position: "absolute", width: L * 0.3, height: L * 0.3, borderRadius: L * 0.15, backgroundColor: "#FFFFFF", borderWidth: 3, borderColor: contorno, alignItems: "center", justifyContent: "center" }}>
            <View style={{ flexDirection: "row", gap: L * 0.05 }}>
              <Animated.View style={{ width: L * 0.04, height: L * 0.06, borderRadius: L * 0.03, backgroundColor: "#1E1A4D", transform: [{ scaleY: parpadeo }] }} />
              <Animated.View style={{ width: L * 0.04, height: L * 0.06, borderRadius: L * 0.03, backgroundColor: "#1E1A4D", transform: [{ scaleY: parpadeo }] }} />
            </View>
            {despues ? (
              <View style={{ marginTop: L * 0.02, width: L * 0.07, height: L * 0.07, borderRadius: L * 0.035, borderWidth: 2.5, borderColor: "#1E1A4D" }} />
            ) : (
              <View style={{ marginTop: L * 0.01, width: L * 0.11, height: L * 0.055, borderBottomLeftRadius: L * 0.06, borderBottomRightRadius: L * 0.06, borderWidth: 2.5, borderTopWidth: 0, borderColor: "#1E1A4D" }} />
            )}
          </View>
        </View>
      </Animated.View>

      <View style={{ alignItems: ancha ? "flex-start" : "center", gap: 4 }}>
        <Text style={{ color: despues ? p.retrasoTexto : p.textoSuave, fontWeight: "900", fontSize: s(22) }}>{titulo}</Text>
        {subtitulo ? (
          <Text style={{ color: despues ? p.retrasoTexto : color, fontWeight: "900", fontSize: s(antes ? 34 : 46), textAlign: ancha ? "left" : "center" }}>{subtitulo}</Text>
        ) : (
          <>
            <Text style={{ color, fontWeight: "900", fontSize: s(76), fontVariant: ["tabular-nums"], lineHeight: s(82) }}>{digital(quedan)}</Text>
            <Text style={{ color: p.textoSuave, fontWeight: "800", fontSize: s(20) }}>{textoMinutos(minutos)}</Text>
          </>
        )}
        <Text style={{ color: p.textoSuave, fontWeight: "700", fontSize: s(15) }}>Toca el reloj para oírlo</Text>
      </View>
    </Pressable>
  );
}

// El quesito de lo que queda: un círculo de color al que se le "come" un trozo desde las 12, en el
// sentido de las agujas del reloj. Dos medios círculos (derecho e izquierdo) giran para taparlo.
//  - hasta 180°: el medio círculo derecho entra poco a poco;
//  - de 180° a 360°: el derecho ya está entero y entra el izquierdo.
function Quesito({ lado, grados, color, fondo }: { lado: number; grados: number; color: string; fondo: string }) {
  const m = lado / 2;
  const giroDerecha = Math.max(-180, Math.min(0, grados - 180));
  const giroIzquierda = Math.max(-180, Math.min(0, grados - 360));
  return (
    <View style={{ position: "absolute", left: 0, top: 0, width: lado, height: lado, borderRadius: m, overflow: "hidden", backgroundColor: color }}>
      {/* mitad derecha */}
      <View style={{ position: "absolute", left: m, top: 0, width: m, height: lado, overflow: "hidden" }}>
        <View style={{ position: "absolute", left: -m, top: 0, width: lado, height: lado, transform: [{ rotate: `${giroDerecha}deg` }] }}>
          <View style={{ position: "absolute", left: m, top: 0, width: m, height: lado, backgroundColor: fondo }} />
        </View>
      </View>
      {/* mitad izquierda */}
      <View style={{ position: "absolute", left: 0, top: 0, width: m, height: lado, overflow: "hidden" }}>
        <View style={{ position: "absolute", left: 0, top: 0, width: lado, height: lado, transform: [{ rotate: `${giroIzquierda}deg` }] }}>
          <View style={{ position: "absolute", left: 0, top: 0, width: m, height: lado, backgroundColor: fondo }} />
        </View>
      </View>
    </View>
  );
}

const estilos = StyleSheet.create({
  contenedor: { alignItems: "center", justifyContent: "center", padding: 12, borderRadius: 28, borderWidth: 3, borderColor: "transparent" },
  campana: { position: "absolute", backgroundColor: "#FFC236", borderWidth: 4 },
  pata: { position: "absolute", backgroundColor: "#8A7A6A", borderWidth: 3, borderRadius: 6 },
});
