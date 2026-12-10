import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";
import { BackHandler, I18nManager, View } from "react-native";
import AgendaAlumno from "./src/pantallas/AgendaAlumno";
import PanelAdmin from "./src/pantallas/PanelAdmin";
import PanelAdulto from "./src/pantallas/PanelAdulto";
import LoginAdulto from "./src/pantallas/LoginAdulto";
import LoginAlumno from "./src/pantallas/LoginAlumno";
import QuienEres from "./src/pantallas/QuienEres";
import { Perfil } from "./src/supabase";
import { colores } from "./src/tema";

// La secuencia de la agenda (horas, pasos, contraseña con imágenes) siempre va de izquierda a derecha,
// aunque el móvil o el navegador estén en un idioma que se lee al revés (iteración 3, revisión de Jose)
I18nManager.allowRTL(false);
I18nManager.forceRTL(false);

type Pantalla = "quienEres" | "loginAdulto" | "loginAlumno" | "dentro";

// A dónde lleva el botón atrás de Android en cada pantalla (si no está, se comporta como siempre)
const ANTERIOR: Partial<Record<Pantalla, Pantalla>> = {
  loginAdulto: "quienEres",
  // loginAlumno lleva su propio botón atrás porque vuelve paso a paso
};

export default function App() {
  const [pantalla, setPantalla] = useState<Pantalla>("quienEres");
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
    setPantalla("quienEres");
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
  } else {
    contenido = <QuienEres alumno={() => setPantalla("loginAlumno")} adulto={() => setPantalla("loginAdulto")} />;
  }

  return (
    <View style={{ flex: 1, backgroundColor: colores.fondo, direction: "ltr" }}>
      <StatusBar style="dark" />
      {contenido}
    </View>
  );
}
