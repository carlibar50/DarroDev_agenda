// Todo lo que ven el tutor y el familiar después de entrar: el menú y, a la derecha, la pantalla elegida.
//  - Inicio: el tutor ve sus alumnos (MisAlumnos) y el familiar las tareas en casa de hoy (InicioFamiliar).
//  - Banco de tareas, Crear tarea y Asignar tarea son iguales para los dos; cambia a quién se puede
//    asignar (el tutor a los alumnos de sus aulas, el familiar a sus hijos).
// Los adultos no tienen agenda propia: la agenda es solo para los alumnos.
import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, BackHandler, Pressable, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import MenuLateral, { BarraSuperior, OpcionMenu } from "../componentes/MenuLateral";
import { Perfil, supabase } from "../supabase";
import { MiAlumno, MiAula, cargarMisAlumnos, cargarMisAulas } from "../tareas";
import { colores } from "../tema";
import { unirNombres } from "../texto";
import AsignarTarea from "./AsignarTarea";
import BancoTareas from "./BancoTareas";
import CrearTarea from "./CrearTarea";
import InicioFamiliar from "./InicioFamiliar";
import MisAlumnos from "./MisAlumnos";
import PerfilAlumno from "./PerfilAlumno";
import PreferenciasAlumno from "./PreferenciasAlumno";

type Vista =
  | { tipo: "inicio" }
  | { tipo: "banco" }
  | { tipo: "perfil"; alumnoId: string }
  | { tipo: "preferencias"; alumnoId: string }
  | { tipo: "crear"; tareaId?: number; vuelta: "inicio" | "banco" }
  | { tipo: "asignar"; tareaId?: number; alumnos?: string[]; asignacionId?: number; vuelta: "inicio" | "banco" };

