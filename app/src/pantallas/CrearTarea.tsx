// Crear una tarea (o editar una del banco). Sirve para el tutor y para la familia.
// Con "Guardar en el banco" activado la tarea queda en el banco del usuario para asignarla cuando
// quiera; desactivado es de un solo uso y se pasa directamente a asignarla.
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
  Switch,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from "react-native";
import Aviso from "../componentes/Aviso";
import { BotonPrincipal, BotonSecundario, Pie, Volver } from "../componentes/Botones";
import Campo, { sinContornoWeb } from "../componentes/Campo";
import { ChipOpcion, Nota } from "../componentes/Seleccion";
import { Perfil } from "../supabase";
import {
  Categoria,
  DatosTarea,
  Explicacion,
  MAX_ALTERNATIVAS,
  MAX_PASOS,
  TareaBanco,
  alternativasDisponibles,
  cargarAlternativas,
  cargarBanco,
  cargarCategorias,
  cargarTarea,
  crearTarea,
  editarTarea,
  guardarAlternativas,
} from "../tareas";
import { colores } from "../tema";
import ImagenTarea from "./ImagenTarea";

type CampoFormulario = "nombre" | "categoria";
type PasoFormulario = { clave: number; texto: string; imagen_url: string | null };

const EXPLICACIONES: { valor: Explicacion; texto: string; ayuda: string }[] = [
  { valor: "texto", texto: "Texto", ayuda: "El alumno lee la tarea y sus pasos." },
  { valor: "audio", texto: "Audio", ayuda: "La agenda lee la tarea y los pasos en voz alta." },
  { valor: "imagenes", texto: "Imágenes", ayuda: "Cada paso se enseña con su pictograma o foto." },
];

