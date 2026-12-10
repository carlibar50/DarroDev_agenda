// Inicio del familiar (HU10): sus alumnos y el historial de tareas hechas y pendientes, por días o
// por semanas. Salen TODAS las tareas del alumno (las de casa y las del cole, acuerdo 13 del acta
// del 3 de diciembre), cada una con su estado: Pendiente, Empezada, Hecha o Retrasada.
// Las tareas que ha puesto él se pueden cambiar de horario o quitar de la agenda; la tarea en sí
// (nombre, pasos...) se cambia desde su banco de tareas.
import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { TareaConEstado, agendaDeAlumnos, estadoVisible, horaActual } from "../agenda";
import Avatar from "../componentes/Avatar";
import Aviso from "../componentes/Aviso";
import { BotonPrincipal, BotonSecundario } from "../componentes/Botones";
import Confirmacion from "../componentes/Confirmacion";
import EstadoTarea from "../componentes/EstadoTarea";
import { ChipOpcion } from "../componentes/Seleccion";
import { fechaISO, lunesDe, sumarDias } from "../fechas";
import { Alumno, Perfil } from "../supabase";
import { TareaDelDia, quitarAsignacion } from "../tareas";
import { colores } from "../tema";

type Mensaje = { texto: string; tipo: "ok" | "error" };
type Modo = "dia" | "semana";
type Dia = { fecha: Date; tareas: TareaConEstado[] };

const DIAS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const textoDia = (d: Date) => `${DIAS[d.getDay()]} ${d.getDate()} de ${MESES[d.getMonth()]}`;
const mayuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

