// Banco de tareas: las tareas que ha creado este usuario para reutilizarlas.
// Cada tutor y cada familiar tiene el suyo (no ve el de los demás). Desde aquí se asignan,
// se editan, se duplican y se eliminan.
import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Image, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import Aviso from "../componentes/Aviso";
import { BotonPrincipal, BotonSecundario } from "../componentes/Botones";
import { sinContornoWeb } from "../componentes/Campo";
import Confirmacion from "../componentes/Confirmacion";
import { ChipOpcion } from "../componentes/Seleccion";
import { Perfil } from "../supabase";
import { TareaBanco, cargarBanco, duplicarTarea, eliminarTarea } from "../tareas";
import { colores } from "../tema";
import { normalizar } from "../texto";

type Mensaje = { texto: string; tipo: "ok" | "error" };

export default function BancoTareas({
  perfil,
  ancha,
  aviso,
  crear,
  editar,
  asignar,
}: {
  perfil: Perfil;
  ancha: boolean;
  aviso: string | null; // "Se ha guardado «...»" al volver de crear o editar
  crear: () => void;
  editar: (id: number) => void;
  asignar: (id: number) => void;
}) {
  const [tareas, setTareas] = useState<TareaBanco[] | null>(null);
  const [error, setError] = useState(false);
  const [busqueda, setBusqueda] = useState("");
  const [categoria, setCategoria] = useState<number | null>(null); // null = todas
  const [mensaje, setMensaje] = useState<Mensaje | null>(aviso ? { texto: aviso, tipo: "ok" } : null);
  const [duplicando, setDuplicando] = useState<number | null>(null);

  const [aEliminar, setAEliminar] = useState<TareaBanco | null>(null);
  const [preguntando, setPreguntando] = useState(false);
  const [eliminando, setEliminando] = useState(false);

  const cargar = useCallback(async () => {
    setError(false);
    try {
      setTareas(await cargarBanco(perfil.id));
    } catch {
      setError(true);
      setTareas([]);
    }
  }, [perfil.id]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  async function duplicar(t: TareaBanco) {
    if (duplicando) return;
    setDuplicando(t.id);
    try {
      await duplicarTarea(t.id, perfil.id);
      await cargar();
      setMensaje({ texto: `Se ha creado «${t.nombre} (copia)». Edítala para cambiar lo que quieras.`, tipo: "ok" });
    } catch {
      setMensaje({ texto: `No se ha podido duplicar «${t.nombre}».`, tipo: "error" });
    } finally {
      setDuplicando(null);
    }
  }

  async function eliminar() {
    if (!aEliminar || eliminando) return;
    const t = aEliminar;
    setEliminando(true);
    try {
      await eliminarTarea(t.id);
      setTareas((actuales) => (actuales ?? []).filter((x) => x.id !== t.id));
      setMensaje({ texto: `Se ha eliminado «${t.nombre}».`, tipo: "ok" });
    } catch {
      setMensaje({ texto: `No se ha podido eliminar «${t.nombre}». Vuelve a intentarlo.`, tipo: "error" });
    } finally {
      setEliminando(false);
      setPreguntando(false);
    }
  }

  // Solo salen de filtro las categorías que tiene alguna tarea del banco
  const categorias = [...new Map((tareas ?? []).filter((t) => t.categoria).map((t) => [t.categoria!.id, t.categoria!])).values()].sort(
    (a, b) => a.nombre.localeCompare(b.nombre)
  );
  const texto = normalizar(busqueda.trim());
  const visibles = (tareas ?? []).filter(
    (t) => (categoria === null || t.categoria?.id === categoria) && (!texto || normalizar(t.nombre).includes(texto))
  );

  let contenido;
  if (tareas === null) {
    contenido = <ActivityIndicator size="large" color={colores.primario} style={{ marginTop: 48 }} />;
  } else if (error) {
    contenido = (
      <View style={{ gap: 16, alignItems: "flex-start" }}>
        <Text style={[estilos.vacio, { color: colores.error, fontWeight: "700" }]}>No se ha podido cargar el banco de tareas.</Text>
        <BotonSecundario pictograma="reintentar" texto="Reintentar" onPress={cargar} pequeno />
      </View>
    );
  } else if (tareas.length === 0) {
    contenido = (
      <View style={{ gap: 16, alignItems: "flex-start" }}>
        <Text style={estilos.vacio}>Todavía no tienes tareas en tu banco. Crea la primera y podrás asignarla cuando quieras.</Text>
        <BotonPrincipal pictograma="crearTarea" texto="Crear tarea" onPress={crear} />
      </View>
    );
  } else {
    contenido = (
      <>
        <TextInput
          value={busqueda}
          onChangeText={setBusqueda}
          placeholder="Buscar en mi banco"
          placeholderTextColor={colores.bordeCampo}
          accessibilityLabel="Buscar en mi banco de tareas"
          style={[estilos.buscador, sinContornoWeb]}
        />
        {categorias.length > 1 ? (
          <View style={estilos.chips} accessibilityRole="radiogroup" accessibilityLabel="Filtrar por categoría">
            <ChipOpcion texto="Todas" elegido={categoria === null} onPress={() => setCategoria(null)} />
            {categorias.map((c) => (
              <ChipOpcion key={c.id} texto={c.nombre} elegido={categoria === c.id} onPress={() => setCategoria(c.id)} />
            ))}
          </View>
        ) : null}
        {visibles.length === 0 ? <Text style={estilos.vacio}>No hay tareas que coincidan.</Text> : null}
        <View style={estilos.rejilla}>
          {visibles.map((t) => (
            <View key={t.id} style={[estilos.tarjeta, ancha && { flexBasis: 340 }]}>
              <View style={{ flexDirection: "row", gap: 14, alignItems: "center" }}>
                <View style={estilos.imagen}>
                  {t.imagen_url ? <Image source={{ uri: t.imagen_url }} style={{ width: 68, height: 68 }} resizeMode="contain" /> : null}
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={estilos.nombre} numberOfLines={2}>
                    {t.nombre}
                  </Text>
                  <Text style={estilos.detalle}>
                    {[t.categoria?.nombre, t.pasos === 1 ? "1 paso" : `${t.pasos} pasos`].filter(Boolean).join(" · ")}
                  </Text>
                </View>
              </View>
              {t.descripcion ? (
                <Text style={estilos.descripcion} numberOfLines={2}>
                  {t.descripcion}
                </Text>
              ) : null}
              <BotonPrincipal pequeno pictograma="calendario" texto="Asignar" etiqueta={`Asignar ${t.nombre}`} onPress={() => asignar(t.id)} />
              <View style={estilos.acciones}>
                <BotonSecundario pequeno pictograma="editar" texto="Editar" etiqueta={`Editar ${t.nombre}`} onPress={() => editar(t.id)} estilo={{ flex: 1 }} />
                <BotonSecundario
                  pequeno
                  pictograma="nuevo"
                  texto={duplicando === t.id ? "Duplicando..." : "Duplicar"}
                  etiqueta={`Duplicar ${t.nombre}`}
                  desactivado={duplicando !== null}
                  onPress={() => duplicar(t)}
                  estilo={{ flex: 1 }}
                />
                <BotonSecundario
                  pequeno
                  peligro
                  pictograma="papelera"
                  texto="Eliminar"
                  etiqueta={`Eliminar ${t.nombre}`}
                  onPress={() => {
                    setAEliminar(t);
                    setPreguntando(true);
                  }}
                  estilo={{ flex: 1 }}
                />
              </View>
            </View>
          ))}
        </View>
      </>
    );
  }

  return (
    <>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={[estilos.principal, { padding: ancha ? 44 : 20 }]} keyboardShouldPersistTaps="handled">
        <View style={estilos.encabezado}>
          <View style={{ flexShrink: 1 }}>
            <Text style={[estilos.titulo, !ancha && { fontSize: 30 }]} accessibilityRole="header">
              Mi banco de tareas
            </Text>
            <Text style={estilos.detalle}>Solo tú ves las tareas de tu banco.</Text>
          </View>
          {tareas?.length ? <BotonPrincipal pictograma="crearTarea" texto="Crear tarea" onPress={crear} /> : null}
        </View>
        {mensaje ? <Aviso tipo={mensaje.tipo} titulo={mensaje.texto} /> : null}
        {contenido}
      </ScrollView>

      <Confirmacion
        visible={preguntando}
        peligro
        titulo={`¿Eliminar «${aEliminar?.nombre ?? ""}»?`}
        texto="Saldrá de tu banco y desaparecerá de las agendas de los estudiantes que la tengan asignada."
        textoConfirmar="Sí, eliminar"
        textoOcupado="Eliminando..."
        ocupado={eliminando}
        confirmar={eliminar}
        cancelar={() => setPreguntando(false)}
      />
    </>
  );
}

const estilos = StyleSheet.create({
  principal: { gap: 20, paddingTop: 40 },
  encabezado: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 16 },
  titulo: { fontSize: 38, fontWeight: "800", color: colores.texto },
  buscador: {
    minHeight: 56,
    paddingHorizontal: 18,
    fontSize: 18,
    color: colores.texto,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: colores.bordeCampo,
    backgroundColor: colores.tarjeta,
  },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  rejilla: { flexDirection: "row", flexWrap: "wrap", gap: 16 },
  tarjeta: {
    flexGrow: 1,
    flexBasis: "100%",
    gap: 14,
    padding: 16,
    borderRadius: 20,
    borderWidth: 2,
    borderColor: colores.borde,
    backgroundColor: colores.tarjeta,
  },
  imagen: {
    width: 72,
    height: 72,
    borderRadius: 16,
    backgroundColor: colores.fondo,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  nombre: { fontSize: 20, fontWeight: "800", color: colores.texto },
  detalle: { fontSize: 16, color: colores.textoSuave },
  descripcion: { fontSize: 16, lineHeight: 22, color: colores.texto },
  acciones: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  vacio: { fontSize: 18, lineHeight: 26, color: colores.textoSuave },
});
