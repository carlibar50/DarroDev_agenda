// Formulario para que la familia cree o edite una tarea en casa de un alumno.
// Sin asignacionId crea una tarea nueva; con asignacionId carga esa tarea y guarda los cambios.
import { ReactNode, useEffect, useRef, useState } from "react";
import {
  AccessibilityInfo,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  ScrollViewInstance,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from "react-native";
import Aviso from "../componentes/Aviso";
import BotonIcono from "../componentes/BotonIcono";
import Campo, { sinContornoWeb } from "../componentes/Campo";
import Pictograma from "../componentes/Pictograma";
import { desdeISO, fechaISO, leerFecha, leerHora, mostrarFecha } from "../fechas";
import { Alumno, Perfil } from "../supabase";
import {
  Categoria,
  HORARIO_ESCOLAR,
  cargarTarea,
  categoriasFamilia,
  chocaConHorarioEscolar,
  crearTarea,
  editarTarea,
  tareasDelDia,
} from "../tareas";
import { colores } from "../tema";

type CampoFormulario = "alumno" | "nombre" | "tipo" | "dia" | "empieza" | "termina";
type Fallo = { texto: string; campos: CampoFormulario[] };
type Paso = { clave: number; texto: string };

export default function FormularioTarea({
  perfil,
  alumnos,
  alumnoInicial,
  asignacionId,
  ancha,
  volver,
  guardado,
}: {
  perfil: Perfil;
  alumnos: Alumno[];
  alumnoInicial: string | null;
  asignacionId?: number;
  ancha: boolean;
  volver: () => void;
  guardado: (mensaje: string) => void;
}) {
  const editando = asignacionId !== undefined;
  const { width } = useWindowDimensions();
  const columnas = width >= 1100; // pasos a la derecha del formulario

  const [alumnoId, setAlumnoId] = useState(alumnoInicial);
  const [nombre, setNombre] = useState("");
  const [categoriaId, setCategoriaId] = useState<number | null>(null);
  const [dia, setDia] = useState(mostrarFecha(new Date()));
  const [empieza, setEmpieza] = useState("");
  const [termina, setTermina] = useState("");
  const [pasos, setPasos] = useState<Paso[]>([]);
  const [pasoNuevo, setPasoNuevo] = useState<number | null>(null); // para poner el cursor en el paso recién añadido
  const [pasoEnfocado, setPasoEnfocado] = useState<number | null>(null);
  const siguienteClave = useRef(0);

  const [categorias, setCategorias] = useState<Categoria[] | null>(null);
  const [tareaId, setTareaId] = useState<number | null>(null);
  const [cargando, setCargando] = useState(true);
  const [errorCarga, setErrorCarga] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [fallo, setFallo] = useState<Fallo | null>(null);
  const scroll = useRef<ScrollViewInstance>(null);

  // Carga las categorías y, si se está editando, la tarea
  useEffect(() => {
    let activo = true;
    (async () => {
      try {
        const [cats, tarea] = await Promise.all([
          categoriasFamilia(),
          asignacionId !== undefined ? cargarTarea(asignacionId) : Promise.resolve(null),
        ]);
        if (!activo) return;
        setCategorias(cats);
        if (tarea) {
          setTareaId(tarea.tareaId);
          setAlumnoId(tarea.alumnoId);
          setNombre(tarea.nombre);
          setCategoriaId(tarea.categoriaId);
          setDia(mostrarFecha(desdeISO(tarea.fecha)));
          setEmpieza(tarea.horaInicio);
          setTermina(tarea.horaFin);
          setPasos(tarea.pasos.map((texto) => ({ clave: siguienteClave.current++, texto })));
        }
        if (cats.length < 2) setErrorCarga(true);
      } catch {
        if (activo) setErrorCarga(true);
      } finally {
        if (activo) setCargando(false);
      }
    })();
    return () => {
      activo = false;
    };
  }, [asignacionId]);

  function cambiar<T>(set: (v: T) => void) {
    return (v: T) => {
      set(v);
      setFallo(null);
    };
  }

  function mostrarFallo(texto: string, campos: CampoFormulario[]) {
    setGuardando(false);
    setFallo({ texto, campos });
    scroll.current?.scrollTo({ y: 0, animated: true });
    AccessibilityInfo.announceForAccessibility(texto);
  }

  function anadirPaso() {
    const clave = siguienteClave.current++;
    setPasos([...pasos, { clave, texto: "" }]);
    setPasoNuevo(clave);
  }

  async function guardar() {
    if (guardando) return;
    const nombreLimpio = nombre.trim();
    if (!alumnoId) return mostrarFallo("Elige para quién es la tarea.", ["alumno"]);
    if (!nombreLimpio) return mostrarFallo("Escribe el nombre de la tarea.", ["nombre"]);
    if (!categoriaId) return mostrarFallo("Elige si la tarea es de ocio o educativa.", ["tipo"]);
    const fecha = leerFecha(dia);
    if (!fecha) return mostrarFallo("Escribe el día así: 30/11/2026.", ["dia"]);
    const inicio = leerHora(empieza);
    if (!inicio) return mostrarFallo("Escribe la hora de empezar así: 18:30.", ["empieza"]);
    const fin = leerHora(termina);
    if (!fin) return mostrarFallo("Escribe la hora de terminar así: 19:30.", ["termina"]);
    if (fin <= inicio) return mostrarFallo("La tarea tiene que terminar después de empezar.", ["empieza", "termina"]);
    if (chocaConHorarioEscolar(fecha, inicio, fin)) {
      return mostrarFallo(`A esa hora está en el colegio (${HORARIO_ESCOLAR.texto}). Elige otra hora.`, [
        "empieza",
        "termina",
      ]);
    }

    setGuardando(true);
    setFallo(null);
    try {
      // No puede coincidir con otra tarea del alumno ese día (ni de casa ni del cole)
      const delDia = await tareasDelDia([alumnoId], fecha);
      const choque = delDia.find((t) => t.asignacionId !== asignacionId && t.horaInicio < fin && t.horaFin > inicio);
      if (choque) {
        return mostrarFallo(
          `A esa hora ya tiene «${choque.nombre}» (${choque.horaInicio} – ${choque.horaFin}). Elige otra hora.`,
          ["empieza", "termina"]
        );
      }

      const datos = {
        alumnoId,
        nombre: nombreLimpio,
        categoriaId,
        fecha: fechaISO(fecha),
        horaInicio: inicio,
        horaFin: fin,
        pasos: pasos.map((p) => p.texto.trim()).filter(Boolean), // los pasos vacíos no se guardan
      };
      if (editando && tareaId !== null) await editarTarea(asignacionId, tareaId, datos);
      else await crearTarea(datos, perfil.id);
      guardado(editando ? `Se han guardado los cambios de «${nombreLimpio}».` : `Se ha creado la tarea «${nombreLimpio}».`);
    } catch {
      mostrarFallo("No se ha podido guardar la tarea. Revisa la conexión y vuelve a intentarlo.", []);
    }
  }

  const alumno = alumnos.find((a) => a.id === alumnoId);
  const titulo = editando
    ? `Editar tarea de ${alumno?.nombre ?? ""}`
    : alumno
      ? `Nueva tarea para ${alumno.nombre}`
      : "Nueva tarea";
  const conError = (c: CampoFormulario) => !!fallo?.campos.includes(c);
  const sinAlumnos = !editando && alumnos.length === 0;

  let cuerpo;
  if (cargando) {
    cuerpo = <ActivityIndicator size="large" color={colores.primario} style={{ marginTop: 48 }} />;
  } else if (errorCarga) {
    cuerpo = <Aviso titulo="No se ha podido cargar la tarea." detalle="Vuelve atrás e inténtalo otra vez." />;
  } else if (sinAlumnos) {
    cuerpo = (
      <Text style={estilos.ayuda}>
        Todavía no tienes ningún alumno vinculado. Pide al administrador del centro que te vincule.
      </Text>
    );
  } else {
    cuerpo = (
      <View style={[{ gap: 28 }, columnas && { flexDirection: "row", gap: 40, alignItems: "flex-start" }]}>
        <View style={[{ gap: 20 }, columnas && { flex: 1.35 }]}>
          {!editando && alumnos.length > 1 ? (
            <Grupo etiqueta="¿Para quién?" obligatorio>
              {alumnos.map((a) => (
                <Opcion
                  key={a.id}
                  texto={a.nombre}
                  elegida={alumnoId === a.id}
                  conError={conError("alumno")}
                  onPress={() => cambiar(setAlumnoId)(a.id)}
                />
              ))}
            </Grupo>
          ) : null}

          <Campo
            etiqueta="Nombre"
            obligatorio
            conError={conError("nombre")}
            value={nombre}
            onChangeText={cambiar(setNombre)}
            placeholder="Por ejemplo: Ir al parque"
            returnKeyType="next"
          />

          <Grupo etiqueta="Tipo" obligatorio>
            {(categorias ?? []).map((c) => (
              <Opcion
                key={c.id}
                texto={c.nombre}
                elegida={categoriaId === c.id}
                conError={conError("tipo")}
                onPress={() => cambiar(setCategoriaId)(c.id)}
              />
            ))}
          </Grupo>

          <Campo
            etiqueta="Día"
            obligatorio
            conError={conError("dia")}
            value={dia}
            onChangeText={cambiar(setDia)}
            onEndEditing={() => {
              const f = leerFecha(dia);
              if (f) setDia(mostrarFecha(f));
            }}
            placeholder="dd/mm/aaaa"
            keyboardType="numbers-and-punctuation"
          />

          <View style={{ flexDirection: "row", gap: 20 }}>
            <Campo
              etiqueta="Empieza"
              obligatorio
              contenedor={{ flex: 1 }}
              conError={conError("empieza")}
              value={empieza}
              onChangeText={cambiar(setEmpieza)}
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
              onChangeText={cambiar(setTermina)}
              onEndEditing={() => setTermina(leerHora(termina) ?? termina)}
              placeholder="hh:mm"
              keyboardType="numbers-and-punctuation"
            />
          </View>
          <Text style={estilos.ayuda}>
            Solo fuera del horario escolar ({HORARIO_ESCOLAR.texto}). No puede coincidir con otra tarea.
          </Text>
        </View>

        <View style={[{ gap: 12 }, columnas && { flex: 1 }]}>
          <Text style={estilos.etiqueta}>
            Pasos <Text style={{ fontWeight: "400", color: colores.textoSuave }}>(opcional)</Text>
          </Text>
          {pasos.map((p, i) => (
            <View key={p.clave} style={[estilos.paso, pasoEnfocado === p.clave && { borderColor: colores.primario }]}>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={estilos.numeroPaso} aria-hidden>
                  Paso {i + 1}
                </Text>
                <TextInput
                  value={p.texto}
                  onChangeText={(texto) => setPasos(pasos.map((x) => (x.clave === p.clave ? { ...x, texto } : x)))}
                  onFocus={() => setPasoEnfocado(p.clave)}
                  onBlur={() => setPasoEnfocado(null)}
                  autoFocus={p.clave === pasoNuevo}
                  placeholder="Escribe qué hay que hacer"
                  placeholderTextColor={colores.bordeCampo}
                  accessibilityLabel={`Paso ${i + 1}`}
                  style={[estilos.textoPaso, sinContornoWeb]}
                />
              </View>
              <BotonIcono
                etiqueta={`Borrar el paso ${i + 1}`}
                onPress={() => setPasos(pasos.filter((x) => x.clave !== p.clave))}
              />
            </View>
          ))}
          <Pressable
            onPress={anadirPaso}
            accessibilityRole="button"
            accessibilityLabel="Añadir paso"
            style={({ pressed }) => [estilos.anadirPaso, pressed && { backgroundColor: colores.seleccionado }]}
          >
            <Pictograma tamano={22} />
            <Text style={estilos.textoAnadirPaso}>Añadir paso</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  const puedeGuardar = !cargando && !errorCarga && !sinAlumnos;

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView
        ref={scroll}
        style={{ flex: 1 }}
        contentContainerStyle={[estilos.contenido, { paddingHorizontal: ancha ? 44 : 20 }]}
        keyboardShouldPersistTaps="handled"
      >
        <Pressable onPress={volver} accessibilityRole="button" accessibilityLabel="Volver" style={estilos.volver}>
          <Pictograma tamano={18} />
          <Text style={estilos.textoVolver}>Volver</Text>
        </Pressable>
        <Text style={[estilos.titulo, !ancha && { fontSize: 30 }]} accessibilityRole="header">
          {titulo}
        </Text>
        {fallo ? <Aviso titulo={fallo.texto} /> : null}
        {cuerpo}
      </ScrollView>

      <View style={[estilos.pie, { paddingHorizontal: ancha ? 44 : 20 }]}>
        <Text style={[estilos.obligatorios, !ancha && { flexBasis: "100%" }]}>* Campos obligatorios</Text>
        <Pressable
          onPress={volver}
          accessibilityRole="button"
          style={({ pressed }) => [
            estilos.botonCancelar,
            !ancha && { flex: 1, paddingHorizontal: 12 },
            pressed && { backgroundColor: colores.seleccionado },
          ]}
        >
          <Text style={estilos.textoCancelar}>Cancelar</Text>
        </Pressable>
        <Pressable
          onPress={guardar}
          disabled={!puedeGuardar || guardando}
          accessibilityRole="button"
          accessibilityLabel={editando ? "Guardar cambios" : "Crear tarea"}
          accessibilityState={{ disabled: !puedeGuardar || guardando, busy: guardando }}
          style={({ pressed }) => [
            estilos.botonGuardar,
            !ancha && { flex: 1, paddingHorizontal: 12 },
            (pressed || guardando || !puedeGuardar) && { opacity: 0.7 },
          ]}
        >
          <Text style={estilos.textoGuardar}>{guardando ? "Guardando..." : editando ? "Guardar cambios" : "Crear tarea"}</Text>
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

// Etiqueta con un grupo de opciones debajo (Tipo, ¿Para quién?)
function Grupo({ etiqueta, obligatorio, children }: { etiqueta: string; obligatorio?: boolean; children: ReactNode }) {
  return (
    <View style={{ gap: 8 }} accessibilityRole="radiogroup" accessibilityLabel={etiqueta}>
      <Text style={estilos.etiqueta} aria-hidden>
        {etiqueta}
        {obligatorio ? " *" : ""}
      </Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 16 }}>{children}</View>
    </View>
  );
}

function Opcion({
  texto,
  elegida,
  conError,
  onPress,
}: {
  texto: string;
  elegida: boolean;
  conError: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityLabel={texto}
      accessibilityState={{ checked: elegida }}
      style={({ pressed }) => [
        estilos.opcion,
        elegida && estilos.opcionElegida,
        conError && { borderColor: colores.error },
        pressed && !elegida && { backgroundColor: colores.seleccionado },
      ]}
    >
      <Text style={[estilos.textoOpcion, elegida && { color: colores.primario }]}>{texto}</Text>
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  contenido: { gap: 20, paddingTop: 32, paddingBottom: 32 },
  volver: { flexDirection: "row", alignItems: "center", gap: 8, minHeight: 48, alignSelf: "flex-start" },
  textoVolver: { fontSize: 19, fontWeight: "700", color: colores.primario },
  titulo: { fontSize: 38, fontWeight: "800", color: colores.texto, marginBottom: 4 },
  etiqueta: { fontSize: 18, fontWeight: "700", color: colores.texto },
  ayuda: { fontSize: 16, lineHeight: 24, color: colores.textoSuave },
  opcion: {
    flexGrow: 1,
    flexBasis: 160,
    minHeight: 56,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: colores.borde,
    backgroundColor: colores.tarjeta,
  },
  opcionElegida: { borderColor: colores.primario, backgroundColor: colores.seleccionado },
  textoOpcion: { fontSize: 19, fontWeight: "700", color: colores.texto },
  paso: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 10,
    paddingLeft: 18,
    paddingRight: 12,
    borderRadius: 18,
    borderWidth: 2,
    borderColor: colores.borde,
    backgroundColor: colores.tarjeta,
  },
  numeroPaso: { fontSize: 15, fontWeight: "700", color: colores.primario },
  textoPaso: { fontSize: 19, color: colores.texto, paddingVertical: 4 },
  anadirPaso: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    minHeight: 56,
    borderRadius: 18,
    borderWidth: 2,
    borderStyle: "dashed",
    borderColor: colores.primarioSuave,
  },
  textoAnadirPaso: { fontSize: 18, fontWeight: "700", color: colores.primario },
  pie: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 16,
    paddingVertical: 16,
    borderTopWidth: 2,
    borderColor: colores.borde,
    backgroundColor: colores.tarjeta,
  },
  obligatorios: { flex: 1, fontSize: 16, color: colores.textoSuave },
  botonCancelar: {
    minHeight: 56,
    paddingHorizontal: 28,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 16,
    borderWidth: 2,
    borderColor: colores.primario,
    backgroundColor: colores.tarjeta,
  },
  textoCancelar: { fontSize: 19, fontWeight: "700", color: colores.primario },
  botonGuardar: {
    minHeight: 56,
    paddingHorizontal: 32,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 16,
    backgroundColor: colores.primario,
  },
  textoGuardar: { fontSize: 19, fontWeight: "800", color: colores.primarioTexto },
});
