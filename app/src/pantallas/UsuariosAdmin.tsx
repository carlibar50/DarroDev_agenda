// Lista de usuarios del admin: filtrar por tipo, buscar por nombre y eliminar.
// El menú lo pone PanelAdmin; esta pantalla es solo la parte de la derecha.
import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import Avatar from "../componentes/Avatar";
import Aviso from "../componentes/Aviso";
import { sinContornoWeb } from "../componentes/Campo";
import Confirmacion from "../componentes/Confirmacion";
import Pictograma from "../componentes/Pictograma";
import { colorAvatar, colores, etiquetasRol } from "../tema";
import { normalizar } from "../texto";
import { RolGestionado, UsuarioLista, cargarUsuarios, eliminarUsuario } from "../usuarios";

type Filtro = "todos" | RolGestionado;
const FILTROS: { valor: Filtro; texto: string }[] = [
  { valor: "todos", texto: "Todos" },
  { valor: "alumno", texto: "Estudiantes" },
  { valor: "tutor", texto: "Tutores" },
  { valor: "familiar", texto: "Familiares" },
];

// Qué pasa al eliminar a cada tipo de usuario
const CONSECUENCIA: Record<RolGestionado, string> = {
  alumno: "Se borrarán su cuenta y su agenda. No se puede deshacer.",
  tutor: "Se borrará su cuenta y ya no podrá entrar. Sus aulas se quedarán sin tutor hasta que les pongas otro. No se puede deshacer.",
  familiar: "Se borrará su cuenta y ya no podrá ver la agenda de sus estudiantes. No se puede deshacer.",
};

type Mensaje = { texto: string; tipo: "ok" | "error" };

