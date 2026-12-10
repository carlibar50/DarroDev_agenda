// Detalle de una tarea (boceto "Detalle de la tarea"): qué es, cuánto queda, los pasos y los botones
// EMPEZAR y TERMINÉ. Abajo, qué toca después. El altavoz lee la tarea en voz alta; si la tarea se
// explica con audio (o el alumno tiene la lectura automática) se lee sola al abrirla.
import * as Speech from "expo-speech";
import { useEffect, useState } from "react";
import { Image, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { Ajustes, Estado, Momento, TEXTO_MOMENTO, TareaAlumno } from "../agenda";
import MarcaRetraso from "../componentes/MarcaRetraso";
import { ESCALAS, paleta } from "../temaAlumno";
import TiempoRestante from "../componentes/TiempoRestante";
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
  alTerminar,
}: {
  tarea: TareaAlumno;
  momento: Momento;
  siguiente: TareaAlumno | null;
  ahora: string;
  ajustes: Ajustes;
  volver: () => void;
  cambiar: (c: { estado?: Estado; pasoActual?: number }) => Promise<boolean>;
  alTerminar: () => void; // vuelve a "Mi día" y allí sale la felicitación
}) {
  const { width, height } = useWindowDimensions();
  const [altoPasos, setAltoPasos] = useState(0); // alto real del recuadro de pasos, para ajustar las imágenes
  const ancha = width >= 820;
  const p = paleta(ajustes.tema, ajustes.color_primario);
  const escala = ESCALAS[ajustes.tamano_texto];
  const s = (n: number) => Math.round(n * escala);
  const [fallo, setFallo] = useState(false);

  const hecha = tarea.estado === "hecha";
  const empezada = tarea.estado === "en_curso";
  const conImagenes = tarea.explicacion === "imagenes";
  const pasoActual = Math.min(tarea.pasoActual, tarea.pasos.length + 1); // pasos.length + 1 = todos hechos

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
    if (!todosLosPasos) return hablar(`Primero termina los pasos. Te ${quedan === 1 ? "queda 1" : `quedan ${quedan}`}.`);
    if (await guardar({ estado: "hecha", pasoActual: tarea.pasos.length + 1 })) {
      hablar(siguiente ? `¡Muy bien! Después toca ${siguiente.nombre}.` : "¡Muy bien! Has terminado.");
      alTerminar();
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

  // TERMINÉ no se puede pulsar hasta que estén hechos todos los pasos
  const todosLosPasos = tarea.pasos.length === 0 || pasoActual > tarea.pasos.length;
  const quedan = tarea.pasos.length - (pasoActual - 1);

  const retrasada = momento === "retrasada" && !hecha;
  const etiqueta = hecha ? "HECHO" : momento === "ahora" ? "AHORA" : TEXTO_MOMENTO[momento].toUpperCase();

  const tarjeta = (
    <View style={[estilos.panel, { backgroundColor: retrasada ? p.retraso : p.tarjeta, borderColor: retrasada ? p.retrasoBorde : p.borde }, retrasada && { borderWidth: 4 }, tarea.pasos.length === 0 && { flexGrow: 1, justifyContent: hecha ? "flex-start" : "space-evenly" }]}>
      <View style={{ flexDirection: "row", gap: 16, alignItems: "center" }}>
        <View style={[estilos.circulo, { backgroundColor: momento === "ahora" ? p.circuloAhora : p.circulo }]}>
          {tarea.imagen ? <Image source={{ uri: tarea.imagen }} style={{ width: 60, height: 60 }} resizeMode="contain" /> : null}
        </View>
        <View style={{ flex: 1, gap: 4 }}>
          <View style={[estilos.etiqueta, { backgroundColor: hecha ? p.ok : momento === "ahora" ? p.primario : retrasada ? p.retraso : p.circulo }, retrasada && { borderWidth: 2, borderColor: p.retrasoBorde }]}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
              {retrasada ? <MarcaRetraso color={p.retrasoTexto} tamano={s(16)} /> : null}
              <Text style={{ color: hecha ? p.sobreOk : momento === "ahora" ? p.sobrePrimario : retrasada ? p.retrasoTexto : p.texto, fontWeight: "900", fontSize: s(13), letterSpacing: 1.5 }}>
                {etiqueta}
              </Text>
            </View>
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
              <Pictograma nombre="escuchar" tamano={30} />
            </Pressable>
          </View>
          <Text style={{ color: p.textoSuave, fontSize: s(18), fontVariant: ["tabular-nums"] }}>
            {tarea.horaInicio} – {tarea.horaFin}
          </Text>
        </View>
      </View>

      {tarea.descripcion ? <Text style={{ color: p.texto, fontSize: s(19), lineHeight: s(28) }}>{tarea.descripcion}</Text> : null}

      {!hecha ? (
        <TiempoRestante inicio={tarea.horaInicio} fin={tarea.horaFin} p={p} escala={escala} alPulsar={hablar} />
      ) : (
        // Tarea terminada: el mensaje ocupa el centro de la tarjeta, grande y juntito
        <View style={{ flex: 1, minHeight: 200, alignItems: "center", justifyContent: "center", gap: 12 }}>
          <View style={{ width: s(120), height: s(120), borderRadius: s(60), backgroundColor: p.ok, alignItems: "center", justifyContent: "center" }}>
            <Text style={{ color: p.sobreOk, fontSize: s(72), fontWeight: "900" }}>✓</Text>
          </View>
          <Text style={{ color: p.okTexto, fontWeight: "900", fontSize: s(38), textAlign: "center" }}>¡Muy bien!</Text>
          <Text style={{ color: p.okTexto, fontWeight: "700", fontSize: s(24), textAlign: "center" }}>Ya has terminado esta tarea.</Text>
        </View>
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
            accessibilityLabel={todosLosPasos ? "Terminé" : "Terminé. Antes tienes que hacer todos los pasos"}
            accessibilityState={{ disabled: !todosLosPasos }}
            style={({ pressed }) => [estilos.boton, { backgroundColor: p.ok }, !todosLosPasos && { opacity: 0.4 }, pressed && { opacity: 0.8 }]}
          >
            <View style={estilos.contenidoBoton}>
              <View style={estilos.fichaPictograma}>
                <Pictograma nombre="terminar" tamano={44} />
              </View>
              <Text style={[estilos.textoBoton, { color: p.sobreOk, fontSize: s(22) }]}>TERMINÉ</Text>
            </View>
          </Pressable>
        </View>
      ) : null}
      {!hecha && !todosLosPasos ? (
        <Text style={{ color: p.textoSuave, fontWeight: "700", fontSize: s(17) }}>
          Para terminar, haz antes todos los pasos ({quedan === 1 ? "queda 1" : `quedan ${quedan}`}).
        </Text>
      ) : null}
      {hecha ? (
        // Por si la pulsó sin querer
        <Pressable
          onPress={() => guardar({ estado: "en_curso", pasoActual: 1 })}
          accessibilityRole="button"
          accessibilityLabel="No la he terminado"
          style={({ pressed }) => [estilos.noTerminada, { borderColor: p.primario }, pressed && { opacity: 0.7 }]}
        >
          <Pictograma nombre="volver" tamano={36} />
          <Text style={{ color: p.primario, fontWeight: "800", fontSize: s(20) }}>No la he terminado</Text>
        </Pressable>
      ) : null}
    </View>
  );

  // Pasos: en la mitad de abajo de la pantalla, uno al lado de otro, de izquierda a derecha
  const anchoPaso = Math.floor(Math.max(170, Math.min(300, (width - (ancha ? 56 : 32) - 52 - 14 * (tarea.pasos.length - 1)) / Math.max(1, tarea.pasos.length))));
  // La imagen del paso cabe en lo que queda de la tarjeta tras el número y el texto
  const ladoImagen = Math.max(56, Math.min(anchoPaso - 40, conImagenes ? 190 : 150, altoPasos ? altoPasos - 190 : 150));
  const pasos =
    tarea.pasos.length > 0 ? (
      <View
        style={[estilos.panel, estilos.panelPasos, { backgroundColor: p.tarjeta, borderColor: p.borde, minHeight: Math.max(280, height * 0.42) }]}
        onLayout={(e: { nativeEvent: { layout: { height: number } } }) => setAltoPasos(e.nativeEvent.layout.height)}
      >
        <Text style={[estilos.tituloPasos, { color: p.texto, fontSize: s(22) }]} accessibilityRole="header">
          Pasos
        </Text>
        <ScrollView horizontal showsHorizontalScrollIndicator contentContainerStyle={{ gap: 14, flexGrow: 1 }} style={{ flex: 1 }}>
          {tarea.pasos.map((paso, i) => {
            const numero = i + 1;
            const hecho = hecha || numero < pasoActual;
            const toca = !hecha && numero === pasoActual;
            return (
              <Pressable
                key={i}
                onPress={() => pulsarPaso(i)}
                accessibilityRole="button"
                accessibilityLabel={`Paso ${numero} de ${tarea.pasos.length}: ${paso.texto}. ${hecho ? "Hecho" : toca ? "Ahora. Púlsalo cuando lo hayas hecho" : "Pendiente"}`}
                style={({ pressed }) => [
                  estilos.paso,
                  { width: anchoPaso, backgroundColor: hecho ? p.okFondo : p.circulo, borderColor: hecho ? p.ok : p.circulo },
                  toca && { backgroundColor: p.tarjeta, borderColor: p.primario, borderWidth: 4 },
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
                  <Text style={{ fontWeight: "900", fontSize: s(19), color: hecho ? p.sobreOk : toca ? p.sobrePrimario : p.texto }}>
                    {hecho ? "✓" : numero}
                  </Text>
                </View>
                <View style={{ flex: 1, width: "100%", alignItems: "center", justifyContent: "center" }}>
                  {paso.imagen_url ? (
                    <Image source={{ uri: paso.imagen_url }} style={{ width: ladoImagen, height: ladoImagen, borderRadius: 12 }} resizeMode="contain" />
                  ) : null}
                </View>
                <Text style={{ color: p.texto, fontSize: s(conImagenes ? 21 : 20), fontWeight: toca ? "900" : "600", textAlign: "center" }}>
                  {paso.texto}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>
    ) : null;

  // Pie de la pantalla: qué toca después (o que es lo último de hoy). Siempre sale, para que
  // el final de la página no se quede vacío.
  const despues = (
    <View style={[estilos.despues, { backgroundColor: siguiente ? p.avisoFondo : p.okFondo, borderColor: siguiente ? p.aviso : p.ok }]}>
      <View style={[estilos.campana, { backgroundColor: p.texto }]} aria-hidden>
        <Text style={{ fontWeight: "900", fontSize: 22, color: p.fondo }}>{siguiente ? "→" : "✓"}</Text>
      </View>
      <Text style={{ flex: 1, color: p.texto, fontSize: s(20) }}>
        {siguiente ? (
          <>
            Después toca <Text style={{ fontWeight: "900" }}>{siguiente.nombre}</Text> a las {siguiente.horaInicio}
          </>
        ) : (
          <Text style={{ fontWeight: "900" }}>Es lo último de hoy. ¡Casi has acabado!</Text>
        )}
      </Text>
    </View>
  );

  return (
    <View style={{ flex: 1, paddingTop: 24 }}>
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

      {/* Arriba la tarea (con EMPEZAR y TERMINÉ siempre a la vista) y abajo los pasos, que ocupan
          por lo menos la mitad de abajo de la pantalla. Si no cabe todo, la pantalla entera se desplaza */}
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ flexGrow: 1, padding: ancha ? 28 : 16, gap: 16 }}>
        {tarjeta}
        {pasos}
        {despues}
      </ScrollView>
    </View>
  );
}

const estilos = StyleSheet.create({
  cabecera: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
  volver: { minHeight: 60, paddingHorizontal: 22, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  panel: { gap: 16, padding: 20, borderRadius: 26, borderWidth: 2 },
  circulo: { width: 88, height: 88, borderRadius: 44, alignItems: "center", justifyContent: "center", overflow: "hidden" },
  etiqueta: { alignSelf: "flex-start", paddingHorizontal: 12, paddingVertical: 3, borderRadius: 10 },
  nombre: { flexShrink: 1, fontWeight: "900" },
  altavoz: { width: 48, height: 48, borderRadius: 24, alignItems: "center", justifyContent: "center" },
  botones: { flexDirection: "row", flexWrap: "wrap", gap: 14 },
  boton: { flexGrow: 1, flexBasis: 230, minHeight: 72, borderRadius: 22, alignItems: "center", justifyContent: "center", paddingHorizontal: 16 },
  textoBoton: { fontWeight: "900", letterSpacing: 0.5 },
  contenidoBoton: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 12 },
  // Ficha blanca para que el pictograma se vea igual sobre cualquier color de botón o tema
  fichaPictograma: { width: 56, height: 56, borderRadius: 14, backgroundColor: "#FFFFFF", alignItems: "center", justifyContent: "center" },
  enlace: { minHeight: 48, justifyContent: "center", alignSelf: "flex-start" },
  noTerminada: { minHeight: 60, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10, paddingHorizontal: 22, borderRadius: 18, borderWidth: 2, alignSelf: "center" },
  tituloPasos: { fontWeight: "800" },
  panelPasos: { flexGrow: 1, gap: 12, paddingBottom: 18 },
  paso: { alignItems: "center", gap: 10, padding: 14, borderRadius: 20, borderWidth: 2 },
  numero: { width: 46, height: 46, borderRadius: 23, borderWidth: 2, alignItems: "center", justifyContent: "center" },
  despues: { flexDirection: "row", alignItems: "center", gap: 14, padding: 16, borderRadius: 20, borderWidth: 2 },
  campana: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
});
