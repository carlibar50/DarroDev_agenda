// Detalle de una tarea (boceto "Detalle de la tarea"): qué es, cuánto queda, los pasos y los botones
// EMPEZAR y TERMINÉ. Abajo, qué toca después. El altavoz lee la tarea en voz alta; si la tarea se
// explica con audio (o el alumno tiene la lectura automática) se lee sola al abrirla.
import * as Speech from "expo-speech";
import { useEffect, useState } from "react";
import { Image, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { Ajustes, Estado, Momento, TEXTO_MOMENTO, TareaAlumno, aMinutos } from "../agenda";
import { ESCALAS, PALETAS } from "../temaAlumno";
import Pictograma from "../componentes/Pictograma";
import Reloj from "../componentes/Reloj";

const hablar = (texto: string) => {
  Speech.stop();
  Speech.speak(texto, { language: "es-ES" });
};

export default function DetalleTarea({
  tarea,
  momento,
  siguiente,
  ahora,
  ajustes,
  volver,
  cambiar,
}: {
  tarea: TareaAlumno;
  momento: Momento;
  siguiente: TareaAlumno | null;
  ahora: string;
  ajustes: Ajustes;
  volver: () => void;
  cambiar: (c: { estado?: Estado; pasoActual?: number }) => Promise<boolean>;
}) {
  const { width } = useWindowDimensions();
  const ancha = width >= 820;
  const p = PALETAS[ajustes.tema];
  const escala = ESCALAS[ajustes.tamano_texto];
  const s = (n: number) => Math.round(n * escala);
  const [fallo, setFallo] = useState(false);

  const hecha = tarea.estado === "hecha";
  const empezada = tarea.estado === "en_curso";
  const conImagenes = tarea.explicacion === "imagenes";
  const pasoActual = Math.min(tarea.pasoActual, tarea.pasos.length + 1); // pasos.length + 1 = todos hechos

  // Tiempo: cuánto queda si es su hora, o cuándo empieza
  const min = aMinutos(ahora);
  const inicio = aMinutos(tarea.horaInicio);
  const fin = aMinutos(tarea.horaFin);
  let tiempo: string;
  let progreso: number | null = null;
  if (min < inicio) tiempo = inicio - min <= 60 ? `Empieza en ${inicio - min} min` : `Empieza a las ${tarea.horaInicio}`;
  else if (min < fin) {
    tiempo = `Quedan ${fin - min} min`;
    progreso = (min - inicio) / (fin - inicio);
  } else tiempo = "Ya ha pasado su hora";

  function textoCompleto() {
    const partes = [tarea.nombre, `De ${tarea.horaInicio} a ${tarea.horaFin}.`];
    if (tarea.descripcion) partes.push(tarea.descripcion);
    if (tarea.pasos.length) partes.push("Pasos:", ...tarea.pasos.map((x, i) => `${i + 1}. ${x.texto}.`));
    return partes.join(" ");
  }

  // Lectura automática al abrir
  useEffect(() => {
    if (tarea.explicacion === "audio" || ajustes.lectura_automatica) hablar(textoCompleto());
    return () => {
      Speech.stop();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tarea.asignacionId]);

  async function guardar(c: { estado?: Estado; pasoActual?: number }) {
    setFallo(false);
    const ok = await cambiar(c);
    if (!ok) {
      setFallo(true);
      hablar("No se ha podido guardar. Prueba otra vez.");
    }
    return ok;
  }

  async function empezar() {
    if (await guardar({ estado: "en_curso" })) {
      const primero = tarea.pasos[pasoActual - 1];
      hablar(primero ? `¡Vamos! Paso ${pasoActual}: ${primero.texto}` : "¡Vamos!");
    }
  }

  async function terminar() {
    if (await guardar({ estado: "hecha", pasoActual: tarea.pasos.length + 1 })) {
      hablar(siguiente ? `¡Muy bien! Después toca ${siguiente.nombre}.` : "¡Muy bien! Has terminado.");
    }
  }

  // Pulsar el paso que toca lo marca como hecho; pulsar uno hecho vuelve a él
  async function pulsarPaso(i: number) {
    const numero = i + 1;
    if (hecha) return hablar(tarea.pasos[i].texto);
    if (numero < pasoActual) {
      if (await guardar({ pasoActual: numero })) hablar(`Paso ${numero}: ${tarea.pasos[i].texto}`);
      return;
    }
    if (numero > pasoActual) return hablar(`Primero haz el paso ${pasoActual}.`);
    const cambios: { estado?: Estado; pasoActual: number } = { pasoActual: numero + 1 };
    if (!empezada) cambios.estado = "en_curso"; // marcar un paso también empieza la tarea
    if (await guardar(cambios)) {
      const otro = tarea.pasos[numero];
      hablar(otro ? `Muy bien. Paso ${numero + 1}: ${otro.texto}` : "Has hecho todos los pasos. Pulsa Terminé.");
    }
  }

  const etiqueta = hecha ? "HECHO" : momento === "ahora" ? "AHORA" : TEXTO_MOMENTO[momento].toUpperCase();

  const tarjeta = (
    <View style={[estilos.panel, { backgroundColor: p.tarjeta, borderColor: p.borde }, ancha && { flex: 1.1 }]}>
      <View style={{ flexDirection: "row", gap: 16, alignItems: "center" }}>
        <View style={[estilos.circulo, { backgroundColor: momento === "ahora" ? p.circuloAhora : p.circulo }]}>
          {tarea.imagen ? <Image source={{ uri: tarea.imagen }} style={{ width: 70, height: 70 }} resizeMode="contain" /> : null}
        </View>
        <View style={{ flex: 1, gap: 4 }}>
          <View style={[estilos.etiqueta, { backgroundColor: hecha ? p.ok : momento === "ahora" ? p.primario : p.circulo }]}>
            <Text style={{ color: hecha ? p.sobreOk : momento === "ahora" ? p.sobrePrimario : p.texto, fontWeight: "900", fontSize: s(13), letterSpacing: 1.5 }}>
              {etiqueta}
            </Text>
          </View>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            <Text style={[estilos.nombre, { color: p.texto, fontSize: s(30) }]} accessibilityRole="header">
              {tarea.nombre}
            </Text>
            <Pressable
              onPress={() => hablar(textoCompleto())}
              accessibilityRole="button"
              accessibilityLabel="Escuchar la tarea"
              style={({ pressed }) => [estilos.altavoz, { backgroundColor: p.circulo }, pressed && { opacity: 0.7 }]}
            >
              <Text style={{ fontSize: 22, color: p.primario }} aria-hidden>
                🔊
              </Text>
            </Pressable>
          </View>
          <Text style={{ color: p.textoSuave, fontSize: s(18), fontVariant: ["tabular-nums"] }}>
            {tarea.horaInicio} – {tarea.horaFin}
          </Text>
        </View>
      </View>

      {tarea.descripcion ? <Text style={{ color: p.texto, fontSize: s(19), lineHeight: s(28) }}>{tarea.descripcion}</Text> : null}

      {!hecha ? (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
          {progreso !== null ? (
            <View style={[estilos.barra, { backgroundColor: p.circulo }]} aria-hidden>
              <View style={{ width: `${Math.round(progreso * 100)}%`, height: "100%", borderRadius: 7, backgroundColor: p.primario }} />
            </View>
          ) : null}
          <Text style={{ color: p.primario, fontWeight: "800", fontSize: s(19) }}>{tiempo}</Text>
        </View>
      ) : (
        <Text style={{ color: p.okTexto, fontWeight: "800", fontSize: s(22) }}>¡Muy bien! Ya la has terminado.</Text>
      )}

      {fallo ? <Text style={{ color: p.aviso, fontWeight: "800", fontSize: s(18) }}>No se ha podido guardar. Prueba otra vez.</Text> : null}

      {!hecha ? (
        <View style={estilos.botones}>
          <Pressable
            onPress={empezar}
            disabled={empezada}
            accessibilityRole="button"
            accessibilityLabel={empezada ? "Ya has empezado" : "Empezar"}
            accessibilityState={{ disabled: empezada }}
            style={({ pressed }) => [estilos.boton, { backgroundColor: p.primario }, empezada && { opacity: 0.45 }, pressed && { opacity: 0.8 }]}
          >
            <View style={estilos.contenidoBoton}>
              <View style={estilos.fichaPictograma}>
                <Pictograma nombre="empezar" tamano={44} />
              </View>
              <Text style={[estilos.textoBoton, { color: p.sobrePrimario, fontSize: s(22) }]}>{empezada ? "EMPEZADA" : "EMPEZAR"}</Text>
            </View>
          </Pressable>
          <Pressable
            onPress={terminar}
            accessibilityRole="button"
            accessibilityLabel="Terminé"
            style={({ pressed }) => [estilos.boton, { backgroundColor: p.ok }, pressed && { opacity: 0.8 }]}
          >
            <View style={estilos.contenidoBoton}>
              <View style={estilos.fichaPictograma}>
                <Pictograma nombre="terminar" tamano={44} />
              </View>
              <Text style={[estilos.textoBoton, { color: p.sobreOk, fontSize: s(22) }]}>TERMINÉ</Text>
            </View>
          </Pressable>
        </View>
      ) : (
        // Por si la pulsó sin querer
        <Pressable onPress={() => guardar({ estado: "en_curso", pasoActual: 1 })} accessibilityRole="button" style={estilos.enlace}>
          <Text style={{ color: p.primario, fontWeight: "700", fontSize: s(17), textDecorationLine: "underline" }}>No la he terminado</Text>
        </Pressable>
      )}
    </View>
  );

  const pasos =
    tarea.pasos.length > 0 ? (
      <View style={[estilos.panel, { backgroundColor: p.tarjeta, borderColor: p.borde }, ancha && { flex: 1 }]}>
        <Text style={[estilos.tituloPasos, { color: p.texto, fontSize: s(22) }]} accessibilityRole="header">
          Pasos
        </Text>
        {tarea.pasos.map((paso, i) => {
          const numero = i + 1;
          const hecho = hecha || numero < pasoActual;
          const toca = !hecha && numero === pasoActual;
          return (
            <Pressable
              key={i}
              onPress={() => pulsarPaso(i)}
              accessibilityRole="button"
              accessibilityLabel={`Paso ${numero}: ${paso.texto}. ${hecho ? "Hecho" : toca ? "Ahora. Púlsalo cuando lo hayas hecho" : "Pendiente"}`}
              style={({ pressed }) => [
                estilos.paso,
                { backgroundColor: hecho ? p.okFondo : p.circulo, borderColor: hecho ? p.okFondo : p.circulo },
                toca && { backgroundColor: p.tarjeta, borderColor: p.primario, borderWidth: 3 },
                pressed && { opacity: 0.8 },
              ]}
            >
              <View
                style={[
                  estilos.numero,
                  { borderColor: p.borde, backgroundColor: p.tarjeta },
                  hecho && { backgroundColor: p.ok, borderColor: p.ok },
                  toca && { backgroundColor: p.primario, borderColor: p.primario },
                ]}
              >
                <Text style={{ fontWeight: "900", fontSize: s(17), color: hecho ? p.sobreOk : toca ? p.sobrePrimario : p.texto }}>
                  {hecho ? "✓" : numero}
                </Text>
              </View>
              {paso.imagen_url ? (
                <Image
                  source={{ uri: paso.imagen_url }}
                  style={{ width: conImagenes ? 84 : 48, height: conImagenes ? 84 : 48, borderRadius: 10 }}
                  resizeMode="contain"
                />
              ) : null}
              <Text style={{ flex: 1, color: p.texto, fontSize: s(conImagenes ? 20 : 18), fontWeight: toca ? "800" : "500" }}>{paso.texto}</Text>
            </Pressable>
          );
        })}
      </View>
    ) : null;

  return (
    <View style={{ flex: 1, paddingTop: 40 }}>
      <View style={[estilos.cabecera, { paddingHorizontal: ancha ? 28 : 16 }]}>
        <Pressable
          onPress={volver}
          accessibilityRole="button"
          accessibilityLabel="Volver a mi día"
          style={({ pressed }) => [estilos.volver, { backgroundColor: p.texto }, pressed && { opacity: 0.8 }]}
        >
          <Text style={{ color: p.fondo, fontWeight: "800", fontSize: s(20) }}>← Mi día</Text>
        </Pressable>
        <Reloj hora={ahora} p={p} escala={escala} />
      </View>

      <ScrollView contentContainerStyle={{ padding: ancha ? 28 : 16, gap: 18 }}>
        <View style={[{ gap: 18 }, ancha && { flexDirection: "row", alignItems: "flex-start" }]}>
          {tarjeta}
          {pasos}
        </View>
        {siguiente ? (
          <View style={[estilos.despues, { backgroundColor: p.avisoFondo, borderColor: p.aviso }]}>
            <View style={[estilos.campana, { backgroundColor: p.aviso }]}>
              <Text style={{ fontSize: 18 }} aria-hidden>
                🔔
              </Text>
            </View>
            <Text style={{ flex: 1, color: p.texto, fontSize: s(18) }}>
              Después toca <Text style={{ fontWeight: "900" }}>{siguiente.nombre}</Text> a las {siguiente.horaInicio}
            </Text>
          </View>
        ) : null}
      </ScrollView>
    </View>
  );
}

const estilos = StyleSheet.create({
  cabecera: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
  volver: { minHeight: 60, paddingHorizontal: 22, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  panel: { gap: 18, padding: 22, borderRadius: 26, borderWidth: 2 },
  circulo: { width: 104, height: 104, borderRadius: 52, alignItems: "center", justifyContent: "center", overflow: "hidden" },
  etiqueta: { alignSelf: "flex-start", paddingHorizontal: 12, paddingVertical: 3, borderRadius: 10 },
  nombre: { flexShrink: 1, fontWeight: "900" },
  altavoz: { width: 48, height: 48, borderRadius: 24, alignItems: "center", justifyContent: "center" },
  barra: { flex: 1, height: 14, borderRadius: 7, overflow: "hidden" },
  botones: { flexDirection: "row", flexWrap: "wrap", gap: 14 },
  boton: { flexGrow: 1, flexBasis: 160, minHeight: 76, borderRadius: 22, alignItems: "center", justifyContent: "center", paddingHorizontal: 16 },
  textoBoton: { fontWeight: "900", letterSpacing: 0.5 },
  contenidoBoton: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 12 },
  // Ficha blanca para que el pictograma se vea igual sobre cualquier color de botón o tema
  fichaPictograma: { width: 56, height: 56, borderRadius: 14, backgroundColor: "#FFFFFF", alignItems: "center", justifyContent: "center" },
  enlace: { minHeight: 48, justifyContent: "center", alignSelf: "flex-start" },
  tituloPasos: { fontWeight: "800" },
  paso: { flexDirection: "row", alignItems: "center", gap: 14, minHeight: 68, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 18, borderWidth: 2 },
  numero: { width: 40, height: 40, borderRadius: 20, borderWidth: 2, alignItems: "center", justifyContent: "center" },
  despues: { flexDirection: "row", alignItems: "center", gap: 14, padding: 16, borderRadius: 20, borderWidth: 2 },
  campana: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
});
