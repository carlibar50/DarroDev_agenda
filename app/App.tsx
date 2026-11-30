import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";
import { BackHandler, View } from "react-native";
import Bienvenida from "./src/pantallas/Bienvenida";
import Dentro from "./src/pantallas/Dentro";
import PanelAdmin from "./src/pantallas/PanelAdmin";
import PanelFamiliar from "./src/pantallas/PanelFamiliar";
import LoginAdulto from "./src/pantallas/LoginAdulto";
import QuienEres from "./src/pantallas/QuienEres";
import { Perfil } from "./src/supabase";
import { colores } from "./src/tema";

type Pantalla = "bienvenida" | "quienEres" | "loginAdulto" | "dentro";

// A dónde lleva el botón atrás de Android en cada pantalla (si no está, se comporta como siempre)
const ANTERIOR: Partial<Record<Pantalla, Pantalla>> = {
  quienEres: "bienvenida",
  loginAdulto: "quienEres",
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
    // De momento el tutor y el alumno ven la pantalla provisional
    if (perfil.rol === "familiar") contenido = <PanelFamiliar perfil={perfil} salir={salir} />;
    else if (perfil.rol === "admin") contenido = <PanelAdmin perfil={perfil} salir={salir} />;
    else contenido = <Dentro perfil={perfil} salir={salir} />;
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
    // El login del alumno todavía no existe
    contenido = <QuienEres alumno={() => {}} adulto={() => setPantalla("loginAdulto")} />;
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
