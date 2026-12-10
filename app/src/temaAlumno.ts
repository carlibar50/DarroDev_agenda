// Colores y tamaños de letra de las pantallas del alumno, según sus ajustes (boceto "Ajustes").
// Todos los textos cumplen contraste 4,5:1 sobre su fondo (alto contraste, 7:1).
import { TamanoTexto, Tema } from "./agenda";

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
    oscuro: false,
  },
};

// Cuánto se agranda la letra
export const ESCALAS: Record<TamanoTexto, number> = { normal: 1, grande: 1.2, muy_grande: 1.45 };

export const NOMBRES_TEMA: Record<Tema, string> = { claro: "Claro", oscuro: "Oscuro", alto_contraste: "Contraste", suave: "Suave" };
export const NOMBRES_TAMANO: Record<TamanoTexto, string> = { normal: "Normal", grande: "Grande", muy_grande: "Muy grande" };
