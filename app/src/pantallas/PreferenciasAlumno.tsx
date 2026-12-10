// HU36: el tutor cambia las preferencias de visualización de un alumno suyo (colores, tamaño de
// la letra, imágenes, avisos, lectura en voz alta, cuántas tareas se ven a la vez...).
// La base de datos solo deja guardar los de los alumnos de sus aulas. El alumno las verá la próxima
// vez que abra su agenda (y puede volver a cambiarlas él mismo desde sus Ajustes).
import { ReactNode, useEffect, useState } from "react";
import { ActivityIndicator, ScrollView, StyleSheet, Switch, Text, View } from "react-native";
import { AJUSTES_INICIALES, Ajustes, ColorPrimario, TamanoTexto, Tema, cargarAjustes, guardarAjustesDeAlumno } from "../agenda";
import Aviso from "../componentes/Aviso";
import { BotonPrincipal, BotonSecundario, Volver } from "../componentes/Botones";
import MarcaRetraso from "../componentes/MarcaRetraso";
import { ChipOpcion } from "../componentes/Seleccion";
import { MiAlumno } from "../tareas";
import { colores } from "../tema";
import { COLORES_PRIMARIOS, ESCALAS, NOMBRES_COLOR, NOMBRES_TAMANO, NOMBRES_TEMA, muestraColor, paleta } from "../temaAlumno";

const TEMAS: Tema[] = ["claro", "oscuro", "alto_contraste", "suave"];
const TAMANOS: TamanoTexto[] = ["normal", "grande", "muy_grande"];
const MINUTOS: Ajustes["minutos_aviso"][] = [5, 10, 15];
const VISIBLES = [1, 2, 3, 4, 5, 6];

export default function PreferenciasAlumno({ alumno, ancha, volver }: { alumno: MiAlumno; ancha: boolean; volver: () => void }) {
  const [ajustes, setAjustes] = useState<Ajustes | null>(null);
  const [errorCarga, setErrorCarga] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [mensaje, setMensaje] = useState<{ texto: string; tipo: "ok" | "error" } | null>(null);

  useEffect(() => {
    let activo = true;
    cargarAjustes(alumno.id)
      .then((a) => activo && setAjustes(a))
      .catch(() => {
        if (activo) {
          setErrorCarga(true);
          setAjustes(AJUSTES_INICIALES);
        }
      });
    return () => {
      activo = false;
    };
  }, [alumno.id]);

  function cambiar(c: Partial<Ajustes>) {
    if (!ajustes) return;
    setAjustes({ ...ajustes, ...c });
    setMensaje(null);
  }

  async function guardar() {
    if (!ajustes || guardando) return;
    setGuardando(true);
    setMensaje(null);
    try {
      await guardarAjustesDeAlumno(alumno.id, ajustes);
      setMensaje({ texto: `Se han guardado las preferencias de ${alumno.nombre}.`, tipo: "ok" });
    } catch {
      setMensaje({ texto: "No se han podido guardar. Revisa la conexión y vuelve a intentarlo.", tipo: "error" });
    } finally {
      setGuardando(false);
    }
  }

  if (!ajustes) return <ActivityIndicator size="large" color={colores.primario} style={{ marginTop: 64 }} />;

  const p = paleta(ajustes.tema, ajustes.color_primario);
  const escala = ESCALAS[ajustes.tamano_texto];
  const s = (n: number) => Math.round(n * escala);

  return (
    <ScrollView style={{ flex: 1 }} contentContainerStyle={[estilos.principal, { padding: ancha ? 44 : 20 }]}>
      <Volver onPress={volver} texto={`Perfil de ${alumno.nombre}`} />
      <Text style={estilos.titulo} accessibilityRole="header">
        Preferencias de visualización de {alumno.nombre}
      </Text>
      <Text style={estilos.ayuda}>Así verá {alumno.nombre} su agenda. Los cambios se aplican cuando pulses «Guardar».</Text>
      {errorCarga ? <Aviso titulo="No se han podido cargar sus preferencias actuales." detalle="Se enseñan las de inicio. Si guardas, se cambiarán." /> : null}
      {mensaje ? <Aviso tipo={mensaje.tipo} titulo={mensaje.texto} /> : null}

      <View style={[{ gap: 24 }, ancha && { flexDirection: "row", alignItems: "flex-start", gap: 40 }]}>
        <View style={[{ gap: 22 }, ancha && { flex: 1.3 }]}>
          <Seccion titulo="Colores">
            {TEMAS.map((t) => (
              <ChipOpcion key={t} texto={NOMBRES_TEMA[t]} elegido={ajustes.tema === t} onPress={() => cambiar({ tema: t })} />
            ))}
          </Seccion>
          <Seccion titulo="Color principal">
            <ChipOpcion texto="Según el tema" elegido={ajustes.color_primario === null} onPress={() => cambiar({ color_primario: null })} />
            {COLORES_PRIMARIOS.map((c: ColorPrimario) => (
              <ChipOpcion key={c} texto={NOMBRES_COLOR[c]} color={muestraColor(ajustes.tema, c)} elegido={ajustes.color_primario === c} onPress={() => cambiar({ color_primario: c })} />
            ))}
          </Seccion>
          <Seccion titulo="Tamaño de la letra">
            {TAMANOS.map((t) => (
              <ChipOpcion key={t} texto={NOMBRES_TAMANO[t]} elegido={ajustes.tamano_texto === t} onPress={() => cambiar({ tamano_texto: t })} />
            ))}
          </Seccion>
          <Seccion titulo="Imágenes de las tareas">
            <ChipOpcion texto="Pictogramas" elegido={ajustes.imagenes === "pictogramas"} onPress={() => cambiar({ imagenes: "pictogramas" })} />
            <ChipOpcion texto="Fotos reales" elegido={ajustes.imagenes === "fotos"} onPress={() => cambiar({ imagenes: "fotos" })} />
          </Seccion>
          <Seccion titulo="Tareas que se ven a la vez en «Mi día»">
            {VISIBLES.map((n) => (
              <ChipOpcion key={n} texto={String(n)} detalle={`${n} ${n === 1 ? "tarea" : "tareas"}`} elegido={ajustes.num_tareas_visibles === n} onPress={() => cambiar({ num_tareas_visibles: n })} />
            ))}
          </Seccion>
          <Interruptor
            titulo="Avisos con sonido"
            ayuda="La agenda avisa en voz alta un poco antes de cada tarea y cuando empieza."
            valor={ajustes.avisos_activos}
            cambiar={(v) => cambiar({ avisos_activos: v })}
          />
          {ajustes.avisos_activos ? (
            <Seccion titulo="Avisar con antelación">
              {MINUTOS.map((m) => (
                <ChipOpcion key={m} texto={`${m} minutos`} elegido={ajustes.minutos_aviso === m} onPress={() => cambiar({ minutos_aviso: m })} />
              ))}
            </Seccion>
          ) : null}
          <Interruptor
            titulo="Leer las tareas en voz alta"
            ayuda="Al abrir una tarea, la agenda la lee sola."
            valor={ajustes.lectura_automatica}
            cambiar={(v) => cambiar({ lectura_automatica: v })}
          />
        </View>

        <View style={[{ gap: 12 }, ancha && { flex: 1 }]}>
          <Text style={estilos.etiqueta} accessibilityRole="header">
            Vista previa
          </Text>
          <View style={[estilos.previa, { backgroundColor: p.fondo }]}>
            <View style={[estilos.tarjetaPrevia, { backgroundColor: p.tarjeta, borderColor: p.primario }]}>
              <View style={[estilos.circuloPrevia, { backgroundColor: p.circuloAhora }]} />
              <Text style={{ color: p.texto, fontWeight: "900", fontSize: s(24) }}>Fotocopiar</Text>
              <View style={{ backgroundColor: p.primario, paddingHorizontal: 16, paddingVertical: 4, borderRadius: 10 }}>
                <Text style={{ color: p.sobrePrimario, fontWeight: "900", fontSize: s(16), letterSpacing: 1 }}>AHORA</Text>
              </View>
              <Text style={{ color: p.primario, fontWeight: "800", fontSize: s(17) }}>Quedan 18 min</Text>
            </View>
            <View style={[estilos.tarjetaPrevia, { backgroundColor: p.retraso, borderColor: p.retrasoBorde }]}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                <MarcaRetraso color={p.retrasoTexto} tamano={s(22)} />
                <Text style={{ color: p.retrasoTexto, fontWeight: "900", fontSize: s(20) }}>Retrasada</Text>
              </View>
            </View>
          </View>
        </View>
      </View>

      <View style={estilos.botones}>
        <BotonSecundario pictograma="no" texto="Volver sin guardar" onPress={volver} />
        <BotonPrincipal pictograma="guardar" texto={guardando ? "Guardando..." : "Guardar"} onPress={guardar} ocupado={guardando} />
      </View>
    </ScrollView>
  );
}

