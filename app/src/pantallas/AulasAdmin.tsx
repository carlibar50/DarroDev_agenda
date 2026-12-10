// Gestión de aulas del admin: ver, crear, cambiar y eliminar.
// Cada aula tiene un color para reconocerla y un tutor responsable, que se puede poner después.
// Un aula con alumnos solo se puede eliminar pasando antes sus alumnos a otra.
import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, AccessibilityInfo, Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { AulaAdmin, COLORES_AULA, Tutor, cargarAulas, cargarTutores, eliminarAula, guardarAula } from "../aulas";
import Aviso from "../componentes/Aviso";
import Campo from "../componentes/Campo";
import { ChipOpcion } from "../componentes/Seleccion";
import { colores } from "../tema";

type Mensaje = { texto: string; tipo: "ok" | "error" };

export default function AulasAdmin({ ancha, irACrearUsuario }: { ancha: boolean; irACrearUsuario: () => void }) {
  const [aulas, setAulas] = useState<AulaAdmin[] | null>(null);
  const [tutores, setTutores] = useState<Tutor[]>([]);
  const [error, setError] = useState(false);
  const [mensaje, setMensaje] = useState<Mensaje | null>(null);
  const [editando, setEditando] = useState<AulaAdmin | "nueva" | null>(null);
  const [aEliminar, setAEliminar] = useState<AulaAdmin | null>(null);

  const cargar = useCallback(async () => {
    setError(false);
    try {
      const [a, t] = await Promise.all([cargarAulas(), cargarTutores()]);
      setAulas(a);
      setTutores(t);
    } catch {
      setError(true);
      setAulas([]);
    }
  }, []);

  useEffect(() => {
    cargar();
  }, [cargar]);

  function hecho(texto: string) {
    setEditando(null);
    setAEliminar(null);
    setMensaje({ tipo: "ok", texto });
    AccessibilityInfo.announceForAccessibility(texto);
    cargar();
  }

  let contenido;
  if (aulas === null) {
    contenido = <ActivityIndicator size="large" color={colores.primario} style={{ marginTop: 48 }} />;
  } else if (error) {
    contenido = (
      <View style={{ gap: 16, alignItems: "flex-start" }}>
        <Text style={[estilos.texto, { color: colores.error, fontWeight: "700" }]}>No se han podido cargar las aulas.</Text>
        <Pressable onPress={cargar} accessibilityRole="button" style={estilos.botonSecundario}>
          <Text style={estilos.textoSecundario}>Reintentar</Text>
        </Pressable>
      </View>
    );
  } else if (!aulas.length) {
    contenido = <Text style={estilos.texto}>Todavía no hay aulas. Crea la primera con el botón "Crear aula".</Text>;
  } else {
    contenido = (
      <View style={{ gap: 12 }}>
        {aulas.map((a) => (
          <View key={a.id} style={estilos.fila}>
            <View style={[estilos.color, { backgroundColor: a.color }]} />
            <View style={{ flex: 1, minWidth: 180 }}>
              <Text style={estilos.nombre}>
                {a.nombre} <Text style={estilos.detalle}>· {a.curso}</Text>
              </Text>
              <Text style={estilos.detalle}>
                {a.tutor ? `Tutor: ${a.tutor}` : "Sin tutor todavía"} · {a.alumnos === 1 ? "1 estudiante" : `${a.alumnos} estudiantes`}
              </Text>
            </View>
            <View style={[estilos.acciones, !ancha && { width: "100%" }]}>
              <Pressable
                onPress={() => setEditando(a)}
                accessibilityRole="button"
                accessibilityLabel={`Editar ${a.nombre}`}
                style={({ pressed }) => [estilos.botonSecundario, pressed && { backgroundColor: colores.seleccionado }]}
              >
                <Text style={estilos.textoSecundario}>Editar</Text>
              </Pressable>
              <Pressable
                onPress={() => setAEliminar(a)}
                accessibilityRole="button"
                accessibilityLabel={`Eliminar ${a.nombre}`}
                style={({ pressed }) => [estilos.botonEliminar, pressed && { backgroundColor: colores.errorFondo }]}
              >
                <Text style={estilos.textoEliminar}>Eliminar</Text>
              </Pressable>
            </View>
          </View>
        ))}
      </View>
    );
  }

  return (
    <>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={[estilos.principal, { padding: ancha ? 44 : 20 }]}>
        <View style={estilos.encabezado}>
          <Text style={[estilos.titulo, !ancha && { fontSize: 30 }]} accessibilityRole="header">
            Aulas
          </Text>
          <Pressable
            onPress={() => setEditando("nueva")}
            accessibilityRole="button"
            style={({ pressed }) => [estilos.botonCrear, pressed && { opacity: 0.8 }]}
          >
            <Text style={estilos.textoBotonCrear}>+ Crear aula</Text>
          </Pressable>
        </View>
        {mensaje ? <Aviso tipo={mensaje.tipo} titulo={mensaje.texto} /> : null}
        {contenido}
      </ScrollView>

      {editando ? (
        <FormularioAula
          aula={editando === "nueva" ? null : editando}
          aulas={aulas ?? []}
          tutores={tutores}
          cerrar={() => setEditando(null)}
          guardado={hecho}
          irACrearUsuario={irACrearUsuario}
        />
      ) : null}
      {aEliminar ? (
        <EliminarAula
          aula={aEliminar}
          otras={(aulas ?? []).filter((a) => a.id !== aEliminar.id)}
          cerrar={() => setAEliminar(null)}
          eliminado={hecho}
        />
      ) : null}
    </>
  );
}

