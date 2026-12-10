// Perfil de un alumno visto por su tutor: quién es y su agenda de hoy.
// Desde aquí el tutor puede:
//  - marcar una tarea como empezada o terminada (HU38 y HU39),
//  - quitarla de la agenda (HU32), con una pregunta antes, o cambiar su horario,
//  - asignarle una tarea nueva.
// Solo quien puso la tarea en la agenda puede cambiarla o quitarla (lo dice la RLS), así que a
// las tareas puestas por la familia solo se les puede cambiar el estado.
import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from "react-native";
import { Estado, cargarDia, estadoVisible, horaActual } from "../agenda";
import EstadoTarea, { ESTADO_VISIBLE } from "../componentes/EstadoTarea";
import Avatar from "../componentes/Avatar";
import Aviso from "../componentes/Aviso";
import { BotonPrincipal, BotonSecundario, Volver } from "../componentes/Botones";
import Confirmacion from "../componentes/Confirmacion";
import { Perfil } from "../supabase";
import { MiAlumno, MiAula, TareaDelDia, apuntarComoAdulto, quitarAsignacion, tareasDelDia } from "../tareas";
import { colores } from "../tema";

type Mensaje = { texto: string; tipo: "ok" | "error" };

export default function PerfilAlumno({
  perfil,
  alumno,
  aula,
  ancha,
  volver,
  asignar,
  cambiarHorario,
  preferencias,
}: {
  perfil: Perfil;
  alumno: MiAlumno;
  aula: MiAula | undefined;
  ancha: boolean;
  volver: () => void;
  asignar: (alumnos: string[]) => void;
  cambiarHorario: (asignacionId: number) => void;
  preferencias?: () => void; // solo el tutor: cambiar cómo ve el alumno su agenda (HU36)
}) {
  const [tareas, setTareas] = useState<TareaDelDia[] | null>(null);
  const [estados, setEstados] = useState<Record<number, Estado>>({});
  const [error, setError] = useState(false);
  const [mensaje, setMensaje] = useState<Mensaje | null>(null);
  const [aQuitar, setAQuitar] = useState<TareaDelDia | null>(null);
  const [quitando, setQuitando] = useState(false);
  const [guardando, setGuardando] = useState<number | null>(null);

  const cargar = useCallback(async () => {
    setError(false);
    try {
      const hoy = new Date();
      const [lista, dia] = await Promise.all([tareasDelDia([alumno.id], hoy), cargarDia(alumno.id, hoy, "pictogramas")]);
      const porId: Record<number, Estado> = {};
      for (const t of dia) porId[t.asignacionId] = t.estado;
      setEstados(porId);
      setTareas(lista);
    } catch {
      setError(true);
      setTareas([]);
    }
  }, [alumno.id]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  async function marcar(t: TareaDelDia, estado: "en_curso" | "hecha") {
    if (guardando !== null) return;
    setGuardando(t.asignacionId);
    try {
      await apuntarComoAdulto(t.asignacionId, estado, perfil.id);
      setEstados((e) => ({ ...e, [t.asignacionId]: estado }));
      setMensaje({
        texto: estado === "hecha" ? `Se ha marcado «${t.nombre}» como terminada.` : `Se ha marcado «${t.nombre}» como empezada.`,
        tipo: "ok",
      });
    } catch {
      setMensaje({ texto: `No se ha podido guardar el cambio en «${t.nombre}». Vuelve a intentarlo.`, tipo: "error" });
    } finally {
      setGuardando(null);
    }
  }

  async function quitar() {
    if (!aQuitar || quitando) return;
    const t = aQuitar;
    setQuitando(true);
    try {
      await quitarAsignacion(t.asignacionId);
      setTareas((actuales) => (actuales ?? []).filter((x) => x.asignacionId !== t.asignacionId));
      setMensaje({ texto: `Se ha quitado «${t.nombre}» de la agenda de ${alumno.nombre}.`, tipo: "ok" });
    } catch (e) {
      const detalle = e instanceof Error && e.message.startsWith("Ya la ha hecho") ? ` ${e.message}.` : " Vuelve a intentarlo.";
      setMensaje({ texto: `No se ha podido quitar «${t.nombre}».${detalle}`, tipo: "error" });
    } finally {
      setQuitando(false);
      setAQuitar(null);
    }
  }

  const fecha = new Date().toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "long" });

  let contenido;
  if (tareas === null) {
    contenido = <ActivityIndicator size="large" color={colores.primario} style={{ marginTop: 32 }} />;
  } else if (error) {
    contenido = (
      <View style={{ gap: 16, alignItems: "flex-start" }}>
        <Text style={[estilos.vacio, { color: colores.error, fontWeight: "700" }]}>No se ha podido cargar la agenda de {alumno.nombre}.</Text>
        <BotonSecundario
          pequeno
          pictograma="reintentar"
          texto="Reintentar"
          onPress={() => {
            setTareas(null);
            cargar();
          }}
        />
      </View>
    );
  } else if (tareas.length === 0) {
    contenido = <Text style={estilos.vacio}>Hoy {alumno.nombre} no tiene tareas.</Text>;
  } else {
    contenido = tareas.map((t) => {
      const estado = estados[t.asignacionId] ?? "pendiente";
      const visible = estadoVisible(estado, t.horaFin, horaActual(), "hoy"); // si ya pasó su hora y no está hecha: Retrasada
      const e = ESTADO_VISIBLE[visible];
      const mia = t.asignadorId === perfil.id;
      const ocupada = guardando === t.asignacionId;
      return (
        <View key={t.asignacionId} style={[estilos.fila, visible === "retrasada" && { backgroundColor: colores.retraso, borderColor: colores.retrasoBorde }]} accessibilityLabel={`${t.nombre}, de ${t.horaInicio} a ${t.horaFin}. ${e.texto}.`}>
          <View style={[{ flex: 1, gap: 4 }, ancha && { flexBasis: 280 }]}>
            <Text style={estilos.hora}>
              {t.horaInicio} – {t.horaFin}
            </Text>
            <Text style={estilos.nombreTarea}>{t.nombre}</Text>
            <EstadoTarea estado={visible} />
          </View>
          <View style={estilos.acciones}>
            {estado === "pendiente" ? (
              <BotonSecundario
                pequeno
                pictograma="empezar"
                texto="Empezada"
                etiqueta={`Marcar ${t.nombre} como empezada`}
                desactivado={ocupada}
                onPress={() => marcar(t, "en_curso")}
              />
            ) : null}
            {estado !== "hecha" ? (
              <BotonPrincipal
                pequeno
                pictograma="terminar"
                texto="Terminada"
                etiqueta={`Marcar ${t.nombre} como terminada`}
                ocupado={ocupada}
                onPress={() => marcar(t, "hecha")}
              />
            ) : (
              <BotonSecundario
                pequeno
                pictograma="no"
                texto="No está hecha"
                etiqueta={`Marcar ${t.nombre} como no terminada`}
                desactivado={ocupada}
                onPress={() => marcar(t, "en_curso")}
              />
            )}
            {mia ? (
              <>
                <BotonSecundario pequeno pictograma="calendario" texto="Horario" etiqueta={`Cambiar el horario de ${t.nombre}`} onPress={() => cambiarHorario(t.asignacionId)} />
                <BotonSecundario
                  pequeno
                  peligro
                  pictograma="papelera"
                  texto="Quitar"
                  etiqueta={`Quitar ${t.nombre} de la agenda`}
                  onPress={() => setAQuitar(t)}
                />
              </>
            ) : null}
          </View>
        </View>
      );
    });
  }

  return (
    <>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={[estilos.principal, { padding: ancha ? 44 : 20 }]}>
        <Volver onPress={volver} texto="Mis estudiantes" />
        <View style={estilos.tarjeta}>
          <Avatar tamano={72} color={colores.avatarAlumno} fotoUrl={alumno.foto_url} />
          <View style={{ flex: 1, flexBasis: 200 }}>
            <Text style={estilos.titulo} accessibilityRole="header">
              {alumno.nombre} {alumno.apellidos}
            </Text>
            <Text style={estilos.detalle}>{aula ? aula.nombre : "Sin aula"}</Text>
          </View>
          {preferencias ? <BotonSecundario pictograma="ver" texto="Preferencias de visualización" onPress={preferencias} /> : null}
          <BotonPrincipal pictograma="calendario" texto={`Asignar tarea a ${alumno.nombre}`} onPress={() => asignar([alumno.id])} />
        </View>

        <Text style={estilos.seccion} accessibilityRole="header">
          Agenda de hoy · {fecha}
        </Text>
        {mensaje ? <Aviso tipo={mensaje.tipo} titulo={mensaje.texto} /> : null}
        {contenido}
      </ScrollView>

      <Confirmacion
        visible={aQuitar !== null}
        peligro
        titulo={`¿Quitar «${aQuitar?.nombre ?? ""}» de la agenda?`}
        texto={`Desaparecerá de la agenda de ${alumno.nombre}. La tarea seguirá en tu banco.`}
        textoConfirmar="Sí, quitar"
        textoOcupado="Quitando..."
        ocupado={quitando}
        confirmar={quitar}
        cancelar={() => setAQuitar(null)}
      />
    </>
  );
}

const estilos = StyleSheet.create({
  principal: { gap: 20, paddingTop: 32 },
  tarjeta: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 16,
    padding: 18,
    borderRadius: 20,
    borderWidth: 2,
    borderColor: colores.borde,
    backgroundColor: colores.tarjeta,
  },
  titulo: { fontSize: 28, fontWeight: "800", color: colores.texto },
  detalle: { fontSize: 18, color: colores.textoSuave, marginTop: 2 },
  seccion: { fontSize: 22, fontWeight: "800", color: colores.texto, marginTop: 8 },
  fila: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 14,
    padding: 16,
    borderRadius: 18,
    borderWidth: 2,
    borderColor: colores.borde,
    backgroundColor: colores.tarjeta,
  },
  hora: { fontSize: 16, fontWeight: "600", color: colores.textoSuave },
  nombreTarea: { fontSize: 20, fontWeight: "700", color: colores.texto },
  estado: { fontSize: 17, fontWeight: "800" },
  acciones: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  vacio: { fontSize: 18, lineHeight: 26, color: colores.textoSuave },
});
