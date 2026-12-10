// Un cohete dibujado con formas (apunta hacia arriba). No usa emoticonos ni imágenes: así se ve
// igual en cualquier ordenador o móvil, aunque no tenga la tipografía de emoticonos.
import { View } from "react-native";

export default function Cohete({ ancho = 44, cuerpo = "#FFFFFF", detalle = "#E2574C", borde = "#1E1A4D" }: { ancho?: number; cuerpo?: string; detalle?: string; borde?: string }) {
  const w = ancho;
  const alto = w * 2.1;
  const cuerpoAlto = w * 1.35;
  const borde2 = Math.max(2, Math.round(w * 0.05));
  return (
    <View style={{ width: w * 1.7, height: alto, alignItems: "center" }} aria-hidden>
      {/* aletas laterales */}
      <View style={{ position: "absolute", left: w * 0.05, top: w * 1.0, width: w * 0.5, height: w * 0.75, backgroundColor: detalle, borderWidth: borde2, borderColor: borde, borderTopLeftRadius: w * 0.5, borderBottomLeftRadius: w * 0.08 }} />
      <View style={{ position: "absolute", right: w * 0.05, top: w * 1.0, width: w * 0.5, height: w * 0.75, backgroundColor: detalle, borderWidth: borde2, borderColor: borde, borderTopRightRadius: w * 0.5, borderBottomRightRadius: w * 0.08 }} />
      {/* llama */}
      <View style={{ position: "absolute", top: cuerpoAlto - 2, width: w * 0.42, height: w * 0.62, backgroundColor: "#FF8A00", borderBottomLeftRadius: w * 0.3, borderBottomRightRadius: w * 0.3, alignItems: "center" }}>
        <View style={{ width: w * 0.22, height: w * 0.36, backgroundColor: "#FFE04D", borderBottomLeftRadius: w * 0.2, borderBottomRightRadius: w * 0.2 }} />
      </View>
      {/* cuerpo */}
      <View style={{ width: w, height: cuerpoAlto, backgroundColor: cuerpo, borderWidth: borde2, borderColor: borde, borderTopLeftRadius: w * 0.5, borderTopRightRadius: w * 0.5, borderBottomLeftRadius: w * 0.14, borderBottomRightRadius: w * 0.14, alignItems: "center", overflow: "hidden" }}>
        {/* punta */}
        <View style={{ width: w, height: w * 0.5, backgroundColor: detalle }} />
        {/* ventana */}
        <View style={{ marginTop: w * 0.18, width: w * 0.42, height: w * 0.42, borderRadius: w * 0.21, backgroundColor: "#6EC6FF", borderWidth: borde2, borderColor: borde }} />
      </View>
    </View>
  );
}
