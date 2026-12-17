// Lo que ve el alumno después de entrar (boceto "Agenda línea del tiempo").
// Arriba su nombre, la fecha, la hora y el botón de ajustes. Debajo "Mi día": la línea del tiempo
// con una tarjeta por tarea (Hecho, AHORA, Después, Más tarde). Al pulsar una se abre su detalle.
// También avisa en voz alta un poco antes de cada tarea y cuando empieza (si tiene los avisos activos).
import * as Speech from "expo-speech";
import { StatusBar } from "expo-status-bar";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  AppState,
  BackHandler,
  Image,
  Pressable,
  ScrollView,
  ScrollViewInstance,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import {
  AJUSTES_INICIALES,
  Ajustes,
  Estado,
  Momento,
  TEXTO_MOMENTO,
  TareaAlumno,
  aMinutos,
  apuntar,
  cargarAjustes,
  cargarDia,
  horaActual,
  momentos,
  quitarTareaAgendaAlumno,
} from "../agenda";
import { Perfil, supabase } from "../supabase";
import { ESCALAS, Paleta, paleta } from "../temaAlumno";
import Felicitacion from "../componentes/Felicitacion";
import MarcaRetraso from "../componentes/MarcaRetraso";
import Pictograma from "../componentes/Pictograma";
import Reloj from "../componentes/Reloj";
import AjustesAlumno from "./AjustesAlumno";
import DetalleTarea from "./DetalleTarea";
import NuevaTareaAlumno from "./NuevaTareaAlumno";

// "nueva": ponerse una tarea nueva; "banco": repetir una de su banco (HU26). Las dos con NuevaTareaAlumno
type Vista = { tipo: "dia" } | { tipo: "detalle"; asignacionId: number } | { tipo: "ajustes" } | { tipo: "nueva" } | { tipo: "banco" };

const DIAS = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];
const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const fechaLarga = (d: Date) => `${DIAS[d.getDay()]}, ${d.getDate()} de ${MESES[d.getMonth()]}`;