export default function UsuariosAdmin({ ancha, crear }: { ancha: boolean; crear: () => void }) {
  const [usuarios, setUsuarios] = useState<UsuarioLista[] | null>(null);
  const [error, setError] = useState(false);
  const [filtro, setFiltro] = useState<Filtro>("todos");
  const [busqueda, setBusqueda] = useState("");
  const [buscadorEnfocado, setBuscadorEnfocado] = useState(false);
  const [mensaje, setMensaje] = useState<Mensaje | null>(null);

  // Ventana de "¿Eliminar a...?". El usuario se guarda aparte de "preguntando" para que el texto
  // no cambie mientras la ventana se desvanece al cerrarse.
  const [aEliminar, setAEliminar] = useState<UsuarioLista | null>(null);
  const [preguntando, setPreguntando] = useState(false);
  const [eliminando, setEliminando] = useState(false);

  const cargar = useCallback(async () => {
    setError(false);
    setUsuarios(null);
    try {
      setUsuarios(await cargarUsuarios());
    } catch {
      setError(true);
      setUsuarios([]);
    }
  }, []);

  useEffect(() => {
    cargar();
  }, [cargar]);

  function pedirEliminar(u: UsuarioLista) {
    setAEliminar(u);
    setPreguntando(true);
  }

  async function eliminar() {
    if (!aEliminar || eliminando) return;
    const u = aEliminar;
    setEliminando(true);
    try {
      await eliminarUsuario(u.id);
      setMensaje({ tipo: "ok", texto: `Se ha eliminado a ${u.nombre} ${u.apellidos}.` });
      // Se recarga la lista entera porque cambian otros textos (si era un alumno, "Familiar de ..." de su familia)
      try {
        setUsuarios(await cargarUsuarios());
      } catch {
        setUsuarios((actuales) => (actuales ?? []).filter((x) => x.id !== u.id));
      }
    } catch (e) {
      setMensaje({ tipo: "error", texto: e instanceof Error ? e.message : "No se ha podido eliminar." });
    } finally {
      setEliminando(false);
      setPreguntando(false);
    }
  }

  const q = normalizar(busqueda);
  const visibles = (usuarios ?? []).filter(
    (u) => (filtro === "todos" || u.rol === filtro) && (!q || normalizar(`${u.nombre} ${u.apellidos}`).includes(q))
  );

  let contenido;
  if (usuarios === null) {
    contenido = <ActivityIndicator size="large" color={colores.primario} style={{ marginTop: 48 }} />;
  } else if (error) {
    contenido = (
      <View style={estilos.mensaje}>
        <Text style={[estilos.textoMensaje, { color: colores.error, fontWeight: "700" }]}>
          No se han podido cargar los usuarios.
        </Text>
        <Pressable onPress={cargar} accessibilityRole="button" style={estilos.botonReintentar}>
          <Text style={estilos.textoReintentar}>Reintentar</Text>
        </Pressable>
      </View>
    );
  } else if (visibles.length === 0) {
    contenido = (
      <Text style={estilos.textoMensaje}>
        {usuarios.length === 0 ? "Todavía no hay usuarios." : "No hay usuarios que coincidan con la búsqueda."}
      </Text>
    );
  } else {
    contenido = (
      <View style={{ gap: 12 }}>
        {visibles.map((u) => (
          <FilaUsuario key={u.id} usuario={u} ancha={ancha} pedirEliminar={pedirEliminar} />
        ))}
      </View>
    );
  }

  return (
    <>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={[estilos.principal, { padding: ancha ? 44 : 20 }]}>
        <View style={estilos.encabezado}>
          <Text style={[estilos.titulo, !ancha && { fontSize: 30 }]} accessibilityRole="header">
            Usuarios
          </Text>
          <Pressable
            onPress={crear}
            accessibilityRole="button"
            accessibilityLabel="Crear usuario"
            style={({ pressed }) => [estilos.botonCrear, pressed && { opacity: 0.8 }]}
          >
            <Pictograma nombre="anadir" tamano={28} />
            <Text style={estilos.textoBotonCrear}>Crear usuario</Text>
          </Pressable>
        </View>

        <View style={estilos.herramientas}>
          {/* En el móvil ocupa todo el ancho para que los filtros bajen de línea en vez de salirse */}
          <View
            style={[estilos.filtros, !ancha && { width: "100%" }]}
            accessibilityRole="radiogroup"
            accessibilityLabel="Mostrar"
          >
            {FILTROS.map((f) => {
              const elegido = filtro === f.valor;
              return (
                <Pressable
                  key={f.valor}
                  onPress={() => setFiltro(f.valor)}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: elegido }}
                  style={({ pressed }) => [
                    estilos.filtro,
                    elegido && estilos.filtroElegido,
                    pressed && !elegido && { backgroundColor: colores.seleccionado },
                  ]}
                >
                  <Text style={[estilos.textoFiltro, elegido && { color: colores.primarioTexto }]}>{f.texto}</Text>
                </Pressable>
              );
            })}
          </View>
          <TextInput
            value={busqueda}
            onChangeText={setBusqueda}
            placeholder="Buscar usuario"
            placeholderTextColor={colores.bordeCampo}
            accessibilityLabel="Buscar usuario"
            onFocus={() => setBuscadorEnfocado(true)}
            onBlur={() => setBuscadorEnfocado(false)}
            autoCorrect={false}
            style={[
              estilos.buscador,
              ancha ? { width: 320 } : { width: "100%" },
              buscadorEnfocado && { borderColor: colores.primario },
              sinContornoWeb,
            ]}
          />
        </View>

        {mensaje ? <Aviso tipo={mensaje.tipo} titulo={mensaje.texto} /> : null}
        {contenido}
      </ScrollView>

      <Confirmacion
        visible={preguntando}
        peligro
        titulo={`¿Eliminar a ${aEliminar?.nombre ?? ""} ${aEliminar?.apellidos ?? ""}?`}
        texto={aEliminar ? CONSECUENCIA[aEliminar.rol] : ""}
        textoConfirmar="Sí, eliminar"
        textoOcupado="Eliminando..."
        ocupado={eliminando}
        confirmar={eliminar}
        cancelar={() => setPreguntando(false)}
      />
    </>
  );
}

