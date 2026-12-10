// Alta de un usuario por el admin, en uno o dos pasos:
//   1. Rol, datos y lo propio de cada rol (aula del alumno, aulas del tutor, alumnos del familiar).
//   2. Solo para alumnos que entran con imágenes: su panel y su contraseña de imágenes.
// Al guardar llama a la Edge Function crear-usuario, que crea la cuenta y todo lo demás de una vez.
import { useEffect, useState } from "react";
import {
  AccessibilityInfo,
  ActivityIndicator,
  BackHandler,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from "react-native";
import { AulaAdmin, cargarAulas } from "../aulas";
import Avatar from "../componentes/Avatar";
import Aviso from "../componentes/Aviso";
import Campo, { sinContornoWeb } from "../componentes/Campo";
import Confirmacion from "../componentes/Confirmacion";
import { ChipOpcion, Nota, TarjetaOpcion, TituloPaso } from "../componentes/Seleccion";
import { ImagenContrasena, ImagenElegida, cargarImagenesComunes, elegirImagen, subirImagen } from "../imagenes";
import { Rol } from "../supabase";
import { colorAvatar, colores } from "../tema";
import { normalizar, unirNombres } from "../texto";
import { AlumnoBuscable, DatosAlta, cargarAlumnos, crearUsuario } from "../usuarios";
import { NombrePictograma } from "../pictogramas";
import ContrasenaImagenes from "./ContrasenaImagenes";
import { ResumenAlta } from "./UsuarioCreado";

const ROLES: { rol: Rol; texto: string; color: string; pictograma: NombrePictograma }[] = [
  { rol: "alumno", texto: "Estudiante", color: colores.alumno, pictograma: "alumno" },
  { rol: "tutor", texto: "Tutor", color: colores.adulto, pictograma: "adulto" },
  { rol: "familiar", texto: "Familiar", color: colores.familia, pictograma: "familia" },
  { rol: "admin", texto: "Administrador", color: colores.administracion, pictograma: "administracion" },
];
const NOMBRE_ROL: Record<Rol, string> = { alumno: "Estudiante", tutor: "Tutor", familiar: "Familiar", admin: "Administrador" };
const PARENTESCOS = ["Madre", "Padre", "Tutor legal", "Otro"];
const CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type CampoAlta = "foto" | "nombre" | "apellidos" | "email" | "password" | "aula" | "alumnos" | "parentesco";
type Errores = Partial<Record<CampoAlta, string>>;

export default function AltaUsuario({
  volver,
  creado,
  irAAulas,
}: {
  volver: () => void;
  creado: (resumen: ResumenAlta) => void;
  irAAulas: () => void;
}) {
  const { width } = useWindowDimensions();
  const ancha = width >= 1000; // tres columnas como en el diseño
  const media = width >= 700;

  const [paso, setPaso] = useState<"datos" | "contrasena">("datos");
  const [rol, setRol] = useState<Rol>("alumno");
  const [foto, setFoto] = useState<ImagenElegida | null>(null);
  const [nombre, setNombre] = useState("");
  const [apellidos, setApellidos] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [verPassword, setVerPassword] = useState(false);
  const [aulaId, setAulaId] = useState<number | null>(null); // alumno
  const [aulasTutor, setAulasTutor] = useState<number[]>([]);
  const [entrada, setEntrada] = useState<"imagenes" | "texto">("imagenes");
  const [vinculados, setVinculados] = useState<string[]>([]); // familiar
  const [parentesco, setParentesco] = useState<string | null>(null);
  const [otroParentesco, setOtroParentesco] = useState("");
  const [busqueda, setBusqueda] = useState("");
  const [panel, setPanel] = useState<ImagenContrasena[]>([]);
  const [secuencia, setSecuencia] = useState<number[]>([]);
  const [tamanoPanel, setTamanoPanel] = useState<4 | 6 | 9>(9); // cuántas imágenes verá el alumno al entrar

  const [aulas, setAulas] = useState<AulaAdmin[]>([]);
  const [alumnos, setAlumnos] = useState<AlumnoBuscable[]>([]);
  const [comunes, setComunes] = useState<ImagenContrasena[]>([]);
  const [cargando, setCargando] = useState(true);
  const [errorCarga, setErrorCarga] = useState(false);

  const [errores, setErrores] = useState<Errores>({});
  const [fallo, setFallo] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [preguntandoSalir, setPreguntandoSalir] = useState(false);

  async function cargar() {
    setCargando(true);
    setErrorCarga(false);
    try {
      const [a, al, c] = await Promise.all([cargarAulas(), cargarAlumnos(), cargarImagenesComunes()]);
      setAulas(a);
      setAlumnos(al);
      setComunes(c);
      setPanel(c.slice(0, 9));
    } catch {
      setErrorCarga(true);
    } finally {
      setCargando(false);
    }
  }

  useEffect(() => {
    cargar();
  }, []);

  const hayDatos = !!(nombre || apellidos || email || password || foto || vinculados.length || secuencia.length);

  function salir() {
    if (hayDatos && !guardando) setPreguntandoSalir(true);
    else volver();
  }

  // Botón atrás de Android: del paso 2 vuelve al 1; en el paso 1 pregunta antes de salir
  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      if (paso === "contrasena") setPaso("datos");
      else salir();
      return true;
    });
    return () => sub.remove();
  });

  // Un panel con menos imágenes es más fácil para algunos alumnos. Al bajar se quitan las últimas y al
  // subir se añaden imágenes comunes que no estén ya. La contraseña se queda solo con lo que sigue en el panel.
  function cambiarTamanoPanel(n: 4 | 6 | 9) {
    setTamanoPanel(n);
    setPanel((actual) => {
      if (actual.length >= n) return actual.slice(0, n);
      const usadas = new Set(actual.map((i) => i.id));
      const nuevas = comunes.filter((c) => !usadas.has(c.id)).slice(0, n - actual.length);
      return [...actual, ...nuevas];
    });
    setSecuencia((s) => s.filter((pos) => pos < n));
    setFallo(null);
  }

  function cambiarRol(r: Rol) {
    setRol(r);
    setErrores({});
    setFallo(null);
  }

  function limpiarError(campo: CampoAlta) {
    if (errores[campo]) setErrores({ ...errores, [campo]: undefined });
    setFallo(null);
  }

  async function ponerFoto(origen: "galeria" | "camara") {
    const imagen = await elegirImagen(origen);
    if (imagen) {
      setFoto(imagen);
      limpiarError("foto");
    }
  }

  function validar(): Errores {
    const e: Errores = {};
  // if (rol === "alumno" && !foto) e.foto = "Falta la foto. El alumno la pulsará para entrar.";
    if (!nombre.trim()) e.nombre = "Escribe el nombre.";
    if (!apellidos.trim()) e.apellidos = "Escribe los apellidos.";
    if (rol !== "alumno") {
      if (!email.trim()) e.email = "Escribe el correo.";
      else if (!CORREO.test(email.trim())) e.email = "Falta el final del correo. Ejemplo: nombre@colegio.es";
    }
    if ((rol !== "alumno" || entrada === "texto") && password.length < 8) {
      e.password = "La contraseña tiene que tener al menos 8 caracteres.";
    }
    if (rol === "alumno" && aulaId === null) e.aula = "Elige su aula.";
    if (rol === "familiar") {
      if (!vinculados.length) e.alumnos = "Añade al menos un estudiante.";
      if (!parentesco || (parentesco === "Otro" && !otroParentesco.trim())) e.parentesco = "Elige el parentesco.";
    }
    return e;
  }

  function mostrarErrores(e: Errores) {
    setErrores(e);
    const n = Object.values(e).filter(Boolean).length;
    const texto = n === 1 ? "Hay 1 dato por completar o corregir." : `Hay ${n} datos por completar o corregir.`;
    setFallo(texto);
    AccessibilityInfo.announceForAccessibility(`${texto} ${Object.values(e).join(" ")}`);
  }

  // Botón principal del paso 1: "Siguiente" (alumno con imágenes) o "Guardar usuario"
  function continuar() {
    const e = validar();
    if (Object.values(e).some(Boolean)) return mostrarErrores(e);
    if (rol === "alumno" && entrada === "imagenes") {
      if (panel.length < tamanoPanel) {
        setFallo(`El centro todavía no tiene ${tamanoPanel} imágenes comunes. Añade imágenes propias o pide que se carguen las comunes.`);
      }
      setPaso("contrasena");
      return;
    }
    guardar();
  }

  async function guardar() {
    if (guardando) return;
    if (rol === "alumno" && entrada === "imagenes") {
      if (panel.length !== tamanoPanel) return setFallo(`El panel tiene que tener ${tamanoPanel} imágenes.`);
      if (secuencia.length < 3) return setFallo("Pulsa al menos 3 imágenes para la contraseña.");
    }
    setGuardando(true);
    setFallo(null);
    try {
      const datos: DatosAlta = { rol, nombre: nombre.trim(), apellidos: apellidos.trim() };
      if (foto) datos.foto_url = await subirImagen("usuarios", foto);
      if (rol !== "alumno") {
        datos.email = email.trim().toLowerCase();
        datos.password = password;
      }
      if (rol === "tutor") datos.aulas = aulasTutor;
      if (rol === "familiar") {
        datos.alumnos = vinculados;
        datos.parentesco = parentesco === "Otro" ? otroParentesco.trim() : parentesco!;
      }
      if (rol === "alumno") {
        datos.aula_id = aulaId!;
        if (entrada === "texto") datos.password = password;
        else {
          datos.panel = panel.map((p) => p.id ?? { nombre: p.nombre, imagen_url: p.imagen_url });
          datos.secuencia_posiciones = secuencia.map((s) => s + 1);
        }
      }
      await crearUsuario(datos);
      creado(resumen());
    } catch (e) {
      const texto = e instanceof Error ? e.message : "No se ha podido crear el usuario.";
      setFallo(texto);
      AccessibilityInfo.announceForAccessibility(texto);
    } finally {
      setGuardando(false);
    }
  }

  function resumen(): ResumenAlta {
    const filas = [
      { etiqueta: "Nombre", valor: `${nombre.trim()} ${apellidos.trim()}` },
      { etiqueta: "Rol", valor: NOMBRE_ROL[rol] },
    ];
    if (rol === "alumno") {
      filas.push({ etiqueta: "Aula", valor: aulas.find((a) => a.id === aulaId)?.nombre ?? "" });
      filas.push({ etiqueta: "Entra con", valor: entrada === "imagenes" ? "Imágenes" : "Texto" });
    } else {
      filas.push({ etiqueta: "Correo", valor: email.trim().toLowerCase() });
    }
    if (rol === "tutor") {
      const nombres = aulas.filter((a) => aulasTutor.includes(a.id)).map((a) => a.nombre);
      filas.push({ etiqueta: "Aulas", valor: nombres.length ? unirNombres(nombres) : "Ninguna por ahora" });
    }
    if (rol === "familiar") {
      const nombres = alumnos.filter((a) => vinculados.includes(a.id)).map((a) => `${a.nombre} ${a.apellidos}`);
      filas.push({ etiqueta: "Familiar de", valor: unirNombres(nombres) });
    }
    return { nombre: nombre.trim(), filas };
  }

  // ---------- Contenido ----------

  if (cargando) {
    return (
      <View style={estilos.centro}>
        <ActivityIndicator size="large" color={colores.primario} />
      </View>
    );
  }
  if (errorCarga) {
    return (
      <View style={[estilos.centro, { gap: 16 }]}>
        <Text style={[estilos.texto, { color: colores.error, fontWeight: "700" }]}>No se han podido cargar las aulas y los alumnos.</Text>
        <Pressable onPress={cargar} accessibilityRole="button" style={estilos.botonSecundario}>
          <Text style={estilos.textoSecundario}>Reintentar</Text>
        </Pressable>
        <Pressable onPress={volver} accessibilityRole="button" style={estilos.botonSecundario}>
          <Text style={estilos.textoSecundario}>Volver</Text>
        </Pressable>
      </View>
    );
  }

  const conImagenes = rol === "alumno" && entrada === "imagenes";
  const textoBoton = guardando ? "Guardando..." : paso === "datos" && conImagenes ? "Siguiente" : "Guardar usuario";

  const columnaRol = (
    <View style={[{ gap: 14 }, ancha && { flex: 1 }]}>
      <TituloPaso numero={1} texto="¿Qué rol tiene?" />
      <View style={[{ gap: 14 }, !ancha && media && estilos.filaRoles]} accessibilityRole="radiogroup">
        {ROLES.map((r) => (
          <View key={r.rol} style={!ancha && media ? { flexBasis: "47%", flexGrow: 1 } : undefined}>
            <TarjetaOpcion titulo={r.texto} pictograma={r.pictograma} color={r.color} elegida={rol === r.rol} onPress={() => cambiarRol(r.rol)} />
          </View>
        ))}
      </View>
    </View>
  );

  const columnaDatos = (
    <View style={[{ gap: 18 }, ancha && { flex: 1.4 }]}>
      <TituloPaso numero={2} texto="Sus datos" />
      <SelectorFoto
        foto={foto}
        obligatoria={rol === "alumno"}
        error={errores.foto}
        elegir={ponerFoto}
        quitar={() => setFoto(null)}
      />
      <View style={[{ gap: 18 }, media && { flexDirection: "row" }]}>
        <Campo
          contenedor={{ flex: 1 }}
          etiqueta="Nombre"
          obligatorio
          value={nombre}
          onChangeText={(t) => {
            setNombre(t);
            limpiarError("nombre");
          }}
          conError={!!errores.nombre}
          autoCapitalize="words"
          maxLength={40}
        />
        <Campo
          contenedor={{ flex: 1 }}
          etiqueta="Apellidos"
          obligatorio
          value={apellidos}
          onChangeText={(t) => {
            setApellidos(t);
            limpiarError("apellidos");
          }}
          conError={!!errores.apellidos}
          autoCapitalize="words"
          maxLength={60}
        />
      </View>
      <ErrorCampo texto={errores.nombre ?? errores.apellidos} />

      {rol !== "alumno" ? (
        <>
          <View style={{ gap: 8 }}>
            <Campo
              etiqueta="Correo electrónico"
              obligatorio
              value={email}
              onChangeText={(t) => {
                setEmail(t);
                limpiarError("email");
              }}
              conError={!!errores.email}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="off"
              placeholder="nombre@colegio.es"
            />
            <ErrorCampo texto={errores.email} />
          </View>
          <CampoPassword
            valor={password}
            cambiar={(t) => {
              setPassword(t);
              limpiarError("password");
            }}
            ver={verPassword}
            cambiarVer={() => setVerPassword(!verPassword)}
            error={errores.password}
          />
        </>
      ) : (
        <View style={{ gap: 10 }}>
          <Text style={estilos.etiqueta}>Aula *</Text>
          {aulas.length ? (
            <View style={estilos.chips} accessibilityRole="radiogroup" accessibilityLabel="Aula">
              {aulas.map((a) => (
                <ChipOpcion
                  key={a.id}
                  texto={a.nombre}
                  color={a.color}
                  elegido={aulaId === a.id}
                  onPress={() => {
                    setAulaId(a.id);
                    limpiarError("aula");
                  }}
                />
              ))}
            </View>
          ) : (
            <SinAulas irAAulas={irAAulas} texto="Todavía no hay aulas. Crea primero el aula del alumno." />
          )}
          <ErrorCampo texto={errores.aula} />
        </View>
      )}
    </View>
  );

  let columnaTercera;
  if (rol === "alumno") {
    columnaTercera = (
      <View style={[{ gap: 16 }, ancha && { flex: 1.4 }]}>
        <TituloPaso numero={3} texto="¿Cómo entra?" />
        <View style={[estilos.filaRoles, { flexWrap: "nowrap" }]} accessibilityRole="radiogroup">
          <TarjetaOpcion
            vertical
            titulo="Con texto"
            pictograma="leer"
            subtitulo="Para quien lee y escribe"
            color={colores.okFondo}
            elegida={entrada === "texto"}
            onPress={() => setEntrada("texto")}
          />
          <TarjetaOpcion
            vertical
            titulo="Con imágenes"
            pictograma="imagen"
            subtitulo="Sin leer ni escribir"
            color={colores.peligroSuave}
            elegida={entrada === "imagenes"}
            onPress={() => setEntrada("imagenes")}
          />
        </View>
        {entrada === "imagenes" ? (
          <>
            <Text style={estilos.etiquetaTamano}>¿Cuántas imágenes verá al entrar?</Text>
            <View style={estilos.opcionesTamano} accessibilityRole="radiogroup" accessibilityLabel="Número de imágenes del panel">
              {([4, 6, 9] as const).map((n) => (
                <ChipOpcion
                  key={n}
                  texto={`${n} imágenes`}
                  detalle={n === 4 ? "Panel más sencillo" : n === 9 ? "Panel completo" : undefined}
                  elegido={tamanoPanel === n}
                  onPress={() => cambiarTamanoPanel(n)}
                />
              ))}
            </View>
            <Nota>
              Con imágenes, en el siguiente paso eliges las {tamanoPanel} imágenes de su panel y la secuencia de 3 o 4 que pulsará para entrar.
              {tamanoPanel === 4 ? " Con 4 imágenes la contraseña es más fácil de adivinar." : ""}
            </Nota>
          </>
        ) : (
          <CampoPassword
            valor={password}
            cambiar={(t) => {
              setPassword(t);
              limpiarError("password");
            }}
            ver={verPassword}
            cambiarVer={() => setVerPassword(!verPassword)}
            error={errores.password}
          />
        )}
      </View>
    );
  } else if (rol === "tutor") {
    columnaTercera = (
      <View style={[{ gap: 14 }, ancha && { flex: 1.4 }]}>
        <TituloPaso numero={3} texto="¿Qué aulas lleva?" />
        {aulas.length ? (
          <>
            <View style={estilos.chips}>
              {aulas.map((a) => (
                <ChipOpcion
                  key={a.id}
                  multiple
                  texto={a.nombre}
                  color={a.color}
                  elegido={aulasTutor.includes(a.id)}
                  detalle={a.tutor ? `Ahora la lleva ${a.tutor}` : "Ahora no tiene tutor"}
                  onPress={() =>
                    setAulasTutor(aulasTutor.includes(a.id) ? aulasTutor.filter((x) => x !== a.id) : [...aulasTutor, a.id])
                  }
                />
              ))}
            </View>
            <Text style={estilos.ayuda}>Puede llevar más de un aula, o ninguna por ahora.</Text>
            {aulas
              .filter((a) => aulasTutor.includes(a.id) && a.tutor)
              .map((a) => (
                <Nota key={a.id}>
                  Ahora {a.nombre} la lleva {a.tutor}. Al guardar, pasará a llevarla {nombre.trim() || "este tutor"}.
                </Nota>
              ))}
          </>
        ) : (
          <Nota>Todavía no hay aulas. Puedes guardar el tutor ahora y elegirlo después al crear el aula en Aulas.</Nota>
        )}
      </View>
    );
  } else if (rol === "familiar") {
    const q = normalizar(busqueda);
    const encontrados =
      q.length >= 3 ? alumnos.filter((a) => normalizar(`${a.nombre} ${a.apellidos}`).includes(q)).slice(0, 6) : [];
    const elegidos = alumnos.filter((a) => vinculados.includes(a.id));
    columnaTercera = (
      <View style={[{ gap: 14 }, ancha && { flex: 1.4 }]}>
        <TituloPaso numero={3} texto="¿De quién es familiar?" />
        <Text style={estilos.etiqueta}>Buscar alumno</Text>
        <TextInput
          value={busqueda}
          onChangeText={setBusqueda}
          placeholder="Nombre o apellido"
          placeholderTextColor={colores.bordeCampo}
          accessibilityLabel="Buscar alumno"
          autoCorrect={false}
          style={[estilos.buscador, errores.alumnos && { borderColor: colores.error }, sinContornoWeb]}
        />
        <Text style={estilos.ayuda}>Escribe al menos 3 letras del nombre o del apellido.</Text>
        {q.length >= 3 ? (
          <View style={estilos.resultados}>
            {encontrados.length ? (
              encontrados.map((a, i) => {
                const anadido = vinculados.includes(a.id);
                return (
                  <View key={a.id} style={[estilos.resultado, i > 0 && estilos.separador]}>
                    <Avatar tamano={48} color={colorAvatar(a.id)} fotoUrl={a.foto_url} />
                    <View style={{ flex: 1 }}>
                      <Text style={estilos.nombreAlumno}>
                        {a.nombre} {a.apellidos}
                      </Text>
                      <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                        {a.color ? <View style={[estilos.punto, { backgroundColor: a.color }]} /> : null}
                        <Text style={estilos.ayuda}>{a.aula}</Text>
                      </View>
                    </View>
                    <Pressable
                      onPress={() => {
                        setVinculados(anadido ? vinculados.filter((x) => x !== a.id) : [...vinculados, a.id]);
                        limpiarError("alumnos");
                      }}
                      accessibilityRole="button"
                      accessibilityLabel={anadido ? `Quitar a ${a.nombre}` : `Añadir a ${a.nombre}`}
                      style={[estilos.botonAnadir, anadido && { backgroundColor: colores.seleccionado, borderColor: colores.seleccionado }]}
                    >
                      <Text style={estilos.textoAnadir}>{anadido ? "✓ Añadido" : "+ Añadir"}</Text>
                    </Pressable>
                  </View>
                );
              })
            ) : (
              <Text style={[estilos.ayuda, { padding: 16 }]}>No hay alumnos con ese nombre.</Text>
            )}
          </View>
        ) : null}

        <Text style={estilos.etiqueta}>
          Alumnos vinculados <Text style={estilos.ayuda}>({elegidos.length})</Text>
        </Text>
        {elegidos.length ? (
          <View style={estilos.chips}>
            {elegidos.map((a) => (
              <Pressable
                key={a.id}
                onPress={() => setVinculados(vinculados.filter((x) => x !== a.id))}
                accessibilityRole="button"
                accessibilityLabel={`Quitar a ${a.nombre} ${a.apellidos}`}
                style={estilos.vinculado}
              >
                <Text style={estilos.textoChip}>
                  {a.nombre} {a.apellidos}
                </Text>
                <Text style={[estilos.textoChip, { color: colores.primario }]}>✕</Text>
              </Pressable>
            ))}
          </View>
        ) : (
          <Text style={estilos.ayuda}>Ninguno todavía.</Text>
        )}
        <ErrorCampo texto={errores.alumnos} />

        <Text style={estilos.etiqueta}>Parentesco *</Text>
        <View style={estilos.chips} accessibilityRole="radiogroup" accessibilityLabel="Parentesco">
          {PARENTESCOS.map((p) => (
            <ChipOpcion
              key={p}
              texto={p}
              elegido={parentesco === p}
              onPress={() => {
                setParentesco(p);
                limpiarError("parentesco");
              }}
            />
          ))}
        </View>
        {parentesco === "Otro" ? (
          <Campo etiqueta="¿Cuál?" value={otroParentesco} onChangeText={setOtroParentesco} maxLength={30} placeholder="Abuela, tío..." />
        ) : null}
        <ErrorCampo texto={errores.parentesco} />
      </View>
    );
  } else {
    columnaTercera = (
      <View style={[{ gap: 14 }, ancha && { flex: 1.4 }]}>
        <TituloPaso numero={3} texto="¿Qué puede hacer?" />
        <Nota>
          Un administrador puede crear y eliminar usuarios y aulas. Dale este rol solo a quien gestione la aplicación en el centro.
        </Nota>
      </View>
    );
  }

  return (
    <View style={{ flex: 1 }}>
      <View style={[estilos.cabecera, { paddingHorizontal: media ? 44 : 20 }]}>
        <Pressable
          onPress={() => (paso === "contrasena" ? setPaso("datos") : salir())}
          accessibilityRole="button"
          accessibilityLabel="Volver"
          style={({ pressed }) => [estilos.volver, pressed && { borderColor: colores.primario }]}
        >
          <Text style={estilos.textoVolver}>‹ Volver</Text>
        </Pressable>
        <Text style={[estilos.titulo, !media && { fontSize: 28 }]} accessibilityRole="header">
          {paso === "contrasena" ? `Contraseña de ${nombre.trim()}` : "Nuevo usuario"}
        </Text>
      </View>

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView
          contentContainerStyle={{ padding: media ? 44 : 20, paddingTop: 12, gap: 32 }}
          keyboardShouldPersistTaps="handled"
        >
          {paso === "datos" ? (
            <View style={[{ gap: 36 }, ancha && { flexDirection: "row", alignItems: "flex-start" }]}>
              {columnaRol}
              {columnaDatos}
              {columnaTercera}
            </View>
          ) : (
            <ContrasenaImagenes
              nombreAlumno={nombre.trim()}
              panel={panel}
              secuencia={secuencia}
              comunes={comunes}
              ancha={ancha}
              cambiarPanel={setPanel}
              cambiarSecuencia={setSecuencia}
            />
          )}
          {fallo ? <Aviso titulo={fallo} /> : null}
        </ScrollView>
      </KeyboardAvoidingView>

      <View style={[estilos.pie, { paddingHorizontal: media ? 44 : 20 }]}>
        <Pressable
          onPress={salir}
          disabled={guardando}
          accessibilityRole="button"
          style={({ pressed }) => [estilos.botonPie, estilos.botonCancelar, pressed && { backgroundColor: colores.seleccionado }]}
        >
          <Text style={estilos.textoCancelar}>Cancelar</Text>
        </Pressable>
        <Pressable
          onPress={paso === "datos" ? continuar : guardar}
          disabled={guardando}
          accessibilityRole="button"
          accessibilityState={{ disabled: guardando, busy: guardando }}
          style={({ pressed }) => [estilos.botonPie, estilos.botonGuardar, (pressed || guardando) && { opacity: 0.8 }]}
        >
          {guardando ? <ActivityIndicator color={colores.primarioTexto} /> : null}
          <Text style={estilos.textoGuardar}>{textoBoton}</Text>
        </Pressable>
      </View>

      <Confirmacion
        visible={preguntandoSalir}
        titulo="¿Salir sin guardar?"
        texto="Se perderán los datos que has escrito de este usuario."
        textoConfirmar="Sí, salir"
        textoOcupado="Saliendo..."
        confirmar={() => {
          setPreguntandoSalir(false);
          volver();
        }}
        cancelar={() => setPreguntandoSalir(false)}
      />
    </View>
  );
}

