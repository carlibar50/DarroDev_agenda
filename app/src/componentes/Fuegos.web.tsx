// Fuegos artificiales realistas para el navegador. Se dibujan en un <canvas>: cada estallido son
// más de cien chispas finas que salen en todas direcciones, dejan estela, se frenan por el aire,
// caen un poco y se apagan con un brillito dorado, como en un espectáculo de verdad.
// No hay cohetes dibujados: solo el fogonazo y las chispas. En el móvil se usa Fuegos.tsx.
import { useEffect, useRef } from "react";
import { createElement } from "react";

type Estallido = { t: number; x: number; y: number; radio: number; tono: number; punta: number; n: number };
type Chispa = { x: number; y: number; vx: number; vy: number; vida: number; edad: number; tono: number; punta: number; ancho: number; brillo: boolean };

// Cuándo (en segundos), dónde (parte de la pantalla), cómo de grande y de qué color explota cada uno.
// tono = color de las chispas (grados HSL); punta = color de las puntas al final.
const SHOW: Estallido[] = [
  { t: 0.15, x: 0.3, y: 0.28, radio: 0.3, tono: 44, punta: 350, n: 130 },
  { t: 0.7, x: 0.72, y: 0.36, radio: 0.27, tono: 40, punta: 20, n: 120 },
  { t: 1.25, x: 0.5, y: 0.2, radio: 0.34, tono: 48, punta: 330, n: 150 },
  { t: 1.9, x: 0.18, y: 0.45, radio: 0.2, tono: 190, punta: 210, n: 90 },
  { t: 2.4, x: 0.82, y: 0.24, radio: 0.28, tono: 330, punta: 300, n: 120 },
  { t: 3.0, x: 0.42, y: 0.4, radio: 0.3, tono: 44, punta: 8, n: 140 },
  { t: 3.55, x: 0.65, y: 0.18, radio: 0.3, tono: 120, punta: 50, n: 120 },
  { t: 4.1, x: 0.25, y: 0.22, radio: 0.26, tono: 48, punta: 340, n: 120 },
  { t: 4.6, x: 0.8, y: 0.42, radio: 0.24, tono: 205, punta: 280, n: 100 },
  { t: 5.1, x: 0.5, y: 0.3, radio: 0.36, tono: 46, punta: 14, n: 170 },
  { t: 5.5, x: 0.15, y: 0.3, radio: 0.22, tono: 330, punta: 40, n: 100 },
  { t: 5.7, x: 0.88, y: 0.3, radio: 0.22, tono: 44, punta: 200, n: 100 },
];

