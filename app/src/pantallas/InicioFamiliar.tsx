// Inicio del familiar: sus alumnos y las tareas en casa de hoy de cada uno
import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import Avatar from "../componentes/Avatar";
import MenuLateral, { BarraSuperior } from "../componentes/MenuLateral";
import Pictograma from "../componentes/Pictograma";
import { Perfil, supabase } from "../supabase";
import { TareaDelDia, tareasDeHoy } from "../tareas";
import { colores } from "../tema";

type Alumno = { id: string; nombre: string; apellidos: string; foto_url: string | null };

// Botones cuyas pantallas todavía no existen (crear y editar tarea, agenda del alumno, borrar)
const pendiente = () => {};

// "Lucía", "Lucía y Pablo", "Lucía, Pablo y Ana"
function unirNombres(nombres: string[]) {
  if (nombres.length <= 1) return nombres.join("");
  return `${nombres.slice(0, -1).join(", ")} y ${nombres[nombres.length - 1]}`;
}

export default function InicioFamiliar({ perfil, salir }: { perfil: Perfil; salir: () => void }) {
  const { width } = useWindowDimensions();
  const ancha = width >= 900;
  const [alumnos, setAlumnos] = useState<Alumno[] | null>(null);
  const [tareas, setTareas] = useState<TareaDelDia[]>([]);
  const [error, setError] = useState(false);

  const cargar = useCallback(async () => {
    setError(false);
    setAlumnos(null);
    try {
      // La RLS solo devuelve los alumnos vinculados a este familiar
      const { data, error } = await supabase
        .from("usuario")
        .select("id, nombre, apellidos, foto_url")
        .eq("rol", "alumno")
        .order("nombre");
      if (error) throw error;
      const lista = (data ?? []) as Alumno[];
      setTareas(await tareasDeHoy(lista.map((a) => a.id), "personal"));
      setAlumnos(lista);
    } catch {
      setError(true);
      setAlumnos([]);
    }
  }, []);

  useEffect(() => {
    cargar();
  }, [cargar]);

  async function cerrarSesion() {
    await supabase.auth.signOut();
    salir();
  }

  const detalle = alumnos?.length ? `Familiar de ${unirNombres(alumnos.map((a) => a.nombre))}` : "Familiar";

  let contenido;
  if (alumnos === null) {
    contenido = <ActivityIndicator size="large" color={colores.primario} style={{ marginTop: 48 }} />;
  } else if (error) {
    contenido = (
      <View style={estilos.mensaje}>
        <Text style={[estilos.textoMensaje, { color: colores.error, fontWeight: "700" }]}>
          No se han podido cargar las tareas.
        </Text>
        <Pressable onPress={cargar} accessibilityRole="button" style={estilos.botonSecundario}>
          <Text style={estilos.textoBotonSecundario}>Reintentar</Text>
        </Pressable>
      </View>
    );
  } else if (alumnos.length === 0) {
    contenido = (
      <View style={estilos.mensaje}>
        <Text style={estilos.textoMensaje}>
          Todavía no tienes ningún alumno vinculado. Pide al administrador del centro que te vincule.
        </Text>
      </View>
    );
  } else {
    contenido = alumnos.map((alumno) => (
      <BloqueAlumno
        key={alumno.id}
        alumno={alumno}
        tareas={tareas.filter((t) => t.alumnoId === alumno.id)}
        ancha={ancha}
      />
    ));
  }

  return (
    <View style={[estilos.pantalla, { flexDirection: ancha ? "row" : "column" }]}>
      {ancha ? (
        <MenuLateral
          opciones={[
            { texto: "Inicio", activa: true, onPress: () => {} },
            { texto: "Crear tarea", onPress: pendiente },
          ]}
          nombre={`${perfil.nombre} ${perfil.apellidos}`}
          detalle={detalle}
          colorAvatar={colores.avatarFamilia}
          fotoUrl={perfil.foto_url}
          cerrarSesion={cerrarSesion}
        />
      ) : (
        <BarraSuperior cerrarSesion={cerrarSesion} />
      )}

      <ScrollView style={{ flex: 1 }} contentContainerStyle={[estilos.principal, { padding: ancha ? 44 : 20 }]}>
        <View style={estilos.encabezado}>
          <Text style={[estilos.titulo, !ancha && { fontSize: 30 }]} accessibilityRole="header">
            Hola, {perfil.nombre}
          </Text>
          <Pressable
            onPress={pendiente}
            accessibilityRole="button"
            accessibilityLabel="Crear tarea"
            style={({ pressed }) => [estilos.botonCrear, pressed && { opacity: 0.8 }]}
          >
            <Pictograma tamano={24} />
            <Text style={estilos.textoBotonCrear}>Crear tarea</Text>
          </Pressable>
        </View>
        {contenido}
      </ScrollView>
    </View>
  );
}

