// Colores y tamaños de letra de las pantallas del alumno, según sus ajustes (boceto "Ajustes").
// Todos los textos cumplen contraste 4,5:1 sobre su fondo (alto contraste, 7:1).
import { ColorPrimario, TamanoTexto, Tema } from "./agenda";

export type Paleta = {
  fondo: string;
  tarjeta: string;
  borde: string;
  texto: string;
  textoSuave: string;
  primario: string; // botones, AHORA, lo seleccionado
  sobrePrimario: string; // texto encima del primario
  ok: string; // TERMINÉ, Hecho
  sobreOk: string;
  okFondo: string; // tarjeta de lo hecho
  okTexto: string;
  aviso: string; // "Después toca..."
  avisoFondo: string;
  circulo: string; // fondo del pictograma
  circuloAhora: string;
  linea: string; // línea del tiempo sin recorrer
  retraso: string; // relleno de la tarea retrasada: ni verde ni rojo
  retrasoBorde: string;
  retrasoTexto: string;
  oscuro: boolean; // para la barra de estado
};

export const PALETAS: Record<Tema, Paleta> = {
  claro: {
    fondo: "#F3F2F8",
    tarjeta: "#FFFFFF",
    borde: "#DCD9EE",
    texto: "#1E1A4D",
    textoSuave: "#4A4766",
    primario: "#4B3FD9",
    sobrePrimario: "#FFFFFF",
    ok: "#1DB49B",
    sobreOk: "#0B2B26",
    okFondo: "#E3F6F1",
    okTexto: "#0B6E4F",
    aviso: "#E2574C",
    avisoFondo: "#FDE3DF",
    circulo: "#F1EFFA",
    circuloAhora: "#FFC236",
    linea: "#DCD9EE",
    retraso: "#FFE9A8",
    retrasoBorde: "#B07A00",
    retrasoTexto: "#5C3F00",
    oscuro: false,
  },
  oscuro: {
    fondo: "#14112E",
    tarjeta: "#221E45",
    borde: "#3B3668",
    texto: "#F4F3FF",
    textoSuave: "#C9C6E8",
    primario: "#9C93FF",
    sobrePrimario: "#14112E",
    ok: "#3DD6B8",
    sobreOk: "#0B2B26",
    okFondo: "#173B3A",
    okTexto: "#7FF0D6",
    aviso: "#FF8A7D",
    avisoFondo: "#3E2230",
    circulo: "#2E2A58",
    circuloAhora: "#FFC236",
    linea: "#3B3668",
    retraso: "#4A3A12",
    retrasoBorde: "#FFC236",
    retrasoTexto: "#FFE1A0",
    oscuro: true,
  },
  alto_contraste: {
    fondo: "#000000",
    tarjeta: "#000000",
    borde: "#FFFFFF",
    texto: "#FFFFFF",
    textoSuave: "#FFFFFF",
    primario: "#FFF200",
    sobrePrimario: "#000000",
    ok: "#00FF9C",
    sobreOk: "#000000",
    okFondo: "#002B1C",
    okTexto: "#00FF9C",
    aviso: "#FFF200",
    avisoFondo: "#000000",
    circulo: "#FFFFFF",
    circuloAhora: "#FFF200",
    linea: "#FFFFFF",
    retraso: "#000000",
    retrasoBorde: "#FFA500",
    retrasoTexto: "#FFA500",
    oscuro: true,
  },
  suave: {
    fondo: "#F4EFE6",
    tarjeta: "#FBF8F2",
    borde: "#E2D9C8",
    texto: "#3A3326",
    textoSuave: "#5E5546",
    primario: "#5B6E9C",
    sobrePrimario: "#FFFFFF",
    ok: "#8FC9B5",
    sobreOk: "#1F3A31",
    okFondo: "#E5F0E8",
    okTexto: "#2F6150",
    aviso: "#C97B6B",
    avisoFondo: "#F5E2D8",
    circulo: "#EEE6D6",
    circuloAhora: "#F2D28B",
    linea: "#E2D9C8",
    retraso: "#F6E3B0",
    retrasoBorde: "#A8761A",
    retrasoTexto: "#5C3F00",
    oscuro: false,
  },
};

// Cuánto se agranda la letra
export const ESCALAS: Record<TamanoTexto, number> = { normal: 1, grande: 1.2, muy_grande: 1.45 };

export const NOMBRES_TEMA: Record<Tema, string> = { claro: "Claro", oscuro: "Oscuro", alto_contraste: "Contraste", suave: "Suave" };
export const NOMBRES_TAMANO: Record<TamanoTexto, string> = { normal: "Normal", grande: "Grande", muy_grande: "Muy grande" };

