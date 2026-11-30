import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";
import { BackHandler, View } from "react-native";
import Bienvenida from "./src/pantallas/Bienvenida";
import QuienEres from "./src/pantallas/QuienEres";
import { colores } from "./src/tema";

type Pantalla = "bienvenida" | "quienEres";

export default function App() {
  const [pantalla, setPantalla] = useState<Pantalla>("bienvenida");

  // Botón atrás de Android: desde "¿Quién eres?" vuelve a la bienvenida en vez de cerrar la app
  useEffect(() => {
    if (pantalla === "bienvenida") return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      setPantalla("bienvenida");
      return true;
    });
    return () => sub.remove();
  }, [pantalla]);

  return (
    <View style={{ flex: 1, backgroundColor: colores.fondo }}>
      <StatusBar style="dark" />
      {pantalla === "bienvenida" ? (
        <Bienvenida entrar={() => setPantalla("quienEres")} />
      ) : (
        // Las pantallas de login del alumno y del adulto todavía no existen
        <QuienEres alumno={() => {}} adulto={() => {}} />
      )}
    </View>
  );
}
