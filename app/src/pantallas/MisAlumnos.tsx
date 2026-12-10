// Inicio del tutor: los alumnos de sus aulas con las tareas que tienen hoy.
// Desde aquí se crea una tarea o se asigna (a un alumno concreto o a varios).
import { useEffect, useState } from "react";
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from "react-native";
import Avatar from "../componentes/Avatar";
import Aviso from "../componentes/Aviso";
import { BotonPrincipal, BotonSecundario } from "../componentes/Botones";
import { ChipOpcion } from "../componentes/Seleccion";
import { Perfil } from "../supabase";
import { MiAlumno, MiAula, TareaDelDia, tareasDeHoy } from "../tareas";
import { colores } from "../tema";

export default function MisAlumnos({
  perfil,
  alumnos,
  aulas,
  error,
  reintentar,
  aviso,
  ancha,
  crear,
  asignar,
  verPerfil,
}: {
  perfil: Perfil;
  alumnos: MiAlumno[] | null;
  aulas: MiAula[];
  error: boolean;
  reintentar: () => void;
  aviso: string | null;
  ancha: boolean;
  crear: () => void;
  asignar: (alumnos?: string[]) => void;
  verPerfil: (alumnoId: string) => void;
}) {
  const [aulaId, setAulaId] = useState<number | null>(aulas[0]?.id ?? null);
  const [tareas, setTareas] = useState<TareaDelDia[] | null>(null);

  useEffect(() => {
    if (!aulas.some((a) => a.id === aulaId)) setAulaId(aulas[0]?.id ?? null);
  }, [aulas, aulaId]);

  useEffect(() => {
    if (!alumnos) return;
    let activo = true;
    setTareas(null);
    tareasDeHoy(alumnos.map((a) => a.id))
      .then((t) => activo && setTareas(t))
      .catch(() => activo && setTareas([])); // si fallan solo no se enseña el resumen de hoy
    return () => {
      activo = false;
    };
  }, [alumnos]);

  const delAula = (alumnos ?? []).filter((a) => a.aula_id === aulaId);
  const aula = aulas.find((a) => a.id === aulaId);

  let contenido;
  if (alumnos === null) {
    contenido = <ActivityIndicator size="large" color={colores.primario} style={{ marginTop: 48 }} />;
  } else if (error) {
    contenido = (
      <View style={{ gap: 16, alignItems: "flex-start" }}>
        <Text style={[estilos.vacio, { color: colores.error, fontWeight: "700" }]}>No se han podido cargar tus estudiantes.</Text>
        <BotonSecundario pequeno pictograma="reintentar" texto="Reintentar" onPress={reintentar} />
      </View>
    );
  } else if (aulas.length === 0) {
    contenido = <Text style={estilos.vacio}>Todavía no eres tutor de ningún aula. Pide al administrador del centro que te asigne una.</Text>;
  } else {
    contenido = (
      <>
        {aulas.length > 1 ? (
          <View style={estilos.chips} accessibilityRole="radiogroup" accessibilityLabel="Aula">
            {aulas.map((a) => {
              const n = alumnos.filter((x) => x.aula_id === a.id).length;
              return (
                <ChipOpcion
                  key={a.id}
                  texto={`${a.nombre} · ${n}`}
                  detalle={`${n} estudiantes`}
                  color={a.color}
                  elegido={aulaId === a.id}
                  onPress={() => setAulaId(a.id)}
                />
              );
            })}
          </View>
        ) : (
          <Text style={estilos.subtitulo}>
            {aula?.nombre} · {delAula.length} {delAula.length === 1 ? "estudiante" : "estudiantes"}
          </Text>
        )}

        {delAula.length === 0 ? (
          <Text style={estilos.vacio}>Esta aula todavía no tiene estudiantes.</Text>
        ) : (
          <>
            {delAula.length > 1 ? (
              <BotonSecundario
                pequeno
                pictograma="aula"
                texto="Asignar tarea a toda la clase"
                onPress={() => asignar(delAula.map((a) => a.id))}
                estilo={{ alignSelf: "flex-start" }}
              />
            ) : null}
            <View style={estilos.rejilla}>
              {delAula.map((a) => {
                const suyas = (tareas ?? []).filter((t) => t.alumnoId === a.id);
                const ahora = new Date().toTimeString().slice(0, 5);
                const siguiente = suyas.find((t) => t.horaFin > ahora);
                return (
                  <View key={a.id} style={[estilos.tarjeta, ancha && { flexBasis: 300 }]}>
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
                      <Avatar tamano={60} color={colores.avatarAlumno} fotoUrl={a.foto_url} />
                      <View style={{ flex: 1 }}>
                        <Text style={estilos.nombre} numberOfLines={2}>
                          {a.nombre} {a.apellidos}
                        </Text>
                        <Text style={estilos.detalle}>
                          {tareas === null ? "Cargando..." : suyas.length === 0 ? "Hoy no tiene tareas" : suyas.length === 1 ? "1 tarea hoy" : `${suyas.length} tareas hoy`}
                        </Text>
                      </View>
                    </View>
                    {siguiente ? (
                      <Text style={estilos.siguiente} numberOfLines={2}>
                        Siguiente: {siguiente.horaInicio} · {siguiente.nombre}
                      </Text>
                    ) : null}
                    <BotonPrincipal
                      pequeno
                      pictograma="agenda"
                      texto="Ver perfil y agenda"
                      etiqueta={`Ver el perfil y la agenda de ${a.nombre}`}
                      onPress={() => verPerfil(a.id)}
                    />
                    <BotonSecundario pequeno pictograma="calendario" texto={`Asignar tarea a ${a.nombre}`} onPress={() => asignar([a.id])} />
                  </View>
                );
              })}
            </View>
          </>
        )}
      </>
    );
  }

  return (
    <ScrollView style={{ flex: 1 }} contentContainerStyle={[estilos.principal, { padding: ancha ? 44 : 20 }]}>
      <View style={estilos.encabezado}>
        <Text style={[estilos.titulo, !ancha && { fontSize: 30 }]} accessibilityRole="header">
          Hola, {perfil.nombre}
        </Text>
        <View style={estilos.botones}>
          <BotonSecundario pictograma="crearTarea" texto="Crear tarea" onPress={crear} estilo={!ancha && { flex: 1 }} />
          <BotonPrincipal pictograma="calendario" texto="Asignar tarea" onPress={() => asignar()} estilo={!ancha && { flex: 1 }} />
        </View>
      </View>
      {aviso ? <Aviso tipo="ok" titulo={aviso} /> : null}
      <Text style={estilos.seccion} accessibilityRole="header">
        Mis alumnos
      </Text>
      {contenido}
    </ScrollView>
  );
}

const estilos = StyleSheet.create({
  principal: { gap: 20, paddingTop: 40 },
  encabezado: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 16 },
  titulo: { fontSize: 38, fontWeight: "800", color: colores.texto },
  botones: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  seccion: { fontSize: 24, fontWeight: "800", color: colores.texto, marginTop: 8 },
  subtitulo: { fontSize: 18, fontWeight: "700", color: colores.textoSuave },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  rejilla: { flexDirection: "row", flexWrap: "wrap", gap: 16 },
  tarjeta: {
    flexGrow: 1,
    flexBasis: "100%",
    gap: 12,
    padding: 16,
    borderRadius: 20,
    borderWidth: 2,
    borderColor: colores.borde,
    backgroundColor: colores.tarjeta,
  },
  nombre: { fontSize: 20, fontWeight: "800", color: colores.texto },
  detalle: { fontSize: 16, color: colores.textoSuave },
  siguiente: { fontSize: 16, fontWeight: "600", color: colores.texto },
  vacio: { fontSize: 18, lineHeight: 26, color: colores.textoSuave },
});
