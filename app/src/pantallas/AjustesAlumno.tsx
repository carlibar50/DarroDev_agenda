// Ajustes del alumno (boceto "Ajustes"): colores, tamaño de la letra, pictogramas o fotos y avisos
// con sonido. A la derecha "Así se verá" enseña una tarjeta con lo elegido antes de guardar.
// Abajo está "Salir", para que otro alumno pueda entrar en la misma tablet.
import { ReactNode, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Switch, Text, View, useWindowDimensions } from "react-native";
import { Ajustes, ColorPrimario, TamanoTexto, Tema, guardarAjustes } from "../agenda";
import Confirmacion from "../componentes/Confirmacion";
import Pictograma from "../componentes/Pictograma";
import { Perfil } from "../supabase";
import { COLORES_PRIMARIOS, ESCALAS, NOMBRES_COLOR, NOMBRES_TAMANO, NOMBRES_TEMA, PALETAS, Paleta, muestraColor, paleta } from "../temaAlumno";

const TEMAS: Tema[] = ["claro", "oscuro", "alto_contraste", "suave"];
const TAMANOS: TamanoTexto[] = ["normal", "grande", "muy_grande"];

export default function AjustesAlumno({
  perfil,
  ajustes,
  volver,
  guardados,
  cerrarSesion,
}: {
  perfil: Perfil;
  ajustes: Ajustes;
  volver: () => void;
  guardados: (a: Ajustes) => void;
  cerrarSesion: () => Promise<void>;
}) {
  const { width } = useWindowDimensions();
  const ancha = width >= 820;
  const [borrador, setBorrador] = useState<Ajustes>(ajustes);
  const [guardando, setGuardando] = useState(false);
  const [fallo, setFallo] = useState(false);
  const [preguntandoSalir, setPreguntandoSalir] = useState(false);
  const [saliendo, setSaliendo] = useState(false);

  // La pantalla se ve ya con los colores y la letra elegidos, para que el alumno lo note al momento
  const p = paleta(borrador.tema, borrador.color_primario);
  const escala = ESCALAS[borrador.tamano_texto];
  const s = (n: number) => Math.round(n * escala);
  const cambiar = (c: Partial<Ajustes>) => {
    setBorrador({ ...borrador, ...c });
    setFallo(false);
  };

  async function guardar() {
    if (guardando) return;
    setGuardando(true);
    setFallo(false);
    try {
      const { tema, tamano_texto, imagenes, avisos_activos, color_primario } = borrador;
      await guardarAjustes(perfil.id, { tema, tamano_texto, imagenes, avisos_activos, color_primario });
      guardados(borrador);
    } catch {
      setFallo(true);
      setGuardando(false);
    }
  }

  async function salir() {
    setSaliendo(true);
    try {
      await cerrarSesion();
    } finally {
      setSaliendo(false);
    }
  }

  const izquierda = (
    <View style={[{ gap: 16 }, ancha && { flex: 1.6 }]}>
      <Bloque titulo="Colores" p={p} s={s}>
        <View style={estilos.fila} accessibilityRole="radiogroup" accessibilityLabel="Colores">
          {TEMAS.map((t) => {
            const muestra = PALETAS[t];
            const elegido = borrador.tema === t;
            return (
              <Opcion key={t} etiqueta={NOMBRES_TEMA[t]} elegida={elegido} p={p} onPress={() => cambiar({ tema: t })} base={110}>
                <View style={[estilos.muestra, { backgroundColor: muestra.tarjeta, borderColor: muestra.borde }]} aria-hidden>
                  <View style={{ height: 6, width: "70%", borderRadius: 3, backgroundColor: muestra.texto }} />
                  <View style={{ height: 12, width: "45%", borderRadius: 6, backgroundColor: muestra.ok }} />
                </View>
                <Text style={[estilos.textoOpcion, { color: p.texto, fontSize: s(16) }]}>{NOMBRES_TEMA[t]}</Text>
              </Opcion>
            );
          })}
        </View>
      </Bloque>

      <Bloque titulo="Color principal" p={p} s={s}>
        <View style={estilos.fila} accessibilityRole="radiogroup" accessibilityLabel="Color principal">
          <Opcion etiqueta="El de mi tema" elegida={borrador.color_primario === null} p={p} onPress={() => cambiar({ color_primario: null })} base={110}>
            <View style={[estilos.bola, { backgroundColor: PALETAS[borrador.tema].fondo, borderColor: p.texto }]} aria-hidden />
            <Text style={[estilos.textoOpcion, { color: p.texto, fontSize: s(16) }]}>Según mi tema</Text>
          </Opcion>
          {COLORES_PRIMARIOS.map((c: ColorPrimario) => (
            <Opcion key={c} etiqueta={NOMBRES_COLOR[c]} elegida={borrador.color_primario === c} p={p} onPress={() => cambiar({ color_primario: c })} base={110}>
              <View style={[estilos.bola, { backgroundColor: muestraColor(borrador.tema, c), borderColor: p.texto }]} aria-hidden />
              <Text style={[estilos.textoOpcion, { color: p.texto, fontSize: s(16) }]}>{NOMBRES_COLOR[c]}</Text>
            </Opcion>
          ))}
        </View>
      </Bloque>

      <Bloque titulo="Tamaño de la letra" p={p} s={s}>
        <View style={estilos.fila} accessibilityRole="radiogroup" accessibilityLabel="Tamaño de la letra">
          {TAMANOS.map((t) => (
            <Opcion key={t} etiqueta={NOMBRES_TAMANO[t]} elegida={borrador.tamano_texto === t} p={p} onPress={() => cambiar({ tamano_texto: t })} base={130}>
              <Text style={{ color: p.texto, fontWeight: "900", fontSize: Math.round(22 * ESCALAS[t]) }} aria-hidden>
                Aa
              </Text>
              <Text style={[estilos.textoOpcion, { color: p.texto, fontSize: s(16) }]}>{NOMBRES_TAMANO[t]}</Text>
            </Opcion>
          ))}
        </View>
      </Bloque>

      <Bloque titulo="Imágenes de las tareas" p={p} s={s}>
        <View style={estilos.fila} accessibilityRole="radiogroup" accessibilityLabel="Imágenes de las tareas">
          {(["pictogramas", "fotos"] as const).map((v) => (
            <Opcion key={v} etiqueta={v === "pictogramas" ? "Pictogramas" : "Fotos reales"} elegida={borrador.imagenes === v} p={p} onPress={() => cambiar({ imagenes: v })} base={180} fila>
              <View style={[estilos.icono, { backgroundColor: v === "pictogramas" ? p.circuloAhora : p.circulo }]}>
                <Pictograma nombre={v === "pictogramas" ? "imagen" : "camara"} tamano={26} />
              </View>
              <Text style={[estilos.textoOpcion, { color: p.texto, fontSize: s(17) }]}>{v === "pictogramas" ? "Pictogramas" : "Fotos reales"}</Text>
            </Opcion>
          ))}
        </View>
      </Bloque>
    </View>
  );

  const derecha = (
    <View style={[{ gap: 16 }, ancha && { flex: 1 }]}>
      <Bloque titulo="Así se verá" p={p} s={s}>
        <View style={[estilos.previa, { backgroundColor: p.fondo }]}>
          <View style={[estilos.tarjetaPrevia, { backgroundColor: p.tarjeta, borderColor: p.borde }]}>
            <View style={[estilos.circuloPrevia, { backgroundColor: p.circuloAhora }]} />
            <Text style={{ color: p.texto, fontWeight: "900", fontSize: s(24) }}>Fotocopiar</Text>
            <Text style={{ color: p.textoSuave, fontSize: s(16) }}>09:30 – 10:00</Text>
            <Text style={{ color: p.primario, fontWeight: "800", fontSize: s(17) }}>Quedan 18 min</Text>
            <View style={[estilos.botonPrevia, { backgroundColor: p.ok }]}>
              <Text style={{ color: p.sobreOk, fontWeight: "900", fontSize: s(16) }}>TERMINÉ</Text>
            </View>
          </View>
        </View>
      </Bloque>

      <View style={[estilos.bloque, estilos.interruptor, { backgroundColor: p.tarjeta, borderColor: p.borde }]}>
        <Text style={{ flex: 1, color: p.texto, fontWeight: "800", fontSize: s(18) }}>Avisos con sonido</Text>
        <Switch
          value={borrador.avisos_activos}
          onValueChange={(v: boolean) => cambiar({ avisos_activos: v })}
          accessibilityLabel="Avisos con sonido"
          trackColor={{ true: p.primario, false: p.borde }}
          thumbColor={p.tarjeta}
        />
      </View>

      {fallo ? <Text style={{ color: p.aviso, fontWeight: "800", fontSize: s(18) }}>No se ha podido guardar. Prueba otra vez.</Text> : null}

      <Pressable
        onPress={guardar}
        disabled={guardando}
        accessibilityRole="button"
        accessibilityLabel="Guardar"
        accessibilityState={{ busy: guardando }}
        style={({ pressed }) => [estilos.guardar, { backgroundColor: p.ok }, (pressed || guardando) && { opacity: 0.8 }]}
      >
        <Text style={{ color: p.sobreOk, fontWeight: "900", fontSize: s(24), letterSpacing: 0.5 }}>{guardando ? "GUARDANDO..." : "✓ GUARDAR"}</Text>
      </Pressable>

      <Pressable
        onPress={() => setPreguntandoSalir(true)}
        accessibilityRole="button"
        accessibilityLabel="Salir de mi agenda"
        style={({ pressed }) => [estilos.salir, { borderColor: p.borde, backgroundColor: p.tarjeta }, pressed && { opacity: 0.8 }]}
      >
        <Text style={{ color: p.texto, fontWeight: "800", fontSize: s(18) }}>Salir</Text>
      </Pressable>
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: p.fondo, paddingTop: 40 }}>
      <View style={[estilos.cabecera, { paddingHorizontal: ancha ? 28 : 16 }]}>
        <Pressable
          onPress={volver}
          accessibilityRole="button"
          accessibilityLabel="Volver sin guardar"
          style={({ pressed }) => [estilos.volver, { backgroundColor: p.texto }, pressed && { opacity: 0.8 }]}
        >
          <Text style={{ color: p.fondo, fontWeight: "900", fontSize: 26 }}>←</Text>
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={{ color: p.texto, fontWeight: "900", fontSize: s(28) }} accessibilityRole="header">
            Ajustes
          </Text>
          <Text style={{ color: p.textoSuave, fontSize: s(16) }}>Elige cómo quieres ver tu agenda</Text>
        </View>
      </View>
      <ScrollView contentContainerStyle={{ padding: ancha ? 28 : 16, gap: 16 }}>
        <View style={[{ gap: 16 }, ancha && { flexDirection: "row", alignItems: "flex-start" }]}>
          {izquierda}
          {derecha}
        </View>
      </ScrollView>

      <Confirmacion
        visible={preguntandoSalir}
        titulo="¿Quieres salir de tu agenda?"
        texto="Para volver a entrar tendrás que poner tu contraseña."
        textoConfirmar="Sí, salir"
        textoOcupado="Saliendo..."
        ocupado={saliendo}
        confirmar={salir}
        cancelar={() => setPreguntandoSalir(false)}
      />
    </View>
  );
}

