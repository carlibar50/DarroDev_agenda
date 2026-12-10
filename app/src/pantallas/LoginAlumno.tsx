// Login del alumno en tres pasos, sin escribir correos:
//  1. Elige su clase (si solo hay una, se salta)
//  2. Se elige a sí mismo por su foto
//  3. Pulsa sus imágenes en orden (o escribe su contraseña si la tiene de texto). Cada imagen
//     pulsada lleva su número de orden y abajo hay un hueco por imagen de la contraseña (3 o 4).
//     Si falla, abajo se ve lo que ha pulsado: en verde las que estaban bien y en rojo las que no.
// La contraseña la comprueba la edge function login-alumno, que bloquea 10 minutos tras 5 fallos.
import * as Speech from "expo-speech";
import { ReactNode, useEffect, useState } from "react";
import {
  AccessibilityInfo,
  ActivityIndicator,
  BackHandler,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { AulaLogin, alumnosDeAula, aulasLogin, entrarAlumno, longitudContrasena, panelLogin } from "../agenda";
import Avatar from "../componentes/Avatar";
import Aviso from "../componentes/Aviso";
import Cabecera from "../componentes/Cabecera";
import Campo from "../componentes/Campo";
import Pictograma from "../componentes/Pictograma";
import { AlumnoLogin, ImagenPanel, Perfil } from "../supabase";
import { colores } from "../tema";

type Paso = "aula" | "alumno" | "contrasena";
const MAX_IMAGENES = 4; // si no se sabe cuántas tiene su contraseña

// Último intento fallido: las imágenes pulsadas y, si se sabe, cuáles estaban bien
type Intento = { ids: number[]; aciertos?: boolean[] };

export default function LoginAlumno({ volver, dentro }: { volver: () => void; dentro: (p: Perfil) => void }) {
  const { width, height } = useWindowDimensions();
  const compacta = width < 700;

  const [paso, setPaso] = useState<Paso>("aula");
  const [aulas, setAulas] = useState<AulaLogin[] | null>(null);
  const [aula, setAula] = useState<AulaLogin | null>(null);
  const [alumnos, setAlumnos] = useState<AlumnoLogin[] | null>(null);
  const [alumno, setAlumno] = useState<AlumnoLogin | null>(null);
  const [panel, setPanel] = useState<ImagenPanel[] | null>(null);
  const [secuencia, setSecuencia] = useState<number[]>([]); // ids de imagen en el orden pulsado
  const [longitud, setLongitud] = useState<number | null>(null); // imágenes de su contraseña
  const [intento, setIntento] = useState<Intento | null>(null);
  const [texto, setTexto] = useState("");
  const [entrando, setEntrando] = useState(false);
  const [fallo, setFallo] = useState<{ titulo: string; detalle?: string } | null>(null);
  const [soloUnaAula, setSoloUnaAula] = useState(false);

  function mostrarFallo(titulo: string, detalle?: string) {
    setFallo({ titulo, detalle });
    AccessibilityInfo.announceForAccessibility(detalle ? `${titulo} ${detalle}` : titulo);
    Speech.speak(titulo, { language: "es-ES" });
  }

  // El error de verdad va a la consola (F12 en el navegador) para poder saber qué ha fallado
  const sinConexion = (e?: unknown) => {
    console.warn("Login del alumno:", e);
    mostrarFallo("No se ha podido cargar.", "Revisa la conexión a internet y vuelve a intentarlo.");
  };

  useEffect(() => {
    aulasLogin()
      .then((a) => {
        setAulas(a);
        if (a.length === 1) {
          setSoloUnaAula(true);
          elegirAula(a[0]);
        }
      })
      .catch((e) => {
        setAulas([]);
        sinConexion(e);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function elegirAula(a: AulaLogin) {
    setAula(a);
    setAlumnos(null);
    setFallo(null);
    setPaso("alumno");
    alumnosDeAula(a.id)
      .then(setAlumnos)
      .catch((e) => {
        setAlumnos([]);
        sinConexion(e);
      });
  }

  function elegirAlumno(a: AlumnoLogin) {
    setAlumno(a);
    setSecuencia([]);
    setTexto("");
    setFallo(null);
    setPanel(null);
    setLongitud(null);
    setIntento(null);
    setPaso("contrasena");
    if (a.tipo_contrasena === "imagenes") {
      longitudContrasena(a.id).then(setLongitud);
      panelLogin(a.id)
        .then(setPanel)
        .catch((e) => {
          setPanel([]);
          sinConexion(e);
        });
    }
  }

  function atras() {
    setFallo(null);
    if (paso === "contrasena") setPaso("alumno");
    else if (paso === "alumno" && !soloUnaAula) setPaso("aula");
    else volver();
  }

  // Botón atrás de Android: un paso atrás
  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      atras();
      return true;
    });
    return () => sub.remove();
  });

  function pulsarImagen(img: ImagenPanel) {
    Speech.stop();
    Speech.speak(img.nombre, { language: "es-ES" });
    setFallo(null);
    setIntento(null); // al volver a pulsar deja de verse el intento anterior
    if (secuencia.includes(img.imagen_id) || secuencia.length >= huecos) return;
    setSecuencia([...secuencia, img.imagen_id]);
  }

  const huecos = longitud ?? MAX_IMAGENES;
  const completa = longitud ? secuencia.length === longitud : secuencia.length >= 3;

  async function entrar() {
    if (!alumno || entrando) return;
    if (alumno.tipo_contrasena === "imagenes" && !completa) return mostrarFallo("Selecciona tus imágenes en orden.");
    if (alumno.tipo_contrasena === "texto" && !texto) return mostrarFallo("Escribe tu contraseña.");
    setEntrando(true);
    setFallo(null);
    const r = await entrarAlumno(alumno.id, alumno.tipo_contrasena === "imagenes" ? { secuencia } : { texto });
    setEntrando(false);
    if ("perfil" in r) {
      Speech.stop();
      return dentro(r.perfil);
    }
    if (alumno.tipo_contrasena === "imagenes" && r.fallo === "incorrecta") {
      setIntento({ ids: secuencia, aciertos: r.aciertos });
    }
    setSecuencia([]);
    setTexto("");
    if (r.fallo === "incorrecta" && alumno.tipo_contrasena === "imagenes") {
      mostrarFallo(
        "No es tu contraseña. Prueba otra vez.",
        r.aciertos ? "Arriba ves lo que has pulsado: en verde las que están bien y en rojo las que no." : "Arriba ves lo que has pulsado."
      );
    } else if (r.fallo === "incorrecta") mostrarFallo("No es tu contraseña. Prueba otra vez.");
    else if (r.fallo === "bloqueado") mostrarFallo("Has probado muchas veces.", "Espera 10 minutos o pide ayuda a tu tutor.");
    else mostrarFallo("No se ha podido entrar.", "Revisa la conexión a internet y vuelve a intentarlo.");
  }

  // Lo que lee el lector de pantalla sobre los huecos
  const nombreDe = (id: number) => panel?.find((x) => x.imagen_id === id)?.nombre ?? "";
  const textoHuecos = intento
    ? `Has pulsado: ${intento.ids
        .map((id, i) => `${nombreDe(id)}${intento.aciertos ? (intento.aciertos[i] ? ", bien" : ", mal") : ""}`)
        .join("; ")}`
    : `Has seleccionado ${secuencia.length} de ${huecos} imágenes`;

  // ------------------------------------------------------------------ contenido de cada paso
  let titulo: string;
  let voz: string;
  let contenido;
  // Lo que sale debajo del panel en los pasos sin scroll: lo que ha pulsado, el error y los botones
  let abajo: ReactNode = null;

  if (paso === "aula") {
    titulo = "¿Cuál es tu clase?";
    voz = `${titulo} ${(aulas ?? []).map((a) => a.nombre).join(", ")}.`;
    contenido =
      aulas === null ? (
        <Cargando />
      ) : aulas.length === 0 ? (
        <Text style={estilos.ayuda}>Todavía no hay clases con estudiantes. Pide ayuda a tu tutor.</Text>
      ) : (
        <View style={estilos.rejilla}>
          {aulas.map((a) => (
            <Pressable
              key={a.id}
              onPress={() => elegirAula(a)}
              accessibilityRole="button"
              accessibilityLabel={a.nombre}
              style={({ pressed }) => [estilos.tarjeta, compacta ? { width: "100%" } : { width: 260 }, pressed && { borderColor: colores.primario }]}
            >
              <View style={[estilos.circuloAula, { backgroundColor: a.color }]} />
              <Text style={estilos.nombre}>{a.nombre}</Text>
              <Text style={estilos.ayuda}>{a.curso}</Text>
            </Pressable>
          ))}
        </View>
      );
  } else if (paso === "alumno") {
    titulo = "¿Quién eres?";
    voz = `${titulo} Busca tu foto y púlsala.`;
    contenido =
      alumnos === null ? (
        <Cargando />
      ) : alumnos.length === 0 ? (
        <Text style={estilos.ayuda}>No hay estudiantes en esta clase.</Text>
      ) : (
        <View style={estilos.rejilla}>
          {alumnos.map((a) => (
            <Pressable
              key={a.id}
              onPress={() => elegirAlumno(a)}
              accessibilityRole="button"
              accessibilityLabel={a.nombre}
              style={({ pressed }) => [estilos.tarjeta, { width: compacta ? 150 : 200 }, pressed && { borderColor: colores.primario }]}
            >
              <Avatar tamano={compacta ? 96 : 130} color={colores.alumno} fotoUrl={a.foto_url} />
              <Text style={estilos.nombre} numberOfLines={2}>
                {a.nombre}
              </Text>
            </Pressable>
          ))}
        </View>
      );
  } else if (alumno?.tipo_contrasena === "imagenes") {
    titulo = `Hola, ${alumno.nombre}`;
    voz = `Hola, ${alumno.nombre}. Selecciona tus imágenes en orden y luego selecciona Entrar.`;
    // El panel puede tener 4, 6 o 9 imágenes. El tamaño se calcula para que todo quepa en la pantalla
    // sin scroll: arriba el título, en medio las imágenes y abajo lo que pulsa, el error y los botones.
    const n = panel?.length ?? 9;
    const columnas = n <= 4 ? 2 : 3;
    const filas = Math.ceil(n / columnas);
    const separacion = 12;
    const reservado = 440 + (fallo ? 110 : 0);
    const lado = Math.max(
      72,
      Math.min(
        150,
        (width - (compacta ? 40 : 96) - separacion * (columnas - 1)) / columnas,
        (height - reservado - separacion * (filas - 1)) / filas
      )
    );
    contenido =
      panel === null ? (
        <Cargando />
      ) : (
        <View style={{ alignItems: "center", gap: 12 }}>
          <Text style={estilos.ayuda}>Selecciona tus imágenes en orden.</Text>
          <View style={{ width: lado * columnas + separacion * (columnas - 1), flexDirection: "row", flexWrap: "wrap", gap: separacion }}>
            {panel.map((img) => {
              const orden = secuencia.indexOf(img.imagen_id) + 1; // 0 = no pulsada
              const pulsada = orden > 0;
              return (
                <Pressable
                  key={img.posicion}
                  onPress={() => pulsarImagen(img)}
                  accessibilityRole="button"
                  accessibilityLabel={pulsada ? `${img.nombre}, ${orden}ª` : img.nombre}
                  style={({ pressed }) => [
                    estilos.imagen,
                    { width: lado, height: lado },
                    pulsada && { borderColor: colores.primario, borderWidth: 4 },
                    pressed && { opacity: 0.7 },
                  ]}
                >
                  <Image source={{ uri: img.imagen_url }} style={{ width: lado - 24, height: lado - 24 }} resizeMode="contain" />
                  {pulsada ? (
                    <View style={estilos.orden} aria-hidden>
                      <Text style={estilos.textoOrden}>{orden}</Text>
                    </View>
                  ) : null}
                </Pressable>
              );
            })}
          </View>
        </View>
      );
    abajo = (
      <>
        {/* Un hueco por imagen de la contraseña. Se rellena con la imagen pulsada y su número.
            Tras un fallo enseña lo que pulsó: verde (✓) si estaba bien en esa posición, rojo (✗) si no */}
        <View style={{ flexDirection: "row", gap: 14 }} accessibilityLabel={textoHuecos}>
          {Array.from({ length: intento ? Math.max(huecos, intento.ids.length) : huecos }, (_, i) => {
            const id = intento ? intento.ids[i] : secuencia[i];
            const img = panel?.find((x) => x.imagen_id === id);
            const acierto = intento ? (intento.aciertos?.[i] ?? false) : null;
            const color = acierto === null ? colores.primario : acierto ? colores.ok : colores.error;
            return (
              <View key={i} style={[estilos.hueco, img && { borderColor: color, borderWidth: 4 }]}>
                {img ? <Image source={{ uri: img.imagen_url }} style={{ width: 52, height: 52 }} resizeMode="contain" /> : null}
                {img ? (
                  <View style={[estilos.marcaHueco, { backgroundColor: color }]} aria-hidden>
                    <Text style={estilos.textoMarca}>{acierto === null ? i + 1 : acierto ? "✓" : "✗"}</Text>
                  </View>
                ) : null}
              </View>
            );
          })}
        </View>
        {fallo ? <Aviso titulo={fallo.titulo} detalle={fallo.detalle} /> : null}
        <View style={{ flexDirection: "row", gap: 16, flexWrap: "wrap", justifyContent: "space-between", width: "100%" }}>
          <Pressable
            onPress={() => setSecuencia(secuencia.slice(0, -1))}
            disabled={secuencia.length === 0 || entrando}
            accessibilityRole="button"
            accessibilityLabel="Borrar la última"
            style={({ pressed }) => [estilos.botonSecundario, secuencia.length === 0 && { opacity: 0.4 }, pressed && { backgroundColor: colores.seleccionado }]}
          >
            <Pictograma nombre="borrar" tamano={36} />
            <Text style={estilos.textoSecundario}>Borrar</Text>
          </Pressable>
          <BotonEntrar activo={completa} entrando={entrando} onPress={entrar} />
        </View>
      </>
    );
  } else {
    titulo = `Hola, ${alumno?.nombre ?? ""}`;
    voz = `${titulo}. Escribe tu contraseña y selecciona Entrar.`;
    contenido = (
      <View style={{ width: "100%", maxWidth: 480, alignSelf: "center", gap: 20 }}>
        <Campo
          etiqueta="Tu contraseña"
          value={texto}
          onChangeText={(t: string) => (setTexto(t), setFallo(null))}
          secureTextEntry
          autoCapitalize="none"
          autoCorrect={false}
          onSubmitEditing={entrar}
          returnKeyType="go"
        />
        <BotonEntrar activo={texto.length > 0} entrando={entrando} onPress={entrar} />
      </View>
    );
    abajo = fallo ? <Aviso titulo={fallo.titulo} detalle={fallo.detalle} /> : null;
  }

  const subtitulo = paso === "alumno" && aula ? aula.nombre : null;
  const sinScroll = paso !== "aula" && paso !== "alumno";

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colores.fondo }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <View style={[estilos.pantalla, { paddingHorizontal: compacta ? 20 : 48 }]}>
        <Cabecera textoVoz={voz} volver={atras} conMarca={!compacta} />
        {sinScroll ? (
          // Contraseña del alumno: sin scroll. Lo que pulsa y el error salen abajo, que es donde se lee después
          <View style={{ flex: 1, paddingBottom: 20, gap: 12 }}>
            <View style={{ alignItems: "center", marginTop: 8, gap: 4 }}>
              <Text style={[estilos.titulo, compacta && { fontSize: 32 }]} accessibilityRole="header">
                {titulo}
              </Text>
            </View>
            <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>{contenido}</View>
            <View style={{ alignItems: "center", gap: 14 }}>{abajo}</View>
          </View>
        ) : (
          // Elegir clase y alumno: la lista puede ser larga, así que aquí sí puede haber scroll
          <ScrollView contentContainerStyle={{ paddingBottom: 32, gap: 24 }} keyboardShouldPersistTaps="handled">
            <View style={{ alignItems: "center", marginTop: 16, gap: 4 }}>
              <Text style={[estilos.titulo, compacta && { fontSize: 32 }]} accessibilityRole="header">
                {titulo}
              </Text>
              {subtitulo ? <Text style={estilos.ayuda}>{subtitulo}</Text> : null}
            </View>
            {fallo ? <Aviso titulo={fallo.titulo} detalle={fallo.detalle} /> : null}
            {contenido}
          </ScrollView>
        )}
      </View>
    </KeyboardAvoidingView>
  );
}