export default function CrearTarea({
  perfil,
  tareaId,
  ancha,
  volver,
  guardada,
}: {
  perfil: Perfil;
  tareaId?: number; // si viene, se edita esa tarea
  ancha: boolean;
  volver: () => void;
  guardada: (r: { id: number; nombre: string; enBanco: boolean; editada: boolean }) => void;
}) {
  const editando = tareaId !== undefined;
  const { width } = useWindowDimensions();
  const columnas = width >= 1100;

  const [nombre, setNombre] = useState("");
  const [imagenUrl, setImagenUrl] = useState<string | null>(null);
  const [fotoUrl, setFotoUrl] = useState<string | null>(null);
  const [descripcion, setDescripcion] = useState("");
  const [categoriaId, setCategoriaId] = useState<number | null>(null);
  const [explicacion, setExplicacion] = useState<Explicacion>("texto");
  const [enBanco, setEnBanco] = useState(true);
  const [pasos, setPasos] = useState<PasoFormulario[]>([]);
  const [pasoNuevo, setPasoNuevo] = useState<number | null>(null);
  // Plan B: las otras tareas del banco que se pueden hacer si esta no sale (en orden de preferencia)
  const [alternativas, setAlternativas] = useState<number[]>([]);
  const [banco, setBanco] = useState<TareaBanco[]>([]);
  const siguienteClave = useRef(0);

  // Para qué se está eligiendo imagen: la tarea ("tarea"), su foto real ("foto") o un paso (su clave)
  const [eligiendoImagen, setEligiendoImagen] = useState<"tarea" | "foto" | number | null>(null);

  const [categorias, setCategorias] = useState<Categoria[]>([]);
  const [cargando, setCargando] = useState(true);
  const [errorCarga, setErrorCarga] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [fallo, setFallo] = useState<{ texto: string; campos: CampoFormulario[] } | null>(null);
  const scroll = useRef<ScrollViewInstance>(null);

  useEffect(() => {
    let activo = true;
    (async () => {
      try {
        const [cats, tarea, delBanco, alts] = await Promise.all([
          cargarCategorias(),
          editando ? cargarTarea(tareaId) : Promise.resolve(null),
          cargarBanco(perfil.id),
          editando ? cargarAlternativas(tareaId) : Promise.resolve([]),
        ]);
        if (!activo) return;
        setCategorias(cats);
        setBanco(delBanco);
        setAlternativas(alts.map((a) => a.id));
        if (tarea) {
          setNombre(tarea.nombre);
          setImagenUrl(tarea.imagenUrl);
          setFotoUrl(tarea.fotoUrl);
          setDescripcion(tarea.descripcion);
          setCategoriaId(tarea.categoriaId);
          setExplicacion(tarea.explicacion);
          setEnBanco(tarea.enBanco);
          setPasos(tarea.pasos.map((p) => ({ ...p, clave: siguienteClave.current++ })));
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
  }, [editando, tareaId, perfil.id]);

  function mostrarFallo(texto: string, campos: CampoFormulario[]) {
    setGuardando(false);
    setFallo({ texto, campos });
    scroll.current?.scrollTo({ y: 0, animated: true });
    AccessibilityInfo.announceForAccessibility(texto);
  }

  function anadirPaso() {
    if (pasos.length >= MAX_PASOS) return;
    const clave = siguienteClave.current++;
    setPasos([...pasos, { clave, texto: "", imagen_url: null }]);
    setPasoNuevo(clave);
  }

  function moverPaso(i: number, hacia: -1 | 1) {
    const j = i + hacia;
    if (j < 0 || j >= pasos.length) return;
    const nuevos = [...pasos];
    [nuevos[i], nuevos[j]] = [nuevos[j], nuevos[i]];
    setPasos(nuevos);
    AccessibilityInfo.announceForAccessibility(`Paso movido a la posición ${j + 1}`);
  }

  function cambiarPaso(clave: number, cambios: Partial<PasoFormulario>) {
    setPasos(pasos.map((p) => (p.clave === clave ? { ...p, ...cambios } : p)));
  }

  async function guardar() {
    if (guardando) return;
    const nombreLimpio = nombre.trim();
    if (!nombreLimpio) return mostrarFallo("Escribe el nombre de la tarea.", ["nombre"]);
    if (!categoriaId) return mostrarFallo("Elige una categoría.", ["categoria"]);
    if (explicacion === "imagenes" && pasos.some((p) => p.texto.trim() && !p.imagen_url)) {
      return mostrarFallo("Con «Imágenes» cada paso necesita su imagen. Pon una o cambia cómo se explica.", []);
    }

    const datos: DatosTarea = {
      nombre: nombreLimpio,
      descripcion,
      imagenUrl,
      fotoUrl,
      categoriaId,
      explicacion,
      enBanco,
      pasos: pasos.map(({ texto, imagen_url }) => ({ texto, imagen_url })),
    };
    // Si ha elegido alternativas pero la base de datos aún no tiene el plan B, se avisa ANTES de guardar
    // (así no se guarda la tarea a medias y se explica qué pasa, que no es un fallo de conexión)
    if (alternativas.length > 0 && !(await alternativasDisponibles())) {
      return mostrarFallo("El plan B todavía no está activado en la base de datos. Hay que ejecutar «npx supabase db reset». Mientras, quita las alternativas y guarda la tarea.", []);
    }
    setGuardando(true);
    setFallo(null);
    try {
      let id = tareaId;
      if (editando) await editarTarea(tareaId, datos);
      else id = await crearTarea(datos, perfil.id);
      await guardarAlternativas(id!, alternativas);
      guardada({ id: id!, nombre: nombreLimpio, enBanco, editada: editando });
    } catch {
      mostrarFallo("No se ha podido guardar la tarea. Revisa la conexión y vuelve a intentarlo.", []);
    }
  }

  // Las demás tareas del banco (una tarea no puede ser alternativa de sí misma)
  const opcionesAlternativa = banco.filter((t) => t.id !== tareaId);
  function alternar(id: number) {
    setAlternativas((actuales) => {
      if (actuales.includes(id)) return actuales.filter((x) => x !== id);
      return actuales.length >= MAX_ALTERNATIVAS ? actuales : [...actuales, id];
    });
  }

  const conError = (c: CampoFormulario) => !!fallo?.campos.includes(c);
  const ayudaExplicacion = EXPLICACIONES.find((e) => e.valor === explicacion)?.ayuda;
  const pasoEligiendo = typeof eligiendoImagen === "number" ? pasos.find((p) => p.clave === eligiendoImagen) : null;

  let cuerpo;
  if (cargando) {
    cuerpo = <ActivityIndicator size="large" color={colores.primario} style={{ marginTop: 48 }} />;
  } else if (errorCarga) {
    cuerpo = <Aviso titulo="No se ha podido cargar la tarea." detalle="Vuelve atrás e inténtalo otra vez." />;
  } else {
    cuerpo = (
      <View style={[{ gap: 28 }, columnas && { flexDirection: "row", gap: 40, alignItems: "flex-start" }]}>
        <View style={[{ gap: 24 }, columnas && { flex: 1.2 }]}>
          <Seccion titulo="Nombre e imagen">
            <View style={{ flexDirection: "row", gap: 16, alignItems: "flex-end" }}>
              <BotonImagen
                url={imagenUrl}
                tamano={96}
                etiqueta={imagenUrl ? "Cambiar la imagen de la tarea" : "Poner imagen a la tarea"}
                onPress={() => setEligiendoImagen("tarea")}
              />
              <Campo
                etiqueta="Nombre"
                obligatorio
                contenedor={{ flex: 1 }}
                conError={conError("nombre")}
                value={nombre}
                onChangeText={(t) => {
                  setNombre(t);
                  setFallo(null);
                }}
                maxLength={60}
                placeholder="Por ejemplo: Lavarse las manos"
              />
            </View>
            {imagenUrl ? (
              <Pressable onPress={() => setImagenUrl(null)} accessibilityRole="button" style={estilos.enlace}>
                <Text style={estilos.textoEnlace}>Quitar la imagen</Text>
              </Pressable>
            ) : null}
            <View style={{ flexDirection: "row", gap: 16, alignItems: "center" }}>
              <BotonImagen
                url={fotoUrl}
                tamano={72}
                etiqueta={fotoUrl ? "Cambiar la foto real" : "Poner una foto real"}
                onPress={() => setEligiendoImagen("foto")}
              />
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={estilos.etiqueta}>
                  Foto real <Text style={{ fontWeight: "400", color: colores.textoSuave }}>(opcional)</Text>
                </Text>
                <Text style={estilos.ayuda}>La ven los alumnos que eligen «Fotos reales» en sus ajustes.</Text>
                {fotoUrl ? (
                  <Pressable onPress={() => setFotoUrl(null)} accessibilityRole="button" style={estilos.enlace}>
                    <Text style={estilos.textoEnlace}>Quitar la foto</Text>
                  </Pressable>
                ) : null}
              </View>
            </View>
          </Seccion>

          <Seccion titulo="Descripción" opcional>
            <TextInput
              value={descripcion}
              onChangeText={setDescripcion}
              multiline
              maxLength={300}
              placeholder="Explica en una o dos frases qué hay que hacer"
              placeholderTextColor={colores.bordeCampo}
              accessibilityLabel="Descripción (opcional)"
              style={[estilos.areaTexto, sinContornoWeb]}
            />
          </Seccion>

          <Seccion titulo="Categoría" obligatoria>
            <View style={estilos.chips} accessibilityRole="radiogroup" accessibilityLabel="Categoría">
              {categorias.map((c) => (
                <ChipOpcion
                  key={c.id}
                  texto={c.nombre}
                  elegido={categoriaId === c.id}
                  onPress={() => {
                    setCategoriaId(c.id);
                    setFallo(null);
                  }}
                />
              ))}
            </View>
            {conError("categoria") ? <Text style={estilos.textoError}>Elige una categoría.</Text> : null}
          </Seccion>

          <Seccion titulo="Cómo se explica">
            <View style={estilos.chips} accessibilityRole="radiogroup" accessibilityLabel="Cómo se explica">
              {EXPLICACIONES.map((e) => (
                <ChipOpcion key={e.valor} texto={e.texto} detalle={e.ayuda} elegido={explicacion === e.valor} onPress={() => (setExplicacion(e.valor), setFallo(null))} />
              ))}
            </View>
            <Text style={estilos.ayuda}>{ayudaExplicacion}</Text>
          </Seccion>

          <Seccion titulo="Plan B: alternativas" opcional>
            <Text style={estilos.ayuda}>
              Tareas de tu banco que se pueden hacer si esta no sale (por ejemplo, si llueve). Elige hasta {MAX_ALTERNATIVAS}; el orden es el de preferencia.
            </Text>
            {opcionesAlternativa.length === 0 ? (
              <Nota>Todavía no tienes otras tareas en tu banco. Crea primero la alternativa y vuelve a esta tarea.</Nota>
            ) : (
              <View style={estilos.chips} accessibilityLabel="Tareas que pueden ser alternativa">
                {opcionesAlternativa.map((t) => {
                  const elegida = alternativas.includes(t.id);
                  return (
                    <ChipOpcion
                      key={t.id}
                      multiple
                      texto={elegida ? `${alternativas.indexOf(t.id) + 1}. ${t.nombre}` : t.nombre}
                      elegido={elegida}
                      onPress={() => alternar(t.id)}
                    />
                  );
                })}
              </View>
            )}
            {alternativas.length >= MAX_ALTERNATIVAS ? <Text style={estilos.ayuda}>Ya tiene {MAX_ALTERNATIVAS} alternativas, que es el máximo.</Text> : null}
          </Seccion>

          {!editando ? (
            <View style={estilos.interruptor}>
              <View style={{ flex: 1, gap: 4 }}>
                <Text style={estilos.etiqueta}>Guardar en mi banco de tareas</Text>
                <Text style={estilos.ayuda}>
                  {enBanco
                    ? "Podrás asignarla las veces que quieras."
                    : "Es para una sola vez: después de crearla eliges a quién y cuándo."}
                </Text>
              </View>
              <Switch
                value={enBanco}
                onValueChange={setEnBanco}
                accessibilityLabel="Guardar en mi banco de tareas"
                trackColor={{ true: colores.primario, false: colores.borde }}
                thumbColor={colores.tarjeta}
              />
            </View>
          ) : (
            <Nota>Los cambios se verán en todas las agendas donde esté asignada esta tarea.</Nota>
          )}
        </View>

        <View style={[{ gap: 12 }, columnas && { flex: 1 }]}>
          <Text style={estilos.etiqueta} accessibilityRole="header">
            Pasos <Text style={{ fontWeight: "400", color: colores.textoSuave }}>(opcional, máximo {MAX_PASOS})</Text>
          </Text>
          {pasos.map((p, i) => (
            <View key={p.clave} style={estilos.paso}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
                <BotonImagen
                  url={p.imagen_url}
                  tamano={56}
                  etiqueta={p.imagen_url ? `Cambiar la imagen del paso ${i + 1}` : `Poner imagen al paso ${i + 1}`}
                  onPress={() => setEligiendoImagen(p.clave)}
                />
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={estilos.numeroPaso} aria-hidden>
                    Paso {i + 1}
                  </Text>
                  <TextInput
                    value={p.texto}
                    onChangeText={(texto) => cambiarPaso(p.clave, { texto })}
                    autoFocus={p.clave === pasoNuevo}
                    maxLength={80}
                    placeholder="Escribe qué hay que hacer"
                    placeholderTextColor={colores.bordeCampo}
                    accessibilityLabel={`Paso ${i + 1}`}
                    style={[estilos.textoPaso, sinContornoWeb]}
                  />
                </View>
              </View>
              <View style={estilos.accionesPaso}>
                <BotonSecundario pequeno pictograma="subir" texto="Subir" etiqueta={`Subir el paso ${i + 1}`} desactivado={i === 0} onPress={() => moverPaso(i, -1)} />
                <BotonSecundario pequeno pictograma="bajar" texto="Bajar" etiqueta={`Bajar el paso ${i + 1}`} desactivado={i === pasos.length - 1} onPress={() => moverPaso(i, 1)} />
                <BotonSecundario pequeno peligro pictograma="papelera" texto="Eliminar" etiqueta={`Eliminar el paso ${i + 1}`} onPress={() => setPasos(pasos.filter((x) => x.clave !== p.clave))} />
              </View>
            </View>
          ))}
          {pasos.length < MAX_PASOS ? (
            <Pressable
              onPress={anadirPaso}
              accessibilityRole="button"
              accessibilityLabel="Añadir paso"
              style={({ pressed }) => [estilos.anadirPaso, pressed && { backgroundColor: colores.seleccionado }]}
            >
              <Text style={estilos.textoAnadirPaso}>+ Añadir paso</Text>
            </Pressable>
          ) : (
            <Text style={estilos.ayuda}>Ya tiene {MAX_PASOS} pasos, que es el máximo.</Text>
          )}
        </View>
      </View>
    );
  }

  const puedeGuardar = !cargando && !errorCarga;
  const textoGuardar = guardando ? "Guardando..." : editando ? "Guardar cambios" : enBanco ? "Crear tarea" : "Crear y asignar";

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
          {editando ? "Editar tarea" : "Crear tarea"}
        </Text>
        {fallo ? <Aviso titulo={fallo.texto} /> : null}
        {cuerpo}
      </ScrollView>

      <Pie ancha={ancha} izquierda={<Text style={estilos.ayuda}>* Campos obligatorios</Text>}>
        <BotonSecundario pictograma="no" texto="Cancelar" onPress={volver} estilo={!ancha && { flex: 1 }} />
        <BotonPrincipal pictograma="guardar" texto={textoGuardar} onPress={guardar} desactivado={!puedeGuardar} ocupado={guardando} estilo={!ancha && { flex: 1 }} />
      </Pie>

      <ImagenTarea
        visible={eligiendoImagen !== null}
        titulo={eligiendoImagen === "tarea" ? "Imagen de la tarea" : eligiendoImagen === "foto" ? "Foto real de la tarea" : "Imagen del paso"}
        busquedaInicial={eligiendoImagen === "tarea" || eligiendoImagen === "foto" ? nombre : (pasoEligiendo?.texto ?? "")}
        miId={perfil.id}
        cerrar={() => setEligiendoImagen(null)}
        elegida={(url) => {
          if (eligiendoImagen === "tarea") setImagenUrl(url);
          else if (eligiendoImagen === "foto") setFotoUrl(url);
          else if (typeof eligiendoImagen === "number") cambiarPaso(eligiendoImagen, { imagen_url: url });
          setEligiendoImagen(null);
          setFallo(null);
        }}
      />
    </KeyboardAvoidingView>
  );
}

function Seccion({ titulo, opcional, obligatoria, children }: { titulo: string; opcional?: boolean; obligatoria?: boolean; children: ReactNode }) {
  return (
    <View style={{ gap: 10 }}>
      <Text style={estilos.etiqueta} accessibilityRole="header">
        {titulo}
        {obligatoria ? " *" : ""}
        {opcional ? <Text style={{ fontWeight: "400", color: colores.textoSuave }}> (opcional)</Text> : null}
      </Text>
      {children}
    </View>
  );
}

// Cuadrado con la imagen elegida, o con "+ Imagen" si todavía no hay
function BotonImagen({ url, tamano, etiqueta, onPress }: { url: string | null; tamano: number; etiqueta: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={etiqueta}
      style={({ pressed }) => [
        estilos.botonImagen,
        { width: tamano, height: tamano },
        !url && { borderStyle: "dashed" },
        pressed && { borderColor: colores.primario },
      ]}
    >
      {url ? (
        <Image source={{ uri: url }} style={{ width: tamano - 4, height: tamano - 4 }} resizeMode="contain" />
      ) : (
        <Text style={[estilos.textoBotonImagen, tamano < 70 && { fontSize: 13 }]}>+ Imagen</Text>
      )}
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  contenido: { gap: 20, paddingTop: 32, paddingBottom: 32 },
  titulo: { fontSize: 38, fontWeight: "800", color: colores.texto, marginBottom: 4 },
  etiqueta: { fontSize: 18, fontWeight: "700", color: colores.texto },
  ayuda: { fontSize: 16, lineHeight: 23, color: colores.textoSuave },
  textoError: { fontSize: 16, fontWeight: "700", color: colores.error },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  enlace: { minHeight: 44, justifyContent: "center", alignSelf: "flex-start" },
  textoEnlace: { fontSize: 16, fontWeight: "700", color: colores.primario, textDecorationLine: "underline" },
  areaTexto: {
    minHeight: 96,
    padding: 16,
    fontSize: 18,
    color: colores.texto,
    textAlignVertical: "top",
    borderRadius: 16,
    borderWidth: 2,
    borderColor: colores.bordeCampo,
    backgroundColor: colores.tarjeta,
  },
  interruptor: {
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
    padding: 18,
    borderRadius: 18,
    borderWidth: 2,
    borderColor: colores.borde,
    backgroundColor: colores.tarjeta,
  },
  paso: { gap: 12, padding: 14, borderRadius: 18, borderWidth: 2, borderColor: colores.borde, backgroundColor: colores.tarjeta },
  numeroPaso: { fontSize: 15, fontWeight: "700", color: colores.primario },
  textoPaso: { fontSize: 19, color: colores.texto, paddingVertical: 4 },
  accionesPaso: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  anadirPaso: {
    minHeight: 56,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 18,
    borderWidth: 2,
    borderStyle: "dashed",
    borderColor: colores.primarioSuave,
  },
  textoAnadirPaso: { fontSize: 18, fontWeight: "700", color: colores.primario },
  botonImagen: {
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 16,
    borderWidth: 2,
    borderColor: colores.primarioSuave,
    backgroundColor: colores.tarjeta,
    overflow: "hidden",
  },
  textoBotonImagen: { fontSize: 15, fontWeight: "700", color: colores.primario, textAlign: "center" },
});