function FilaUsuario({
  usuario,
  ancha,
  pedirEliminar,
}: {
  usuario: UsuarioLista;
  ancha: boolean;
  pedirEliminar: (u: UsuarioLista) => void;
}) {
  const etiqueta = etiquetasRol[usuario.rol];
  const nombreCompleto = `${usuario.nombre} ${usuario.apellidos}`;
  return (
    <View style={estilos.fila}>
      <Avatar tamano={52} color={colorAvatar(usuario.id)} fotoUrl={usuario.foto_url} />
      <View style={{ flex: 1, minWidth: 150 }}>
        <Text style={estilos.nombre}>{nombreCompleto}</Text>
        <Text style={estilos.detalle}>{usuario.detalle}</Text>
      </View>
      {/* En el móvil la etiqueta y el botón bajan a su propia línea */}
      <View style={[estilos.acciones, !ancha && { width: "100%", justifyContent: "space-between" }]}>
        <View style={[estilos.etiqueta, { backgroundColor: etiqueta.fondo }]}>
          <Text style={[estilos.textoEtiqueta, { color: etiqueta.color }]}>{etiqueta.texto}</Text>
        </View>
        <Pressable
          onPress={() => pedirEliminar(usuario)}
          accessibilityRole="button"
          accessibilityLabel={`Eliminar a ${nombreCompleto}`}
          style={({ pressed }) => [estilos.botonEliminar, pressed && { backgroundColor: colores.errorFondo }]}
        >
          <Pictograma nombre="papelera" tamano={24} />
          <Text style={estilos.textoEliminar}>Eliminar</Text>
        </Pressable>
      </View>
    </View>
  );
}

const estilos = StyleSheet.create({
  principal: { gap: 24, paddingTop: 40 },
  encabezado: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 16 },
  titulo: { fontSize: 38, fontWeight: "800", color: colores.texto },
  botonCrear: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    minHeight: 54,
    paddingHorizontal: 24,
    borderRadius: 14,
    backgroundColor: colores.primario,
  },
  textoBotonCrear: { fontSize: 18, fontWeight: "800", color: colores.primarioTexto },
  herramientas: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 16 },
  filtros: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  filtro: {
    minHeight: 48,
    paddingHorizontal: 20,
    justifyContent: "center",
    borderRadius: 24,
    borderWidth: 2,
    borderColor: colores.borde,
    backgroundColor: colores.tarjeta,
  },
  filtroElegido: { borderColor: colores.primario, backgroundColor: colores.primario },
  textoFiltro: { fontSize: 17, fontWeight: "700", color: colores.texto },
  buscador: {
    minHeight: 52,
    paddingHorizontal: 18,
    fontSize: 18,
    color: colores.texto,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: colores.bordeCampo,
    backgroundColor: colores.tarjeta,
  },
  fila: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 16,
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 18,
    borderWidth: 2,
    borderColor: colores.borde,
    backgroundColor: colores.tarjeta,
  },
  nombre: { fontSize: 19, fontWeight: "700", color: colores.texto },
  detalle: { fontSize: 16, color: colores.textoSuave, marginTop: 2 },
  acciones: { flexDirection: "row", alignItems: "center", gap: 16 },
  etiqueta: { minWidth: 110, paddingVertical: 7, paddingHorizontal: 16, borderRadius: 18, alignItems: "center" },
  textoEtiqueta: { fontSize: 16, fontWeight: "700" },
  botonEliminar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    minHeight: 48,
    paddingHorizontal: 18,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: colores.error,
    backgroundColor: colores.tarjeta,
  },
  textoEliminar: { fontSize: 17, fontWeight: "700", color: colores.error },
  mensaje: { gap: 16, alignItems: "flex-start" },
  textoMensaje: { fontSize: 18, color: colores.textoSuave },
  botonReintentar: {
    minHeight: 48,
    paddingHorizontal: 18,
    justifyContent: "center",
    borderRadius: 14,
    borderWidth: 2,
    borderColor: colores.primario,
    backgroundColor: colores.tarjeta,
  },
  textoReintentar: { fontSize: 17, fontWeight: "700", color: colores.primario },
});