export default function AgendaAlumno({ perfil, salir }: { perfil: Perfil; salir: () => void }) {
  const [ajustes, setAjustes] = useState<Ajustes>(AJUSTES_INICIALES);
  const [tareas, setTareas] = useState<TareaAlumno[] | null>(null);
  const [error, setError] = useState(false);
  const [vista, setVista] = useState<Vista>({ tipo: "dia" });
  const [ahora, setAhora] = useState(horaActual());
  const [hoy, setHoy] = useState(() => new Date().toDateString());
  const avisadas = useRef(new Set<string>()); // avisos ya dichos hoy, para no repetirlos
  // Felicitación al terminar una tarea: sale en "Mi día" con cohetes
  const [celebracion, setCelebracion] = useState<{ tarea: string; siguiente: string | null } | null>(null);
  // "Ya está en tu agenda" al volver de crear una tarea: sale arriba de "Mi día" y se dice en voz alta
  const [aviso, setAviso] = useState<string | null>(null);

  const p = paleta(ajustes.tema, ajustes.color_primario);
  const escala = ESCALAS[ajustes.tamano_texto];

  const cargar = useCallback(
    async (imagenes = ajustes.imagenes) => {
      setError(false);
      try {
        setTareas(await cargarDia(perfil.id, new Date(), imagenes));
      } catch {
        setError(true);
        setTareas((t) => t ?? []);
      }
    },
    [perfil.id, ajustes.imagenes]
  );

  // Primero los ajustes (deciden si se ven pictogramas o fotos) y luego el día
  useEffect(() => {
    let activo = true;
    cargarAjustes(perfil.id)
      .catch(() => AJUSTES_INICIALES)
      .then((a) => {
        if (!activo) return;
        setAjustes(a);
        return cargar(a.imagenes);
      });
    return () => {
      activo = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [perfil.id]);

  // El reloj avanza cada 15 s; si cambia el día (la tablet se queda encendida) se recarga
  useEffect(() => {
    const t = setInterval(() => {
      setAhora(horaActual());
      const dia = new Date().toDateString();
      if (dia !== hoy) {
        setHoy(dia);
        avisadas.current.clear();
        cargar();
      }
    }, 15_000);
    return () => clearInterval(t);
  }, [hoy, cargar]);

  // Al volver a la app (la tutora puede haber añadido tareas) se recarga
  useEffect(() => {
    const sub = AppState.addEventListener("change", (estado: string) => {
      if (estado === "active") {
        setAhora(horaActual());
        cargar();
      }
    });
    return () => sub.remove();
  }, [cargar]);

  // Avisos con sonido: "Dentro de 5 minutos toca..." y "Ahora toca..."
  useEffect(() => {
    if (!ajustes.avisos_activos || !tareas) return;
    const min = aMinutos(ahora);
    for (const t of tareas) {
      if (t.estado === "hecha") continue;
      const falta = aMinutos(t.horaInicio) - min;
      const claveAntes = `${t.asignacionId}-antes`;
      const claveYa = `${t.asignacionId}-ya`;
      if (falta === 0 && !avisadas.current.has(claveYa)) {
        avisadas.current.add(claveYa).add(claveAntes);
        Speech.speak(`Ahora toca ${t.nombre}`, { language: "es-ES" });
      } else if (falta > 0 && falta <= ajustes.minutos_aviso && !avisadas.current.has(claveAntes)) {
        avisadas.current.add(claveAntes);
        Speech.speak(`Dentro de ${falta} ${falta === 1 ? "minuto" : "minutos"} toca ${t.nombre}`, { language: "es-ES" });
      }
    }
  }, [ahora, tareas, ajustes.avisos_activos, ajustes.minutos_aviso]);

  // El aviso se dice cuando ya se ve "Mi día" (si se dijera antes, lo cortaría la pantalla que se cierra)
  // y se quita solo al rato
  useEffect(() => {
    if (!aviso) return;
    Speech.speak(aviso, { language: "es-ES" });
    const t = setTimeout(() => setAviso(null), 10_000);
    return () => clearTimeout(t);
  }, [aviso]);

  // Botón atrás de Android: del detalle o los ajustes vuelve a "Mi día"
  // (la pantalla de nueva tarea y la del banco llevan el suyo, porque vuelven paso a paso)
  useEffect(() => {
    if (vista.tipo === "dia" || vista.tipo === "nueva" || vista.tipo === "banco") return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      setVista({ tipo: "dia" });
      return true;
    });
    return () => sub.remove();
  }, [vista.tipo]);

  // Empezar, terminar o avanzar de paso: se cambia en pantalla al momento y luego se guarda
  async function cambiarTarea(asignacionId: number, cambios: { estado?: Estado; pasoActual?: number }) {
    const antes = tareas;
    setTareas((ts) =>
      (ts ?? []).map((t) =>
        t.asignacionId === asignacionId ? { ...t, estado: cambios.estado ?? t.estado, pasoActual: cambios.pasoActual ?? t.pasoActual } : t
      )
    );
    try {
      await apuntar(asignacionId, cambios);
      return true;
    } catch {
      setTareas(antes);
      return false;
    }
  }

  // HU15: Quitar de la agenda de hoy una tarea creada por el propio estudiante
  async function eliminarTarea(tarea: TareaAlumno) {
    await quitarTareaAgendaAlumno(tarea.asignacionId);
    setTareas((ts) => (ts ?? []).filter((t) => t.asignacionId !== tarea.asignacionId));
    setVista({ tipo: "dia" });
    setAviso(`Se ha quitado «${tarea.nombre}» de tu agenda.`);
  }

  async function cerrarSesion() {
    Speech.stop();
    await supabase.auth.signOut();
    salir();
  }

  const lista = tareas ?? [];
  const mom = momentos(lista, ahora);

  let pantalla;
  if (vista.tipo === "nueva" || vista.tipo === "banco") {
    pantalla = (
      <NuevaTareaAlumno
        key={vista.tipo}
        perfil={perfil}
        ajustes={ajustes}
        modo={vista.tipo}
        nuevaTarea={() => setVista({ tipo: "nueva" })}
        volver={() => setVista({ tipo: "dia" })}
        guardada={(r) => {
          setVista({ tipo: "dia" });
          cargar();
          setAviso(`Muy bien. «${r.nombre}» ya está en tu agenda: ${r.cuando}, a las ${r.horaInicio}.`);
        }}
      />
    );
  } else if (vista.tipo === "ajustes") {
    pantalla = (
      <AjustesAlumno
        perfil={perfil}
        ajustes={ajustes}
        volver={() => setVista({ tipo: "dia" })}
        guardados={(a) => {
          const cambianImagenes = a.imagenes !== ajustes.imagenes;
          setAjustes(a);
          setVista({ tipo: "dia" });
          if (cambianImagenes) cargar(a.imagenes);
        }}
        cerrarSesion={cerrarSesion}
      />
    );
  } else if (vista.tipo === "detalle") {
    const i = lista.findIndex((t) => t.asignacionId === vista.asignacionId);
    const siguiente = lista.slice(i + 1).find((t) => t.estado !== "hecha");
    pantalla =
      i < 0 ? null : (
        <DetalleTarea
          tarea={lista[i]}
          momento={mom[i]}
          siguiente={siguiente ?? null}
          ahora={ahora}
          ajustes={ajustes}
          volver={() => setVista({ tipo: "dia" })}
          cambiar={(c) => cambiarTarea(lista[i].asignacionId, c)}
          eliminar={lista[i].esPropia && lista[i].estado !== "hecha" ? () => eliminarTarea(lista[i]) : undefined}
          alTerminar={() => {
            setCelebracion({ tarea: lista[i].nombre, siguiente: siguiente?.nombre ?? null });
            setVista({ tipo: "dia" });
          }}
        />
      );
  }

  return (
    <View style={{ flex: 1, backgroundColor: p.fondo }}>
      <StatusBar style={p.oscuro ? "light" : "dark"} />
      {pantalla ?? (
        <MiDia
          perfil={perfil}
          tareas={tareas}
          momentos={mom}
          error={error}
          reintentar={() => cargar()}
          ahora={ahora}
          p={p}
          escala={escala}
          visibles={ajustes.num_tareas_visibles}
          abrir={(id) => {
            setAviso(null);
            setVista({ tipo: "detalle", asignacionId: id });
          }}
          ajustes={() => {
            setAviso(null);
            setVista({ tipo: "ajustes" });
          }}
          nuevaTarea={() => {
            setAviso(null);
            setVista({ tipo: "nueva" });
          }}
          banco={() => {
            setAviso(null);
            setVista({ tipo: "banco" });
          }}
          aviso={aviso}
        />
      )}
      {vista.tipo === "dia" && celebracion ? (
        <Felicitacion tarea={celebracion.tarea} siguiente={celebracion.siguiente} p={p} escala={escala} cerrar={() => setCelebracion(null)} />
      ) : null}
    </View>
  );
}

