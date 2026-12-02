// Login de tutor, familia y administración con correo y contraseña. El rol se saca de su fila en "usuario"
import { isAuthApiError } from "@supabase/supabase-js";
import { useRef, useState } from "react";
import {
  AccessibilityInfo,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInputInstance,
  View,
  useWindowDimensions,
} from "react-native";
import Aviso from "../componentes/Aviso";
import Cabecera from "../componentes/Cabecera";
import Campo from "../componentes/Campo";
import Pictograma from "../componentes/Pictograma";
import { NombrePictograma } from "../pictogramas";
import { Perfil, supabase } from "../supabase";
import { colores } from "../tema";

// Mensaje de error y qué campos se marcan en rojo
type Fallo = { titulo: string; detalle: string; correo: boolean; clave: boolean };

const CREDENCIALES: Fallo = {
  titulo: "El correo o la contraseña no son correctos.",
  detalle: "Revisa los dos y vuelve a intentarlo.",
  correo: true,
  clave: true,
};
const MUCHOS_INTENTOS: Fallo = {
  titulo: "Has probado muchas veces seguidas.",
  detalle: "Espera unos minutos y vuelve a intentarlo.",
  correo: false,
  clave: false,
};
const SIN_CONEXION: Fallo = {
  titulo: "No se ha podido entrar.",
  detalle: "Revisa la conexión a internet y vuelve a intentarlo.",
  correo: false,
  clave: false,
};
const SIN_PERFIL: Fallo = {
  titulo: "Tu cuenta no está completa.",
  detalle: "Pide ayuda al administrador del centro.",
  correo: false,
  clave: false,
};