function Seccion({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <View style={{ gap: 10 }}>
      <Text style={estilos.etiqueta} accessibilityRole="header">
        {titulo}
      </Text>
      <View style={estilos.chips} accessibilityRole="radiogroup" accessibilityLabel={titulo}>
        {children}
      </View>
    </View>
  );
}

function Interruptor({ titulo, ayuda, valor, cambiar }: { titulo: string; ayuda: string; valor: boolean; cambiar: (v: boolean) => void }) {
  return (
    <View style={estilos.interruptor}>
      <View style={{ flex: 1, gap: 4 }}>
        <Text style={estilos.etiqueta}>{titulo}</Text>
        <Text style={estilos.ayuda}>{ayuda}</Text>
      </View>
      <Switch value={valor} onValueChange={cambiar} accessibilityLabel={titulo} trackColor={{ true: colores.primario, false: colores.borde }} thumbColor={colores.tarjeta} />
    </View>
  );
}

const estilos = StyleSheet.create({
  principal: { gap: 20, paddingTop: 32 },
  titulo: { fontSize: 30, fontWeight: "800", color: colores.texto },
  etiqueta: { fontSize: 18, fontWeight: "700", color: colores.texto },
  ayuda: { fontSize: 16, lineHeight: 23, color: colores.textoSuave },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  interruptor: { flexDirection: "row", alignItems: "center", gap: 16, padding: 18, borderRadius: 18, borderWidth: 2, borderColor: colores.borde, backgroundColor: colores.tarjeta },
  previa: { padding: 16, borderRadius: 18, gap: 12 },
  tarjetaPrevia: { alignItems: "center", gap: 8, padding: 16, borderRadius: 20, borderWidth: 4 },
  circuloPrevia: { width: 64, height: 64, borderRadius: 32 },
  botones: { flexDirection: "row", flexWrap: "wrap", gap: 14, justifyContent: "flex-end" },
});
