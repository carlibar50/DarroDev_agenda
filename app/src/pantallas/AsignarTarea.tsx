// Asignar una tarea del banco a uno o varios alumnos, con su horario.
//  - El tutor elige entre los alumnos de sus aulas, uno a uno o "Toda la clase".
//  - La familia elige entre sus hijos.
// La lista de alumnos ya viene filtrada por la RLS, y la base de datos vuelve a comprobarlo al guardar.
// Con asignacionId se cambia el horario de una tarea ya asignada (la tarea y el alumno no cambian).
import { ReactNode, useEffect, useRef, useState } from "react";
import {
  AccessibilityInfo,
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  ScrollViewInstance,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import Avatar from "../componentes/Avatar";
import Aviso from "../componentes/Aviso";
import { BotonPrincipal, BotonSecundario, Pie, Volver } from "../componentes/Botones";
import Campo, { sinContornoWeb } from "../componentes/Campo";
import { ChipOpcion, MarcaElegido, Nota, TituloPaso } from "../componentes/Seleccion";
import { fechaISO, leerFecha, leerHora, mostrarFecha, desdeISO } from "../fechas";
import { Perfil } from "../supabase";
import {
  HORARIO_ESCOLAR,
  Horario,
  MiAlumno,
  MiAula,
  TareaBanco,
  asignarTarea,
  buscarChoques,
  cargarAsignacion,
  cargarBanco,
  cargarTarea,
  chocaConHorarioEscolar,
  describirHorario,
  editarAsignacion,
} from "../tareas";
import { colores } from "../tema";
import { normalizar } from "../texto";

type CampoFormulario = "tarea" | "alumnos" | "empieza" | "termina" | "dia" | "dias" | "desde" | "hasta";
type TareaElegida = { id: number; nombre: string; imagen_url: string | null };

const DIAS = [
  { n: 1, corto: "L", largo: "Lunes" },
  { n: 2, corto: "M", largo: "Martes" },
  { n: 3, corto: "X", largo: "Miércoles" },
  { n: 4, corto: "J", largo: "Jueves" },
  { n: 5, corto: "V", largo: "Viernes" },
  { n: 6, corto: "S", largo: "Sábado" },
  { n: 7, corto: "D", largo: "Domingo" },
];

export default function AsignarTarea({
  perfil,
  alumnos,
  aulas,
  tareaInicial,
  alumnosIniciales,
  asignacionId,
  ancha,
  volver,
  asignada,
}: {
  perfil: Perfil;
  alumnos: MiAlumno[];
  aulas: MiAula[]; // solo el tutor tiene
  tareaInicial?: number;
  alumnosIniciales?: string[];
  asignacionId?: number;
  ancha: boolean;
  volver: () => void;
  asignada: (mensaje: string) => void;
}) {
  const editando = asignacionId !== undefined;
  const esTutor = perfil.rol === "tutor";
  const hoy = mostrarFecha(new Date());

  const [banco, setBanco] = useState<TareaBanco[]>([]);
  const [tarea, setTarea] = useState<TareaElegida | null>(null);
  const [cambiandoTarea, setCambiandoTarea] = useState(false);
  const [busqueda, setBusqueda] = useState("");

  const [aulaId, setAulaId] = useState<number | null>(aulas[0]?.id ?? null);
  const [elegidos, setElegidos] = useState<string[]>(
    alumnosIniciales ?? (!esTutor && alumnos.length === 1 ? [alumnos[0].id] : [])
  );

  const [empieza, setEmpieza] = useState("");
  const [termina, setTermina] = useState("");
  const [repite, setRepite] = useState(false);
  const [dia, setDia] = useState(hoy);
  const [dias, setDias] = useState<number[]>([]);
  const [desde, setDesde] = useState(hoy);
  const [hasta, setHasta] = useState("");
  const [sinFin, setSinFin] = useState(true);

  const [cargando, setCargando] = useState(true);
  const [errorCarga, setErrorCarga] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [fallo, setFallo] = useState<{ texto: string; campos: CampoFormulario[] } | null>(null);
  const scroll = useRef<ScrollViewInstance>(null);

  // Carga el banco y, si se edita, la asignación; si viene una tarea elegida, sus datos
  useEffect(() => {
    let activo = true;
    (async () => {
      try {
        const asignacion = editando ? await cargarAsignacion(asignacionId) : null;
        const idTarea = asignacion?.tareaId ?? tareaInicial;
        const [lista, datos] = await Promise.all([
          editando ? Promise.resolve([]) : cargarBanco(perfil.id),
          idTarea !== undefined ? cargarTarea(idTarea) : Promise.resolve(null),
        ]);
        if (!activo) return;
        setBanco(lista);
        if (idTarea !== undefined && datos) setTarea({ id: idTarea, nombre: datos.nombre, imagen_url: datos.imagenUrl });
        if (asignacion) {
          const h = asignacion.horario;
          setElegidos([asignacion.alumnoId]);
          setEmpieza(h.horaInicio);
          setTermina(h.horaFin);
          if (h.diasSemana) {
            setRepite(true);
            setDias(h.diasSemana);
            setDesde(mostrarFecha(desdeISO(h.fechaInicio)));
            setSinFin(h.fechaFin === null);
            setHasta(h.fechaFin ? mostrarFecha(desdeISO(h.fechaFin)) : "");
          } else {
            setDia(mostrarFecha(desdeISO(h.fechaInicio)));
          }
        }
      } catch {
        if (activo) setErrorCarga(true);
      } finally {
        if (activo) setCargando(false);
      }
    })();
    return () => {
      activo = false;
    };
  }, [editando, asignacionId, tareaInicial, perfil.id]);

  function limpiarFallo() {
    setFallo(null);
  }

  function mostrarFallo(texto: string, campos: CampoFormulario[]) {
    setGuardando(false);
    setFallo({ texto, campos });
    scroll.current?.scrollTo({ y: 0, animated: true });
    AccessibilityInfo.announceForAccessibility(texto);
  }

  function alternar(id: string) {
    setElegidos((e) => (e.includes(id) ? e.filter((x) => x !== id) : [...e, id]));
    limpiarFallo();
  }

  // Alumnos que se enseñan: los del aula elegida (tutor) o todos (familia)
  const delAula = esTutor && aulaId !== null ? alumnos.filter((a) => a.aula_id === aulaId) : alumnos;
  const todaLaClase = delAula.length > 0 && delAula.every((a) => elegidos.includes(a.id));

  function alternarClase() {
    const ids = delAula.map((a) => a.id);
    setElegidos((e) => (todaLaClase ? e.filter((x) => !ids.includes(x)) : [...new Set([...e, ...ids])]));
    limpiarFallo();
  }

  // Lee el formulario y devuelve el horario, o muestra qué está mal
  function leerHorario(): Horario | null {
    const inicio = leerHora(empieza);
    if (!inicio) return mostrarFallo("Escribe la hora de empezar así: 10:00.", ["empieza"]), null;
    const fin = leerHora(termina);
    if (!fin) return mostrarFallo("Escribe la hora de terminar así: 10:30.", ["termina"]), null;
    if (fin <= inicio) return mostrarFallo("La tarea tiene que terminar después de empezar.", ["empieza", "termina"]), null;
    if (!repite) {
      const f = leerFecha(dia);
      if (!f) return mostrarFallo("Escribe el día así: 30/11/2026.", ["dia"]), null;
      return { horaInicio: inicio, horaFin: fin, fechaInicio: fechaISO(f), fechaFin: null, diasSemana: null };
    }
    if (dias.length === 0) return mostrarFallo("Elige qué días de la semana se repite.", ["dias"]), null;
    const d = leerFecha(desde);
    if (!d) return mostrarFallo("Escribe desde qué día así: 30/11/2026.", ["desde"]), null;
    let h: Date | null = null;
    if (!sinFin) {
      h = leerFecha(hasta);
      if (!h) return mostrarFallo("Escribe hasta qué día así: 30/06/2027, o marca «Sin fecha de fin».", ["hasta"]), null;
      if (h < d) return mostrarFallo("El último día tiene que ser después del primero.", ["desde", "hasta"]), null;
    }
    return {
      horaInicio: inicio,
      horaFin: fin,
      fechaInicio: fechaISO(d),
      fechaFin: h ? fechaISO(h) : null,
      diasSemana: [...dias].sort(),
    };
  }

  async function guardar() {
    if (guardando) return;
    if (!tarea) return mostrarFallo("Elige qué tarea quieres asignar.", ["tarea"]);
    if (elegidos.length === 0) return mostrarFallo("Elige al menos un estudiante.", ["alumnos"]);
    const horario = leerHorario();
    if (!horario) return;
    if (!esTutor && chocaConHorarioEscolar(horario)) {
      return mostrarFallo(`A esa hora está en el colegio (${HORARIO_ESCOLAR.texto}). Elige otra hora.`, ["empieza", "termina"]);
    }

    setGuardando(true);
    setFallo(null);
    try {
      // No puede coincidir con otra tarea que ya tenga alguno de los alumnos
      const choques = await buscarChoques(elegidos, horario, asignacionId);
      if (choques.length) {
        const nombreDe = (id: string) => alumnos.find((a) => a.id === id)?.nombre ?? "El estudiante";
        const lineas = choques
          .slice(0, 3)
          .map((c) => `${nombreDe(c.alumnoId)} ya tiene «${c.nombre}» el ${mostrarFecha(desdeISO(c.fecha))} de ${c.horaInicio} a ${c.horaFin}`);
        const mas = choques.length > 3 ? ` (y ${choques.length - 3} más)` : "";
        return mostrarFallo(`${lineas.join(". ")}${mas}. Cambia la hora o quita ${choques.length > 1 ? "a esos estudiantes" : "a ese estudiante"}.`, [
          "empieza",
          "termina",
        ]);
      }

      if (editando) {
        await editarAsignacion(asignacionId, horario);
        asignada(`Se ha cambiado el horario de «${tarea.nombre}».`);
      } else {
        await asignarTarea(tarea.id, elegidos, horario, perfil.id);
        const quien =
          elegidos.length === 1 ? (alumnos.find((a) => a.id === elegidos[0])?.nombre ?? "1 estudiante") : `${elegidos.length} estudiantes`;
        asignada(`Se ha asignado «${tarea.nombre}» a ${quien}.`);
      }
    } catch {
      mostrarFallo("No se ha podido guardar. Revisa la conexión y vuelve a intentarlo.", []);
    }
  }

  const conError = (c: CampoFormulario) => !!fallo?.campos.includes(c);
  const texto = normalizar(busqueda.trim());
  const tareasVisibles = banco.filter((t) => !texto || normalizar(t.nombre).includes(texto));
  const mostrarBanco = !editando && (!tarea || cambiandoTarea);

  // Resumen en una frase, si el horario está bien escrito
  const horarioPrevio = (() => {
    const inicio = leerHora(empieza);
    const fin = leerHora(termina);
    if (!inicio || !fin || fin <= inicio) return null;
    if (!repite) {
      const f = leerFecha(dia);
      return f ? describirHorario({ horaInicio: inicio, horaFin: fin, fechaInicio: fechaISO(f), fechaFin: null, diasSemana: null }) : null;
    }
    const d = leerFecha(desde);
    const h = sinFin ? null : leerFecha(hasta);
    if (!d || dias.length === 0 || (!sinFin && !h)) return null;
    return describirHorario({
      horaInicio: inicio,
      horaFin: fin,
      fechaInicio: fechaISO(d),
      fechaFin: h ? fechaISO(h) : null,
      diasSemana: dias,
    });
  })();

  let cuerpo;
  if (cargando) {
    cuerpo = <ActivityIndicator size="large" color={colores.primario} style={{ marginTop: 48 }} />;
  } else if (errorCarga) {
    cuerpo = <Aviso titulo="No se ha podido cargar." detalle="Vuelve atrás e inténtalo otra vez." />;
  } else if (alumnos.length === 0) {
    cuerpo = (
      <Text style={estilos.ayuda}>
        {esTutor
          ? "Todavía no tienes estudiantes. Pide al administrador que te ponga como tutor de un aula."
          : "Todavía no tienes ningún estudiante vinculado. Pide al administrador del centro que te vincule."}
      </Text>
    );
  } else {
    cuerpo = (
      <View style={{ gap: 32 }}>
        {/* 1. Tarea */}
        <View style={{ gap: 12 }}>
          <TituloPaso numero={1} texto="¿Qué tarea?" />
          {tarea && !mostrarBanco ? (
            <View style={[estilos.tareaElegida, conError("tarea") && { borderColor: colores.error }]}>
              <Miniatura url={tarea.imagen_url} />
              <Text style={[estilos.nombreTarea, { flex: 1 }]}>{tarea.nombre}</Text>
              {!editando && banco.length > 0 ? (
                <BotonSecundario pequeno pictograma="editar" texto="Cambiar" etiqueta="Cambiar de tarea" onPress={() => setCambiandoTarea(true)} />
              ) : null}
            </View>
          ) : banco.length === 0 ? (
            <Text style={estilos.ayuda}>Tu banco está vacío. Crea primero una tarea.</Text>
          ) : (
            <>
              <TextInput
                value={busqueda}
                onChangeText={setBusqueda}
                placeholder="Buscar en mi banco"
                placeholderTextColor={colores.bordeCampo}
                accessibilityLabel="Buscar tarea en mi banco"
                style={[estilos.buscador, sinContornoWeb, conError("tarea") && { borderColor: colores.error }]}
              />
              <View style={estilos.rejilla} accessibilityRole="radiogroup" accessibilityLabel="Tarea">
                {tareasVisibles.map((t) => {
                  const marcada = tarea?.id === t.id;
                  return (
                    <Pressable
                      key={t.id}
                      onPress={() => {
                        setTarea({ id: t.id, nombre: t.nombre, imagen_url: t.imagen_url });
                        setCambiandoTarea(false);
                        limpiarFallo();
                      }}
                      accessibilityRole="radio"
                      accessibilityState={{ checked: marcada }}
                      accessibilityLabel={t.categoria ? `${t.nombre}. ${t.categoria.nombre}` : t.nombre}
                      style={({ pressed }) => [
                        estilos.opcionTarea,
                        ancha && { flexBasis: 260 },
                        marcada && estilos.elegida,
                        pressed && !marcada && { backgroundColor: colores.seleccionado },
                      ]}
                    >
                      <Miniatura url={t.imagen_url} />
                      <View style={{ flex: 1 }}>
                        <Text style={estilos.nombreTarea} numberOfLines={2}>
                          {t.nombre}
                        </Text>
                        {t.categoria ? <Text style={estilos.ayuda}>{t.categoria.nombre}</Text> : null}
                      </View>
                      {marcada ? <MarcaElegido /> : null}
                    </Pressable>
                  );
                })}
              </View>
              {tareasVisibles.length === 0 ? <Text style={estilos.ayuda}>No hay tareas que coincidan.</Text> : null}
            </>
          )}
        </View>

        {/* 2. Alumnos */}
        <View style={{ gap: 12 }}>
          <TituloPaso numero={2} texto={editando ? "Estudiante" : esTutor ? "¿A qué estudiantes?" : "¿Para quién?"} />
          {editando ? (
            <Text style={estilos.nombreTarea}>{alumnos.find((a) => a.id === elegidos[0])?.nombre ?? ""}</Text>
          ) : (
            <>
              {esTutor && aulas.length > 1 ? (
                <View style={estilos.chips} accessibilityRole="radiogroup" accessibilityLabel="Aula">
                  {aulas.map((a) => (
                    <ChipOpcion
                      key={a.id}
                      texto={`${a.nombre} · ${alumnos.filter((x) => x.aula_id === a.id).length}`}
                      detalle={`${alumnos.filter((x) => x.aula_id === a.id).length} estudiantes`}
                      color={a.color}
                      elegido={aulaId === a.id}
                      onPress={() => setAulaId(a.id)}
                    />
                  ))}
                </View>
              ) : null}
              {esTutor && delAula.length > 1 ? (
                <ChipOpcion multiple texto="Toda la clase" detalle={`${delAula.length} estudiantes`} elegido={todaLaClase} onPress={alternarClase} />
              ) : null}
              <View style={estilos.rejilla}>
                {delAula.map((a) => {
                  const marcado = elegidos.includes(a.id);
                  return (
                    <Pressable
                      key={a.id}
                      onPress={() => alternar(a.id)}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: marcado }}
                      accessibilityLabel={`${a.nombre} ${a.apellidos}`}
                      style={({ pressed }) => [
                        estilos.alumno,
                        marcado && estilos.elegida,
                        conError("alumnos") && { borderColor: colores.error },
                        pressed && !marcado && { backgroundColor: colores.seleccionado },
                      ]}
                    >
                      <Avatar tamano={56} color={colores.avatarAlumno} fotoUrl={a.foto_url} />
                      <Text style={estilos.nombreAlumno} numberOfLines={2}>
                        {a.nombre}
                      </Text>
                      {marcado ? <MarcaElegido /> : null}
                    </Pressable>
                  );
                })}
              </View>
              {esTutor && delAula.length === 0 ? <Text style={estilos.ayuda}>Esta aula todavía no tiene estudiantes.</Text> : null}
            </>
          )}
        </View>

        {/* 3. Cuándo */}
        <View style={{ gap: 16 }}>
          <TituloPaso numero={3} texto="¿Cuándo?" />
          <View style={{ flexDirection: "row", gap: 20, maxWidth: 520 }}>
            <Campo
              etiqueta="Empieza"
              obligatorio
              contenedor={{ flex: 1 }}
              conError={conError("empieza")}
              value={empieza}
              onChangeText={(t) => (setEmpieza(t), limpiarFallo())}
              onEndEditing={() => setEmpieza(leerHora(empieza) ?? empieza)}
              placeholder="hh:mm"
              keyboardType="numbers-and-punctuation"
            />
            <Campo
              etiqueta="Termina"
              obligatorio
              contenedor={{ flex: 1 }}
              conError={conError("termina")}
              value={termina}
              onChangeText={(t) => (setTermina(t), limpiarFallo())}
              onEndEditing={() => setTermina(leerHora(termina) ?? termina)}
              placeholder="hh:mm"
              keyboardType="numbers-and-punctuation"
            />
          </View>
          {!esTutor ? <Text style={estilos.ayuda}>Solo fuera del horario escolar ({HORARIO_ESCOLAR.texto}).</Text> : null}

          <View style={estilos.chips} accessibilityRole="radiogroup" accessibilityLabel="¿Se repite?">
            <ChipOpcion texto="Solo un día" elegido={!repite} onPress={() => (setRepite(false), limpiarFallo())} />
            <ChipOpcion texto="Se repite" elegido={repite} onPress={() => (setRepite(true), limpiarFallo())} />
          </View>

          {!repite ? (
            <FechaCampo etiqueta="Día" valor={dia} cambiar={setDia} conError={conError("dia")} limpiar={limpiarFallo} />
          ) : (
            <>
              <Grupo etiqueta="Qué días" conError={conError("dias")}>
                {DIAS.map((d) => {
                  const marcado = dias.includes(d.n);
                  return (
                    <Pressable
                      key={d.n}
                      onPress={() => {
                        setDias(marcado ? dias.filter((x) => x !== d.n) : [...dias, d.n]);
                        limpiarFallo();
                      }}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: marcado }}
                      accessibilityLabel={d.largo}
                      style={[estilos.dia, marcado && estilos.diaElegido, conError("dias") && !marcado && { borderColor: colores.error }]}
                    >
                      <Text style={[estilos.textoDia, marcado && { color: colores.primarioTexto }]}>{d.corto}</Text>
                    </Pressable>
                  );
                })}
              </Grupo>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 20, alignItems: "flex-end" }}>
                <FechaCampo etiqueta="Desde" valor={desde} cambiar={setDesde} conError={conError("desde")} limpiar={limpiarFallo} />
                {!sinFin ? (
                  <FechaCampo etiqueta="Hasta" valor={hasta} cambiar={setHasta} conError={conError("hasta")} limpiar={limpiarFallo} />
                ) : null}
                <ChipOpcion multiple texto="Sin fecha de fin" elegido={sinFin} onPress={() => (setSinFin(!sinFin), limpiarFallo())} />
              </View>
            </>
          )}
        </View>

        {horarioPrevio && tarea && elegidos.length > 0 ? (
          <Nota>
            {`«${tarea.nombre}» para ${
              elegidos.length === 1 ? (alumnos.find((a) => a.id === elegidos[0])?.nombre ?? "1 estudiante") : `${elegidos.length} estudiantes`
            }. ${horarioPrevio}.`}
          </Nota>
        ) : null}
      </View>
    );
  }

  const puedeGuardar = !cargando && !errorCarga && alumnos.length > 0;
  const textoBoton = guardando
    ? "Guardando..."
    : editando
      ? "Guardar cambios"
      : elegidos.length > 1
        ? `Asignar a ${elegidos.length} estudiantes`
        : "Asignar tarea";

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView
        ref={scroll}
        style={{ flex: 1 }}
        contentContainerStyle={[estilos.contenido, { paddingHorizontal: ancha ? 44 : 20 }]}
        keyboardShouldPersistTaps="handled"
      >
        <Volver onPress={volver} />
        <Text style={[estilos.titulo, !ancha && { fontSize: 30 }]} accessibilityRole="header">
          {editando ? "Cambiar horario" : "Asignar tarea"}
        </Text>
        {fallo ? <Aviso titulo={fallo.texto} /> : null}
        {cuerpo}
      </ScrollView>
      <Pie ancha={ancha} izquierda={<Text style={estilos.ayuda}>* Campos obligatorios</Text>}>
        <BotonSecundario pictograma="no" texto="Cancelar" onPress={volver} estilo={!ancha && { flex: 1 }} />
        <BotonPrincipal pictograma="guardar" texto={textoBoton} onPress={guardar} desactivado={!puedeGuardar} ocupado={guardando} estilo={!ancha && { flex: 1 }} />
      </Pie>
    </KeyboardAvoidingView>
  );
}