function BloqueAlumno({ alumno, tareas, ancha }: { alumno: Alumno; tareas: TareaDelDia[]; ancha: boolean }) {
  return (
    <View style={{ gap: 12 }}>
      <View style={estilos.tarjetaAlumno}>
        <Avatar tamano={56} color={colores.avatarAlumno} fotoUrl={alumno.foto_url} />
        <Text style={estilos.nombreAlumno} numberOfLines={2}>
          {alumno.nombre} {alumno.apellidos}
        </Text>
        {/* En el móvil el botón baja a su propia línea para que el nombre no se corte */}
        <Pressable
          onPress={pendiente}
          accessibilityRole="button"
          accessibilityLabel={`Ver agenda de ${alumno.nombre}`}
          style={({ pressed }) => [
            estilos.botonSecundario,
            !ancha && { width: "100%" },
            pressed && { backgroundColor: colores.seleccionado },
          ]}
        >
          <Text style={estilos.textoBotonSecundario}>Ver agenda</Text>
          <Pictograma tamano={18} />
        </Pressable>
      </View>

      <Text style={estilos.seccion} accessibilityRole="header">
        Tareas en casa · hoy
      </Text>
      {tareas.length === 0 ? (
        <Text style={estilos.textoMensaje}>Hoy no hay tareas en casa.</Text>
      ) : (
        tareas.map((t) => <FilaTarea key={t.asignacionId} tarea={t} ancha={ancha} />)
      )}
    </View>
  );
}

function FilaTarea({ tarea, ancha }: { tarea: TareaDelDia; ancha: boolean }) {
  return (
    <View style={estilos.fila}>
      {/* En el móvil la hora va encima del nombre para que quepan los botones */}
      <View style={[{ flex: 1 }, ancha && { flexDirection: "row", alignItems: "center" }]}>
        <Text
          style={[estilos.hora, ancha && { width: 140 }]}
          accessibilityLabel={`De ${tarea.horaInicio} a ${tarea.horaFin}`}
        >
          {tarea.horaInicio} – {tarea.horaFin}
        </Text>
        <Text style={[estilos.nombreTarea, ancha && { flex: 1 }]}>{tarea.nombre}</Text>
      </View>
      <BotonIcono etiqueta={`Editar ${tarea.nombre}`} />
      <BotonIcono etiqueta={`Borrar ${tarea.nombre}`} />
    </View>
  );
}

function BotonIcono({ etiqueta }: { etiqueta: string }) {
  return (
    <Pressable
      onPress={pendiente}
      accessibilityRole="button"
      accessibilityLabel={etiqueta}
      style={({ pressed }) => [estilos.botonIcono, pressed && { borderColor: colores.primario }]}
    >
      <Pictograma tamano={22} />
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: colores.fondo },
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
  tarjetaAlumno: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 16,
    padding: 16,
    borderRadius: 18,
    borderWidth: 2,
    borderColor: colores.borde,
    backgroundColor: colores.tarjeta,
  },
  nombreAlumno: { flex: 1, fontSize: 20, fontWeight: "700", color: colores.texto },
  botonSecundario: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    minHeight: 48,
    paddingHorizontal: 18,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: colores.primario,
    backgroundColor: colores.tarjeta,
  },
  textoBotonSecundario: { fontSize: 17, fontWeight: "700", color: colores.primario },
  seccion: { fontSize: 20, fontWeight: "800", color: colores.texto, marginTop: 12 },
  fila: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    minHeight: 66,
    paddingVertical: 8,
    paddingLeft: 18,
    paddingRight: 12,
    borderRadius: 18,
    borderWidth: 2,
    borderColor: colores.borde,
    backgroundColor: colores.tarjeta,
  },
  hora: { fontSize: 16, fontWeight: "600", color: colores.textoSuave },
  nombreTarea: { fontSize: 19, fontWeight: "700", color: colores.texto },
  botonIcono: {
    width: 48,
    height: 48,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: colores.borde,
    backgroundColor: colores.tarjeta,
    alignItems: "center",
    justifyContent: "center",
  },
  mensaje: { gap: 16, alignItems: "flex-start" },
  textoMensaje: { fontSize: 18, color: colores.textoSuave },
});
