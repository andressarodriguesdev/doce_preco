/**
 * Gera o ícone e a tela de abertura do Doce Preço: um bombom de chocolate brilhante
 * numa forminha de papel rosa, sobre fundo creme. Tudo desenhado pixel a pixel
 * (sem dependências além do jimp-compact, que já vem com o Expo).
 *
 * Uso: node scripts/gerar-icones.js
 */
const Jimp = require('jimp-compact');
const path = require('path');

const PASTA = path.join(__dirname, '..', 'assets', 'images');
const AMOSTRAS = 4; // 4x4 amostras por pixel (antisserrilhado)

// ---------- cores ----------
const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const mistura = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const limitar = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
function rampa(paradas, t) {
  t = limitar(t);
  for (let i = 1; i < paradas.length; i++) {
    const [p1, c1] = paradas[i];
    const [p0, c0] = paradas[i - 1];
    if (t <= p1) return mistura(c0, c1, (t - p0) / (p1 - p0));
  }
  return paradas[paradas.length - 1][1];
}

const CHOCOLATE = [
  [0, hex('#140905')],
  [0.35, hex('#2e180f')],
  [0.62, hex('#4f3020')],
  [0.85, hex('#6e4230')],
  [1, hex('#8a5640')],
];
const ROSA = [
  [0, hex('#6e2335')],
  [0.45, hex('#a8455a')],
  [0.8, hex('#d07083')],
  [1, hex('#eaa0ad')],
];
const CREME_ALTO = hex('#FBF4EE');
const CREME_BAIXO = hex('#EED9C6');

// Luz vindo do alto à esquerda, um pouco de frente.
const L = (() => {
  const v = [-0.5, -0.62, 0.6];
  const n = Math.hypot(...v);
  return v.map((x) => x / n);
})();

// ---------- geometria (em unidades de R = raio do bombom, origem no centro do bombom) ----------
const COPO = { topo: 0.5, base: 1.04, larguraTopo: 1.04, larguraBase: 0.74, curvaTopo: 0.14, curvaBase: 0.08, pregas: 26, babado: 0.035 };

function larguraCopo(y) {
  const t = (y - COPO.topo) / (COPO.base - COPO.topo);
  return COPO.larguraTopo + (COPO.larguraBase - COPO.larguraTopo) * t;
}
/** Borda de cima da forminha: arco da frente, mais baixo no meio. */
const topoCopo = (x) => {
  const u = limitar(x / COPO.larguraTopo, -1, 1);
  const babado = COPO.babado * Math.abs(Math.sin((Math.asin(u) * COPO.pregas) / 2)) * Math.sqrt(limitar(1 - u * u));
  return COPO.topo + COPO.curvaTopo * Math.sqrt(limitar(1 - u * u)) - babado;
};
const baseCopo = (x) => COPO.base + COPO.curvaBase * Math.sqrt(limitar(1 - (x / COPO.larguraBase) ** 2));

// ---------- granulado (brigadeiro) ----------
const GRANULADO = [
  [0, hex('#0c0503')],
  [0.5, hex('#2a140b')],
  [0.85, hex('#4d2a1a')],
  [1, hex('#7a4a33')],
];

