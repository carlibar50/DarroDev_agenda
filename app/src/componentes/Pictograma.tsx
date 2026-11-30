// Hueco para un pictograma de ARASAAC: sin uri deja el espacio vacío para no descuadrar el diseño
import { Image, View } from "react-native";

export default function Pictograma({ uri, tamano }: { uri?: string; tamano: number }) {
  if (!uri) return <View style={{ width: tamano, height: tamano }} />;
  return <Image source={{ uri }} style={{ width: tamano, height: tamano }} resizeMode="contain" />;
}
