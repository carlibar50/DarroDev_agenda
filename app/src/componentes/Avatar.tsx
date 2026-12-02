// Círculo con la foto de la persona, o de color con el hueco del pictograma si no tiene foto
import { Image, View } from "react-native";
import Pictograma from "./Pictograma";

export default function Avatar({ tamano, color, fotoUrl }: { tamano: number; color: string; fotoUrl?: string | null }) {
  return (
    <View
      style={{
        width: tamano,
        height: tamano,
        borderRadius: tamano / 2,
        backgroundColor: color,
        overflow: "hidden",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      {fotoUrl ? (
        <Image source={{ uri: fotoUrl }} style={{ width: tamano, height: tamano }} resizeMode="cover" />
      ) : (
        <Pictograma nombre="persona" tamano={tamano * 0.6} />
      )}
    </View>
  );
}