function FormularioAula({
  aula,
  aulas,
  tutores,
  cerrar,
  guardado,
  irACrearUsuario,
}: {
  aula: AulaAdmin | null;
  aulas: AulaAdmin[];
  tutores: Tutor[];
  cerrar: () => void;
  guardado: (texto: string) => void;
  irACrearUsuario: () => void;
}) {
  const [nombre, setNombre] = useState(aula?.nombre ?? "");
  const [curso, setCurso] = useState(aula?.curso ?? "");
  const [color, setColor] = useState(aula?.color ?? COLORES_AULA[aulas.length % COLORES_AULA.length]);
  const [tutorId, setTutorId] = useState<string | null>(aula?.tutor_id ?? null);
  const [fallo, setFallo] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);

  async function guardar() {
    if (guardando) return;
    let e: string | null = null;
    const n = nombre.trim();
    if (!n) e = "Escribe el nombre del aula.";
    else if (aulas.some((a) => a.id !== aula?.id && a.nombre.toLowerCase() === n.toLowerCase())) e = "Ya hay un aula con ese nombre.";
    else if (!curso.trim()) e = "Escribe el curso.";
    if (e) {
      setFallo(e);
      AccessibilityInfo.announceForAccessibility(e);
      return;
    }
    setGuardando(true);
    try {
      await guardarAula({ nombre: n, curso: curso.trim(), color, tutor_id: tutorId }, aula?.id);
      guardado(aula ? `Se han guardado los cambios de ${n}.` : `Se ha creado ${n}.`);
    } catch (err) {
      setFallo(err instanceof Error ? err.message : "No se ha podido guardar el aula.");
      setGuardando(false);
    }
  }

  return (
    <Modal visible transparent animationType="fade" onRequestClose={() => { if (!guardando) cerrar(); }}>
      <View style={estilos.velo}>
        <View style={estilos.ventana} role="dialog" aria-modal aria-label={aula ? "Editar aula" : "Crear aula"}>
          <ScrollView contentContainerStyle={{ gap: 18, padding: 32 }} keyboardShouldPersistTaps="handled">
            <Text style={estilos.tituloVentana} accessibilityRole="header">
              {aula ? `Editar ${aula.nombre}` : "Crear aula"}
            </Text>
            <Campo etiqueta="Nombre" obligatorio value={nombre} onChangeText={setNombre} placeholder="Aula Sol" maxLength={40} />
            <Campo etiqueta="Curso" obligatorio value={curso} onChangeText={setCurso} placeholder="PTVAL 1" maxLength={40} />

            <Text style={estilos.etiqueta}>Color</Text>
            <View style={estilos.colores} accessibilityRole="radiogroup" accessibilityLabel="Color del aula">
              {COLORES_AULA.map((c, i) => (
                <Pressable
                  key={c}
                  onPress={() => setColor(c)}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: color === c }}
                  accessibilityLabel={`Color ${i + 1}`}
                  style={[estilos.muestra, { backgroundColor: c }, color === c && estilos.muestraElegida]}
                >
                  {color === c ? <Text style={estilos.checkMuestra}>✓</Text> : null}
                </Pressable>
              ))}
            </View>
            <Text style={estilos.ayuda}>Es el color con el que el estudiante reconoce su aula al entrar.</Text>

            <Text style={estilos.etiqueta}>Tutor responsable</Text>
            {tutores.length ? (
              <View style={estilos.chips} accessibilityRole="radiogroup" accessibilityLabel="Tutor responsable">
                <ChipOpcion texto="Sin tutor por ahora" elegido={tutorId === null} onPress={() => setTutorId(null)} />
                {tutores.map((t) => (
                  <ChipOpcion
                    key={t.id}
                    texto={`${t.nombre} ${t.apellidos}`}
                    elegido={tutorId === t.id}
                    onPress={() => setTutorId(t.id)}
                  />
                ))}
              </View>
            ) : (
              <View style={{ gap: 10, alignItems: "flex-start" }}>
                <Text style={estilos.texto}>
                  Todavía no hay tutores. Puedes crear el aula sin tutor y ponérselo después, o crear ahora el tutor.
                </Text>
                <Pressable onPress={irACrearUsuario} accessibilityRole="button" style={estilos.botonSecundario}>
                  <Text style={estilos.textoSecundario}>Crear tutor</Text>
                </Pressable>
              </View>
            )}

            {fallo ? <Aviso titulo={fallo} /> : null}
            <Botones
              textoConfirmar={guardando ? "Guardando..." : aula ? "Guardar cambios" : "Crear aula"}
              ocupado={guardando}
              confirmar={guardar}
              cancelar={cerrar}
            />
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

