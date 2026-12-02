// Campo de texto con la etiqueta encima. Borde morado mientras se escribe y rojo si tiene un error.
// Con conPictograma deja a la izquierda el hueco para un pictograma (como en el login).
import { ReactNode, Ref, useState } from "react";
import {
  Platform,
  StyleProp,
  StyleSheet,
  Text,
  TextInput,
  TextInputInstance,
  TextInputProps,
  TextStyle,
  View,
  ViewStyle,
} from "react-native";
import { colores } from "../tema";
import Pictograma from "./Pictograma";
import { NombrePictograma } from "../pictogramas";

// En web el navegador pinta su propio contorno al enfocar un campo. Se quita porque el foco ya se ve
// en el borde morado
export const sinContornoWeb = Platform.OS === "web" ? ({ outlineStyle: "none" } as unknown as TextStyle) : null;

export default function Campo({
  etiqueta,
  conError = false,
  obligatorio = false,
  conPictograma = false,
  pictograma,
  accesorio,
  contenedor,
  ref,
  onFocus,
  onBlur,
  ...props
}: TextInputProps & {
  etiqueta: string;
  conError?: boolean;
  obligatorio?: boolean;
  conPictograma?: boolean;
  pictograma?: NombrePictograma; // qué pictograma va en el hueco de la izquierda
  accesorio?: ReactNode;
  contenedor?: StyleProp<ViewStyle>;
  ref?: Ref<TextInputInstance>;
}) {
  const [enfocado, setEnfocado] = useState(false);
  const borde = conError ? colores.error : enfocado ? colores.primario : colores.bordeCampo;
  return (
    <View style={[{ gap: 8 }, contenedor]}>
      <Text style={estilos.etiqueta} aria-hidden>
        {etiqueta}
        {obligatorio ? " *" : ""}
      </Text>
      <View style={[estilos.campo, { borderColor: borde }]}>
        {conPictograma || pictograma ? <Pictograma nombre={pictograma} tamano={24} /> : null}
        <TextInput
          ref={ref}
          style={[estilos.entrada, sinContornoWeb]}
          accessibilityLabel={obligatorio ? `${etiqueta}, obligatorio` : etiqueta}
          placeholderTextColor={colores.bordeCampo}
          onFocus={(e) => {
            setEnfocado(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setEnfocado(false);
            onBlur?.(e);
          }}
          {...props}
        />
        {accesorio}
      </View>
    </View>
  );
}

const estilos = StyleSheet.create({
  etiqueta: { fontSize: 18, fontWeight: "700", color: colores.texto },
  campo: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    minHeight: 60,
    paddingHorizontal: 18,
    borderRadius: 16,
    borderWidth: 2,
    backgroundColor: colores.tarjeta,
  },
  entrada: { flex: 1, fontSize: 20, color: colores.texto, paddingVertical: 12 },
});