/** Gerador pseudoaleatório com semente: o desenho sai igual toda vez. */
function sementeAleatoria(semente) {
  return () => {
    semente |= 0;
    semente = (semente + 0x6d2b79f5) | 0;
    let t = Math.imul(semente ^ (semente >>> 15), 1 | semente);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Bastõezinhos de chocolate espalhados na metade da frente da esfera, do fundo para a frente. */
const BASTOES = (() => {
  const aleatorio = sementeAleatoria(7);
  const lista = [];
  while (lista.length < 420) {
    // Ponto uniforme na esfera; só os visíveis (z > 0).
    const z = aleatorio() * 2 - 1;
    const a = aleatorio() * Math.PI * 2;
    const r = Math.sqrt(1 - z * z);
    const n = [r * Math.cos(a), r * Math.sin(a), z];
    if (n[2] < -0.05) continue;
    // Direção tangente à esfera, em ângulo aleatório.
    const ref = Math.abs(n[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0];
    let t1 = [n[1] * ref[2] - n[2] * ref[1], n[2] * ref[0] - n[0] * ref[2], n[0] * ref[1] - n[1] * ref[0]];
    const m1 = Math.hypot(...t1);
    t1 = t1.map((v) => v / m1);
    const t2 = [n[1] * t1[2] - n[2] * t1[1], n[2] * t1[0] - n[0] * t1[2], n[0] * t1[1] - n[1] * t1[0]];
    const g = aleatorio() * Math.PI;
    const d = t1.map((v, i) => v * Math.cos(g) + t2[i] * Math.sin(g));
    const c = n.map((v) => v * 1.015);
    const meio = 0.06 + aleatorio() * 0.025;
    const p0 = [c[0] - d[0] * meio, c[1] - d[1] * meio];
    const p1 = [c[0] + d[0] * meio, c[1] + d[1] * meio];
    lista.push({ n, p0, p1, raio: 0.026, tom: 0.85 + aleatorio() * 0.3 });
  }
  return lista.sort((a, b) => a.n[2] - b.n[2]);
})();

function distanciaSegmento(x, y, p0, p1) {
  const vx = p1[0] - p0[0], vy = p1[1] - p0[1];
  const t = limitar(((x - p0[0]) * vx + (y - p0[1]) * vy) / (vx * vx + vy * vy || 1));
  return Math.hypot(x - (p0[0] + vx * t), y - (p0[1] + vy * t));
}

/** Cor do granulado no ponto, ou null. O bastão mais à frente ganha. */
function granulado(x, y) {
  for (let i = BASTOES.length - 1; i >= 0; i--) {
    const b = BASTOES[i];
    const dist = distanciaSegmento(x, y, b.p0, b.p1);
    if (dist > b.raio) continue;
    const s = dist / b.raio; // 0 no meio do bastão, 1 na borda
    const difusa = limitar(b.n[0] * L[0] + b.n[1] * L[1] + b.n[2] * L[2]);
    const volume = Math.sqrt(1 - s * s);
    let cor = rampa(GRANULADO, limitar((0.25 + difusa * 0.75) * volume * b.tom));
    cor = mistura(cor, hex('#f3d6c8'), Math.pow(volume, 12) * Math.pow(difusa, 3) * 0.45);
    return [...cor, 255];
  }
  return null;
}

/** Cor (RGBA, 0–255) de um ponto da composição, ou null se vazio. */
function amostrar(x, y, { mono, comGranulado }) {
  // Forminha (fica na frente da parte de baixo do bombom).
  const w = larguraCopo(y);
  if (y >= topoCopo(x) && y <= baseCopo(x) && Math.abs(x) <= w) {
    if (mono) return y < topoCopo(x) + 0.035 ? null : [255, 255, 255, 255];
    const u = x / w; // -1..1 ao longo da curva da forminha
    const ang = Math.asin(limitar(u, -1, 1));
    const cilindro = 0.55 + 0.45 * Math.cos(ang + 0.55); // mais claro à esquerda
    const prega = 0.5 + 0.5 * Math.cos(ang * COPO.pregas);
    let t = cilindro * (0.72 + 0.28 * prega);
    // Borda de cima um pouco mais clara (dobra do papel); fundo mais escuro.
    const dTopo = y - topoCopo(x);
    if (dTopo < 0.05) t += 0.18 * (1 - dTopo / 0.05);
    t -= 0.18 * limitar((y - (baseCopo(x) - 0.25)) / 0.25);
    return [...rampa(ROSA, t), 255];
  }

  if (comGranulado && !mono && x * x + y * y <= 1.12) {
    const g = granulado(x, y);
    if (g) return g;
  }

  // Bombom (esfera).
  const r2 = x * x + y * y;
  if (r2 <= 1) {
    if (mono) return [255, 255, 255, 255];
    const n = [x, y, Math.sqrt(1 - r2)];
    const difusa = limitar(n[0] * L[0] + n[1] * L[1] + n[2] * L[2]);
    let cor = rampa(CHOCOLATE, Math.pow(difusa, 1.5) * 0.95);
    // Brilho especular (reflexo da luz) e um segundo reflexo suave.
    const ndl = n[0] * L[0] + n[1] * L[1] + n[2] * L[2];
    const refl = [2 * ndl * n[0] - L[0], 2 * ndl * n[1] - L[1], 2 * ndl * n[2] - L[2]];
    const espec = Math.pow(limitar(refl[2]), 140);
    const brilho = Math.pow(limitar(refl[2]), 14) * 0.3;
    cor = mistura(cor, hex('#FFEDE2'), limitar(espec * 0.95 + brilho));
    // Luz de contorno quente embaixo à direita (reflexo da forminha).
    const contorno = Math.pow(1 - n[2], 3) * limitar((x + y) * 0.8);
    cor = mistura(cor, hex('#c76a72'), contorno * 0.35);
    return [...cor, 255];
  }

  return null;
}

/** Sombra suave no chão, debaixo da forminha. */
function sombra(x, y) {
  const dx = x / 1.0;
  const dy = (y - (COPO.base + COPO.curvaBase + 0.02)) / 0.1;
  const d = dx * dx + dy * dy;
  return limitar(1 - d) ** 2 * 0.35;
}

/**
 * Desenha uma imagem.
 * @param tamanho lado em pixels
 * @param raio raio do bombom em pixels
 * @param opcoes fundo: pinta o fundo creme; mono: silhueta branca; soFundo: só o fundo
 */
async function desenhar(arquivo, tamanho, raio, { fundo = false, mono = false, soFundo = false, comGranulado = false } = {}) {
  const img = new Jimp(tamanho, tamanho, 0x00000000);
  const dados = img.bitmap.data;
  // Centraliza a composição (do topo do bombom ao fundo da forminha) na vertical.
  const alto = -1;
  const baixo = COPO.base + COPO.curvaBase;
  const cx = tamanho / 2;
  const cy = tamanho / 2 - ((alto + baixo) / 2) * raio;

  for (let py = 0; py < tamanho; py++) {
    for (let px = 0; px < tamanho; px++) {
      let r = 0, g = 0, b = 0, a = 0;
      for (let sy = 0; sy < AMOSTRAS; sy++) {
        for (let sx = 0; sx < AMOSTRAS; sx++) {
          const fx = px + (sx + 0.5) / AMOSTRAS;
          const fy = py + (sy + 0.5) / AMOSTRAS;
          const x = (fx - cx) / raio;
          const y = (fy - cy) / raio;

          let cor = soFundo ? null : amostrar(x, y, { mono, comGranulado });
          if (!cor && fundo) {
            let base = mistura(CREME_ALTO, CREME_BAIXO, fy / tamanho);
            if (!soFundo) base = mistura(base, hex('#6b4030'), sombra(x, y));
            cor = [...base, 255];
          } else if (!cor && !mono && !soFundo) {
            const s = sombra(x, y);
            if (s > 0) cor = [74, 42, 30, 255 * s];
          }
          if (cor) {
            const al = cor[3] / 255;
            r += cor[0] * al; g += cor[1] * al; b += cor[2] * al; a += al;
          }
        }
      }
      const n = AMOSTRAS * AMOSTRAS;
      const i = (py * tamanho + px) * 4;
      dados[i] = a ? r / a : 0;
      dados[i + 1] = a ? g / a : 0;
      dados[i + 2] = a ? b / a : 0;
      dados[i + 3] = (a / n) * 255;
    }
  }
  await img.writeAsync(path.join(PASTA, arquivo));
  console.log('ok', arquivo);
}

(async () => {
  // Ícone geral (iOS / loja): bombom grande sobre creme.
  await desenhar('icon.png', 1024, 300, { fundo: true });
  // Android adaptativo: o desenho precisa caber no círculo seguro (66% do centro).
  await desenhar('android-icon-foreground.png', 1024, 205);
  await desenhar('android-icon-background.png', 1024, 205, { fundo: true, soFundo: true });
  await desenhar('android-icon-monochrome.png', 1024, 205, { mono: true });
  // Tela de abertura (o fundo creme vem do app.json).
  await desenhar('splash-icon.png', 512, 150);
  await desenhar('favicon.png', 96, 30, { fundo: true });
  // Ilustração das telas de entrar e cadastrar: brigadeiro com granulado.
  await desenhar('brigadeiro.png', 480, 165, { comGranulado: true });
})();