function ErrorCampo({ texto }: { texto?: string }) {
  if (!texto) return null;
  return <Text style={estilos.error}>⚠ {texto}</Text>;
}

function SinAulas({ texto, irAAulas }: { texto: string; irAAulas: () => void }) {
  return (
    <View style={{ gap: 10, alignItems: "flex-start" }}>
      <Nota>{texto}</Nota>
      <Pressable onPress={irAAulas} accessibilityRole="button" style={estilos.botonSecundario}>
        <Text style={estilos.textoSecundario}>Ir a Aulas</Text>
      </Pressable>
    </View>
  );
}

function CampoPassword({
  valor,
  cambiar,
  ver,
  cambiarVer,
  error,
}: {
  valor: string;
  cambiar: (t: string) => void;
  ver: boolean;
  cambiarVer: () => void;
  error?: string;
}) {
  return (
    <View style={{ gap: 8 }}>
      <Campo
        etiqueta="Contraseña"
        obligatorio
        value={valor}
        onChangeText={cambiar}
        conError={!!error}
        secureTextEntry={!ver}
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="new-password"
        textContentType="newPassword"
        accesorio={
          <Pressable
            onPress={cambiarVer}
            accessibilityRole="button"
            accessibilityLabel={ver ? "Ocultar contraseña" : "Mostrar contraseña"}
            hitSlop={8}
            style={{ minHeight: 48, justifyContent: "center" }}
          >
            <Text style={estilos.textoVer}>{ver ? "Ocultar" : "Ver"}</Text>
          </Pressable>
        }
      />
      {error ? <ErrorCampo texto={error} /> : <Text style={estilos.ayuda}>Mínimo 8 caracteres.</Text>}
    </View>
  );
}