// ------------------------------------------------------------------------------- Mi día

export function MiDia({
  perfil,
  tareas,
  momentos,
  error,
  reintentar,
  ahora,
  p,
  escala,
  visibles,
  abrir,
  ajustes,
  nuevaTarea,
  banco,
  aviso,
}: {
  perfil: Perfil;
  tareas: TareaAlumno[] | null;
  momentos: Momento[];
  error: boolean;
  reintentar: () => void;
  ahora: string;
  p: Paleta;
  escala: number;
  visibles: number;
  abrir: (asignacionId: number) => void;
  ajustes: () => void;
  nuevaTarea?: () => void; // botón "Nueva tarea": el alumno se pone una tarea él mismo
  banco?: () => void; // botón "Mi banco": repetir una tarea que ya se puso (HU26)
  aviso?: string | null;
}) {
  const { width } = useWindowDimensions();
  const compacta = width < 700;
  const scroll = useRef<ScrollViewInstance>(null);
  const relleno = compacta ? 16 : 28;
  const hueco = 14;
  // Cuántas tarjetas caben a la vez: lo que diga su ajuste, sin que queden demasiado estrechas
  const porPantalla = Math.max(1, Math.min(visibles, Math.floor((width - relleno * 2 + hueco) / (150 * Math.min(escala, 1.2) + hueco))));
  const anchoTarjeta = (width - relleno * 2 - hueco * (porPantalla - 1)) / porPantalla;
  // La zona de tarjetas ocupa todo el alto que queda: se mide para que las tarjetas lo llenen
  const [altoZona, setAltoZona] = useState(0);
  const indiceAhora = momentos.findIndex((m) => m === "ahora" || m === "despues");
  const s = (n: number) => Math.round(n * escala);

  // Al cargar se desplaza para que se vea la tarea de ahora
  useEffect(() => {
    if (indiceAhora > 0) scroll.current?.scrollTo({ x: Math.max(0, indiceAhora - 1) * (anchoTarjeta + hueco), animated: false });
  }, [indiceAhora, anchoTarjeta]);

  let contenido;
  if (tareas === null) {
    contenido = <ActivityIndicator size="large" color={p.primario} style={{ marginTop: 64 }} />;
  } else if (error && tareas.length === 0) {
    contenido = (
      <View style={{ alignItems: "center", gap: 20, marginTop: 40 }}>
        <Text style={[estilos.mensaje, { color: p.texto, fontSize: s(22) }]}>No se ha podido cargar tu día.</Text>
        <Pressable onPress={reintentar} accessibilityRole="button" style={[estilos.botonGrande, { backgroundColor: p.primario }]}>
          <Text style={[estilos.textoBotonGrande, { color: p.sobrePrimario }]}>Probar otra vez</Text>
        </Pressable>
      </View>
    );
  } else if (tareas.length === 0) {
    contenido = <Text style={[estilos.mensaje, { color: p.textoSuave, fontSize: s(24), marginTop: 48 }]}>Hoy no tienes tareas.</Text>;
  } else {
    contenido = (
      <ScrollView ref={scroll} horizontal showsHorizontalScrollIndicator contentContainerStyle={{ paddingHorizontal: relleno, gap: hueco }}>
        {tareas.map((t, i) => (
          <Columna key={t.asignacionId} tarea={t} momento={momentos[i]} ahoraHora={ahora} altoMin={Math.max(300, altoZona - 110)} primera={i === 0} ultima={i === tareas.length - 1} ancho={anchoTarjeta} hueco={hueco} p={p} s={s} abrir={abrir} />
        ))}
      </ScrollView>
    );
  }

  const inicial = perfil.nombre.charAt(0).toUpperCase();

  return (
    <View style={{ flex: 1, paddingTop: 40, paddingBottom: 24 }}>
      <View style={[estilos.cabecera, { paddingHorizontal: relleno }]}>
        <View style={[estilos.inicial, { backgroundColor: p.circuloAhora }]}>
          {perfil.foto_url ? (
            <Image source={{ uri: perfil.foto_url }} style={{ width: 56, height: 56 }} />
          ) : (
            <Text style={[estilos.textoInicial, { color: "#1E1A4D" }]}>{inicial}</Text>
          )}
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[estilos.hola, { color: p.texto, fontSize: s(compacta ? 22 : 26) }]} accessibilityRole="header" numberOfLines={1}>
            Hola, {perfil.nombre}
          </Text>
          <Text style={{ color: p.textoSuave, fontSize: s(16) }}>{fechaLarga(new Date())}</Text>
        </View>
        <Reloj hora={ahora} p={p} escala={escala} />
        <Pressable
          onPress={ajustes}
          accessibilityRole="button"
          accessibilityLabel="Ajustes"
          style={({ pressed }) => [estilos.botonAjustes, { backgroundColor: p.texto }, pressed && { opacity: 0.8 }]}
        >
          <Text style={[estilos.engranaje, { color: p.fondo }]}>⚙</Text>
        </Pressable>
      </View>

      <View style={[estilos.filaMiDia, { paddingHorizontal: relleno }]}>
        <Text style={[estilos.miDia, { color: p.texto, fontSize: s(26) }]} accessibilityRole="header">
          Mi día
        </Text>
        <View style={estilos.botonesMiDia}>
          {banco ? (
            <Pressable
              onPress={banco}
              accessibilityRole="button"
              accessibilityLabel="Mi banco de tareas"
              style={({ pressed }) => [estilos.botonNueva, { backgroundColor: p.tarjeta, borderWidth: 3, borderColor: p.primario }, pressed && { opacity: 0.8 }]}
            >
              <View style={estilos.fichaPictograma}>
                <Pictograma nombre="banco" tamano={30} />
              </View>
              <Text style={{ color: p.primario, fontWeight: "900", fontSize: s(compacta ? 18 : 20) }}>Mi banco</Text>
            </Pressable>
          ) : null}
          {nuevaTarea ? (
            <Pressable
              onPress={nuevaTarea}
              accessibilityRole="button"
              accessibilityLabel="Nueva tarea"
              style={({ pressed }) => [estilos.botonNueva, { backgroundColor: p.primario }, pressed && { opacity: 0.8 }]}
            >
              <View style={estilos.fichaPictograma}>
                <Pictograma nombre="anadir" tamano={30} />
              </View>
              <Text style={{ color: p.sobrePrimario, fontWeight: "900", fontSize: s(compacta ? 18 : 20) }}>Nueva tarea</Text>
            </Pressable>
          ) : null}
        </View>
      </View>
      {aviso ? (
        <View
          style={[estilos.aviso, { marginHorizontal: relleno, backgroundColor: p.okFondo, borderColor: p.ok }]}
          accessibilityRole="alert"
          accessibilityLiveRegion="polite"
        >
          <Text style={{ color: p.okTexto, fontWeight: "800", fontSize: s(19) }}>✓ {aviso}</Text>
        </View>
      ) : null}
      <View style={{ flex: 1 }} onLayout={(e: { nativeEvent: { layout: { height: number } } }) => setAltoZona(e.nativeEvent.layout.height)}>
        {contenido}
      </View>
    </View>
  );
}

