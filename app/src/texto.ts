// Ayudas para los textos que salen en pantalla

// "Lucía", "Lucía y Pablo", "Lucía, Pablo y Ana"
export function unirNombres(nombres: string[]) {
  if (nombres.length <= 1) return nombres.join("");
  return `${nombres.slice(0, -1).join(", ")} y ${nombres[nombres.length - 1]}`;
}

// Para buscar sin que importen las mayúsculas ni las tildes: "Lucía" -> "lucia"
export function normalizar(texto: string) {
  return texto
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim();
}
