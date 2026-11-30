// Todo lo que ve el familiar después de entrar: el menú y, a la derecha, el inicio o el formulario de tareas.
// Carga aquí sus alumnos una vez porque los usan el menú, el inicio y el formulario.
import { useCallback, useEffect, useState } from "react";
import { BackHandler, View, useWindowDimensions } from "react-native";
import MenuLateral, { BarraSuperior } from "../componentes/MenuLateral";
import { Alumno, Perfil, supabase } from "../supabase";
import { colores } from "../tema";
import FormularioTarea from "./FormularioTarea";
import InicioFamiliar from "./InicioFamiliar";

type Vista =
  | { tipo: "inicio" }
  | { tipo: "crear"; alumnoId: string | null }
  | { tipo: "editar"; asignacionId: number; alumnoId: string };

// "Lucía", "Lucía y Pablo", "Lucía, Pablo y Ana"
function unirNombres(nombres: string[]) {
  if (nombres.length <= 1) return nombres.join("");
  return `${nombres.slice(0, -1).join(", ")} y ${nombres[nombres.length - 1]}`;
}

export default function PanelFamiliar({ perfil, salir }: { perfil: Perfil; salir: () => void }) {
  const { width } = useWindowDimensions();
  const ancha = width >= 900;
  const [alumnos, setAlumnos] = useState<Alumno[] | null>(null);
  const [errorAlumnos, setErrorAlumnos] = useState(false);
  const [vista, setVista] = useState<Vista>({ tipo: "inicio" });
  const [aviso, setAviso] = useState<string | null>(null); // "Se ha creado «...»" al volver al inicio

  const cargarAlumnos = useCallback(async () => {
    setErrorAlumnos(false);
    setAlumnos(null);
    // La RLS solo devuelve los alumnos vinculados a este familiar
    const { data, error } = await supabase
      .from("usuario")
      .select("id, nombre, apellidos, foto_url")
      .eq("rol", "alumno")
      .order("nombre");
    setErrorAlumnos(!!error);
    setAlumnos(error ? [] : ((data ?? []) as Alumno[]));
  }, []);

  useEffect(() => {
    cargarAlumnos();
  }, [cargarAlumnos]);

  // Botón atrás de Android: desde el formulario vuelve al inicio
  useEffect(() => {
    if (vista.tipo === "inicio") return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      setVista({ tipo: "inicio" });
      return true;
    });
    return () => sub.remove();
  }, [vista.tipo]);

  function ir(v: Vista) {
    setAviso(null);
    setVista(v);
  }

  // Con un solo alumno la tarea es para él; con varios se elige en el formulario
  function crear() {
    ir({ tipo: "crear", alumnoId: alumnos?.length === 1 ? alumnos[0].id : null });
  }

  async function cerrarSesion() {
    await supabase.auth.signOut();
    salir();
  }

  const detalle = alumnos?.length ? `Familiar de ${unirNombres(alumnos.map((a) => a.nombre))}` : "Familiar";

  return (
    <View style={{ flex: 1, flexDirection: ancha ? "row" : "column", backgroundColor: colores.fondo }}>
      {ancha ? (
        <MenuLateral
          opciones={[
            { texto: "Inicio", activa: vista.tipo !== "crear", onPress: () => ir({ tipo: "inicio" }) },
            { texto: "Crear tarea", activa: vista.tipo === "crear", onPress: crear },
          ]}
          nombre={`${perfil.nombre} ${perfil.apellidos}`}
          detalle={detalle}
          colorAvatar={colores.avatarFamilia}
          fotoUrl={perfil.foto_url}
          cerrarSesion={cerrarSesion}
        />
      ) : (
        <BarraSuperior cerrarSesion={cerrarSesion} />
      )}

      <View style={{ flex: 1 }}>
        {vista.tipo === "inicio" ? (
          <InicioFamiliar
            perfil={perfil}
            alumnos={alumnos}
            errorAlumnos={errorAlumnos}
            reintentar={cargarAlumnos}
            aviso={aviso}
            ancha={ancha}
            crear={crear}
            editar={(t) => ir({ tipo: "editar", asignacionId: t.asignacionId, alumnoId: t.alumnoId })}
          />
        ) : (
          <FormularioTarea
            key={vista.tipo === "editar" ? `editar-${vista.asignacionId}` : "crear"}
            perfil={perfil}
            alumnos={alumnos ?? []}
            alumnoInicial={vista.alumnoId}
            asignacionId={vista.tipo === "editar" ? vista.asignacionId : undefined}
            ancha={ancha}
            volver={() => ir({ tipo: "inicio" })}
            guardado={(mensaje) => {
              setVista({ tipo: "inicio" });
              setAviso(mensaje);
            }}
          />
        )}
      </View>
    </View>
  );
}