function FechaCampo({
  etiqueta,
  valor,
  cambiar,
  conError,
  limpiar,
}: {
  etiqueta: string;
  valor: string;
  cambiar: (v: string) => void;
  conError: boolean;
  limpiar: () => void;
}) {
  return (
    <Campo
      etiqueta={etiqueta}
      obligatorio
      contenedor={{ width: 220 }}
      conError={conError}
      value={valor}
      onChangeText={(t) => {
        cambiar(t);
        limpiar();
      }}
      onEndEditing={() => {
        const f = leerFecha(valor);
        if (f) cambiar(mostrarFecha(f));
      }}
      placeholder="dd/mm/aaaa"
      keyboardType="numbers-and-punctuation"
    />
  );
}

function Grupo({ etiqueta, conError, children }: { etiqueta: string; conError: boolean; children: ReactNode }) {
  return (
    <View style={{ gap: 8 }} accessibilityLabel={etiqueta}>
      <Text style={[estilos.etiqueta, conError && { color: colores.error }]}>{etiqueta} *</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>{children}</View>
    </View>
  );
}

function Miniatura({ url }: { url: string | null }) {
  return (
    <View style={estilos.miniatura}>
      {url ? <Image source={{ uri: url }} style={{ width: 52, height: 52 }} resizeMode="contain" /> : null}
    </View>
  );
}