// =============================================================================== Color principal
// El alumno elige entre los colores primarios (azul, rojo, amarillo) y cambia el color de TODA la
// pantalla: el fondo, los círculos, los bordes y los botones. Sin elegir (null) se queda con el
// color de su tema. Cada tema tiene su versión de cada color para que el texto se lea siempre
// (contraste de 4,5:1 como mínimo, y mucho más en el texto normal; comprobado con un script).
export const COLORES_PRIMARIOS: ColorPrimario[] = ["azul", "rojo", "amarillo"];
export const NOMBRES_COLOR: Record<ColorPrimario, string> = { azul: "Azul", rojo: "Rojo", amarillo: "Amarillo" };

type Variante = Pick<Paleta, "primario" | "sobrePrimario" | "fondo" | "borde" | "linea" | "circulo"> & { tarjeta?: string; aviso?: string };
const VARIANTES: Record<Tema, Record<ColorPrimario, Variante>> = {
  claro: {
    azul: { aviso: "#8E1B1B", primario: "#1F4FD8", sobrePrimario: "#FFFFFF", fondo: "#CFDDFF", borde: "#9DB6F2", linea: "#9DB6F2", circulo: "#E3ECFF" },
    rojo: { aviso: "#8E1B1B", primario: "#B71C1C", sobrePrimario: "#FFFFFF", fondo: "#FFD3CF", borde: "#EFA29A", linea: "#EFA29A", circulo: "#FFE7E4" },
    amarillo: { aviso: "#8E1B1B", primario: "#7A5600", sobrePrimario: "#FFFFFF", fondo: "#FFEE9E", borde: "#DDBF45", linea: "#DDBF45", circulo: "#FFF6C9" },
  },
  suave: {
    azul: { aviso: "#8E1B1B", primario: "#1F4FD8", sobrePrimario: "#FFFFFF", fondo: "#D7E1F5", borde: "#B3C3E6", linea: "#B3C3E6", circulo: "#E6EDFA" },
    rojo: { aviso: "#8E1B1B", primario: "#B71C1C", sobrePrimario: "#FFFFFF", fondo: "#F5DAD5", borde: "#E5B5AB", linea: "#E5B5AB", circulo: "#F9E8E4" },
    amarillo: { aviso: "#8E1B1B", primario: "#7A5600", sobrePrimario: "#FFFFFF", fondo: "#F4E8B8", borde: "#DCCB86", linea: "#DCCB86", circulo: "#F8F0D2" },
  },
  oscuro: {
    azul: { primario: "#8EA8FF", sobrePrimario: "#14112E", fondo: "#0F1F5C", tarjeta: "#1A2D78", borde: "#4A63C4", linea: "#4A63C4", circulo: "#24398F" },
    rojo: { primario: "#FF8A80", sobrePrimario: "#14112E", fondo: "#4D1414", tarjeta: "#6B1E1E", borde: "#B54E4E", linea: "#B54E4E", circulo: "#7C2828" },
    amarillo: { primario: "#FFD54F", sobrePrimario: "#14112E", fondo: "#3F3300", tarjeta: "#594800", borde: "#A88B00", linea: "#A88B00", circulo: "#6B5800" },
  },
  alto_contraste: {
    azul: { primario: "#6CA8FF", sobrePrimario: "#000000", fondo: "#00104D", tarjeta: "#00104D", borde: "#FFFFFF", linea: "#FFFFFF", circulo: "#FFFFFF" },
    rojo: { primario: "#FF6B6B", sobrePrimario: "#000000", fondo: "#4D0000", tarjeta: "#4D0000", borde: "#FFFFFF", linea: "#FFFFFF", circulo: "#FFFFFF" },
    amarillo: { primario: "#FFF200", sobrePrimario: "#000000", fondo: "#332B00", tarjeta: "#332B00", borde: "#FFFFFF", linea: "#FFFFFF", circulo: "#FFFFFF" },
  },
};

// Los colores de las pantallas del alumno: los de su tema, con el color principal que haya elegido
export function paleta(tema: Tema, color: ColorPrimario | null): Paleta {
  const base = PALETAS[tema];
  return color ? { ...base, ...VARIANTES[tema][color] } : base;
}

// Color con el que se enseña cada opción en el selector (el del fondo que daría con su tema actual)
export const muestraColor = (tema: Tema, color: ColorPrimario) => VARIANTES[tema][color].fondo;