// Una columna de la línea del tiempo: la hora, el punto en la línea y la tarjeta
function Columna({
  tarea,
  momento,
  ahoraHora,
  altoMin,
  primera,
  ultima,
  ancho,
  hueco,
  p,
  s,
  abrir,
}: {
  tarea: TareaAlumno;
  momento: Momento;
  ahoraHora: string;
  altoMin: number;
  primera: boolean;
  ultima: boolean;
  ancho: number;
  hueco: number;
  p: Paleta;
  s: (n: number) => number;
  abrir: (id: number) => void;
}) {
  const hecha = momento === "hecha";
  const ahora = momento === "ahora";
  const retrasada = momento === "retrasada";
  const quedan = Math.max(0, aMinutos(tarea.horaFin) - aMinutos(ahoraHora));
  // La línea se pinta de verde hasta la tarea de ahora
  const lineaRecorrida = hecha || ahora;
  // La imagen ocupa por lo menos la mitad de arriba de la tarjeta (se mide la tarjeta al pintarla)
  const [alto, setAlto] = useState(0);
  const diametro = Math.max(96, Math.min(ancho - 36, alto * 0.58));
  return (
    <View style={{ width: ancho, gap: 10 }}>
      <Text style={[estilos.hora, { color: ahora ? p.primario : p.texto, fontSize: s(22) }]}>{tarea.horaInicio}</Text>
      <View style={{ height: 34, justifyContent: "center", alignItems: "center" }} aria-hidden>
        {!primera ? <View style={[estilos.linea, { left: -hueco / 2 - 1, right: "50%", backgroundColor: lineaRecorrida ? p.ok : p.linea }]} /> : null}
        {!ultima ? <View style={[estilos.linea, { left: "50%", right: -hueco / 2 - 1, backgroundColor: hecha ? p.ok : p.linea }]} /> : null}
        <View
          style={[
            estilos.punto,
            { borderColor: p.linea, backgroundColor: p.tarjeta },
            hecha && { backgroundColor: p.ok, borderColor: p.ok },
            retrasada && { backgroundColor: p.retraso, borderColor: p.retrasoBorde },
            ahora && { width: 32, height: 32, borderRadius: 16, backgroundColor: p.primario, borderColor: p.circulo, borderWidth: 5 },
          ]}
        >
          {hecha ? <Text style={{ color: p.sobreOk, fontWeight: "900", fontSize: 13 }}>✓</Text> : null}
          {retrasada ? <Text style={{ color: p.retrasoTexto, fontWeight: "900", fontSize: 14 }}>!</Text> : null}
        </View>
      </View>
      <Pressable
        onPress={() => abrir(tarea.asignacionId)}
        onLayout={(e: { nativeEvent: { layout: { height: number } } }) => setAlto(e.nativeEvent.layout.height)}
        accessibilityRole="button"
        accessibilityLabel={`${tarea.nombre}, de ${tarea.horaInicio} a ${tarea.horaFin}. ${TEXTO_MOMENTO[momento]}`}
        style={({ pressed }) => [
          estilos.tarjeta,
          { backgroundColor: p.tarjeta, borderColor: p.borde, minHeight: altoMin },
          hecha && { backgroundColor: p.okFondo, borderColor: p.okFondo },
          // Retrasada: la tarjeta va rellena de ámbar (ni verde ni rojo) y con borde grueso
          retrasada && { backgroundColor: p.retraso, borderColor: p.retrasoBorde, borderWidth: 4 },
          ahora && { borderColor: p.primario, borderWidth: 4 },
          pressed && { opacity: 0.85 },
        ]}
      >
        <View
          style={[
            estilos.circulo,
            { width: diametro, height: diametro, borderRadius: diametro / 2 },
            { backgroundColor: ahora ? p.circuloAhora : hecha || retrasada ? p.tarjeta : p.circulo },
          ]}
        >
          {tarea.imagen ? (
            <Image source={{ uri: tarea.imagen }} style={{ width: diametro * 0.72, height: diametro * 0.72 }} resizeMode="contain" />
          ) : null}
        </View>
        <Text style={[estilos.nombreTarea, { color: retrasada ? p.retrasoTexto : p.texto, fontSize: s(28) }]} numberOfLines={3}>
          {tarea.nombre}
        </Text>
        {ahora ? (
          <View style={[estilos.etiquetaAhora, { backgroundColor: p.primario }]}>
            <Text style={{ color: p.sobrePrimario, fontWeight: "900", fontSize: s(18), letterSpacing: 1.5 }}>AHORA</Text>
          </View>
        ) : null}
        {ahora ? (
          <Text style={{ color: p.primario, fontWeight: "800", fontSize: s(20) }}>Quedan {quedan} min</Text>
        ) : retrasada ? (
          <View style={[estilos.etiquetaRetraso, { borderColor: p.retrasoBorde, flexDirection: "row", alignItems: "center", gap: 8 }]}>
            <MarcaRetraso color={p.retrasoTexto} tamano={s(22)} />
            <Text style={{ color: p.retrasoTexto, fontWeight: "900", fontSize: s(20) }}>{TEXTO_MOMENTO[momento]}</Text>
          </View>
        ) : (
          <Text style={{ color: hecha ? p.okTexto : p.textoSuave, fontWeight: hecha ? "800" : "600", fontSize: s(21) }}>{TEXTO_MOMENTO[momento]}</Text>
        )}
      </Pressable>
    </View>
  );
}

