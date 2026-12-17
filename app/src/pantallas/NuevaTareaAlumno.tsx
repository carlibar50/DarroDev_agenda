// El alumno se pone una tarea en su agenda, en 3 pasos y casi sin escribir (como su login).
// Sirve para dos cosas:
//  - "Nueva tarea" (modo "nueva"):
//      1. ¿Qué vas a hacer? Elige un dibujo (y el nombre se pone solo) o escribe otra cosa y busca su dibujo.
//  - "Mi banco" (modo "banco", HU26): repetir una tarea que ya se puso otra vez, o borrarla (HU15).
//      1. ¿Qué tarea quieres repetir? Elige una de su banco. La tarea no se cambia: solo se pone otra vez.
//  Y en los dos:
//      2. ¿Cuándo? Hoy o mañana, la hora con botones de + y −, y cuánto dura.
//      3. ¿Está bien así? Cómo saldrá en su agenda, y GUARDAR.
// Usa sus colores y su tamaño de letra. El altavoz lee cada paso (y se lee solo si tiene la lectura
// automática), y al elegir algo se dice en voz alta, para quien no lee.
import * as Speech from "expo-speech";
import { ReactNode, useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  BackHandler,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from "react-native";
import {
  Ajustes,
  TareaGuardada,
  aMinutos,
  cargarBancoAlumno,
  crearTareaAlumno,
  eliminarTareaDeMiBanco,
  horaActual,
  repetirTareaAlumno,
} from "../agenda";
import { sinContornoWeb } from "../componentes/Campo";
import Pictograma from "../componentes/Pictograma";
import { fechaISO, sumarDias } from "../fechas";
import { ImagenContrasena, buscarPictogramas } from "../imagenes";
import { Perfil } from "../supabase";
import { ESCALAS, Paleta, paleta } from "../temaAlumno";

const ARASAAC = (id: number) => `https://static.arasaac.org/pictograms/${id}/${id}_300.png`;

// Cosas que suele hacer el alumno fuera del cole, con su pictograma de ARASAAC (Sergio Palao, CC BY-NC-SA)
const ACTIVIDADES = [
  { nombre: "Jugar", imagen: ARASAAC(2439) },
  { nombre: "Leer", imagen: ARASAAC(7141) },
  { nombre: "Dibujar", imagen: ARASAAC(8088) },
  { nombre: "Ver la tele", imagen: ARASAAC(2782) },
  { nombre: "Escuchar música", imagen: ARASAAC(2746) },
  { nombre: "Merendar", imagen: ARASAAC(4694) },
  { nombre: "Pasear", imagen: ARASAAC(8649) },
  { nombre: "Ducharse", imagen: ARASAAC(2371) },
  { nombre: "Hacer los deberes", imagen: ARASAAC(11228) },
  { nombre: "Ordenar la habitación", imagen: ARASAAC(2872) },
  { nombre: "Lavarse los dientes", imagen: ARASAAC(6971) },
  { nombre: "Videojuegos", imagen: ARASAAC(21945) },
];

const DURACIONES = [
  { minutos: 15, texto: "15 minutos" },
  { minutos: 30, texto: "30 minutos" },
  { minutos: 60, texto: "1 hora" },
  { minutos: 120, texto: "2 horas" },
];

const FIN_DEL_DIA = 24 * 60; // las tareas tienen que acabar antes de las 12 de la noche
const PASO_MINUTOS = 15;
const DIAS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];