export default function Fuegos({ quieto }: { quieto?: boolean }) {
  const lienzo = useRef<any>(null);

  useEffect(() => {
    if (quieto) return;
    const c: any = lienzo.current;
    if (!c) return;
    const ctx = c.getContext("2d");
    if (!ctx) return;
    const dpr = Math.min(2, (globalThis as any).devicePixelRatio || 1);
    const ancho = c.clientWidth || 800;
    const alto = c.clientHeight || 600;
    c.width = Math.round(ancho * dpr);
    c.height = Math.round(alto * dpr);
    ctx.scale(dpr, dpr);
    const lado = Math.min(ancho, alto * 1.1);

    const chispas: Chispa[] = [];
    const luces: { x: number; y: number; tono: number; t0: number; r: number }[] = [];
    let siguiente = 0;
    let ini = 0;
    let anterior = 0;
    let raf = 0;

    const aleatorio = (a: number, b: number) => a + Math.random() * (b - a);

    const estalla = (e: Estallido, ahora: number) => {
      const x = e.x * ancho;
      const y = e.y * alto;
      const R = e.radio * lado;
      luces.push({ x, y, tono: e.tono, t0: ahora, r: R * 2.4 });
      for (let i = 0; i < e.n; i++) {
        // reparto uniforme sobre una esfera vista de frente: unas chispas salen más rápido que otras
        const ang = Math.random() * Math.PI * 2;
        const f = Math.sqrt(Math.random());
        const rapido = 0.55 + 0.45 * f;
        const v = R * 4.2 * rapido;
        chispas.push({
          x,
          y,
          vx: Math.cos(ang) * v,
          vy: Math.sin(ang) * v,
          vida: aleatorio(1.7, 2.5),
          edad: 0,
          tono: e.tono + aleatorio(-6, 6),
          punta: e.punta,
          ancho: aleatorio(0.9, 1.7) * Math.max(1, lado / 650),
          brillo: Math.random() < 0.32,
        });
      }
      // corona de chispitas blancas que se quedan brillando
      for (let i = 0; i < 26; i++) {
        const ang = Math.random() * Math.PI * 2;
        const v = R * 4.2 * aleatorio(0.2, 0.9);
        chispas.push({ x, y, vx: Math.cos(ang) * v, vy: Math.sin(ang) * v, vida: aleatorio(1.9, 3), edad: 0, tono: 50, punta: 50, ancho: 1.3, brillo: true });
      }
    };

    const cuadro = (marca: number) => {
      if (!ini) {
        ini = marca;
        anterior = marca;
      }
      const ahora = (marca - ini) / 1000;
      const dt = Math.min(0.05, (marca - anterior) / 1000);
      anterior = marca;

      while (siguiente < SHOW.length && SHOW[siguiente].t <= ahora) {
        estalla(SHOW[siguiente], ahora);
        siguiente++;
      }

      // las estelas se apagan poco a poco: así quedan largas y suaves
      ctx.globalCompositeOperation = "destination-out";
      ctx.fillStyle = "rgba(0,0,0,0.1)";
      ctx.fillRect(0, 0, ancho, alto);

      ctx.globalCompositeOperation = "lighter";
      // resplandor de cada estallido sobre el cielo y el humo
      for (let i = luces.length - 1; i >= 0; i--) {
        const l = luces[i];
        const k = (ahora - l.t0) / 1.6;
        if (k >= 1) {
          luces.splice(i, 1);
          continue;
        }
        const a = (k < 0.08 ? k / 0.08 : 1 - (k - 0.08) / 0.92) * 0.014;
        const g = ctx.createRadialGradient(l.x, l.y, 0, l.x, l.y, l.r);
        g.addColorStop(0, `hsla(${l.tono}, 90%, 62%, ${a})`);
        g.addColorStop(1, `hsla(${l.tono}, 90%, 50%, 0)`);
        ctx.fillStyle = g;
        ctx.fillRect(l.x - l.r, l.y - l.r, l.r * 2, l.r * 2);
        if (k < 0.12) {
          // fogonazo blanco del estallido
          const f = ctx.createRadialGradient(l.x, l.y, 0, l.x, l.y, l.r * 0.22);
          f.addColorStop(0, `rgba(255,255,255,${0.1 * (1 - k / 0.12)})`);
          f.addColorStop(1, "rgba(255,255,255,0)");
          ctx.fillStyle = f;
          ctx.fillRect(l.x - l.r, l.y - l.r, l.r * 2, l.r * 2);
        }
      }

      ctx.lineCap = "round";
      for (let i = chispas.length - 1; i >= 0; i--) {
        const s = chispas[i];
        s.edad += dt;
        if (s.edad >= s.vida) {
          chispas.splice(i, 1);
          continue;
        }
        const px = s.x;
        const py = s.y;
        const freno = Math.pow(0.04, dt); // el aire las va frenando
        s.vx *= freno;
        s.vy = s.vy * freno + 95 * dt; // y la gravedad las baja un poco
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        const k = s.edad / s.vida;
        // blanco caliente al principio, color en medio y la punta de otro color al final
        const luz = k < 0.15 ? 88 - (k / 0.15) * 28 : 60 - k * 12;
        const tono = k < 0.55 ? s.tono : s.tono + (s.punta - s.tono) * ((k - 0.55) / 0.45) * 0.7;
        let alfa = k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3;
        if (s.brillo) alfa *= 0.55 + 0.45 * Math.sin(s.edad * 55 + i); // titilan
        ctx.strokeStyle = `hsla(${tono}, 95%, ${luz}%, ${Math.max(0, alfa)})`;
        ctx.lineWidth = s.ancho * (1 - k * 0.45);
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(s.x, s.y);
        ctx.stroke();
      }
      raf = (globalThis as any).requestAnimationFrame(cuadro);
    };
    raf = (globalThis as any).requestAnimationFrame(cuadro);
    return () => (globalThis as any).cancelAnimationFrame(raf);
  }, [quieto]);

  return createElement("canvas", {
    ref: lienzo,
    "aria-hidden": true,
    style: { position: "absolute", top: 0, left: 0, width: "100%", height: "100%", pointerEvents: "none" },
  });
}
