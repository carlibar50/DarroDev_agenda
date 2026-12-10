// Fechas y horas tal como las escribe el usuario (dd/mm/aaaa y hh:mm) y como las guarda la base de datos

// "AAAA-MM-DD" con la hora del dispositivo (toISOString usaría UTC y de noche cambiaría de día)
export function fechaISO(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

// "AAAA-MM-DD" -> Date a medianoche, hora local
export function desdeISO(iso: string) {
  const [a, m, d] = iso.split("-").map(Number);
  return new Date(a, m - 1, d);
}

// Date -> "30/11/2026"
export function mostrarFecha(d: Date) {
  return `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}/${d.getFullYear()}`;
}

// "30/11/2026" (también con - o .) -> Date, o null si no es un día que exista (31/02 no vale)
export function leerFecha(texto: string): Date | null {
  const m = texto.trim().match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/);
  if (!m) return null;
  const [dia, mes, ano] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const f = new Date(ano, mes - 1, dia);
  return f.getFullYear() === ano && f.getMonth() === mes - 1 && f.getDate() === dia ? f : null;
}

// "9:30", "09:30", "930" o "9.30" -> "09:30", o null si no es una hora válida
export function leerHora(texto: string): string | null {
  const m = texto.trim().match(/^(\d{1,2})[:.h]?(\d{2})$/);
  if (!m) return null;
  const [h, min] = [Number(m[1]), Number(m[2])];
  if (h > 23 || min > 59) return null;
  return `${String(h).padStart(2, "0")}:${String(min).padStart(2, "0")}`;
}

// 1 = lunes ... 7 = domingo, como dias_semana en la base de datos
export function diaSemana(d: Date) {
  return d.getDay() === 0 ? 7 : d.getDay();
}

// Suma (o resta) días sin cambiar la hora; sirve también para cruzar el cambio de hora
export function sumarDias(d: Date, n: number) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
}

// El lunes de la semana de ese día
export function lunesDe(d: Date) {
  return sumarDias(d, -(diaSemana(d) - 1));
}
