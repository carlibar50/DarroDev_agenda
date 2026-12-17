// El alumno se pone una tarea en su agenda, paso a paso y casi sin escribir (como su login).
// Sirve para dos cosas:
//  - "Nueva tarea" (modo "nueva"):
//      1. ¿Qué vas a hacer? Elige un dibujo (y el nombre se pone solo) o escribe otra cosa y busca su dibujo.
//  - "Mi banco" (modo "banco", HU26): repetir una tarea que ya se puso otra vez, o borrarla (HU15).
//      1. ¿Qué tarea quieres repetir? Elige una de su banco. La tarea no se cambia: solo se pone otra vez.
//  Y en los dos, una sola pregunta en cada pantalla:
//      2. ¿Qué días? De lunes a domingo de esta semana: los que ya han pasado salen sombreados y el de
//         hoy pone "(hoy)". Uno o varios, o "Todos los días" (los que quedan hasta el domingo).
//      3. ¿A qué hora empieza? Con botones de + y −.
//      4. ¿Cuánto dura?
//      5. ¿Está bien así? Cómo saldrá en su agenda, y GUARDAR.
// No hay scroll: lo que no cabe en la pantalla se pasa por páginas con dos botones grandes.
// Desde el paso 2, debajo de la cabecera sale la tarea con la que está (su dibujo y su nombre).
// Usa sus colores y su tamaño de letra. El altavoz lee cada paso (y se lee solo si tiene la lectura
// automática), y al elegir algo se dice en voz alta, para quien no lee.
import * as Speech from "expo-speech";
import { ReactNode, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  BackHandler,
  Image,
  Modal,
  Pressable,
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
import { desdeISO, diaSemana, fechaISO, lunesDe, sumarDias } from "../fechas";
import { ImagenContrasena, buscarPictogramas } from "../imagenes";
import { Perfil } from "../supabase";
import { Choque } from "../tareas";
import { ESCALAS, Paleta, paleta } from "../temaAlumno";

const ARASAAC = (id: number) => `https://static.arasaac.org/pictograms/${id}/${id}_300.png`;

type Actividad = { nombre: string; imagen: string | null; otra?: boolean };

// Cosas que suele hacer el alumno fuera del cole, con su pictograma de ARASAAC (Sergio Palao, CC BY-NC-SA)
const ACTIVIDADES: Actividad[] = [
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
  // La última ficha: si no está en la lista, la escribe él
  { nombre: "Otra cosa", imagen: null, otra: true },
];

const DURACIONES = [
  { minutos: 15, texto: "15 minutos" },
  { minutos: 30, texto: "30 minutos" },
  { minutos: 60, texto: "1 hora" },
  { minutos: 120, texto: "2 horas" },
];

const FIN_DEL_DIA = 24 * 60; // las tareas tienen que acabar antes de las 12 de la noche
const PASO_MINUTOS = 15;
const PASOS = 5;
const HUECO = 12; // entre ficha y ficha
const DIAS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];

type Paso = 1 | 2 | 3 | 4 | 5;

