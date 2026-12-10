// Señal de "retrasada": un círculo con "!" dibujado con formas (no con un emoticono, que en
// algunos ordenadores sale como un cuadrado). Sirve junto al color para no depender solo de él.
import { Text, View } from "react-native";

export default function MarcaRetraso({ color, tamano = 22 }: { color: string; tamano?: number }) {
  return (
    <View
      aria-hidden
      style={{ width: tamano, height: tamano, borderRadius: tamano / 2, borderWidth: 2, borderColor: color, alignItems: "center", justifyContent: "center" }}
    >
      <Text style={{ color, fontWeight: "900", fontSize: Math.round(tamano * 0.68), lineHeight: Math.round(tamano * 0.8) }}>!</Text>
    </View>
  );
}