function Bloque({ titulo, p, s, children }: { titulo: string; p: Paleta; s: (n: number) => number; children: ReactNode }) {
  return (
    <View style={[estilos.bloque, { backgroundColor: p.tarjeta, borderColor: p.borde }]}>
      <Text style={{ color: p.texto, fontWeight: "800", fontSize: s(19) }} accessibilityRole="header">
        {titulo}
      </Text>
      {children}
    </View>
  );
}

// Tarjeta para elegir: lo elegido lleva borde grueso, fondo y un ✓ (no solo el color)
function Opcion({
  etiqueta,
  elegida,
  p,
  onPress,
  base,
  fila = false,
  children,
}: {
  etiqueta: string;
  elegida: boolean;
  p: Paleta;
  onPress: () => void;
  base: number;
  fila?: boolean;
  children: ReactNode;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ checked: elegida }}
      accessibilityLabel={etiqueta}
      style={({ pressed }) => [
        estilos.opcion,
        { flexBasis: base, borderColor: p.borde, backgroundColor: p.tarjeta },
        fila && { flexDirection: "row", gap: 12 },
        elegida && { borderColor: p.primario, borderWidth: 4, backgroundColor: p.circulo },
        pressed && { opacity: 0.8 },
      ]}
    >
      {children}
      {elegida ? (
        <View style={[estilos.marca, { backgroundColor: p.primario, borderColor: p.tarjeta }]} aria-hidden>
          <Text style={{ color: p.sobrePrimario, fontWeight: "900", fontSize: 15 }}>✓</Text>
        </View>
      ) : null}
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  cabecera: { flexDirection: "row", alignItems: "center", gap: 16 },
  volver: { width: 60, height: 60, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  bloque: { gap: 14, padding: 18, borderRadius: 22, borderWidth: 2 },
  fila: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  opcion: { flexGrow: 1, minHeight: 92, alignItems: "center", justifyContent: "center", gap: 8, padding: 12, borderRadius: 18, borderWidth: 2 },
  textoOpcion: { fontWeight: "700", textAlign: "center" },
  muestra: { width: "100%", height: 50, borderRadius: 10, borderWidth: 1, padding: 8, gap: 6, justifyContent: "center" },
  bola: { width: 36, height: 36, borderRadius: 18, borderWidth: 2 },
  icono: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  marca: { position: "absolute", top: -10, right: -10, width: 30, height: 30, borderRadius: 15, borderWidth: 2, alignItems: "center", justifyContent: "center" },
  previa: { padding: 16, borderRadius: 18 },
  tarjetaPrevia: { alignItems: "center", gap: 8, padding: 18, borderRadius: 20, borderWidth: 2 },
  circuloPrevia: { width: 64, height: 64, borderRadius: 32 },
  botonPrevia: { paddingHorizontal: 22, paddingVertical: 10, borderRadius: 14, marginTop: 4 },
  interruptor: { flexDirection: "row", alignItems: "center" },
  guardar: { minHeight: 76, borderRadius: 22, alignItems: "center", justifyContent: "center" },
  salir: { minHeight: 56, borderRadius: 18, borderWidth: 2, alignItems: "center", justifyContent: "center" },
});
