// Pictogramas de ARASAAC que usa la interfaz (autor: Sergio Palao; origen: ARASAAC, arasaac.org;
// licencia CC BY-NC-SA; propiedad: Gobierno de Aragón). Los créditos salen en la pantalla de inicio.
// Son los mismos identificadores que ya usaba la primera versión de la app.
const ARASAAC = (id: number) => `https://static.arasaac.org/pictograms/${id}/${id}_300.png`;

export const PICTOGRAMAS = {
  alumno: ARASAAC(5900),
  adulto: ARASAAC(2457),
  volver: ARASAAC(6248),
  borrar: ARASAAC(2286),
  no: ARASAAC(5526),
  agenda: ARASAAC(5898),
  aula: ARASAAC(5913),
  correcto: ARASAAC(21381),
  salir: ARASAAC(2806),
  persona: ARASAAC(34559),
  anadir: ARASAAC(8026),
  guardar: ARASAAC(5514),
  empezar: ARASAAC(5431),
  terminar: ARASAAC(5358),
  papelera: ARASAAC(2498),
  calendario: ARASAAC(3071),
  editar: ARASAAC(2440),
  escuchar: ARASAAC(6572),
  correo: ARASAAC(32540),
  contrasena: ARASAAC(27691),
  ver: ARASAAC(6573),
  ayuda: ARASAAC(12252),
  familia: ARASAAC(2392),
  administracion: ARASAAC(4631),
  inicio: ARASAAC(6964),
  banco: ARASAAC(38217),
  crearTarea: ARASAAC(39558),
  usuarios: ARASAAC(7116),
  nuevo: ARASAAC(38218),
  leer: ARASAAC(7141),
  imagen: ARASAAC(7107),
  buscar: ARASAAC(27391),
  galeria: ARASAAC(28271),
  camara: ARASAAC(2680),
} as const;

export type NombrePictograma = keyof typeof PICTOGRAMAS;
