// Colores comunes de la interfaz, sacados del diseño
export const colores = {
  fondo: "#E3DFF5",
  tarjeta: "#FFFFFF",
  borde: "#DCD9EE",
  texto: "#1E1A4D",
  textoSuave: "#4A4766",
  primario: "#4B3FD9",
  primarioTexto: "#FFFFFF",
  alumno: "#FFC236",
  adulto: "#20B49E",
  familia: "#F26A5A",
  administracion: "#DDD9F7",
  bordeCampo: "#6E6A85",
  error: "#C62828",
  errorFondo: "#FCEBEC",
  peligroSuave: "#FBE3E1",
  velo: "rgba(30, 26, 77, 0.55)",
  ok: "#067647",
  okFondo: "#ECFDF3",
  primarioSuave: "#A79FE6",
  seleccionado: "#ECE9FB",
  avatarFamilia: "#E0826B",
  avatarAlumno: "#8E80E0",
  // Tarea retrasada: ni verde ni rojo (acuerdo 12 del acta del 3 de diciembre)
  retraso: "#FFE9A8",
  retrasoBorde: "#B07A00",
  retrasoTexto: "#5C3F00",
};

// Avatares sin foto en la lista de usuarios: cada persona sale siempre con el mismo color de esta lista
const coloresAvatar = ["#8E80E0", "#E0826B", "#7FB9A6", "#4FB8A8"];

export function colorAvatar(id: string) {
  let n = 0;
  for (const c of id) n = (n * 31 + c.charCodeAt(0)) % 9973;
  return coloresAvatar[n % coloresAvatar.length];
}

// Etiqueta de cada rol en la lista de usuarios (texto oscuro sobre fondo claro, contraste de más de 4,5:1)
export const etiquetasRol = {
  alumno: { texto: "Estudiante", fondo: "#FDF1CF", color: "#7A5A00" },
  tutor: { texto: "Tutor", fondo: "#DDF3EC", color: "#0B6E4F" },
  familiar: { texto: "Familiar", fondo: "#FBE3E1", color: "#A4321F" },
};