const estilos = StyleSheet.create({
  cabecera: { flexDirection: "row", alignItems: "center", gap: 14 },
  inicial: { width: 56, height: 56, borderRadius: 28, alignItems: "center", justifyContent: "center", overflow: "hidden" },
  textoInicial: { fontSize: 26, fontWeight: "900" },
  hola: { fontWeight: "800" },
  botonAjustes: { width: 60, height: 60, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  engranaje: { fontSize: 30, lineHeight: 34 },
  filaMiDia: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 12, marginTop: 20, marginBottom: 14 },
  miDia: { fontWeight: "800" },
  // flexShrink: si no caben en una línea (móvil pequeño con letra muy grande) se ponen uno debajo del otro
  botonesMiDia: { flexDirection: "row", flexWrap: "wrap", gap: 10, flexShrink: 1, maxWidth: "100%" },
  botonNueva: { minHeight: 60, flexDirection: "row", alignItems: "center", gap: 10, paddingLeft: 8, paddingRight: 20, borderRadius: 18 },
  // Ficha blanca para que el pictograma se vea igual sobre cualquier color de botón o tema (como en el detalle)
  fichaPictograma: { width: 44, height: 44, borderRadius: 12, backgroundColor: "#FFFFFF", alignItems: "center", justifyContent: "center" },
  aviso: { padding: 14, borderRadius: 18, borderWidth: 2, marginBottom: 12 },
  hora: { fontWeight: "800", textAlign: "center", fontVariant: ["tabular-nums"] },
  linea: { position: "absolute", height: 6, borderRadius: 3 },
  punto: { width: 26, height: 26, borderRadius: 13, borderWidth: 3, alignItems: "center", justifyContent: "center" },
  tarjeta: {
    flex: 1,
    minHeight: 300,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    padding: 14,
    borderRadius: 22,
    borderWidth: 2,
  },
  circulo: { alignItems: "center", justifyContent: "center", overflow: "hidden" },
  nombreTarea: { fontWeight: "800", textAlign: "center" },
  etiquetaRetraso: { paddingHorizontal: 14, paddingVertical: 6, borderRadius: 12, borderWidth: 3 },
  etiquetaAhora: { paddingHorizontal: 18, paddingVertical: 6, borderRadius: 12 },
  mensaje: { textAlign: "center", fontWeight: "600" },
  botonGrande: { minHeight: 64, paddingHorizontal: 32, borderRadius: 32, alignItems: "center", justifyContent: "center" },
  textoBotonGrande: { fontSize: 22, fontWeight: "800" },
});