export default function InicioFamiliar({
  perfil,
  alumnos,
  errorAlumnos,
  reintentar,
  aviso,
  ancha,
  crear,
  asignar,
  editar,
}: {
  perfil: Perfil;
  alumnos: Alumno[] | null;
  errorAlumnos: boolean;
  reintentar: () => void;
  aviso: string | null;
  ancha: boolean;
  crear: () => void;
  asignar: () => void;
  editar: (tarea: TareaDelDia) => void;
}) {
  const [modo, setModo] = useState<Modo>("dia");
  const [dia, setDia] = useState(() => new Date()); // el día que se mira (en "Semana", cualquiera de esa semana)
  const [dias, setDias] = useState<Dia[] | null>(null);
  const [errorTareas, setErrorTareas] = useState(false);
  const [mensaje, setMensaje] = useState<Mensaje | null>(null); // resultado de eliminar una tarea
  const [recarga, setRecarga] = useState(0);

  // Ventana de "¿Eliminar...?". La tarea se guarda aparte de "preguntando" para que el texto
  // no cambie mientras la ventana se desvanece al cerrarse.
  const [aEliminar, setAEliminar] = useState<TareaDelDia | null>(null);
  const [preguntando, setPreguntando] = useState(false);
  const [eliminando, setEliminando] = useState(false);

  const clave = fechaISO(dia);
  useEffect(() => {
    if (!alumnos) return;
    let activo = true;
    setDias(null);
    setErrorTareas(false);
    const fechas = modo === "dia" ? [dia] : Array.from({ length: 7 }, (_, i) => sumarDias(lunesDe(dia), i));
    const ids = alumnos.map((a) => a.id);
    Promise.all(fechas.map((fecha) => agendaDeAlumnos(ids, fecha).then((tareas) => ({ fecha, tareas }))))
      .then((d) => activo && setDias(d))
      .catch(() => {
        if (!activo) return;
        setErrorTareas(true);
        setDias([]);
      });
    return () => {
      activo = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [alumnos, modo, clave, recarga]);

  function mover(n: number) {
    setDia((d) => sumarDias(d, modo === "dia" ? n : 7 * n));
    setMensaje(null);
  }

  function pedirEliminar(tarea: TareaDelDia) {
    setAEliminar(tarea);
    setPreguntando(true);
  }

  async function eliminar() {
    if (!aEliminar || eliminando) return;
    const tarea = aEliminar;
    setEliminando(true);
    try {
      await quitarAsignacion(tarea.asignacionId);
      setMensaje({ texto: `Se ha quitado «${tarea.nombre}» de la agenda.`, tipo: "ok" });
      setRecarga((r) => r + 1);
    } catch (e) {
      const detalle = e instanceof Error && e.message.startsWith("Ya la ha hecho") ? ` ${e.message}.` : " Vuelve a intentarlo.";
      setMensaje({ texto: `No se ha podido quitar «${tarea.nombre}».${detalle}`, tipo: "error" });
    } finally {
      setEliminando(false);
      setPreguntando(false);
    }
  }

  const hoy = fechaISO(new Date());
  const lunes = lunesDe(dia);
  const titulo =
    modo === "dia"
      ? clave === hoy
        ? `Hoy · ${textoDia(dia)}`
        : mayuscula(textoDia(dia))
      : `Semana del ${lunes.getDate()} de ${MESES[lunes.getMonth()]} al ${sumarDias(lunes, 6).getDate()} de ${MESES[sumarDias(lunes, 6).getMonth()]}`;

  let contenido;
  if (alumnos === null || dias === null) {
    contenido = <ActivityIndicator size="large" color={colores.primario} style={{ marginTop: 48 }} />;
  } else if (errorAlumnos || errorTareas) {
    contenido = (
      <View style={estilos.mensaje}>
        <Text style={[estilos.textoMensaje, { color: colores.error, fontWeight: "700" }]}>No se han podido cargar las tareas.</Text>
        <Pressable
          onPress={() => {
            reintentar();
            setRecarga((r) => r + 1);
          }}
          accessibilityRole="button"
          style={estilos.botonSecundario}
        >
          <Text style={estilos.textoBotonSecundario}>Reintentar</Text>
        </Pressable>
      </View>
    );
  } else if (alumnos.length === 0) {
    contenido = <Text style={estilos.textoMensaje}>Todavía no tienes ningún alumno vinculado. Pide al administrador del centro que te vincule.</Text>;
  } else {
    contenido = alumnos.map((alumno) => (
      <BloqueAlumno
        key={alumno.id}
        alumno={alumno}
        dias={dias.map((d) => ({ fecha: d.fecha, tareas: d.tareas.filter((t) => t.alumnoId === alumno.id) }))}
        modo={modo}
        miId={perfil.id}
        ancha={ancha}
        editar={editar}
        pedirEliminar={pedirEliminar}
      />
    ));
  }

  // El mensaje de eliminar sustituye al de "Se ha creado..." que llega al volver del formulario
  const avisoMostrado: Mensaje | null = mensaje ?? (aviso ? { texto: aviso, tipo: "ok" } : null);
  const alumnoDeLaTarea = alumnos?.find((a) => a.id === aEliminar?.alumnoId);

  return (
    <>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={[estilos.principal, { padding: ancha ? 44 : 20 }]}>
        <View style={estilos.encabezado}>
          <Text style={[estilos.titulo, !ancha && { fontSize: 30 }]} accessibilityRole="header">
            Hola, {perfil.nombre}
          </Text>
          <View style={estilos.botones}>
            <BotonSecundario pictograma="crearTarea" texto="Crear tarea" onPress={crear} estilo={!ancha && { flex: 1 }} />
            <BotonPrincipal pictograma="calendario" texto="Asignar tarea" onPress={asignar} estilo={!ancha && { flex: 1 }} />
          </View>
        </View>
        {avisoMostrado ? <Aviso tipo={avisoMostrado.tipo} titulo={avisoMostrado.texto} /> : null}

        <View style={estilos.controles}>
          <View style={estilos.chips} accessibilityRole="radiogroup" accessibilityLabel="Ver por">
            <ChipOpcion texto="Día" elegido={modo === "dia"} onPress={() => setModo("dia")} />
            <ChipOpcion texto="Semana" elegido={modo === "semana"} onPress={() => setModo("semana")} />
          </View>
          <View style={estilos.chips}>
            <BotonSecundario pequeno pictograma={modo === "dia" ? "diaAnterior" : "semanaAnterior"} texto={modo === "dia" ? "← Día anterior" : "← Semana anterior"} onPress={() => mover(-1)} />
            <BotonSecundario pequeno pictograma="calendario" texto="Hoy" onPress={() => setDia(new Date())} desactivado={modo === "dia" ? clave === hoy : false} />
            <BotonSecundario pequeno pictograma={modo === "dia" ? "diaSiguiente" : "semanaSiguiente"} texto={modo === "dia" ? "Día siguiente →" : "Semana siguiente →"} onPress={() => mover(1)} />
          </View>
        </View>
        <Text style={estilos.periodo} accessibilityRole="header" accessibilityLiveRegion="polite">
          {titulo}
        </Text>

        {contenido}
      </ScrollView>

      <Confirmacion
        visible={preguntando}
        peligro
        titulo={`¿Quitar «${aEliminar?.nombre ?? ""}» de la agenda?`}
        texto={`Desaparecerá de la agenda de ${alumnoDeLaTarea?.nombre ?? "tu estudiante"}. La tarea seguirá en tu banco.`}
        textoConfirmar="Sí, quitar"
        textoOcupado="Quitando..."
        ocupado={eliminando}
        confirmar={eliminar}
        cancelar={() => setPreguntando(false)}
      />
    </>
  );
}

function BloqueAlumno({
  alumno,
  dias,
  modo,
  miId,
  ancha,
  editar,
  pedirEliminar,
}: {
  alumno: Alumno;
  dias: Dia[];
  modo: Modo;
  miId: string;
  ancha: boolean;
  editar: (tarea: TareaDelDia) => void;
  pedirEliminar: (tarea: TareaDelDia) => void;
}) {
  const todas = dias.flatMap((d) => d.tareas);
  const hechas = todas.filter((t) => t.estado === "hecha").length;
  const hoy = fechaISO(new Date());
  return (
    <View style={{ gap: 12 }}>
      <View style={estilos.tarjetaAlumno}>
        <Avatar tamano={56} color={colores.avatarAlumno} fotoUrl={alumno.foto_url} />
        <Text style={estilos.nombreAlumno} numberOfLines={2}>
          {alumno.nombre} {alumno.apellidos}
        </Text>
        {todas.length > 0 ? (
          <Text style={estilos.resumen} accessibilityLabel={`${hechas} hechas de ${todas.length}. ${todas.length - hechas} pendientes.`}>
            ✔ {hechas} hechas · ○ {todas.length - hechas} pendientes
          </Text>
        ) : null}
      </View>

      {dias.map((d) => {
        const esHoy = fechaISO(d.fecha) === hoy;
        const pasado = fechaISO(d.fecha) < hoy;
        return (
          <View key={fechaISO(d.fecha)} style={{ gap: 10 }}>
            {modo === "semana" ? (
              <Text style={estilos.seccion} accessibilityRole="header">
                {mayuscula(textoDia(d.fecha))}
                {esHoy ? " · hoy" : ""}
              </Text>
            ) : null}
            {d.tareas.length === 0 ? (
              <Text style={estilos.textoMensaje}>{modo === "dia" ? "Este día no hay tareas." : "Sin tareas."}</Text>
            ) : (
              d.tareas.map((t) => (
                // Solo quien puso la tarea en la agenda puede cambiarla (así lo dice la RLS), así que solo a él le salen los botones
                <FilaTarea
                  key={t.asignacionId}
                  tarea={t}
                  visible={estadoVisible(t.estado, t.horaFin, horaActual(), pasado ? "pasado" : esHoy ? "hoy" : "futuro")}
                  ancha={ancha}
                  editable={t.asignadorId === miId && !pasado}
                  editar={editar}
                  pedirEliminar={pedirEliminar}
                />
              ))
            )}
          </View>
        );
      })}
    </View>
  );
}

function FilaTarea({
  tarea,
  visible,
  ancha,
  editable,
  editar,
  pedirEliminar,
}: {
  tarea: TareaConEstado;
  visible: ReturnType<typeof estadoVisible>;
  ancha: boolean;
  editable: boolean;
  editar: (tarea: TareaDelDia) => void;
  pedirEliminar: (tarea: TareaDelDia) => void;
}) {
  const retrasada = visible === "retrasada";
  return (
    <View style={[estilos.fila, retrasada && { backgroundColor: colores.retraso, borderColor: colores.retrasoBorde }]}>
      {/* En el móvil la hora va encima del nombre para que quepan los botones */}
      <View style={[{ flex: 1, gap: 4 }, ancha && { flexDirection: "row", alignItems: "center" }]}>
        <Text style={[estilos.hora, ancha && { width: 140 }]} accessibilityLabel={`De ${tarea.horaInicio} a ${tarea.horaFin}`}>
          {tarea.horaInicio} – {tarea.horaFin}
        </Text>
        <Text style={[estilos.nombreTarea, ancha && { flex: 1 }]}>{tarea.nombre}</Text>
        <EstadoTarea estado={visible} />
      </View>
      {editable ? (
        <>
          <BotonSecundario pequeno pictograma="calendario" texto="Horario" etiqueta={`Cambiar el horario de ${tarea.nombre}`} onPress={() => editar(tarea)} />
          <BotonSecundario pequeno peligro pictograma="papelera" texto="Quitar" etiqueta={`Quitar ${tarea.nombre} de la agenda`} onPress={() => pedirEliminar(tarea)} />
        </>
      ) : null}
    </View>
  );
}

const estilos = StyleSheet.create({
  principal: { gap: 20, paddingTop: 40 },
  encabezado: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 16 },
  titulo: { fontSize: 38, fontWeight: "800", color: colores.texto },
  botones: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  controles: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 14 },
  chips: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 10 },
  periodo: { fontSize: 24, fontWeight: "800", color: colores.texto },
  tarjetaAlumno: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 16,
    padding: 16,
    borderRadius: 18,
    borderWidth: 2,
    borderColor: colores.borde,
    backgroundColor: colores.tarjeta,
  },
  nombreAlumno: { flex: 1, fontSize: 20, fontWeight: "700", color: colores.texto },
  resumen: { fontSize: 17, fontWeight: "700", color: colores.textoSuave },
  botonSecundario: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    minHeight: 48,
    paddingHorizontal: 18,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: colores.primario,
    backgroundColor: colores.tarjeta,
  },
  textoBotonSecundario: { fontSize: 17, fontWeight: "700", color: colores.primario },
  seccion: { fontSize: 20, fontWeight: "800", color: colores.texto, marginTop: 8 },
  fila: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 14,
    minHeight: 66,
    paddingVertical: 8,
    paddingLeft: 18,
    paddingRight: 12,
    borderRadius: 18,
    borderWidth: 2,
    borderColor: colores.borde,
    backgroundColor: colores.tarjeta,
  },
  hora: { fontSize: 16, fontWeight: "600", color: colores.textoSuave },
  nombreTarea: { fontSize: 19, fontWeight: "700", color: colores.texto },
  mensaje: { gap: 16, alignItems: "flex-start" },
  textoMensaje: { fontSize: 18, color: colores.textoSuave },
});