function SelectorFoto({
  foto,
  obligatoria,
  error,
  elegir,
  quitar,
}: {
  foto: ImagenElegida | null;
  obligatoria: boolean;
  error?: string;
  elegir: (origen: "galeria" | "camara") => void;
  quitar: () => void;
}) {
  return (
    <View style={{ gap: 8 }}>
      <View style={estilos.foto}>
        <Pressable
          onPress={() => elegir("galeria")}
          accessibilityRole="button"
          accessibilityLabel={foto ? "Cambiar la foto" : "Elegir una foto de la galería"}
          style={[estilos.circuloFoto, error && { borderColor: colores.error }, foto && { borderStyle: "solid" }]}
        >
          {foto ? (
            <Image source={{ uri: foto.uri }} style={estilos.imagenFoto} />
          ) : (
            <Text style={estilos.textoFoto}>Foto</Text>
          )}
        </Pressable>
        <View style={{ flex: 1, gap: 6 }}>
          <Text style={estilos.etiqueta}>{obligatoria ? "Foto *" : "Foto (opcional)"}</Text>
          <Text style={estilos.ayuda}>
            {obligatoria ? "Obligatoria. El alumno la pulsará para entrar." : "Ayuda a reconocerle en la aplicación."}
          </Text>
          <View style={estilos.chips}>
            <Pressable onPress={() => elegir("galeria")} accessibilityRole="button" style={estilos.botonFoto}>
              <Text style={estilos.textoAnadir}>Galería</Text>
            </Pressable>
            <Pressable onPress={() => elegir("camara")} accessibilityRole="button" style={estilos.botonFoto}>
              <Text style={estilos.textoAnadir}>Hacer foto</Text>
            </Pressable>
            {foto ? (
              <Pressable onPress={quitar} accessibilityRole="button" style={estilos.botonFoto}>
                <Text style={[estilos.textoAnadir, { color: colores.error }]}>Quitar</Text>
              </Pressable>
            ) : null}
          </View>
        </View>
      </View>
      <ErrorCampo texto={error} />
    </View>
  );
}