const estilos = StyleSheet.create({
  contenido: { gap: 20, paddingTop: 32, paddingBottom: 32 },
  titulo: { fontSize: 38, fontWeight: "800", color: colores.texto, marginBottom: 4 },
  etiqueta: { fontSize: 18, fontWeight: "700", color: colores.texto },
  ayuda: { fontSize: 16, lineHeight: 23, color: colores.textoSuave },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  buscador: {
    minHeight: 56,
    paddingHorizontal: 18,
    fontSize: 18,
    color: colores.texto,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: colores.bordeCampo,
    backgroundColor: colores.tarjeta,
  },
  rejilla: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  tareaElegida: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    padding: 12,
    borderRadius: 18,
    borderWidth: 3,
    borderColor: colores.primario,
    backgroundColor: colores.seleccionado,
  },
  opcionTarea: {
    flexGrow: 1,
    flexBasis: "100%",
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 12,
    borderRadius: 18,
    borderWidth: 2,
    borderColor: colores.borde,
    backgroundColor: colores.tarjeta,
  },
  elegida: { borderWidth: 3, borderColor: colores.primario, backgroundColor: colores.seleccionado },
  nombreTarea: { fontSize: 19, fontWeight: "800", color: colores.texto },
  miniatura: {
    width: 56,
    height: 56,
    borderRadius: 14,
    backgroundColor: colores.fondo,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  alumno: {
    width: 128,
    alignItems: "center",
    gap: 8,
    paddingVertical: 14,
    paddingHorizontal: 8,
    borderRadius: 18,
    borderWidth: 2,
    borderColor: colores.borde,
    backgroundColor: colores.tarjeta,
  },
  nombreAlumno: { fontSize: 17, fontWeight: "700", color: colores.texto, textAlign: "center" },
  dia: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: colores.borde,
    backgroundColor: colores.tarjeta,
  },
  diaElegido: { borderColor: colores.primario, backgroundColor: colores.primario },
  textoDia: { fontSize: 19, fontWeight: "800", color: colores.texto },
});
