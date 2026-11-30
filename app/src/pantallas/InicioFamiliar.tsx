// Inicio del familiar: sus alumnos y las tareas en casa de hoy de cada uno.
// El menú lo pone PanelFamiliar; esta pantalla es solo la parte de la derecha.
import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import Avatar from "../componentes/Avatar";
import Aviso from "../componentes/Aviso";
import BotonIcono from "../componentes/BotonIcono";
import Confirmacion from "../componentes/Confirmacion";
import Pictograma from "../componentes/Pictograma";
import { Alumno, Perfil } from "../supabase";
import { TareaDelDia, borrarTarea, tareasDeHoy } from "../tareas";
import { colores } from "../tema";

// Botón cuya pantalla todavía no existe (agenda del alumno)
const pendiente = () => {};

type Mensaje = { texto: string; tipo: "ok" | "error" };

export default function InicioFamiliar({
  perfil,
  alumnos,
  errorAlumnos,
  reintentar,
  aviso,
  ancha,
  crear,
  editar,
}: {
  perfil: Perfil;
  alumnos: Alumno[] | null;
  errorAlumnos: boolean;
  reintentar: () => void;
  aviso: string | null;
  ancha: boolean;
  crear: () => void;
  editar: (tarea: TareaDelDia) => void;
}) {
  const [tareas, setTareas] = useState<TareaDelDia[] | null>(null);
  const [errorTareas, setErrorTareas] = useState(false);
  const [mensaje, setMensaje] = useState<Mensaje | null>(null); // resultado de eliminar una tarea

  // Ventana de "¿Eliminar...?". La tarea se guarda aparte de "preguntando" para que el texto
  // no cambie mientras la ventana se desvanece al cerrarse.
  const [aEliminar, setAEliminar] = useState<TareaDelDia | null>(null);
  const [preguntando, setPreguntando] = useState(false);
  const [eliminando, setEliminando] = useState(false);

  useEffect(() => {
    if (!alumnos) return;
    let activo = true;
    setTareas(null);
    setErrorTareas(false);
    tareasDeHoy(
      alumnos.map((a) => a.id),
      "personal"
    )
      .then((t) => activo && setTareas(t))
      .catch(() => {
        if (!activo) return;
        setErrorTareas(true);
        setTareas([]);
      });
    return () => {
      activo = false;
    };
  }, [alumnos]);

  function pedirEliminar(tarea: TareaDelDia) {
    setAEliminar(tarea);
    setPreguntando(true);
  }

  async function eliminar() {
    if (!aEliminar || eliminando) return;
    const tarea = aEliminar;
    setEliminando(true);
    try {
      await borrarTarea(tarea.tareaId);
      setTareas((actuales) => (actuales ?? []).filter((t) => t.tareaId !== tarea.tareaId));
      setMensaje({ texto: `Se ha eliminado la tarea «${tarea.nombre}».`, tipo: "ok" });
    } catch {
      setMensaje({ texto: `No se ha podido eliminar «${tarea.nombre}». Vuelve a intentarlo.`, tipo: "error" });
    } finally {
      setEliminando(false);
      setPreguntando(false);
    }
  }

  let contenido;
  if (alumnos === null || tareas === null) {
    contenido = <ActivityIndicator size="large" color={colores.primario} style={{ marginTop: 48 }} />;
  } else if (errorAlumnos || errorTareas) {
    contenido = (
      <View style={estilos.mensaje}>
        <Text style={[estilos.textoMensaje, { color: colores.error, fontWeight: "700" }]}>
          No se han podido cargar las tareas.
        </Text>
        <Pressable onPress={reintentar} accessibilityRole="button" style={estilos.botonSecundario}>
          <Text style={estilos.textoBotonSecundario}>Reintentar</Text>
        </Pressable>
      </View>
    );
  } else if (alumnos.length === 0) {
    contenido = (
      <Text style={estilos.textoMensaje}>
        Todavía no tienes ningún alumno vinculado. Pide al administrador del centro que te vincule.
      </Text>
    );
  } else {
    contenido = alumnos.map((alumno) => (
      <BloqueAlumno
        key={alumno.id}
        alumno={alumno}
        tareas={tareas.filter((t) => t.alumnoId === alumno.id)}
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
          <Pressable
            onPress={crear}
            accessibilityRole="button"
            accessibilityLabel="Crear tarea"
            style={({ pressed }) => [estilos.botonCrear, pressed && { opacity: 0.8 }]}
          >
            <Pictograma tamano={24} />
            <Text style={estilos.textoBotonCrear}>Crear tarea</Text>
          </Pressable>
        </View>
        {avisoMostrado ? <Aviso tipo={avisoMostrado.tipo} titulo={avisoMostrado.texto} /> : null}
        {contenido}
      </ScrollView>

      <Confirmacion
        visible={preguntando}
        peligro
        titulo={`¿Eliminar «${aEliminar?.nombre ?? ""}»?`}
        texto={`La tarea desaparecerá de la agenda de ${alumnoDeLaTarea?.nombre ?? "tu alumno"}.`}
        textoConfirmar="Sí, eliminar"
        textoOcupado="Eliminando..."
        ocupado={eliminando}
        confirmar={eliminar}
        cancelar={() => setPreguntando(false)}
      />
    </>
  );
}

function BloqueAlumno({
  alumno,
  tareas,
  miId,
  ancha,
  editar,
  pedirEliminar,
}: {
  alumno: Alumno;
  tareas: TareaDelDia[];
  miId: string;
  ancha: boolean;
  editar: (tarea: TareaDelDia) => void;
  pedirEliminar: (tarea: TareaDelDia) => void;
}) {
  return (
    <View style={{ gap: 12 }}>
      <View style={estilos.tarjetaAlumno}>
        <Avatar tamano={56} color={colores.avatarAlumno} fotoUrl={alumno.foto_url} />
        <Text style={estilos.nombreAlumno} numberOfLines={2}>
          {alumno.nombre} {alumno.apellidos}
        </Text>
        {/* En el móvil el botón baja a su propia línea para que el nombre no se corte */}
        <Pressable
          onPress={pendiente}
          accessibilityRole="button"
          accessibilityLabel={`Ver agenda de ${alumno.nombre}`}
          style={({ pressed }) => [
            estilos.botonSecundario,
            !ancha && { width: "100%" },
            pressed && { backgroundColor: colores.seleccionado },
          ]}
        >
          <Text style={estilos.textoBotonSecundario}>Ver agenda</Text>
          <Pictograma tamano={18} />
        </Pressable>
      </View>

      <Text style={estilos.seccion} accessibilityRole="header">
        Tareas en casa · hoy
      </Text>
      {tareas.length === 0 ? (
        <Text style={estilos.textoMensaje}>Hoy no hay tareas en casa.</Text>
      ) : (
        tareas.map((t) => (
          // Solo quien creó la tarea puede cambiarla (así lo dice la RLS), así que solo a él le salen los botones
          <FilaTarea
            key={t.asignacionId}
            tarea={t}
            ancha={ancha}
            editable={t.creadorId === miId}
            editar={editar}
            pedirEliminar={pedirEliminar}
          />
        ))
      )}
    </View>
  );
}

function FilaTarea({
  tarea,
  ancha,
  editable,
  editar,
  pedirEliminar,
}: {
  tarea: TareaDelDia;
  ancha: boolean;
  editable: boolean;
  editar: (tarea: TareaDelDia) => void;
  pedirEliminar: (tarea: TareaDelDia) => void;
}) {
  return (
    <View style={estilos.fila}>
      {/* En el móvil la hora va encima del nombre para que quepan los botones */}
      <View style={[{ flex: 1 }, ancha && { flexDirection: "row", alignItems: "center" }]}>
        <Text
          style={[estilos.hora, ancha && { width: 140 }]}
          accessibilityLabel={`De ${tarea.horaInicio} a ${tarea.horaFin}`}
        >
          {tarea.horaInicio} – {tarea.horaFin}
        </Text>
        <Text style={[estilos.nombreTarea, ancha && { flex: 1 }]}>{tarea.nombre}</Text>
      </View>
      {editable ? (
        <>
          <BotonIcono etiqueta={`Editar ${tarea.nombre}`} onPress={() => editar(tarea)} />
          <BotonIcono etiqueta={`Eliminar ${tarea.nombre}`} onPress={() => pedirEliminar(tarea)} />
        </>
      ) : null}
    </View>
  );
}

const estilos = StyleSheet.create({
  principal: { gap: 24, paddingTop: 40 },
  encabezado: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 16 },
  titulo: { fontSize: 38, fontWeight: "800", color: colores.texto },
  botonCrear: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    minHeight: 54,
    paddingHorizontal: 24,
    borderRadius: 14,
    backgroundColor: colores.primario,
  },
  textoBotonCrear: { fontSize: 18, fontWeight: "800", color: colores.primarioTexto },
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
  seccion: { fontSize: 20, fontWeight: "800", color: colores.texto, marginTop: 12 },
  fila: {
    flexDirection: "row",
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