const aHora = (min: number) => `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;
const diaYNumero = (d: Date) => `${DIAS[d.getDay()]} ${d.getDate()}`;
// La primera hora que se le propone: el siguiente cuarto de hora a partir de ahora
const siguienteCuarto = () => Math.ceil((aMinutos(horaActual()) + 1) / PASO_MINUTOS) * PASO_MINUTOS;
const cabeHoy = () => siguienteCuarto() + PASO_MINUTOS < FIN_DEL_DIA;

export type Dia = "hoy" | "manana";
export type ModoTareaAlumno = "nueva" | "banco";

const hablar = (texto: string) => {
  Speech.stop();
  Speech.speak(texto, { language: "es-ES" });
};

export default function NuevaTareaAlumno({
  perfil,
  ajustes,
  modo,
  volver,
  guardada,
  nuevaTarea,
}: {
  perfil: Perfil;
  ajustes: Ajustes;
  modo: ModoTareaAlumno;
  volver: () => void;
  guardada: (r: { nombre: string; dia: Dia; horaInicio: string }) => void;
  nuevaTarea?: () => void; // con el banco vacío, para ir a "Nueva tarea"
}) {
  const { width } = useWindowDimensions();
  const ancha = width >= 820;
  const p = paleta(ajustes.tema, ajustes.color_primario);
  const escala = ESCALAS[ajustes.tamano_texto];
  const s = (n: number) => Math.round(n * escala);
  const relleno = ancha ? 28 : 16;
  const repetir = modo === "banco";

  const [paso, setPaso] = useState<1 | 2 | 3>(1);
  const [nombre, setNombre] = useState("");
  const [imagen, setImagen] = useState<string | null>(null);
  // Nueva tarea: "Otra cosa" (escribirla y buscar su dibujo)
  const [otraCosa, setOtraCosa] = useState(false);
  const [campoEnfocado, setCampoEnfocado] = useState(false);
  const [dibujos, setDibujos] = useState<ImagenContrasena[] | null>(null);
  const [buscando, setBuscando] = useState(false);
  // Mi banco: sus tareas guardadas, la elegida para repetir y la que se va a borrar (HU15)
  const [banco, setBanco] = useState<TareaGuardada[] | null>(null);
  const [errorBanco, setErrorBanco] = useState(false);
  const [tareaId, setTareaId] = useState<number | null>(null);
  const [tareaABorrar, setTareaABorrar] = useState<TareaGuardada | null>(null);
  const [borrando, setBorrando] = useState(false);
  // Hoy, si todavía da tiempo; si ya es muy tarde, mañana por la tarde
  const [dia, setDia] = useState<Dia>(() => (cabeHoy() ? "hoy" : "manana"));
  const [inicio, setInicio] = useState(() => (cabeHoy() ? siguienteCuarto() : 17 * 60));
  const [duracion, setDuracion] = useState(30);
  const [fallo, setFallo] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);

  const fin = inicio + duracion;
  const nombreDia = dia === "hoy" ? "Hoy" : "Mañana";
  const horas = `de ${aHora(inicio)} a ${fin >= FIN_DEL_DIA ? "las 12 de la noche" : aHora(fin)}`;
  const PREGUNTAS = { 1: repetir ? "¿Qué tarea quieres repetir?" : "¿Qué vas a hacer?", 2: "¿Cuándo lo vas a hacer?", 3: "¿Está bien así?" };

  const cargarBanco = useCallback(async () => {
    setErrorBanco(false);
    setBanco(null);
    try {
      setBanco(await cargarBancoAlumno(perfil.id));
    } catch {
      setErrorBanco(true);
      setBanco([]);
    }
  }, [perfil.id]);

  useEffect(() => {
    if (repetir) cargarBanco();
  }, [repetir, cargarBanco]);

  function avisar(texto: string) {
    setFallo(texto);
    hablar(texto);
  }

  function leerPaso() {
    if (paso === 1) {
      if (nombre.trim()) hablar(`${PREGUNTAS[1]} Has elegido: ${nombre}.`);
      else if (repetir) hablar(banco?.length ? `${PREGUNTAS[1]} Elige una de tus tareas.` : "Todavía no tienes tareas guardadas.");
      else hablar(`${PREGUNTAS[1]} Elige un dibujo.`);
    } else if (paso === 2) hablar(`¿Cuándo lo vas a hacer? ${nombreDia}, ${horas}.`);
    else hablar(`${nombre}. ${nombreDia}, ${horas}. Si está bien, pulsa Guardar.`);
  }

  // Al cambiar de paso se lee solo si tiene la lectura automática; al salir se calla
  useEffect(() => {
    if (ajustes.lectura_automatica) leerPaso();
    return () => {
      Speech.stop();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paso]);

  function atras() {
    setFallo(null);
    if (paso === 1) volver();
    else setPaso(paso === 3 ? 2 : 1);
  }

  // Botón atrás de Android: vuelve un paso (en el primero, a "Mi día")
  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      atras();
      return true;
    });
    return () => sub.remove();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paso]);

  // ---------------------------------------------------------------- Paso 1: ¿Qué vas a hacer?

  function elegirActividad(a: { nombre: string; imagen: string }) {
    setNombre(a.nombre);
    setImagen(a.imagen);
    setOtraCosa(false);
    setDibujos(null);
    setFallo(null);
    hablar(a.nombre);
  }

  function elegirOtraCosa() {
    setOtraCosa(true);
    setNombre("");
    setImagen(null);
    setDibujos(null);
    setFallo(null);
    hablar("Otra cosa. Escribe qué vas a hacer.");
  }

  function elegirDelBanco(t: TareaGuardada) {
    setTareaId(t.id);
    setNombre(t.nombre);
    setImagen(t.imagenUrl);
    setFallo(null);
    hablar(t.nombre);
  }

  // HU15: Confirmar eliminación de una tarea guardada en "Mi banco"
  async function confirmarBorrarDelBanco() {
    if (!tareaABorrar || borrando) return;
    setBorrando(true);
    try {
      await eliminarTareaDeMiBanco(tareaABorrar.id);
      setBanco((prev) => (prev ?? []).filter((item) => item.id !== tareaABorrar.id));
      if (tareaId === tareaABorrar.id) {
        setTareaId(null);
        setNombre("");
        setImagen(null);
      }
      hablar(`Se ha borrado ${tareaABorrar.nombre} de tu banco.`);
      setTareaABorrar(null);
    } catch {
      setTareaABorrar(null);
      avisar("No se ha podido borrar la tarea del banco.");
    } finally {
      setBorrando(false);
    }
  }

  async function buscarDibujo() {
    if (buscando) return;
    if (nombre.trim().length < 2) return avisar("Escribe primero qué vas a hacer.");
    setBuscando(true);
    setFallo(null);
    try {
      const encontrados = await buscarPictogramas(nombre);
      setDibujos(encontrados);
      if (encontrados.length === 0) hablar("No hay dibujos con ese nombre. Puedes seguir sin dibujo.");
      else hablar("Elige un dibujo.");
    } catch {
      setDibujos([]);
      avisar("Ahora no se pueden buscar dibujos. Puedes seguir sin dibujo.");
    } finally {
      setBuscando(false);
    }
  }

  // ---------------------------------------------------------------- Paso 2: ¿Cuándo?

  function cambiarInicio(minutos: number) {
    const nuevo = inicio + minutos;
    if (nuevo < 0 || nuevo > FIN_DEL_DIA - PASO_MINUTOS) return hablar(minutos > 0 ? "No se puede más tarde." : "No se puede más temprano.");
    setInicio(nuevo);
    setFallo(null);
    hablar(aHora(nuevo));
  }

  function siguiente() {
    if (paso === 1) {
      if (repetir && tareaId === null) return avisar("Elige la tarea que quieres repetir.");
      if (!nombre.trim()) return avisar("Elige un dibujo o escribe qué vas a hacer.");
      setFallo(null);
      return setPaso(2);
    }
    if (dia === "hoy" && inicio < aMinutos(horaActual())) return avisar("Esa hora ya ha pasado. Elige una hora más tarde.");
    if (fin >= FIN_DEL_DIA) return avisar("La tarea tiene que acabar antes de las 12 de la noche. Elige una hora más temprano o que dure menos.");
    setFallo(null);
    setPaso(3);
  }

  // ---------------------------------------------------------------- Paso 3: guardar

  async function guardar() {
    if (guardando) return;
    // Si mientras estaba en esta pantalla ha pasado la hora, se le avisa antes de guardar
    if (dia === "hoy" && inicio < aMinutos(horaActual())) {
      setPaso(2);
      return avisar("Esa hora ya ha pasado. Elige una hora más tarde.");
    }
    setGuardando(true);
    setFallo(null);
    try {
      const cuando = {
        fecha: fechaISO(dia === "hoy" ? new Date() : sumarDias(new Date(), 1)),
        horaInicio: aHora(inicio),
        horaFin: aHora(fin),
      };
      const choque =
        repetir && tareaId !== null
          ? await repetirTareaAlumno(perfil.id, tareaId, cuando)
          : await crearTareaAlumno(perfil.id, { ...cuando, nombre: nombre.trim(), imagenUrl: imagen });
      if (choque) {
        setGuardando(false);
        setPaso(2);
        return avisar(`A esa hora ya tienes «${choque.nombre}», de ${choque.horaInicio} a ${choque.horaFin}. Elige otra hora.`);
      }
      guardada({ nombre: nombre.trim(), dia, horaInicio: aHora(inicio) });
    } catch {
      setGuardando(false);
      avisar("No se ha podido guardar. Prueba otra vez.");
    }
  }

  // ---------------------------------------------------------------- Pantalla

  const anchoFicha = Math.round(150 * Math.min(escala, 1.2));

  let contenido: ReactNode;
  if (paso === 1 && repetir) {
    if (banco === null) {
      contenido = <ActivityIndicator size="large" color={p.primario} style={{ marginTop: 32 }} />;
    } else if (errorBanco) {
      contenido = (
        <View style={{ gap: 16, alignItems: "flex-start" }}>
          <Text style={{ color: p.texto, fontWeight: "700", fontSize: s(20) }}>No se han podido cargar tus tareas.</Text>
          <Pressable onPress={cargarBanco} accessibilityRole="button" style={({ pressed }) => [estilos.botonBuscar, { borderColor: p.primario, backgroundColor: p.tarjeta }, pressed && { opacity: 0.8 }]}>
            <Text style={{ color: p.primario, fontWeight: "800", fontSize: s(20) }}>Probar otra vez</Text>
          </Pressable>
        </View>
      );
    } else if (banco.length === 0) {
      contenido = (
        <Bloque titulo="Todavía no tienes tareas guardadas" p={p} s={s}>
          <Text style={{ color: p.textoSuave, fontSize: s(19), lineHeight: s(27) }}>
            Las tareas que te pones con «Nueva tarea» se guardan aquí para que puedas repetirlas.
          </Text>
          {nuevaTarea ? (
            <Pressable
              onPress={nuevaTarea}
              accessibilityRole="button"
              accessibilityLabel="Nueva tarea"
              style={({ pressed }) => [estilos.botonBuscar, { borderColor: p.primario, backgroundColor: p.tarjeta }, pressed && { opacity: 0.8 }]}
            >
              <Pictograma nombre="anadir" tamano={32} />
              <Text style={{ color: p.primario, fontWeight: "800", fontSize: s(20) }}>Nueva tarea</Text>
            </Pressable>
          ) : null}
        </Bloque>
      );
    } else {
      contenido = (
        <View style={estilos.rejilla} accessibilityRole="radiogroup" accessibilityLabel="Mis tareas guardadas">
          {banco.map((t) => (
            <View key={t.id} style={{ flexBasis: anchoFicha, maxWidth: anchoFicha * 1.6, flexGrow: 1 }}>
              <Ficha etiqueta={t.nombre} elegida={tareaId === t.id} p={p} ancho={anchoFicha} onPress={() => elegirDelBanco(t)}>
                {t.imagenUrl ? (
                  <Image source={{ uri: t.imagenUrl }} style={{ width: s(72), height: s(72) }} resizeMode="contain" />
                ) : (
                  <View style={{ width: s(72), height: s(72), borderRadius: s(36), backgroundColor: p.circulo }} />
                )}
                <Text style={[estilos.textoFicha, { color: p.texto, fontSize: s(18) }]}>{t.nombre}</Text>
              </Ficha>

              {/* HU15: Botón para borrar una tarea de "Mi banco" */}
              <Pressable
                onPress={() => {
                  hablar(`¿Quieres borrar ${t.nombre} de tu banco?`);
                  setTareaABorrar(t);
                }}
                accessibilityRole="button"
                accessibilityLabel={`Borrar ${t.nombre} de mi banco`}
                style={({ pressed }) => [
                  estilos.botonBorrarFicha,
                  { backgroundColor: p.avisoFondo ?? "#FEF2F2", borderColor: p.aviso },
                  pressed && { opacity: 0.75 },
                ]}
              >
                <Text style={{ color: p.aviso, fontWeight: "900", fontSize: 16 }}>✕</Text>
              </Pressable>
            </View>
          ))}
        </View>
      );
    }
  } else if (paso === 1) {
    contenido = (
      <View style={{ gap: 18 }}>
        <View style={estilos.rejilla} accessibilityRole="radiogroup" accessibilityLabel="¿Qué vas a hacer?">
          {ACTIVIDADES.map((a) => (
            <Ficha key={a.nombre} etiqueta={a.nombre} elegida={!otraCosa && nombre === a.nombre} p={p} ancho={anchoFicha} onPress={() => elegirActividad(a)}>
              <Image source={{ uri: a.imagen }} style={{ width: s(72), height: s(72) }} resizeMode="contain" />
              <Text style={[estilos.textoFicha, { color: p.texto, fontSize: s(18) }]}>{a.nombre}</Text>
            </Ficha>
          ))}
          <Ficha etiqueta="Otra cosa: la escribo yo" elegida={otraCosa} p={p} ancho={anchoFicha} onPress={elegirOtraCosa}>
            <View style={[estilos.circuloOtra, { width: s(72), height: s(72), borderRadius: s(36), backgroundColor: p.circulo }]}>
              <Pictograma nombre="editar" tamano={s(44)} />
            </View>
            <Text style={[estilos.textoFicha, { color: p.texto, fontSize: s(18) }]}>Otra cosa</Text>
          </Ficha>
        </View>

        {otraCosa ? (
          <Bloque titulo="Escribe qué vas a hacer" p={p} s={s}>
            <TextInput
              value={nombre}
              onChangeText={(t) => {
                setNombre(t);
                setFallo(null);
              }}
              onFocus={() => setCampoEnfocado(true)}
              onBlur={() => setCampoEnfocado(false)}
              autoFocus
              maxLength={40}
              placeholder="Por ejemplo: Jugar con mi hermano"
              placeholderTextColor={p.textoSuave}
              accessibilityLabel="Escribe qué vas a hacer"
              returnKeyType="search"
              onSubmitEditing={buscarDibujo}
              style={[
                estilos.campo,
                { color: p.texto, backgroundColor: p.tarjeta, borderColor: campoEnfocado ? p.primario : p.borde, fontSize: s(22) },
                sinContornoWeb,
              ]}
            />
            <Pressable
              onPress={buscarDibujo}
              disabled={buscando}
              accessibilityRole="button"
              accessibilityLabel="Buscar un dibujo"
              accessibilityState={{ busy: buscando }}
              style={({ pressed }) => [estilos.botonBuscar, { borderColor: p.primario, backgroundColor: p.tarjeta }, pressed && { opacity: 0.8 }]}
            >
              <Pictograma nombre="buscar" tamano={32} />
              <Text style={{ color: p.primario, fontWeight: "800", fontSize: s(20) }}>{buscando ? "Buscando..." : "Buscar un dibujo"}</Text>
            </Pressable>
            {buscando ? <ActivityIndicator color={p.primario} /> : null}
            {dibujos && dibujos.length > 0 ? (
              <View style={estilos.rejilla} accessibilityRole="radiogroup" accessibilityLabel="Dibujos">
                {dibujos.map((d) => (
                  <Ficha
                    key={d.imagen_url}
                    etiqueta={d.nombre}
                    elegida={imagen === d.imagen_url}
                    p={p}
                    ancho={Math.round(anchoFicha * 0.8)}
                    onPress={() => {
                      setImagen(d.imagen_url);
                      hablar(d.nombre);
                    }}
                  >
                    <Image source={{ uri: d.imagen_url }} style={{ width: s(64), height: s(64) }} resizeMode="contain" />
                  </Ficha>
                ))}
              </View>
            ) : dibujos ? (
              <Text style={{ color: p.textoSuave, fontSize: s(18) }}>No hay dibujos con ese nombre. Puedes seguir sin dibujo.</Text>
            ) : null}
          </Bloque>
        ) : null}
      </View>
    );
  } else if (paso === 2) {
    const hoy = new Date();
    contenido = (
      <View style={{ gap: 16 }}>
        <Bloque titulo="¿Qué día?" p={p} s={s}>
          <View style={estilos.rejilla} accessibilityRole="radiogroup" accessibilityLabel="¿Qué día?">
            {(["hoy", "manana"] as const).map((d) => {
              const fecha = d === "hoy" ? hoy : sumarDias(hoy, 1);
              const texto = d === "hoy" ? "Hoy" : "Mañana";
              return (
                <Ficha
                  key={d}
                  etiqueta={`${texto}, ${diaYNumero(fecha)}`}
                  elegida={dia === d}
                  p={p}
                  ancho={200}
                  onPress={() => {
                    setDia(d);
                    setFallo(null);
                    hablar(texto);
                  }}
                >
                  <Text style={{ color: p.texto, fontWeight: "900", fontSize: s(26) }}>{texto}</Text>
                  <Text style={{ color: p.textoSuave, fontSize: s(17) }}>{diaYNumero(fecha)}</Text>
                </Ficha>
              );
            })}
          </View>
        </Bloque>

        <Bloque titulo="¿A qué hora empieza?" p={p} s={s}>
          <View style={estilos.reloj}>
            <Selector
              valor={aHora(inicio).slice(0, 2)}
              nombre="hora"
              mas={() => cambiarInicio(60)}
              menos={() => cambiarInicio(-60)}
              etiquetaMas="Una hora más tarde"
              etiquetaMenos="Una hora más temprano"
              p={p}
              s={s}
            />
            <Text style={{ color: p.texto, fontWeight: "900", fontSize: s(56) }} aria-hidden>
              :
            </Text>
            <Selector
              valor={aHora(inicio).slice(3, 5)}
              nombre="minutos"
              mas={() => cambiarInicio(PASO_MINUTOS)}
              menos={() => cambiarInicio(-PASO_MINUTOS)}
              etiquetaMas={`${PASO_MINUTOS} minutos más tarde`}
              etiquetaMenos={`${PASO_MINUTOS} minutos más temprano`}
              p={p}
              s={s}
            />
          </View>
        </Bloque>

        <Bloque titulo="¿Cuánto dura?" p={p} s={s}>
          <View style={estilos.rejilla} accessibilityRole="radiogroup" accessibilityLabel="¿Cuánto dura?">
            {DURACIONES.map((d) => (
              <Ficha
                key={d.minutos}
                etiqueta={d.texto}
                elegida={duracion === d.minutos}
                p={p}
                ancho={140}
                onPress={() => {
                  setDuracion(d.minutos);
                  setFallo(null);
                  hablar(d.texto);
                }}
              >
                <Text style={{ color: p.texto, fontWeight: "800", fontSize: s(20) }}>{d.texto}</Text>
              </Ficha>
            ))}
          </View>
        </Bloque>

        <View style={[estilos.resumen, { backgroundColor: p.circulo, borderColor: p.borde }]}>
          <Text style={{ color: p.texto, fontSize: s(21), fontWeight: "700", textAlign: "center" }}>
            {nombreDia} empieza a las <Text style={{ fontWeight: "900" }}>{aHora(inicio)}</Text> y termina{" "}
            {fin >= FIN_DEL_DIA ? (
              "después de las 12 de la noche"
            ) : (
              <>
                a las <Text style={{ fontWeight: "900" }}>{aHora(fin)}</Text>
              </>
            )}
            .
          </Text>
        </View>
      </View>
    );
  } else {
    contenido = (
      <View style={{ alignItems: "center", gap: 16 }}>
        <Text style={{ color: p.textoSuave, fontSize: s(19), textAlign: "center" }}>Así saldrá en tu agenda:</Text>
        <View style={[estilos.previa, { backgroundColor: p.tarjeta, borderColor: p.primario }]}>
          <View style={[estilos.circuloPrevia, { width: s(150), height: s(150), borderRadius: s(75), backgroundColor: p.circuloAhora }]}>
            {imagen ? <Image source={{ uri: imagen }} style={{ width: s(108), height: s(108) }} resizeMode="contain" /> : null}
          </View>
          <Text style={{ color: p.texto, fontWeight: "900", fontSize: s(32), textAlign: "center" }}>{nombre.trim()}</Text>
          <Text style={{ color: p.texto, fontWeight: "800", fontSize: s(22), textAlign: "center", fontVariant: ["tabular-nums"] }}>
            {nombreDia}, {aHora(inicio)} – {aHora(fin)}
          </Text>
        </View>
      </View>
    );
  }

  // Con el banco vacío no hay nada que repetir: no se enseña SIGUIENTE
  const sinNadaQueRepetir = repetir && paso === 1 && (banco === null || banco.length === 0);

  return (
    <View style={{ flex: 1, paddingTop: 40 }}>
      <View style={[estilos.cabecera, { paddingHorizontal: relleno }]}>
        <Pressable
          onPress={atras}
          accessibilityRole="button"
          accessibilityLabel={paso === 1 ? "Volver a mi día sin guardar" : "Volver al paso anterior"}
          style={({ pressed }) => [estilos.volver, { backgroundColor: p.texto }, pressed && { opacity: 0.8 }]}
        >
          <Text style={{ color: p.fondo, fontWeight: "800", fontSize: s(20) }}>{paso === 1 ? "← Mi día" : "← Atrás"}</Text>
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={{ color: p.texto, fontWeight: "900", fontSize: s(26) }}>{repetir ? "Mi banco de tareas" : "Nueva tarea"}</Text>
          <Puntos paso={paso} p={p} />
        </View>
        <Pressable
          onPress={leerPaso}
          accessibilityRole="button"
          accessibilityLabel="Escuchar"
          style={({ pressed }) => [estilos.altavoz, { backgroundColor: p.circulo }, pressed && { opacity: 0.7 }]}
        >
          <Pictograma nombre="escuchar" tamano={34} />
        </Pressable>
      </View>

      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: relleno, gap: 18 }} keyboardShouldPersistTaps="handled">
        <Text style={{ color: p.texto, fontWeight: "900", fontSize: s(30) }} accessibilityRole="header">
          {PREGUNTAS[paso]}
        </Text>
        {contenido}
      </ScrollView>

      {sinNadaQueRepetir ? null : (
        <View style={[estilos.pie, { paddingHorizontal: relleno, borderColor: p.borde, backgroundColor: p.fondo }]}>
          {fallo ? (
            <Text style={{ color: p.aviso, fontWeight: "800", fontSize: s(19) }} accessibilityRole="alert" accessibilityLiveRegion="assertive">
              {fallo}
            </Text>
          ) : null}
          {paso < 3 ? (
            <Pressable
              onPress={siguiente}
              accessibilityRole="button"
              accessibilityLabel="Siguiente"
              style={({ pressed }) => [estilos.botonGrande, { backgroundColor: p.primario }, pressed && { opacity: 0.8 }]}
            >
              <Text style={{ color: p.sobrePrimario, fontWeight: "900", fontSize: s(24), letterSpacing: 0.5 }}>SIGUIENTE →</Text>
            </Pressable>
          ) : (
            <Pressable
              onPress={guardar}
              disabled={guardando}
              accessibilityRole="button"
              accessibilityLabel="Guardar la tarea"
              accessibilityState={{ busy: guardando }}
              style={({ pressed }) => [estilos.botonGrande, { backgroundColor: p.ok }, (pressed || guardando) && { opacity: 0.8 }]}
            >
              <Text style={{ color: p.sobreOk, fontWeight: "900", fontSize: s(24), letterSpacing: 0.5 }}>{guardando ? "GUARDANDO..." : "✓ GUARDAR"}</Text>
            </Pressable>
          )}
        </View>
      )}

      {/* Modal accesible para confirmar borrado del banco (HU15) */}
      <Modal visible={tareaABorrar !== null} transparent animationType="fade" onRequestClose={() => setTareaABorrar(null)}>
        <View style={estilos.fondoModal}>
          <View style={[estilos.cajaModal, { backgroundColor: p.tarjeta, borderColor: p.borde }]}>
            <Text style={{ color: p.texto, fontWeight: "900", fontSize: s(24), textAlign: "center" }}>
              ¿Borrar «{tareaABorrar?.nombre}» de tu banco?
            </Text>
            <Text style={{ color: p.textoSuave, fontSize: s(18), textAlign: "center" }}>
              Ya no saldrá en esta lista para repetirla.
            </Text>
            <View style={{ flexDirection: "row", gap: 12, width: "100%", marginTop: 8 }}>
              <Pressable
                onPress={() => setTareaABorrar(null)}
                disabled={borrando}
                style={[estilos.botonModal, { backgroundColor: p.circulo, borderColor: p.borde, borderWidth: 2 }]}
              >
                <Text style={{ color: p.texto, fontWeight: "800", fontSize: s(19) }}>No, volver</Text>
              </Pressable>
              <Pressable
                onPress={confirmarBorrarDelBanco}
                disabled={borrando}
                style={[estilos.botonModal, { backgroundColor: p.aviso }]}
              >
                <Text style={{ color: "#FFFFFF", fontWeight: "900", fontSize: s(19) }}>
                  {borrando ? "Borrando..." : "Sí, borrar"}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

// Tres rayitas que dicen en qué paso está (la del paso actual, más gruesa)
function Puntos({ paso, p }: { paso: number; p: Paleta }) {
  return (
    // En el móvil, si no cabe, el texto "Paso 1 de 3" pasa debajo de las rayitas (sin partirse)
    <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 8, marginTop: 6 }} accessibilityLabel={`Paso ${paso} de 3`}>
      {[1, 2, 3].map((n) => (
        <View
          key={n}
          style={{ width: n === paso ? 40 : 24, height: n === paso ? 10 : 8, borderRadius: 5, backgroundColor: n <= paso ? p.primario : p.borde }}
        />
      ))}
      <Text style={{ color: p.textoSuave, fontWeight: "700", fontSize: 15, marginLeft: 4, flexShrink: 0 }} numberOfLines={1}>
        Paso {paso} de 3
      </Text>
    </View>
  );
}

function Bloque({ titulo, p, s, children }: { titulo: string; p: Paleta; s: (n: number) => number; children: ReactNode }) {
  return (
    <View style={[estilos.bloque, { backgroundColor: p.tarjeta, borderColor: p.borde }]}>
      <Text style={{ color: p.texto, fontWeight: "800", fontSize: s(20) }} accessibilityRole="header">
        {titulo}
      </Text>
      {children}
    </View>
  );
}

// Tarjeta para elegir, como en sus ajustes: lo elegido lleva borde grueso, fondo y un ✓ (no solo el color)
function Ficha({
  etiqueta,
  elegida,
  p,
  ancho,
  onPress,
  children,
}: {
  etiqueta: string;
  elegida: boolean;
  p: Paleta;
  ancho: number;
  onPress: () => void;
  children: ReactNode;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ checked: elegida }}
      accessibilityLabel={etiqueta}
      style={({ pressed }) => [
        estilos.ficha,
        { flexBasis: ancho, maxWidth: ancho * 1.6, borderColor: p.borde, backgroundColor: p.tarjeta },
        elegida && { borderColor: p.primario, borderWidth: 4, backgroundColor: p.circulo },
        pressed && { opacity: 0.8 },
      ]}
    >
      {children}
      {elegida ? (
        <View style={[estilos.marca, { backgroundColor: p.primario, borderColor: p.tarjeta }]} aria-hidden>
          <Text style={{ color: p.sobrePrimario, fontWeight: "900", fontSize: 15 }}>✓</Text>
        </View>
      ) : null}
    </Pressable>
  );
}

// Un número grande con un botón + encima y un − debajo
function Selector({
  valor,
  nombre,
  mas,
  menos,
  etiquetaMas,
  etiquetaMenos,
  p,
  s,
}: {
  valor: string;
  nombre: string;
  mas: () => void;
  menos: () => void;
  etiquetaMas: string;
  etiquetaMenos: string;
  p: Paleta;
  s: (n: number) => number;
}) {
  const boton = (texto: string, etiqueta: string, onPress: () => void) => (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={etiqueta}
      style={({ pressed }) => [estilos.botonSelector, { backgroundColor: p.primario }, pressed && { opacity: 0.8 }]}
    >
      <Text style={{ color: p.sobrePrimario, fontWeight: "900", fontSize: 34, lineHeight: 38 }}>{texto}</Text>
    </Pressable>
  );
  return (
    <View style={{ alignItems: "center", gap: 8 }}>
      {boton("+", etiquetaMas, mas)}
      <Text
        style={{ color: p.texto, fontWeight: "900", fontSize: s(56), fontVariant: ["tabular-nums"], minWidth: s(80), textAlign: "center" }}
        accessibilityLabel={`${Number(valor)} ${nombre}`}
      >
        {valor}
      </Text>
      {boton("−", etiquetaMenos, menos)}
    </View>
  );
}

const estilos = StyleSheet.create({
  cabecera: { flexDirection: "row", alignItems: "center", gap: 14 },
  volver: { minHeight: 60, paddingHorizontal: 22, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  altavoz: { width: 60, height: 60, borderRadius: 30, alignItems: "center", justifyContent: "center" },
  rejilla: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  ficha: { flexGrow: 1, minHeight: 92, alignItems: "center", justifyContent: "center", gap: 8, padding: 12, borderRadius: 18, borderWidth: 2 },
  textoFicha: { fontWeight: "800", textAlign: "center" },
  marca: { position: "absolute", top: -10, right: -10, width: 30, height: 30, borderRadius: 15, borderWidth: 2, alignItems: "center", justifyContent: "center" },
  botonBorrarFicha: {
    position: "absolute",
    top: -8,
    left: -8,
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
  },
  circuloOtra: { alignItems: "center", justifyContent: "center" },
  bloque: { gap: 14, padding: 18, borderRadius: 22, borderWidth: 2 },
  campo: { minHeight: 64, paddingHorizontal: 18, borderRadius: 16, borderWidth: 3, fontWeight: "700" },
  botonBuscar: { minHeight: 60, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10, paddingHorizontal: 22, borderRadius: 18, borderWidth: 3, alignSelf: "flex-start" },
  reloj: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 18 },
  botonSelector: { width: 88, height: 64, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  resumen: { padding: 18, borderRadius: 20, borderWidth: 2 },
  previa: { width: "100%", maxWidth: 420, alignItems: "center", gap: 14, padding: 24, borderRadius: 26, borderWidth: 4 },
  circuloPrevia: { alignItems: "center", justifyContent: "center", overflow: "hidden" },
  pie: { gap: 10, paddingTop: 12, paddingBottom: 24, borderTopWidth: 2 },
  botonGrande: { minHeight: 76, borderRadius: 22, alignItems: "center", justifyContent: "center", paddingHorizontal: 20 },
  fondoModal: { flex: 1, backgroundColor: "rgba(0,0,0,0.55)", justifyContent: "center", alignItems: "center", padding: 20 },
  cajaModal: { width: "100%", maxWidth: 440, borderRadius: 24, borderWidth: 2, padding: 24, gap: 14, alignItems: "center" },
  botonModal: { flex: 1, minHeight: 60, borderRadius: 16, alignItems: "center", justifyContent: "center", paddingHorizontal: 12 },
});