const aHora = (min: number) => `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;
const mayuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
// ["hoy", "el viernes", "el sábado"] -> "hoy, el viernes y el sábado"
const juntar = (partes: string[]) =>
  partes.length <= 1 ? (partes[0] ?? "") : `${partes.slice(0, -1).join(", ")} y ${partes[partes.length - 1]}`;
// La primera hora que se le propone: el siguiente cuarto de hora a partir de ahora
const siguienteCuarto = () => Math.ceil((aMinutos(horaActual()) + 1) / PASO_MINUTOS) * PASO_MINUTOS;
const cabeHoy = () => siguienteCuarto() + PASO_MINUTOS < FIN_DEL_DIA;

// "hoy" o "el viernes" (todos los días que se pueden elegir son de la misma semana)
function nombreDelDia(iso: string, hoy: Date) {
  return iso === fechaISO(hoy) ? "hoy" : `el ${DIAS[desdeISO(iso).getDay()]}`;
}

// "hoy, el viernes y el domingo", o "todos los días hasta el domingo" si ha elegido "Todos los días"
function describirDias(fechas: string[], hoy: Date, todos: boolean) {
  if (todos && fechas.length > 2) return "todos los días hasta el domingo";
  return juntar([...fechas].sort().map((f) => nombreDelDia(f, hoy)));
}

// Lo que se le dice si a esa hora ya tiene otra cosa alguno de los días
function textoChoques(choques: Choque[], hoy: Date, variosDias: boolean) {
  const dias = [...new Set(choques.map((c) => c.fecha))];
  if (dias.length > 1) return `A esa hora ya tienes otra tarea ${juntar(dias.map((f) => nombreDelDia(f, hoy)))}. Elige otra hora o quita esos días.`;
  const c = choques[0];
  const cuando = variosDias ? `${mayuscula(nombreDelDia(c.fecha, hoy))}, a esa hora` : "A esa hora";
  return `${cuando} ya tienes «${c.nombre}», de ${c.horaInicio} a ${c.horaFin}. Elige otra hora${variosDias ? " o quita ese día" : ""}.`;
}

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
  // cuando: "hoy", "el viernes y el sábado", "todos los días hasta el domingo"...
  guardada: (r: { nombre: string; cuando: string; horaInicio: string }) => void;
  nuevaTarea?: () => void; // con el banco vacío, para ir a "Nueva tarea"
}) {
  const { width, height } = useWindowDimensions();
  const ancha = width >= 820;
  const estrecha = width < 500;
  // Móvil pequeño: se quita lo que no es imprescindible para que todo quepa sin scroll
  const compacta = estrecha && height < 740;
  const p = paleta(ajustes.tema, ajustes.color_primario);
  const escala = ESCALAS[ajustes.tamano_texto];
  const s = (n: number) => Math.round(n * escala);
  // Fichas, cabecera y botones de página: en un móvil estrecho crecen como mucho hasta "Grande",
  // para que quepan dos fichas por fila (la pregunta, la hora y el resumen sí van "Muy grande")
  const sf = (n: number) => Math.round(n * (estrecha ? Math.min(escala, ESCALAS.grande) : escala));
  const relleno = ancha ? 28 : 16;
  const repetir = modo === "banco";

  const [paso, setPaso] = useState<Paso>(1);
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
  // Los días: esta semana, de lunes a domingo. Se pueden elegir hoy y los que quedan (hoy no, si ya es
  // muy tarde). Si es domingo por la noche y ya no queda ninguno, sale la semana que viene.
  const [hoy] = useState(() => new Date());
  const [hoyDaTiempo] = useState(cabeHoy);
  const semana = useMemo(() => {
    const lunes = diaSemana(hoy) === 7 && !hoyDaTiempo ? sumarDias(lunesDe(hoy), 7) : lunesDe(hoy);
    return Array.from({ length: 7 }, (_, i) => sumarDias(lunes, i));
  }, [hoy, hoyDaTiempo]);
  const elegibles = useMemo(() => {
    const hoyISO = fechaISO(hoy);
    return semana.map(fechaISO).filter((d) => d > hoyISO || (d === hoyISO && hoyDaTiempo));
  }, [semana, hoy, hoyDaTiempo]);
  const [dias, setDias] = useState<string[]>([]);
  // Si todavía da tiempo, el siguiente cuarto de hora; si ya es muy tarde, las 5 de la tarde
  const [inicio, setInicio] = useState(() => (cabeHoy() ? siguienteCuarto() : 17 * 60));
  const [duracion, setDuracion] = useState(30);
  const [fallo, setFallo] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  // Alto del hueco para el contenido de cada paso (lo que queda entre la pregunta y el botón de abajo)
  const [altoZona, setAltoZona] = useState(0);
  // Lo que hay que decir al llegar a otro paso (si se dice antes, el cambio de paso lo cortaría)
  const decirAlLlegar = useRef<string | null>(null);

  const tarea = nombre.trim();
  const fin = inicio + duracion;
  const hoyISO = fechaISO(hoy);
  const conHoy = dias.includes(hoyISO);
  // "Todos los días": están marcados todos los que quedan de la semana
  const todosLosDias = elegibles.length > 0 && elegibles.every((d) => dias.includes(d));
  const cuando = describirDias(dias, hoy, todosLosDias);
  const horas = `de ${aHora(inicio)} a ${fin >= FIN_DEL_DIA ? "las 12 de la noche" : aHora(fin)}`;
  const textoTermina = `Empieza a las ${aHora(inicio)} y termina ${fin >= FIN_DEL_DIA ? "después de las 12 de la noche" : `a las ${aHora(fin)}`}.`;
  const titulo = repetir ? "Mi banco de tareas" : "Nueva tarea";
  const PREGUNTAS: Record<Paso, string> = {
    1: repetir ? "¿Qué tarea quieres repetir?" : "¿Qué vas a hacer?",
    2: "¿Qué días lo vas a hacer?",
    3: "¿A qué hora empieza?",
    4: "¿Cuánto dura?",
    5: "¿Está bien así?",
  };
  // Debajo de la pregunta: una ayuda, o lo que ya ha elegido en los pasos de antes
  const PISTAS: Record<Paso, string | null> = {
    1: otraCosa && !repetir ? "Escríbelo y busca su dibujo." : null,
    2: "Puedes elegir uno o varios días.",
    3: dias.length ? mayuscula(cuando) : null,
    4: textoTermina,
    5: "Así saldrá en tu agenda:",
  };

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

  // Vuelve a un paso de antes y le dice por qué (por ejemplo, si a esa hora ya tiene otra tarea)
  function avisarEn(n: Paso, texto: string) {
    setFallo(texto);
    if (n === paso) return hablar(texto);
    decirAlLlegar.current = texto;
    setPaso(n);
  }

  function leerPaso() {
    if (paso === 1) {
      if (tarea) hablar(`${PREGUNTAS[1]} Has elegido: ${tarea}.`);
      else if (repetir) hablar(banco?.length ? `${PREGUNTAS[1]} Elige una de tus tareas.` : "Todavía no tienes tareas guardadas.");
      else if (otraCosa) hablar(`${PREGUNTAS[1]} Escríbelo y busca su dibujo.`);
      else hablar(`${PREGUNTAS[1]} Elige un dibujo.`);
    } else if (paso === 2) hablar(dias.length ? `${PREGUNTAS[2]} Has elegido: ${cuando}.` : `${PREGUNTAS[2]} Puedes elegir uno o varios días.`);
    else if (paso === 3) hablar(`${PREGUNTAS[3]} A las ${aHora(inicio)}.`);
    else if (paso === 4) hablar(`${PREGUNTAS[4]} ${DURACIONES.find((d) => d.minutos === duracion)?.texto ?? ""}. ${textoTermina}`);
    else hablar(`${tarea}. ${mayuscula(cuando)}, ${horas}. Si está bien, pulsa Guardar.`);
  }

  // Al cambiar de paso se lee solo si tiene la lectura automática; al salir se calla
  useEffect(() => {
    if (decirAlLlegar.current) {
      hablar(decirAlLlegar.current);
      decirAlLlegar.current = null;
    } else if (ajustes.lectura_automatica) leerPaso();
    return () => {
      Speech.stop();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paso]);

  function atras() {
    setFallo(null);
    if (paso > 1) return setPaso((paso - 1) as Paso);
    if (otraCosa) {
      // De escribir "Otra cosa" se vuelve a la lista de dibujos
      setOtraCosa(false);
      setNombre("");
      setImagen(null);
      setDibujos(null);
      return;
    }
    volver();
  }

  // Botón atrás de Android: vuelve un paso (en el primero, a "Mi día")
  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      atras();
      return true;
    });
    return () => sub.remove();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paso, otraCosa]);

  // ---------------------------------------------------------------- Paso 1: ¿Qué vas a hacer?

  function elegirActividad(a: Actividad) {
    if (a.otra) {
      setOtraCosa(true);
      setNombre("");
      setImagen(null);
      setDibujos(null);
      setFallo(null);
      return hablar("Otra cosa. Escribe qué vas a hacer.");
    }
    setNombre(a.nombre);
    setImagen(a.imagen);
    setOtraCosa(false);
    setDibujos(null);
    setFallo(null);
    hablar(a.nombre);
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

  // ---------------------------------------------------------------- Paso 2: ¿Qué días?

  function cambiarDia(iso: string) {
    const quitar = dias.includes(iso);
    setDias(quitar ? dias.filter((d) => d !== iso) : [...dias, iso].sort());
    setFallo(null);
    const dia = iso === hoyISO ? "Hoy" : mayuscula(DIAS[desdeISO(iso).getDay()]);
    hablar(quitar ? `${dia}, quitado.` : dia);
  }

  function cambiarTodosLosDias() {
    setDias(todosLosDias ? [] : elegibles);
    setFallo(null);
    hablar(todosLosDias ? "Ningún día." : "Todos los días.");
  }

  // ---------------------------------------------------------------- Paso 3: ¿A qué hora?

  function cambiarInicio(minutos: number) {
    const nuevo = inicio + minutos;
    if (nuevo < 0 || nuevo > FIN_DEL_DIA - PASO_MINUTOS) return hablar(minutos > 0 ? "No se puede más tarde." : "No se puede más temprano.");
    setInicio(nuevo);
    setFallo(null);
    hablar(aHora(nuevo));
  }

  // Si ha elegido hoy, la hora no puede haber pasado ya
  function horaPasada() {
    if (!conHoy || inicio >= aMinutos(horaActual())) return null;
    return dias.length > 1 ? "Hoy esa hora ya ha pasado. Elige una hora más tarde o quita «Hoy»." : "Esa hora ya ha pasado. Elige una hora más tarde.";
  }

  function siguiente() {
    if (paso === 1) {
      if (repetir && tareaId === null) return avisar("Elige la tarea que quieres repetir.");
      if (!tarea) return avisar(otraCosa ? "Escribe qué vas a hacer." : "Elige un dibujo o escribe qué vas a hacer.");
    } else if (paso === 2) {
      if (dias.length === 0) return avisar("Elige qué día lo vas a hacer.");
    } else if (paso === 3) {
      const pasada = horaPasada();
      if (pasada) return avisar(pasada);
    } else if (paso === 4) {
      if (fin >= FIN_DEL_DIA) return avisar("La tarea tiene que acabar antes de las 12 de la noche. Elige que dure menos o vuelve atrás y elige una hora más temprano.");
    }
    setFallo(null);
    setPaso((paso + 1) as Paso);
  }

  // ---------------------------------------------------------------- Paso 5: guardar

  async function guardar() {
    if (guardando) return;
    // Si mientras estaba en esta pantalla ha pasado la hora, se le avisa antes de guardar
    const pasada = horaPasada();
    if (pasada) return avisarEn(3, pasada);
    setGuardando(true);
    setFallo(null);
    try {
      const c = { fechas: dias, horaInicio: aHora(inicio), horaFin: aHora(fin) };
      const choques =
        repetir && tareaId !== null
          ? await repetirTareaAlumno(perfil.id, tareaId, c)
          : await crearTareaAlumno(perfil.id, { ...c, nombre: tarea, imagenUrl: imagen });
      if (choques.length > 0) {
        setGuardando(false);
        return avisarEn(3, textoChoques(choques, hoy, dias.length > 1));
      }
      guardada({ nombre: tarea, cuando, horaInicio: aHora(inicio) });
    } catch {
      setGuardando(false);
      avisar("No se ha podido guardar. Prueba otra vez.");
    }
  }

  // ---------------------------------------------------------------- Pantalla

  // Las fichas con dibujo (actividades y banco): más grandes si la pantalla es ancha
  const tamDibujo = ancha ? sf(72) : sf(56);
  const fichaDibujo = { anchoMin: ancha ? sf(150) : sf(110), alto: tamDibujo + sf(40) + 30 };
  const textoFicha = [estilos.textoFicha, { color: p.texto, fontSize: sf(16), lineHeight: sf(20) }];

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
        <Rejilla
          key="banco"
          items={banco}
          clave={(t) => t.id}
          etiqueta="Mis tareas guardadas"
          {...fichaDibujo}
          inicial={banco.findIndex((t) => t.id === tareaId)}
          p={p}
          s={sf}
          pintar={(t) => (
            <View style={{ flex: 1 }}>
              <Ficha etiqueta={t.nombre} elegida={tareaId === t.id} p={p} onPress={() => elegirDelBanco(t)}>
                {t.imagenUrl ? (
                  <Image source={{ uri: t.imagenUrl }} style={{ width: tamDibujo, height: tamDibujo }} resizeMode="contain" />
                ) : (
                  <View style={{ width: tamDibujo, height: tamDibujo, borderRadius: tamDibujo / 2, backgroundColor: p.circulo }} />
                )}
                <Text style={textoFicha} numberOfLines={2}>
                  {t.nombre}
                </Text>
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
          )}
        />
      );
    }
  } else if (paso === 1 && otraCosa) {
    contenido = (
      <View style={{ flex: 1, gap: 12 }}>
        <View style={estilos.filaEscribir}>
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
        </View>
        {buscando ? (
          <ActivityIndicator color={p.primario} />
        ) : dibujos && dibujos.length > 0 ? (
          <Rejilla
            key="dibujos"
            items={dibujos}
            clave={(d) => d.imagen_url}
            etiqueta="Dibujos"
            anchoMin={sf(96)}
            alto={sf(64) + 28}
            inicial={dibujos.findIndex((d) => d.imagen_url === imagen)}
            p={p}
            s={sf}
            pintar={(d) => (
              <Ficha
                etiqueta={d.nombre}
                elegida={imagen === d.imagen_url}
                p={p}
                onPress={() => {
                  setImagen(d.imagen_url);
                  hablar(d.nombre);
                }}
              >
                <Image source={{ uri: d.imagen_url }} style={{ width: sf(64), height: sf(64) }} resizeMode="contain" />
              </Ficha>
            )}
          />
        ) : dibujos ? (
          <Text style={{ color: p.textoSuave, fontSize: s(18) }}>No hay dibujos con ese nombre. Puedes seguir sin dibujo.</Text>
        ) : null}
      </View>
    );
  } else if (paso === 1) {
    contenido = (
      <Rejilla
        key="actividades"
        items={ACTIVIDADES}
        clave={(a) => a.nombre}
        etiqueta="¿Qué vas a hacer?"
        {...fichaDibujo}
        inicial={ACTIVIDADES.findIndex((a) => !a.otra && a.nombre === nombre)}
        p={p}
        s={sf}
        pintar={(a) => (
          <Ficha etiqueta={a.otra ? "Otra cosa: la escribo yo" : a.nombre} elegida={!a.otra && nombre === a.nombre} p={p} onPress={() => elegirActividad(a)}>
            {a.imagen ? (
              <Image source={{ uri: a.imagen }} style={{ width: tamDibujo, height: tamDibujo }} resizeMode="contain" />
            ) : (
              <View style={[estilos.circuloOtra, { width: tamDibujo, height: tamDibujo, borderRadius: tamDibujo / 2, backgroundColor: p.circulo }]}>
                <Pictograma nombre="editar" tamano={Math.round(tamDibujo * 0.6)} />
              </View>
            )}
            <Text style={textoFicha} numberOfLines={2}>
              {a.nombre}
            </Text>
          </Ficha>
        )}
      />
    );
  } else if (paso === 2) {
    // De lunes a domingo y, al final, "Todos los días"
    const opciones: (Date | "todos")[] = [...semana, "todos"];
    contenido = (
      <Rejilla
        key="dias"
        items={opciones}
        clave={(o) => (o === "todos" ? o : fechaISO(o))}
        etiqueta="¿Qué días?"
        grupo={false}
        anchoMin={sf(118)}
        alto={sf(46) + 28}
        p={p}
        s={sf}
        pintar={(o) => {
          if (o === "todos") {
            return (
              <Ficha etiqueta="Todos los días" marcar elegida={todosLosDias} p={p} onPress={cambiarTodosLosDias}>
                <Text style={{ color: p.texto, fontWeight: "900", fontSize: sf(18), lineHeight: sf(22), textAlign: "center" }} numberOfLines={2}>
                  Todos los días
                </Text>
              </Ficha>
            );
          }
          const iso = fechaISO(o);
          const esHoy = iso === hoyISO;
          const sePuede = elegibles.includes(iso);
          const nombreDia = mayuscula(DIAS[o.getDay()]);
          return (
            <Ficha
              etiqueta={esHoy ? `${nombreDia}, hoy${sePuede ? "" : ", ya es tarde"}` : sePuede ? nombreDia : `${nombreDia}, ya ha pasado`}
              marcar
              elegida={dias.includes(iso)}
              desactivada={!sePuede}
              p={p}
              onPress={() => cambiarDia(iso)}
            >
              <Text style={{ color: p.texto, fontWeight: "900", fontSize: sf(21), lineHeight: sf(26) }} numberOfLines={1}>
                {nombreDia}
              </Text>
              {esHoy ? (
                <Text style={{ color: p.primario, fontWeight: "900", fontSize: sf(17), lineHeight: sf(20) }} numberOfLines={1}>
                  (hoy)
                </Text>
              ) : null}
            </Ficha>
          );
        }}
      />
    );
  } else if (paso === 3) {
    contenido = (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: 14 }}>
        <View style={estilos.reloj}>
          <Selector
            valor={aHora(inicio).slice(0, 2)}
            nombre="hora"
            mas={() => cambiarInicio(60)}
            menos={() => cambiarInicio(-60)}
            etiquetaMas="Una hora más tarde"
            etiquetaMenos="Una hora más temprano"
            compacto={compacta}
            p={p}
            s={compacta ? sf : s}
          />
          <Text style={{ color: p.texto, fontWeight: "900", fontSize: compacta ? sf(56) : s(56) }} aria-hidden>
            :
          </Text>
          <Selector
            valor={aHora(inicio).slice(3, 5)}
            nombre="minutos"
            mas={() => cambiarInicio(PASO_MINUTOS)}
            menos={() => cambiarInicio(-PASO_MINUTOS)}
            etiquetaMas={`${PASO_MINUTOS} minutos más tarde`}
            etiquetaMenos={`${PASO_MINUTOS} minutos más temprano`}
            compacto={compacta}
            p={p}
            s={compacta ? sf : s}
          />
        </View>
        {compacta ? null : (
          <Text style={{ color: p.texto, fontSize: s(21), fontWeight: "700", textAlign: "center" }}>
            Empieza a las <Text style={{ fontWeight: "900" }}>{aHora(inicio)}</Text>
          </Text>
        )}
      </View>
    );
  } else if (paso === 4) {
    contenido = (
      <Rejilla
        key="duracion"
        items={DURACIONES}
        clave={(d) => d.minutos}
        etiqueta="¿Cuánto dura?"
        anchoMin={sf(130)}
        alto={Math.max(64, sf(26) + 40)}
        inicial={DURACIONES.findIndex((d) => d.minutos === duracion)}
        p={p}
        s={sf}
        pintar={(d) => (
          <Ficha
            etiqueta={d.texto}
            elegida={duracion === d.minutos}
            p={p}
            onPress={() => {
              setDuracion(d.minutos);
              setFallo(null);
              hablar(d.texto);
            }}
          >
            <Text style={{ color: p.texto, fontWeight: "800", fontSize: sf(20), lineHeight: sf(26) }} numberOfLines={1}>
              {d.texto}
            </Text>
          </Ficha>
        )}
      />
    );
  } else {
    // El dibujo se hace más pequeño si no cabe todo (pantalla baja o letra muy grande), y si ni así
    // cabe no se pone (ya se ve arriba, junto al nombre de la tarea)
    const sp = compacta ? sf : s;
    const sitio = altoZona - 100 - sp(161); // lo que dejan los textos, los márgenes y el borde
    const circulo = sitio >= sp(56) ? Math.min(s(150), sitio) : 0;
    contenido = (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
        <View style={[estilos.previa, { backgroundColor: p.tarjeta, borderColor: p.primario }]}>
          {circulo ? (
            <View style={[estilos.circuloPrevia, { width: circulo, height: circulo, borderRadius: circulo / 2, backgroundColor: p.circuloAhora }]}>
              {imagen ? <Image source={{ uri: imagen }} style={{ width: circulo * 0.72, height: circulo * 0.72 }} resizeMode="contain" /> : null}
            </View>
          ) : null}
          <Text style={{ color: p.texto, fontWeight: "900", fontSize: sp(30), textAlign: "center" }} numberOfLines={2}>
            {tarea}
          </Text>
          <Text style={{ color: p.texto, fontWeight: "800", fontSize: sp(21), textAlign: "center" }}>{mayuscula(cuando)}</Text>
          <Text style={{ color: p.texto, fontWeight: "800", fontSize: sp(21), textAlign: "center", fontVariant: ["tabular-nums"] }}>
            {aHora(inicio)} – {aHora(fin)}
          </Text>
        </View>
      </View>
    );
  }

  // Con el banco vacío no hay nada que repetir: no se enseña SIGUIENTE
  const sinNadaQueRepetir = repetir && paso === 1 && (banco === null || banco.length === 0);
  const pista = PISTAS[paso];
  // Desde el paso 2 sale arriba la tarea elegida (en el 1 ya se ve marcada con el ✓, y así las
  // fichas no se mueven al elegir)
  const verTarea = paso > 1 && tarea !== "";

  return (
    <View style={{ flex: 1, paddingTop: 40 }}>
      <View style={[estilos.cabecera, { paddingHorizontal: relleno }]}>
        <Pressable
          onPress={atras}
          accessibilityRole="button"
          accessibilityLabel={paso === 1 && !otraCosa ? "Volver a mi día sin guardar" : "Volver atrás"}
          style={({ pressed }) => [estilos.volver, { backgroundColor: p.texto }, pressed && { opacity: 0.8 }]}
        >
          <Text style={{ color: p.fondo, fontWeight: "800", fontSize: sf(20) }}>{paso === 1 && !otraCosa ? "← Mi día" : "← Atrás"}</Text>
        </Pressable>
        <View style={{ flex: 1, gap: 6 }}>
          <Text style={{ color: p.texto, fontWeight: "900", fontSize: sf(24) }} numberOfLines={2} accessibilityRole={verTarea ? undefined : "header"}>
            {titulo}
          </Text>
          <Puntos paso={paso} p={p} conTexto={!estrecha} />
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

      {verTarea ? (
        // La tarea con la que está, a todo lo ancho para que el nombre se lea entero
        <View
          style={[estilos.tarea, { marginHorizontal: relleno, backgroundColor: p.tarjeta, borderColor: p.borde }]}
          accessibilityRole="header"
          accessibilityLabel={`${titulo}: ${tarea}`}
        >
          {imagen ? (
            <View style={[estilos.fichaPictograma, { width: sf(compacta ? 42 : 52), height: sf(compacta ? 42 : 52) }]}>
              <Image source={{ uri: imagen }} style={{ width: sf(compacta ? 36 : 44), height: sf(compacta ? 36 : 44) }} resizeMode="contain" />
            </View>
          ) : null}
          <Text style={{ color: p.texto, fontWeight: "900", fontSize: sf(compacta ? 22 : 26), flexShrink: 1 }} numberOfLines={2}>
            {tarea}
          </Text>
        </View>
      ) : null}

      <View style={{ flex: 1, paddingHorizontal: relleno, paddingTop: compacta ? 10 : 14, gap: 10 }}>
        <View style={{ gap: 2 }}>
          <Text style={{ color: p.texto, fontWeight: "900", fontSize: compacta ? sf(24) : s(28) }} accessibilityRole="header">
            {PREGUNTAS[paso]}
          </Text>
          {/* En un móvil pequeño no se pone la ayuda (el altavoz la sigue leyendo) */}
          {pista && !compacta ? <Text style={{ color: p.textoSuave, fontWeight: "700", fontSize: s(18) }}>{pista}</Text> : null}
        </View>
        <View style={{ flex: 1, paddingBottom: 12 }} onLayout={(e) => setAltoZona(e.nativeEvent.layout.height)}>
          {contenido}
        </View>
      </View>

      {sinNadaQueRepetir ? null : (
        <View style={[estilos.pie, { paddingHorizontal: relleno, borderColor: p.borde, backgroundColor: p.fondo }]}>
          {fallo ? (
            <Text style={{ color: p.aviso, fontWeight: "800", fontSize: s(19) }} accessibilityRole="alert" accessibilityLiveRegion="assertive">
              {fallo}
            </Text>
          ) : null}
          {paso < PASOS ? (
            <Pressable
              onPress={siguiente}
              accessibilityRole="button"
              accessibilityLabel="Siguiente"
              style={({ pressed }) => [estilos.botonGrande, { minHeight: estrecha ? 64 : 76, backgroundColor: p.primario }, pressed && { opacity: 0.8 }]}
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
              style={({ pressed }) => [estilos.botonGrande, { minHeight: estrecha ? 64 : 76, backgroundColor: p.ok }, (pressed || guardando) && { opacity: 0.8 }]}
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

// Fichas en filas y columnas sin scroll: se mide el hueco que hay y se ponen las que caben.
// Si no caben todas, abajo salen dos botones grandes para pasar de página.
function Rejilla<T>({
  items,
  clave,
  pintar,
  anchoMin,
  alto,
  inicial = 0,
  etiqueta,
  grupo = true,
  p,
  s,
}: {
  items: T[];
  clave: (item: T) => string | number;
  pintar: (item: T) => ReactNode;
  anchoMin: number; // ancho mínimo de cada ficha
  alto: number; // alto de cada ficha
  inicial?: number; // la ficha elegida: se empieza en su página
  etiqueta: string;
  grupo?: boolean; // true: se elige una (radiogroup); false: se pueden marcar varias
  p: Paleta;
  s: (n: number) => number;
}) {
  const [caja, setCaja] = useState<{ ancho: number; alto: number } | null>(null);
  const [primera, setPrimera] = useState(Math.max(0, inicial)); // la primera ficha de la página que se ve
  const altoBoton = Math.max(60, s(54));
  const MARGEN = 10; // para que quepa el ✓ de la esquina

  let columnas = 1;
  let porPagina = Math.max(1, items.length);
  if (caja) {
    columnas = Math.max(1, Math.min(items.length, Math.floor((caja.ancho + HUECO) / (anchoMin + HUECO))));
    let filas = Math.max(1, Math.floor((caja.alto + HUECO) / (alto + HUECO)));
    // Si no caben todas, se deja sitio para los botones de pasar página
    if (columnas * filas < items.length) filas = Math.max(1, Math.floor((caja.alto - altoBoton) / (alto + HUECO)));
    porPagina = columnas * filas;
  }
  const paginas = Math.max(1, Math.ceil(items.length / porPagina));
  const pagina = Math.min(Math.floor(primera / porPagina), paginas - 1);
  const visibles = items.slice(pagina * porPagina, (pagina + 1) * porPagina);
  const anchoCelda = caja ? Math.min((caja.ancho - HUECO * (columnas - 1)) / columnas, anchoMin * 2) : 0;
  // Si la rejilla es estrecha, los botones de página llevan solo la flecha (el lector dice "Ver más")
  const soloFlechas = caja !== null && caja.ancho < s(230) + 92; // lo que ocupan "◀ Antes", "1 de 3" y "Más ▶"

  function irA(n: number) {
    setPrimera(n * porPagina);
    hablar(`Página ${n + 1} de ${paginas}.`);
  }

  const botonPagina = (texto: string, descripcion: string, activo: boolean, onPress: () => void) => (
    <Pressable
      onPress={onPress}
      disabled={!activo}
      accessibilityRole="button"
      accessibilityLabel={descripcion}
      aria-disabled={!activo}
      style={({ pressed }) => [
        estilos.botonPagina,
        { minHeight: altoBoton, borderColor: p.primario, backgroundColor: p.tarjeta },
        !activo && { opacity: 0.35 },
        pressed && { opacity: 0.8 },
      ]}
    >
      <Text style={{ color: p.primario, fontWeight: "900", fontSize: s(20) }} numberOfLines={1}>
        {texto}
      </Text>
    </Pressable>
  );

  return (
    <View
      style={{ flex: 1, paddingTop: MARGEN, paddingRight: MARGEN }}
      onLayout={(e) => {
        const { width, height } = e.nativeEvent.layout;
        setCaja({ ancho: width - MARGEN, alto: height - MARGEN });
      }}
    >
      {caja ? (
        <>
          <View style={[estilos.rejilla, { gap: HUECO }]} accessibilityRole={grupo ? "radiogroup" : undefined} accessibilityLabel={etiqueta}>
            {visibles.map((item) => (
              <View key={clave(item)} style={{ width: anchoCelda, height: alto }}>
                {pintar(item)}
              </View>
            ))}
          </View>
          {paginas > 1 ? (
            <View style={estilos.barraPaginas}>
              {botonPagina(soloFlechas ? "◀" : "◀ Antes", "Ver los de antes", pagina > 0, () => irA(pagina - 1))}
              <Text
                style={{ color: p.texto, fontWeight: "800", fontSize: s(18), flexShrink: 0 }}
                numberOfLines={1}
                accessibilityLabel={`Página ${pagina + 1} de ${paginas}`}
              >
                {pagina + 1} de {paginas}
              </Text>
              {botonPagina(soloFlechas ? "▶" : "Más ▶", "Ver más", pagina < paginas - 1, () => irA(pagina + 1))}
            </View>
          ) : null}
        </>
      ) : null}
    </View>
  );
}

// Rayitas que dicen en qué paso está (la del paso actual, más gruesa)
function Puntos({ paso, p, conTexto }: { paso: number; p: Paleta; conTexto: boolean }) {
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 6, marginTop: 2 }} accessibilityLabel={`Paso ${paso} de ${PASOS}`}>
      {Array.from({ length: PASOS }, (_, i) => i + 1).map((n) => (
        <View
          key={n}
          style={{
            width: n === paso ? (conTexto ? 32 : 24) : conTexto ? 18 : 13,
            height: n === paso ? 10 : 8,
            borderRadius: 5,
            backgroundColor: n <= paso ? p.primario : p.borde,
          }}
        />
      ))}
      {conTexto ? (
        <Text style={{ color: p.textoSuave, fontWeight: "700", fontSize: 15, marginLeft: 4, flexShrink: 0 }} numberOfLines={1}>
          Paso {paso} de {PASOS}
        </Text>
      ) : null}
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

// Tarjeta para elegir, como en sus ajustes: lo elegido lleva borde grueso, fondo y un ✓ (no solo el color).
// Ocupa todo el hueco que le deja la rejilla. marcar: se pueden marcar varias (los días).
function Ficha({
  etiqueta,
  elegida,
  marcar = false,
  desactivada = false,
  p,
  onPress,
  children,
}: {
  etiqueta: string;
  elegida: boolean;
  marcar?: boolean;
  desactivada?: boolean;
  p: Paleta;
  onPress: () => void;
  children: ReactNode;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={desactivada}
      accessibilityRole={marcar ? "checkbox" : "radio"}
      // aria-*: así también lo anuncia el lector de pantalla en la web (accessibilityState solo en el móvil)
      aria-checked={elegida}
      aria-disabled={desactivada}
      accessibilityLabel={etiqueta}
      style={({ pressed }) => [
        estilos.ficha,
        { borderColor: p.borde, backgroundColor: p.tarjeta },
        elegida && { borderColor: p.primario, borderWidth: 4, backgroundColor: p.circulo },
        // Sombreada: lo que ya no se puede elegir (los días que ya han pasado)
        desactivada && { opacity: 0.45, backgroundColor: p.borde, borderColor: p.borde },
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
  compacto = false,
  p,
  s,
}: {
  valor: string;
  nombre: string;
  mas: () => void;
  menos: () => void;
  etiquetaMas: string;
  etiquetaMenos: string;
  compacto?: boolean; // móvil pequeño: botones algo más bajos
  p: Paleta;
  s: (n: number) => number;
}) {
  const boton = (texto: string, etiqueta: string, onPress: () => void) => (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={etiqueta}
      style={({ pressed }) => [estilos.botonSelector, compacto && { height: 56 }, { backgroundColor: p.primario }, pressed && { opacity: 0.8 }]}
    >
      <Text style={{ color: p.sobrePrimario, fontWeight: "900", fontSize: 34, lineHeight: 38 }}>{texto}</Text>
    </Pressable>
  );
  return (
    <View style={{ alignItems: "center", gap: compacto ? 4 : 8 }}>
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
  tarea: { marginTop: 12, flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 8, paddingHorizontal: 12, borderRadius: 18, borderWidth: 2 },
  // Ficha blanca para que el dibujo se vea igual sobre cualquier tema (como en "Mi día")
  fichaPictograma: { borderRadius: 12, backgroundColor: "#FFFFFF", alignItems: "center", justifyContent: "center" },
  rejilla: { flexDirection: "row", flexWrap: "wrap" },
  barraPaginas: { marginTop: "auto", flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
  botonPagina: { flexGrow: 1, flexShrink: 1, maxWidth: 220, paddingHorizontal: 14, borderRadius: 18, borderWidth: 3, alignItems: "center", justifyContent: "center" },
  ficha: { flex: 1, alignItems: "center", justifyContent: "center", gap: 4, padding: 8, borderRadius: 18, borderWidth: 2 },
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
  filaEscribir: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  campo: { flexGrow: 1, flexBasis: 260, minHeight: 64, paddingHorizontal: 18, borderRadius: 16, borderWidth: 3, fontWeight: "700" },
  botonBuscar: { minHeight: 60, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10, paddingHorizontal: 22, borderRadius: 18, borderWidth: 3, alignSelf: "flex-start" },
  reloj: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 18 },
  botonSelector: { width: 88, height: 64, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  previa: { width: "100%", maxWidth: 420, alignItems: "center", gap: 12, padding: 22, borderRadius: 26, borderWidth: 4 },
  circuloPrevia: { alignItems: "center", justifyContent: "center", overflow: "hidden" },
  pie: { gap: 10, paddingTop: 12, paddingBottom: 20, borderTopWidth: 2 },
  botonGrande: { borderRadius: 22, alignItems: "center", justifyContent: "center", paddingHorizontal: 20 },
  fondoModal: { flex: 1, backgroundColor: "rgba(0,0,0,0.55)", justifyContent: "center", alignItems: "center", padding: 20 },
  cajaModal: { width: "100%", maxWidth: 440, borderRadius: 24, borderWidth: 2, padding: 24, gap: 14, alignItems: "center" },
  botonModal: { flex: 1, minHeight: 60, borderRadius: 16, alignItems: "center", justifyContent: "center", paddingHorizontal: 12 },
});