export default function LoginAdulto({ volver, dentro }: { volver: () => void; dentro: (perfil: Perfil) => void }) {
  const { width } = useWindowDimensions();
  const dosColumnas = width >= 900;
  const [correo, setCorreo] = useState("");
  const [clave, setClave] = useState("");
  const [verClave, setVerClave] = useState(false);
  const [fallo, setFallo] = useState<Fallo | null>(null);
  const [cargando, setCargando] = useState(false);
  const campoClave = useRef<TextInputInstance>(null);

  function mostrarFallo(f: Fallo) {
    setCargando(false);
    setFallo(f);
    AccessibilityInfo.announceForAccessibility(`${f.titulo} ${f.detalle}`);
  }

  async function entrar() {
    if (cargando) return;
    const email = correo.trim();
    if (!email || !clave) {
      return mostrarFallo({
        titulo: "Falta el correo o la contraseña.",
        detalle: "Escribe los dos para entrar.",
        correo: !email,
        clave: !clave,
      });
    }

    setCargando(true);
    setFallo(null);
    const { data, error } = await supabase.auth.signInWithPassword({ email, password: clave });
    if (error) {
      if (isAuthApiError(error) && error.status === 400) return mostrarFallo(CREDENCIALES);
      if (error.status === 429) return mostrarFallo(MUCHOS_INTENTOS);
      return mostrarFallo(SIN_CONEXION);
    }

    // Sin fila en "usuario" no sabemos su rol: se cierra la sesión para no dejarla a medias
    const { data: perfil, error: errPerfil } = await supabase
      .from("usuario")
      .select("id, nombre, apellidos, rol, foto_url, aula_id")
      .eq("id", data.user.id)
      .maybeSingle();
    if (errPerfil || !perfil) {
      await supabase.auth.signOut();
      return mostrarFallo(errPerfil ? SIN_CONEXION : SIN_PERFIL);
    }
    setCargando(false);
    dentro(perfil as Perfil);
  }

  const textoVoz =
    (fallo ? `${fallo.titulo} ${fallo.detalle} ` : "") +
    "Entrar como adulto. Escribe tu correo electrónico y tu contraseña, y pulsa Entrar.";
  const circulo = dosColumnas ? 150 : 96;

  return (
    <View style={[estilos.pantalla, { paddingHorizontal: dosColumnas ? 64 : 20 }]}>
      <Cabecera conMarca={false} volver={volver} textoVoz={textoVoz} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView
          contentContainerStyle={[estilos.contenido, dosColumnas && estilos.contenidoDosColumnas]}
          keyboardShouldPersistTaps="handled"
        >
          <View style={dosColumnas && { flex: 1, maxWidth: 520 }}>
            <View style={[estilos.circulo, { width: circulo, height: circulo, borderRadius: circulo / 2 }]}>
              <Pictograma nombre="adulto" tamano={circulo * 0.6} />
            </View>
            <Text style={[estilos.titulo, !dosColumnas && { fontSize: 32 }]} accessibilityRole="header">
              Entrar como adulto
            </Text>
            <Text style={[estilos.descripcion, !dosColumnas && { fontSize: 17 }]}>
              Para tutores, familias y administración. Al entrar, la aplicación te lleva a tu pantalla según tu rol.
            </Text>
            <View style={estilos.chips}>
              <Chip texto="Tutor" pictograma="adulto" color={colores.adulto} />
              <Chip texto="Familia" pictograma="familia" color={colores.familia} />
              <Chip texto="Administración" pictograma="administracion" color={colores.administracion} />
            </View>
          </View>

          <View style={[estilos.tarjeta, dosColumnas ? { flex: 1, maxWidth: 560 } : { padding: 20 }]}>
            {fallo ? <Aviso titulo={fallo.titulo} detalle={fallo.detalle} /> : null}
            <Campo
              etiqueta="Correo electrónico"
              pictograma="correo"
              conError={!!fallo?.correo}
              value={correo}
              onChangeText={(t) => {
                setCorreo(t);
                setFallo(null);
              }}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="email"
              textContentType="emailAddress"
              returnKeyType="next"
              onSubmitEditing={() => campoClave.current?.focus()}
            />
            <Campo
              ref={campoClave}
              etiqueta="Contraseña"
              pictograma="contrasena"
              conError={!!fallo?.clave}
              value={clave}
              onChangeText={(t) => {
                setClave(t);
                setFallo(null);
              }}
              secureTextEntry={!verClave}
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="current-password"
              textContentType="password"
              returnKeyType="go"
              onSubmitEditing={entrar}
              accesorio={
                <Pressable
                  onPress={() => setVerClave(!verClave)}
                  accessibilityRole="button"
                  accessibilityLabel={verClave ? "Ocultar contraseña" : "Mostrar contraseña"}
                  hitSlop={8}
                  style={estilos.botonVer}
                >
                  <Pictograma nombre="ver" tamano={24} />
                  <Text style={estilos.textoVer}>{verClave ? "Ocultar" : "Ver"}</Text>
                </Pressable>
              }
            />
            <Pressable
              onPress={entrar}
              disabled={cargando}
              accessibilityRole="button"
              accessibilityLabel="Entrar"
              accessibilityState={{ disabled: cargando, busy: cargando }}
              style={({ pressed }) => [estilos.botonEntrar, (pressed || cargando) && { opacity: 0.8 }]}
            >
              <Pictograma nombre="guardar" tamano={32} />
              <Text style={estilos.textoEntrar}>{cargando ? "Entrando..." : "Entrar"}</Text>
            </Pressable>
            <View style={estilos.ayuda}>
              <Pictograma nombre="ayuda" tamano={20} />
              <Text style={estilos.textoAyuda}>
                ¿Has olvidado tu contraseña? Pide una nueva al{" "}
                <Text style={{ fontWeight: "700", color: colores.texto }}>administrador del centro</Text>.
              </Text>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

function Chip({ texto, pictograma, color }: { texto: string; pictograma: NombrePictograma; color: string }) {
  return (
    <View style={estilos.chip}>
      <View style={[estilos.circuloChip, { backgroundColor: color }]}>
        <Pictograma nombre={pictograma} tamano={20} />
      </View>
      <Text style={estilos.textoChip}>{texto}</Text>
    </View>
  );
}

const estilos = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: colores.fondo, paddingTop: 40, paddingBottom: 24 },
  contenido: { flexGrow: 1, justifyContent: "center", gap: 32, paddingVertical: 24 },
  contenidoDosColumnas: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 64 },
  circulo: { backgroundColor: colores.adulto, alignItems: "center", justifyContent: "center", marginBottom: 28 },
  titulo: { fontSize: 44, fontWeight: "800", color: colores.texto },
  descripcion: { fontSize: 19, lineHeight: 28, color: colores.textoSuave, marginTop: 16 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 12, marginTop: 24 },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    minHeight: 48,
    paddingLeft: 6,
    paddingRight: 18,
    borderRadius: 24,
    borderWidth: 2,
    borderColor: colores.borde,
    backgroundColor: colores.tarjeta,
  },
  circuloChip: { width: 34, height: 34, borderRadius: 17, alignItems: "center", justifyContent: "center" },
  textoChip: { fontSize: 17, fontWeight: "700", color: colores.texto },
  tarjeta: {
    padding: 36,
    gap: 20,
    borderRadius: 28,
    borderWidth: 2,
    borderColor: colores.borde,
    backgroundColor: colores.tarjeta,
  },
  botonVer: { flexDirection: "row", alignItems: "center", gap: 6, minHeight: 48 },
  textoVer: { fontSize: 18, fontWeight: "700", color: colores.primario },
  botonEntrar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    minHeight: 68,
    borderRadius: 20,
    backgroundColor: colores.primario,
  },
  textoEntrar: { fontSize: 24, fontWeight: "800", color: colores.primarioTexto },
  ayuda: { flexDirection: "row", gap: 12 },
  textoAyuda: { flex: 1, fontSize: 16, lineHeight: 24, color: colores.textoSuave },
});