function EliminarAula({
  aula,
  otras,
  cerrar,
  eliminado,
}: {
  aula: AulaAdmin;
  otras: AulaAdmin[];
  cerrar: () => void;
  eliminado: (texto: string) => void;
}) {
  const [destino, setDestino] = useState<number | null>(null);
  const [fallo, setFallo] = useState<string | null>(null);
  const [eliminando, setEliminando] = useState(false);
  const conAlumnos = aula.alumnos > 0;

  async function eliminar() {
    if (eliminando) return;
    if (conAlumnos && !destino) {
      setFallo("Elige a qué aula pasan sus estudiantes.");
      return;
    }
    setEliminando(true);
    try {
      await eliminarAula(aula, destino ?? undefined);
      const otra = otras.find((o) => o.id === destino);
      eliminado(otra ? `Se ha eliminado ${aula.nombre}. Sus estudiantes están ahora en ${otra.nombre}.` : `Se ha eliminado ${aula.nombre}.`);
    } catch (e) {
      setFallo(e instanceof Error ? e.message : "No se ha podido eliminar el aula.");
      setEliminando(false);
    }
  }

  return (
    <Modal visible transparent animationType="fade" onRequestClose={() => { if (!eliminando) cerrar(); }}>
      <View style={estilos.velo}>
        <View style={estilos.ventana} role="alertdialog" aria-modal aria-label={`Eliminar ${aula.nombre}`}>
          <ScrollView contentContainerStyle={{ gap: 16, padding: 32 }}>
            <Text style={estilos.tituloVentana} accessibilityRole="header">
              ¿Eliminar {aula.nombre}?
            </Text>
            {conAlumnos ? (
              otras.length ? (
                <>
                  <Text style={estilos.texto}>
                    Tiene {aula.alumnos === 1 ? "1 estudiante" : `${aula.alumnos} estudiantes`}. Para que puedan seguir entrando, elige a qué
                    aula pasan:
                  </Text>
                  <View style={estilos.chips} accessibilityRole="radiogroup">
                    {otras.map((o) => (
                      <ChipOpcion key={o.id} texto={o.nombre} color={o.color} elegido={destino === o.id} onPress={() => setDestino(o.id)} />
                    ))}
                  </View>
                </>
              ) : (
                <Text style={estilos.texto}>
                  Tiene estudiantes y no hay otra aula a la que pasarlos. Crea primero otra aula y después vuelve a intentarlo.
                </Text>
              )
            ) : (
              <Text style={estilos.texto}>No tiene estudiantes. No se puede deshacer.</Text>
            )}
            {fallo ? <Aviso titulo={fallo} /> : null}
            <Botones
              peligro
              textoConfirmar={eliminando ? "Eliminando..." : "Sí, eliminar"}
              ocupado={eliminando}
              desactivado={conAlumnos && !otras.length}
              confirmar={eliminar}
              cancelar={cerrar}
            />
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

function Botones({
  textoConfirmar,
  ocupado,
  peligro = false,
  desactivado = false,
  confirmar,
  cancelar,
}: {
  textoConfirmar: string;
  ocupado: boolean;
  peligro?: boolean;
  desactivado?: boolean;
  confirmar: () => void;
  cancelar: () => void;
}) {
  return (
    <View style={estilos.botones}>
      <Pressable
        onPress={cancelar}
        disabled={ocupado}
        accessibilityRole="button"
        style={({ pressed }) => [estilos.boton, estilos.botonCancelar, pressed && { backgroundColor: colores.seleccionado }]}
      >
        <Text style={estilos.textoCancelar}>Cancelar</Text>
      </Pressable>
      <Pressable
        onPress={confirmar}
        disabled={ocupado || desactivado}
        accessibilityRole="button"
        accessibilityState={{ disabled: ocupado || desactivado, busy: ocupado }}
        style={({ pressed }) => [
          estilos.boton,
          { backgroundColor: peligro ? colores.error : colores.primario },
          (pressed || ocupado) && { opacity: 0.8 },
          desactivado && { opacity: 0.4 },
        ]}
      >
        <Text style={estilos.textoConfirmar}>{textoConfirmar}</Text>
      </Pressable>
    </View>
  );
}

const estilos = StyleSheet.create({
  principal: { gap: 24, paddingTop: 40 },
  encabezado: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 16 },
  titulo: { fontSize: 38, fontWeight: "800", color: colores.texto },
  botonCrear: { minHeight: 54, paddingHorizontal: 24, justifyContent: "center", borderRadius: 14, backgroundColor: colores.primario },
  textoBotonCrear: { fontSize: 18, fontWeight: "800", color: colores.primarioTexto },
  texto: { fontSize: 18, lineHeight: 26, color: colores.textoSuave },
  fila: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 16,
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 18,
    borderWidth: 2,
    borderColor: colores.borde,
    backgroundColor: colores.tarjeta,
  },
  color: { width: 44, height: 44, borderRadius: 22 },
  nombre: { fontSize: 19, fontWeight: "700", color: colores.texto },
  detalle: { fontSize: 16, fontWeight: "400", color: colores.textoSuave, marginTop: 2 },
  acciones: { flexDirection: "row", justifyContent: "flex-end", gap: 12 },
  botonSecundario: {
    minHeight: 48,
    paddingHorizontal: 18,
    justifyContent: "center",
    borderRadius: 12,
    borderWidth: 2,
    borderColor: colores.primario,
    backgroundColor: colores.tarjeta,
  },
  textoSecundario: { fontSize: 17, fontWeight: "700", color: colores.primario },
  botonEliminar: {
    minHeight: 48,
    paddingHorizontal: 18,
    justifyContent: "center",
    borderRadius: 12,
    borderWidth: 2,
    borderColor: colores.error,
    backgroundColor: colores.tarjeta,
  },
  textoEliminar: { fontSize: 17, fontWeight: "700", color: colores.error },
  velo: { flex: 1, alignItems: "center", justifyContent: "center", padding: 16, backgroundColor: colores.velo },
  ventana: { width: "100%", maxWidth: 600, maxHeight: "100%", borderRadius: 28, backgroundColor: colores.fondo },
  tituloVentana: { fontSize: 28, fontWeight: "800", color: colores.texto },
  etiqueta: { fontSize: 18, fontWeight: "700", color: colores.texto },
  ayuda: { fontSize: 15, color: colores.textoSuave },
  colores: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  muestra: { width: 52, height: 52, borderRadius: 26, alignItems: "center", justifyContent: "center", borderWidth: 3, borderColor: colores.tarjeta },
  muestraElegida: { borderColor: colores.texto },
  checkMuestra: { fontSize: 22, fontWeight: "800", color: colores.texto },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  botones: { flexDirection: "row", flexWrap: "wrap", gap: 14, marginTop: 8 },
  boton: { flexGrow: 1, flexBasis: 160, minHeight: 56, alignItems: "center", justifyContent: "center", borderRadius: 16 },
  botonCancelar: { borderWidth: 2, borderColor: colores.primario, backgroundColor: colores.tarjeta },
  textoCancelar: { fontSize: 19, fontWeight: "700", color: colores.primario },
  textoConfirmar: { fontSize: 19, fontWeight: "800", color: colores.primarioTexto },
});
