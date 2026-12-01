import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";
import { BackHandler, View } from "react-native";
import Bienvenida from "./src/pantallas/Bienvenida";
import AgendaAlumno from "./src/pantallas/AgendaAlumno";
import PanelAdmin from "./src/pantallas/PanelAdmin";
import PanelAdulto from "./src/pantallas/PanelAdulto";
import LoginAdulto from "./src/pantallas/LoginAdulto";
import LoginAlumno from "./src/pantallas/LoginAlumno";
import QuienEres from "./src/pantallas/QuienEres";
import { Perfil } from "./src/supabase";
import { colores } from "./src/tema";

type Pantalla = "bienvenida" | "quienEres" | "loginAdulto" | "loginAlumno" | "dentro";

// A dónde lleva el botón atrás de Android en cada pantalla (si no está, se comporta como siempre)
const ANTERIOR: Partial<Record<Pantalla, Pantalla>> = {
  quienEres: "bienvenida",
  loginAdulto: "quienEres",
  // loginAlumno lleva su propio botón atrás porque vuelve paso a paso
};

export default function App() {
  const [pantalla, setPantalla] = useState<Pantalla>("bienvenida");
  const [perfil, setPerfil] = useState<Perfil | null>(null);

  useEffect(() => {
    const anterior = ANTERIOR[pantalla];
    if (!anterior) return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      setPantalla(anterior);
      return true;
    });
    return () => sub.remove();
  }, [pantalla]);

  function salir() {
    setPerfil(null);
    setPantalla("bienvenida");
  }

  let contenido;
  if (pantalla === "dentro" && perfil) {
    // Tutor y familiar: banco de tareas y asignar. La agenda es solo del alumno
    if (perfil.rol === "familiar" || perfil.rol === "tutor") contenido = <PanelAdulto perfil={perfil} salir={salir} />;
    else if (perfil.rol === "admin") contenido = <PanelAdmin perfil={perfil} salir={salir} />;
    else contenido = <AgendaAlumno perfil={perfil} salir={salir} />;
  } else if (pantalla === "loginAlumno") {
    contenido = (
      <LoginAlumno
        volver={() => setPantalla("quienEres")}
        dentro={(p) => {
          setPerfil(p);
          setPantalla("dentro");
        }}
      />
    );
  } else if (pantalla === "loginAdulto") {
    contenido = (
      <LoginAdulto
        volver={() => setPantalla("quienEres")}
        dentro={(p) => {
          setPerfil(p);
          setPantalla("dentro");
        }}
      />
    );
  } else if (pantalla === "quienEres") {
    contenido = <QuienEres alumno={() => setPantalla("loginAlumno")} adulto={() => setPantalla("loginAdulto")} />;
  } else {
    contenido = <Bienvenida entrar={() => setPantalla("quienEres")} />;
  }

  return (
    <View style={{ flex: 1, backgroundColor: colores.fondo }}>
      <StatusBar style="dark" />
      {contenido}
    </View>
  );
}