export default function PanelAdulto({ perfil, salir }: { perfil: Perfil; salir: () => void }) {
  const { width } = useWindowDimensions();
  const ancha = width >= 900;
  const esTutor = perfil.rol === "tutor";

  const [alumnos, setAlumnos] = useState<MiAlumno[] | null>(null);
  const [aulas, setAulas] = useState<MiAula[]>([]);
  const [errorAlumnos, setErrorAlumnos] = useState(false);
  const [vista, setVista] = useState<Vista>({ tipo: "inicio" });
  const [aviso, setAviso] = useState<string | null>(null);
  const [n, setN] = useState(0); // cambia al abrir un formulario para que empiece de cero

  const cargar = useCallback(async () => {
    setErrorAlumnos(false);
    setAlumnos(null);
    try {
      const [a, au] = await Promise.all([cargarMisAlumnos(), cargarMisAulas(perfil.id, perfil.rol)]);
      setAulas(au);
      // El tutor solo asigna a los alumnos de sus aulas (la RLS ya lo filtra, esto es por si acaso)
      setAlumnos(esTutor ? a.filter((x) => au.some((aula) => aula.id === x.aula_id)) : a);
    } catch {
      setErrorAlumnos(true);
      setAlumnos([]);
    }
  }, [perfil.id, perfil.rol, esTutor]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  function ir(v: Vista, mensaje: string | null = null) {
    setAviso(mensaje);
    setN((x) => x + 1);
    setVista(v);
  }

  const volver = useCallback(() => {
    setAviso(null);
    setVista((v) =>
      v.tipo === "crear" || v.tipo === "asignar" ? { tipo: v.vuelta } : v.tipo === "preferencias" ? { tipo: "perfil", alumnoId: v.alumnoId } : { tipo: "inicio" }
    );
  }, []);

  // Botón atrás de Android: desde cualquier pantalla vuelve a la anterior
  useEffect(() => {
    if (vista.tipo === "inicio") return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      volver();
      return true;
    });
    return () => sub.remove();
  }, [vista.tipo, volver]);

  async function cerrarSesion() {
    await supabase.auth.signOut();
    salir();
  }

  const desde = vista.tipo === "banco" ? "banco" : "inicio";
  const crear = () => ir({ tipo: "crear", vuelta: desde });
  const asignar = (opciones: { tareaId?: number; alumnos?: string[] } = {}) => ir({ tipo: "asignar", vuelta: desde, ...opciones });

  let contenido;
  if (vista.tipo === "banco") {
    contenido = (
      <BancoTareas
        key={n}
        perfil={perfil}
        ancha={ancha}
        aviso={aviso}
        crear={crear}
        editar={(id) => ir({ tipo: "crear", tareaId: id, vuelta: "banco" })}
        asignar={(id) => asignar({ tareaId: id })}
      />
    );
  } else if (vista.tipo === "crear") {
    contenido = (
      <CrearTarea
        key={n}
        perfil={perfil}
        tareaId={vista.tareaId}
        ancha={ancha}
        volver={volver}
        guardada={(r) => {
          if (r.editada) ir({ tipo: "banco" }, `Se han guardado los cambios de «${r.nombre}».`);
          else if (r.enBanco) ir({ tipo: "banco" }, `Se ha guardado «${r.nombre}» en tu banco. Pulsa «Asignar» para ponerla en una agenda.`);
          else ir({ tipo: "asignar", tareaId: r.id, vuelta: vista.vuelta }); // de un solo uso: se asigna ya
        }}
      />
    );
  } else if (vista.tipo === "asignar" && alumnos === null) {
    contenido = <ActivityIndicator size="large" color={colores.primario} style={{ marginTop: 64 }} />;
  } else if (vista.tipo === "asignar") {
    contenido = (
      <AsignarTarea
        key={n}
        perfil={perfil}
        alumnos={alumnos ?? []}
        aulas={aulas}
        tareaInicial={vista.tareaId}
        alumnosIniciales={vista.alumnos}
        asignacionId={vista.asignacionId}
        ancha={ancha}
        volver={volver}
        asignada={(mensaje) => ir({ tipo: "inicio" }, mensaje)}
      />
    );
  } else if (vista.tipo === "perfil" && alumnos === null) {
    contenido = <ActivityIndicator size="large" color={colores.primario} style={{ marginTop: 64 }} />;
  } else if (vista.tipo === "perfil" && alumnos?.some((a) => a.id === vista.alumnoId)) {
    const alumno = alumnos.find((a) => a.id === vista.alumnoId)!;
    contenido = (
      <PerfilAlumno
        key={n}
        perfil={perfil}
        alumno={alumno}
        aula={aulas.find((a) => a.id === alumno.aula_id)}
        ancha={ancha}
        volver={volver}
        asignar={(ids) => asignar({ alumnos: ids })}
        cambiarHorario={(asignacionId) => ir({ tipo: "asignar", asignacionId, vuelta: "inicio" })}
        preferencias={esTutor ? () => ir({ tipo: "preferencias", alumnoId: alumno.id }) : undefined}
      />
    );
  } else if (vista.tipo === "preferencias" && esTutor && alumnos?.some((a) => a.id === vista.alumnoId)) {
    contenido = <PreferenciasAlumno key={n} alumno={alumnos.find((a) => a.id === vista.alumnoId)!} ancha={ancha} volver={volver} />;
  } else if (esTutor) {
    contenido = (
      <MisAlumnos
        perfil={perfil}
        alumnos={alumnos}
        aulas={aulas}
        error={errorAlumnos}
        reintentar={cargar}
        aviso={aviso}
        ancha={ancha}
        crear={crear}
        asignar={(ids) => asignar({ alumnos: ids })}
        verPerfil={(id) => ir({ tipo: "perfil", alumnoId: id })}
      />
    );
  } else {
    contenido = (
      <InicioFamiliar
        perfil={perfil}
        alumnos={alumnos}
        errorAlumnos={errorAlumnos}
        reintentar={cargar}
        aviso={aviso}
        ancha={ancha}
        crear={crear}
        asignar={() => asignar()}
        editar={(t) => ir({ tipo: "asignar", asignacionId: t.asignacionId, vuelta: "inicio" })}
      />
    );
  }

  const detalle = esTutor
    ? aulas.length
      ? `Tutor de ${unirNombres(aulas.map((a) => a.nombre))}`
      : "Tutor"
    : alumnos?.length
      ? `Familiar de ${unirNombres(alumnos.map((a) => a.nombre))}`
      : "Familiar";

  // Los formularios ocupan toda la pantalla en el móvil; en pantallas anchas se queda el menú
  const opciones: OpcionMenu[] = [
    { texto: esTutor ? "Mis estudiantes" : "Inicio", pictograma: esTutor ? "alumno" : "inicio", activa: vista.tipo === "inicio" || vista.tipo === "perfil" || vista.tipo === "preferencias", onPress: () => ir({ tipo: "inicio" }) },
    { texto: "Banco de tareas", pictograma: "banco", activa: vista.tipo === "banco" || (vista.tipo === "crear" && vista.tareaId !== undefined), onPress: () => ir({ tipo: "banco" }) },
    { texto: "Crear tarea", pictograma: "crearTarea", activa: vista.tipo === "crear" && vista.tareaId === undefined, onPress: crear },
    { texto: "Asignar tarea", pictograma: "calendario", activa: vista.tipo === "asignar", onPress: () => asignar() },
  ];

  return (
    <View style={{ flex: 1, flexDirection: ancha ? "row" : "column", backgroundColor: colores.fondo }}>
      {ancha ? (
        <MenuLateral
          opciones={opciones}
          nombre={`${perfil.nombre} ${perfil.apellidos}`}
          detalle={detalle}
          colorAvatar={esTutor ? colores.adulto : colores.avatarFamilia}
          fotoUrl={perfil.foto_url}
          cerrarSesion={cerrarSesion}
        />
      ) : (
        <>
          <BarraSuperior cerrarSesion={cerrarSesion} />
          {vista.tipo === "inicio" || vista.tipo === "banco" ? (
            <View style={estilos.pestanas} accessibilityRole="tablist">
              {opciones.slice(0, 2).map((o) => (
                <Pressable
                  key={o.texto}
                  onPress={o.onPress}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: o.activa }}
                  style={[estilos.pestana, o.activa && estilos.pestanaActiva]}
                >
                  <Text style={[estilos.textoPestana, o.activa && { color: colores.primario, fontWeight: "800" }]}>{o.texto}</Text>
                </Pressable>
              ))}
            </View>
          ) : null}
        </>
      )}
      <View style={{ flex: 1 }}>{contenido}</View>
    </View>
  );
}

const estilos = StyleSheet.create({
  pestanas: { flexDirection: "row", gap: 8, paddingHorizontal: 20, paddingTop: 16 },
  pestana: {
    flex: 1,
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 14,
    borderWidth: 2,
    borderColor: colores.borde,
    backgroundColor: colores.tarjeta,
  },
  pestanaActiva: { borderColor: colores.primario, backgroundColor: colores.seleccionado },
  textoPestana: { fontSize: 17, fontWeight: "700", color: colores.textoSuave },
});