function Cargando() {
  return <ActivityIndicator size="large" color={colores.primario} style={{ marginTop: 48 }} />;
}

function BotonEntrar({ activo, entrando, onPress }: { activo: boolean; entrando: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={!activo || entrando}
      accessibilityRole="button"
      accessibilityLabel="Entrar"
      accessibilityState={{ disabled: !activo || entrando, busy: entrando }}
      style={({ pressed }) => [estilos.botonEntrar, (!activo || entrando) && { opacity: 0.5 }, pressed && { opacity: 0.8 }]}
    >
      {entrando ? <ActivityIndicator color={colores.primarioTexto} /> : <Pictograma nombre="correcto" tamano={36} />}
      <Text style={estilos.textoEntrar}>{entrando ? "Entrando..." : "Entrar"}</Text>
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  pantalla: { flex: 1, paddingTop: 40 },
  titulo: { fontSize: 42, fontWeight: "800", color: colores.texto, textAlign: "center" },
  ayuda: { fontSize: 20, color: colores.textoSuave, textAlign: "center" },
  rejilla: { flexDirection: "row", flexWrap: "wrap", gap: 20, justifyContent: "center" },
  tarjeta: {
    alignItems: "center",
    gap: 12,
    padding: 20,
    borderRadius: 28,
    borderWidth: 3,
    borderColor: colores.borde,
    backgroundColor: colores.tarjeta,
  },
  circuloAula: { width: 90, height: 90, borderRadius: 45 },
  nombre: { fontSize: 24, fontWeight: "800", color: colores.texto, textAlign: "center" },
  hueco: {
    width: 72,
    height: 72,
    borderRadius: 36,
    borderWidth: 3,
    borderColor: colores.bordeCampo,
    backgroundColor: colores.tarjeta,
    alignItems: "center",
    justifyContent: "center",
  },
  marcaHueco: {
    position: "absolute",
    top: -8,
    right: -8,
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
  },
  textoMarca: { fontSize: 15, fontWeight: "900", color: "#FFFFFF" },
  orden: {
    position: "absolute",
    top: 6,
    left: 6,
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colores.primario,
  },
  textoOrden: { fontSize: 20, fontWeight: "900", color: colores.primarioTexto },
  imagen: {
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 24,
    borderWidth: 2,
    borderColor: colores.borde,
    backgroundColor: colores.tarjeta,
  },
  botonSecundario: {
    flexDirection: "row",
    gap: 12,
    minHeight: 72,
    minWidth: 160,
    paddingHorizontal: 28,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 36,
    borderWidth: 3,
    borderColor: colores.primario,
    backgroundColor: colores.tarjeta,
  },
  textoSecundario: { fontSize: 24, fontWeight: "800", color: colores.primario },
  botonEntrar: {
    flexDirection: "row",
    gap: 12,
    minHeight: 72,
    minWidth: 220,
    paddingHorizontal: 32,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 36,
    backgroundColor: colores.primario,
  },
  textoEntrar: { fontSize: 26, fontWeight: "800", color: colores.primarioTexto },
});