// Pictograma de ARASAAC. Se elige por nombre (ver pictogramas.ts) o con una dirección propia (uri).
// Sin ninguno de los dos deja el hueco vacío para no descuadrar el diseño.
// Es decorativo: lo que lee el lector de pantalla es el texto del botón, no la imagen.
import { Image, View } from "react-native";
import { NombrePictograma, PICTOGRAMAS } from "../pictogramas";

export default function Pictograma({ uri, nombre, tamano }: { uri?: string; nombre?: NombrePictograma; tamano: number }) {
  const direccion = uri ?? (nombre ? PICTOGRAMAS[nombre] : undefined);
  if (!direccion) return <View style={{ width: tamano, height: tamano }} />;
  return (
    <Image
      source={{ uri: direccion }}
      style={{ width: tamano, height: tamano }}
      resizeMode="contain"
      accessible={false}
      accessibilityElementsHidden
      importantForAccessibility="no"
    />
  );
}