const estilos = StyleSheet.create({
  etiquetaTamano: { fontSize: 18, fontWeight: "700", color: colores.texto },
  opcionesTamano: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  centro: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24 },
  texto: { fontSize: 18, color: colores.textoSuave, textAlign: "center" },
  cabecera: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 20, paddingTop: 32, paddingBottom: 8 },
  volver: {
    minHeight: 52,
    paddingHorizontal: 22,
    justifyContent: "center",
    borderRadius: 26,
    borderWidth: 2,
    borderColor: colores.borde,
    backgroundColor: colores.tarjeta,
  },
  textoVolver: { fontSize: 19, fontWeight: "700", color: colores.primario },
  titulo: { flexShrink: 1, fontSize: 36, fontWeight: "800", color: colores.texto },
  filaRoles: { flexDirection: "row", flexWrap: "wrap", gap: 14 },
  etiqueta: { fontSize: 18, fontWeight: "700", color: colores.texto },
  ayuda: { fontSize: 15, fontWeight: "400", color: colores.textoSuave },
  error: { fontSize: 16, fontWeight: "700", color: colores.error },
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
  resultados: { borderRadius: 18, borderWidth: 2, borderColor: colores.borde, backgroundColor: colores.tarjeta },
  resultado: { flexDirection: "row", alignItems: "center", gap: 12, padding: 12 },
  separador: { borderTopWidth: 1, borderColor: colores.borde },
  nombreAlumno: { fontSize: 17, fontWeight: "700", color: colores.texto },
  punto: { width: 14, height: 14, borderRadius: 7 },
  botonAnadir: {
    minHeight: 48,
    paddingHorizontal: 16,
    justifyContent: "center",
    borderRadius: 24,
    borderWidth: 2,
    borderColor: colores.primario,
    backgroundColor: colores.tarjeta,
  },
  textoAnadir: { fontSize: 16, fontWeight: "700", color: colores.primario },
  vinculado: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    minHeight: 50,
    paddingHorizontal: 18,
    borderRadius: 25,
    borderWidth: 3,
    borderColor: colores.primario,
    backgroundColor: colores.seleccionado,
  },
  textoChip: { fontSize: 17, fontWeight: "700", color: colores.texto },
  foto: { flexDirection: "row", alignItems: "center", gap: 18 },
  circuloFoto: {
    width: 104,
    height: 104,
    borderRadius: 52,
    borderWidth: 2,
    borderStyle: "dashed",
    borderColor: colores.primario,
    backgroundColor: colores.tarjeta,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
  },
  imagenFoto: { width: 104, height: 104 },
  textoFoto: { fontSize: 16, fontWeight: "700", color: colores.primario },
  botonFoto: {
    minHeight: 44,
    paddingHorizontal: 14,
    justifyContent: "center",
    borderRadius: 22,
    borderWidth: 2,
    borderColor: colores.borde,
    backgroundColor: colores.tarjeta,
  },
  textoVer: { fontSize: 18, fontWeight: "700", color: colores.primario },
  pie: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "flex-end",
    gap: 14,
    paddingVertical: 18,
    borderTopWidth: 2,
    borderColor: colores.borde,
    backgroundColor: colores.fondo,
  },
  botonPie: {
    flexDirection: "row",
    gap: 10,
    flexGrow: 1,
    maxWidth: 380,
    minWidth: 160,
    minHeight: 60,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 18,
  },
  botonCancelar: { borderWidth: 2, borderColor: colores.primario, backgroundColor: colores.tarjeta },
  textoCancelar: { fontSize: 19, fontWeight: "700", color: colores.primario },
  botonGuardar: { backgroundColor: colores.primario },
  textoGuardar: { fontSize: 19, fontWeight: "800", color: colores.primarioTexto },
  botonSecundario: {
    minHeight: 48,
    paddingHorizontal: 18,
    justifyContent: "center",
    borderRadius: 14,
    borderWidth: 2,
    borderColor: colores.primario,
    backgroundColor: colores.tarjeta,
  },
  textoSecundario: { fontSize: 17, fontWeight: "700", color: colores.primario },
});
