// Monta a ponte palito por palito, sem sobreposição entre peças.
//
// Regras de montagem (iguais às de uma ponte real de palitos):
// - Banzos (superior e inferior) ficam no "miolo" da treliça.
// - Diagonais e montantes são divididos em duas metades, coladas por fora
//   do miolo, uma de cada lado (ligação por sobreposição/sanduíche).
// - Peças que ficam na mesma camada e se encontram num nó são recuadas
//   o mínimo necessário para apenas se encostarem.
// - Transversinas passam por baixo do banzo inferior, o travamento passa por
//   cima do banzo superior e a pista apoia sobre as transversinas.
import * as THREE from 'three';
import { apoios } from './model.js';

const EPS = 1e-3; // mm: encostar é permitido, invadir não
const FOLGA = 0.6; // mm: junta visível entre palitos da mesma fila

export const CHORD = new Set(['banzo_inf', 'banzo_sup']);

function corMadeira(seed) {
  const r = Math.sin(seed * 12.9898) * 43758.5453;
  const f = r - Math.floor(r);
  const c = new THREE.Color('#d8b07a');
  c.offsetHSL((f - 0.5) * 0.02, 0, (f - 0.5) * 0.12);
  return c;
}

function corEsforco(res) {
  if (!res) return new THREE.Color('#bbbbbb');
  const t = Math.min(1, res.uso);
  const base = new THREE.Color(res.tracao ? '#2563eb' : '#dc2626');
  return new THREE.Color('#d4d4d4').lerp(base, 0.25 + 0.75 * t);
}

// ---------- geometria 2D auxiliar ----------
function retangulo(p, q, sp, sq, b) {
  const dx = q.x - p.x;
  const dy = q.y - p.y;
  const L = Math.hypot(dx, dy);
  const ux = dx / L;
  const uy = dy / L;
  const nx = (-uy * b) / 2;
  const ny = (ux * b) / 2;
  const a = { x: p.x + ux * sp, y: p.y + uy * sp };
  const c = { x: q.x - ux * sq, y: q.y - uy * sq };
  return [
    { x: a.x + nx, y: a.y + ny },
    { x: c.x + nx, y: c.y + ny },
    { x: c.x - nx, y: c.y - ny },
    { x: a.x - nx, y: a.y - ny },
  ];
}

function projetar(poly, ax) {
  let mn = Infinity;
  let mx = -Infinity;
  for (const p of poly) {
    const v = p.x * ax.x + p.y * ax.y;
    if (v < mn) mn = v;
    if (v > mx) mx = v;
  }
  return [mn, mx];
}

/** true se os dois polígonos convexos se invadem (encostar não conta). */
export function invadem2D(A, B) {
  for (const poly of [A, B]) {
    for (let i = 0; i < poly.length; i++) {
      const p = poly[i];
      const q = poly[(i + 1) % poly.length];
      const L = Math.hypot(q.x - p.x, q.y - p.y) || 1;
      const ax = { x: -(q.y - p.y) / L, y: (q.x - p.x) / L };
      const [a0, a1] = projetar(A, ax);
      const [b0, b1] = projetar(B, ax);
      if (Math.min(a1, b1) - Math.max(a0, b0) <= EPS) return false;
    }
  }
  return true;
}

function recorteFaixa(poly, x0, x1) {
  const clip = (pts, dentro, cruzar) => {
    const out = [];
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      const q = pts[(i + 1) % pts.length];
      const pd = dentro(p);
      const qd = dentro(q);
      if (pd) out.push(p);
      if (pd !== qd) out.push(cruzar(p, q));
    }
    return out;
  };
  const em = (xv) => (p, q) => {
    const t = (xv - p.x) / (q.x - p.x);
    return { x: xv, y: p.y + t * (q.y - p.y) };
  };
  let r = clip(poly, (p) => p.x >= x0, em(x0));
  r = clip(r, (p) => p.x <= x1, em(x1));
  return r;
}

const intervalosCruzam = (a, b) => Math.min(a[1], b[1]) - Math.max(a[0], b[0]) > EPS;

/** Faixas de espessura (eixo z, fora do plano) ocupadas por uma barra. */
function faixasZ(barra, t, Tmiolo) {
  if (CHORD.has(barra.grupo)) {
    const T = barra.camadas * t;
    return [{ z0: -T / 2, n: barra.camadas }];
  }
  const nf = Math.ceil(barra.camadas / 2);
  const nt = barra.camadas - nf;
  const f = [{ z0: Tmiolo / 2, n: nf }];
  if (nt > 0) f.push({ z0: -Tmiolo / 2 - nt * t, n: nt });
  return f;
}

/** Calcula o recuo de cada ponta de barra para que nada se sobreponha. */
export function calcularRecuos(nos, barras, palito, Tmiolo) {
  const { largura: b, espessura: t } = palito;
  const porId = Object.fromEntries(nos.map((n) => [n.id, n]));
  const recuo = {}; // `${barraId}:${noId}` -> mm
  const zs = Object.fromEntries(
    barras.map((br) => [br.id, faixasZ(br, t, Tmiolo).map((f) => [f.z0, f.z0 + f.n * t])])
  );
  const incidentes = {};
  for (const br of barras) {
    if (!porId[br.a] || !porId[br.b]) continue;
    (incidentes[br.a] = incidentes[br.a] || []).push(br);
    (incidentes[br.b] = incidentes[br.b] || []).push(br);
  }
  for (const [noId, lista] of Object.entries(incidentes)) {
    const N = porId[noId];
    for (let i = 0; i < lista.length; i++) {
      for (let j = i + 1; j < lista.length; j++) {
        const bi = lista[i];
        const bj = lista[j];
        const cruzamZ = zs[bi.id].some((a) => zs[bj.id].some((c) => intervalosCruzam(a, c)));
        if (!cruzamZ) continue;
        const outro = (br) => porId[br.a === noId ? br.b : br.a];
        const Oi = outro(bi);
        const Oj = outro(bj);
        const Li = Math.hypot(Oi.x - N.x, Oi.y - N.y);
        const Lj = Math.hypot(Oj.x - N.x, Oj.y - N.y);
        const teste = (s) => invadem2D(retangulo(N, Oi, s, Li / 2, b), retangulo(N, Oj, s, Lj / 2, b));
        let lo = 0;
        let hi = Math.min(Li, Lj) * 0.45;
        if (!teste(lo)) continue;
        if (teste(hi)) {
          lo = hi; // barras quase paralelas: usa o máximo possível
        } else {
          for (let k = 0; k < 40; k++) {
            const m = (lo + hi) / 2;
            if (teste(m)) lo = m;
            else hi = m;
          }
          lo = hi;
        }
        for (const br of [bi, bj]) {
          const k = `${br.id}:${noId}`;
          recuo[k] = Math.max(recuo[k] || 0, lo + 0.05);
        }
      }
    }
  }
  return recuo;
}

/** Monta a lista de palitos (caixas) da ponte inteira. Coordenadas em mm. */
export function montarPalitos(projeto, analise, modoCor) {
  const { nos, barras, palito, geometria, camadas, opcoes } = projeto;
  const porId = Object.fromEntries(nos.map((n) => [n.id, n]));
  const { comprimento: Ls, largura: b, espessura: t } = palito;
  const W = geometria.largura;
  const xs = nos.map((n) => n.x);
  const xc = (Math.min(...xs) + Math.max(...xs)) / 2;
  const caixas = [];
  let seed = 1;

  const validas = barras.filter((br) => porId[br.a] && porId[br.b] && br.a !== br.b);
  const cordas = validas.filter((br) => CHORD.has(br.grupo));
  const Tmiolo = Math.max(1, ...cordas.map((br) => br.camadas)) * t;
  const maxAlma = Math.max(0, ...validas.filter((br) => !CHORD.has(br.grupo)).map((br) => Math.ceil(br.camadas / 2)));
  const meiaEsp = Math.max(Tmiolo / 2 + maxAlma * t, ...cordas.map((br) => (br.camadas * t) / 2));
  const recuo = calcularRecuos(nos, validas, palito, Tmiolo);

  // palitos de uma barra entre p0 e p1, com camadas a partir de z0 (offset ao longo de eixoEsp)
  const fileira = (p0, p1, eixoLarg, eixoEsp, z0, nCam, cor, tag) => {
    const dir = new THREE.Vector3().subVectors(p1, p0);
    const L = dir.length();
    if (L < 1) return;
    dir.normalize();
    const quat = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(dir, eixoLarg, eixoEsp));
    for (let k = 0; k < nCam; k++) {
      const off = z0 + t / 2 + k * t;
      const desloc = (k % 2) * (Ls / 2); // emendas desencontradas
      for (let s0 = -desloc; s0 < L - 1e-6; s0 += Ls) {
        const a = Math.max(0, s0);
        const e = Math.min(L, s0 + Ls);
        if (e - a < 2 * FOLGA + 1) continue;
        const meio = (a + e) / 2;
        const pos = p0.clone().addScaledVector(dir, meio).addScaledVector(eixoEsp, off);
        caixas.push({ pos, quat, escala: [e - a - FOLGA, b, t * 0.98], cor: cor ?? corMadeira(seed++), tag });
      }
    }
  };

  const ap = apoios(nos);
  const yBase = ap ? ap.yBase : 0;
  const Z = new THREE.Vector3(0, 0, 1);
  for (const lado of [-1, 1]) {
    const zc = (lado * W) / 2;
    for (const br of validas) {
      const A = porId[br.a];
      const B = porId[br.b];
      const L = Math.hypot(B.x - A.x, B.y - A.y);
      const sa = recuo[`${br.id}:${br.a}`] || 0;
      const sb = recuo[`${br.id}:${br.b}`] || 0;
      if (L - sa - sb < 2) continue;
      const d = new THREE.Vector3(B.x - A.x, B.y - A.y, 0).normalize();
      const p0 = new THREE.Vector3(A.x - xc, A.y, zc).addScaledVector(d, sa);
      const p1 = new THREE.Vector3(B.x - xc, B.y, zc).addScaledVector(d, -sb);
      const perp = new THREE.Vector3(-d.y, d.x, 0);
      const cor = modoCor === 'esforcos' ? corEsforco(analise?.barras?.[br.id]) : null;
      for (const f of faixasZ(br, t, Tmiolo)) fileira(p0, p1, perp, Z, f.z0, f.n, cor, `barra:${br.id}`);
    }
  }

  // altura livre acima/abaixo de cada nó (considera as barras que chegam nele)
  const extremos = (no) => {
    let mx = no.y;
    let mn = no.y;
    for (const br of validas) {
      if (br.a !== no.id && br.b !== no.id) continue;
      const poly = retangulo(porId[br.a], porId[br.b], recuo[`${br.id}:${br.a}`] || 0, recuo[`${br.id}:${br.b}`] || 0, b);
      const r = recorteFaixa(poly, no.x - b / 2, no.x + b / 2);
      for (const p of r) {
        mx = Math.max(mx, p.y);
        mn = Math.min(mn, p.y);
      }
    }
    return { mx, mn };
  };

  const corTrans = modoCor === 'esforcos' ? new THREE.Color('#a3a3a3') : null;
  const Tt = camadas.transversina * t;
  const X = new THREE.Vector3(1, 0, 0);
  const Y = new THREE.Vector3(0, 1, 0);
  const ext = W / 2 + meiaEsp;
  const topos = [];
  for (const n of nos) {
    const naBase = Math.abs(n.y - yBase) < 1e-6;
    if (!naBase && !opcoes.travamentoSuperior) continue;
    const { mx, mn } = extremos(n);
    const y0 = naBase ? mn - Tt - 0.05 : mx + 0.05; // face inferior das camadas
    if (naBase) topos.push(mn - 0.05);
    // camadas empilhadas na vertical: usamos eixoEsp = Y e z0 relativo a y0
    const p0 = new THREE.Vector3(n.x - xc, 0, -ext);
    const p1 = new THREE.Vector3(n.x - xc, 0, ext);
    fileira(p0, p1, X, Y, y0, camadas.transversina, corTrans, `trans:${n.id}`);
  }
  if (opcoes.tabuleiro && ap && topos.length) {
    const x0 = porId[ap.fixo].x;
    const x1 = porId[ap.movel].x;
    const passo = b + opcoes.folgaTabuleiro;
    const extT = W / 2 - meiaEsp - 0.5;
    const yT = Math.max(...topos) + 0.05; // apoia sobre as transversinas
    if (extT > 2) {
      for (let x = x0 + b / 2; x <= x1 - b / 2 + 1e-6; x += passo) {
        // a pista não pode atravessar montantes/diagonais que descem até a base: ela fica entre as treliças
        fileira(new THREE.Vector3(x - xc, 0, -extT), new THREE.Vector3(x - xc, 0, extT), X, Y, yT, 1, corTrans, 'pista');
      }
    }
  }
  return { caixas, xc, yBase, meiaEsp };
}

// ---------- verificação de sobreposição em 3D (usada nos testes) ----------
function eixosCaixa(c) {
  const m = new THREE.Matrix4().makeRotationFromQuaternion(c.quat);
  const e = m.elements;
  return [
    new THREE.Vector3(e[0], e[1], e[2]),
    new THREE.Vector3(e[4], e[5], e[6]),
    new THREE.Vector3(e[8], e[9], e[10]),
  ];
}

/** Retorna os pares de palitos que se invadem (tolerância de 0,01 mm). */
export function encontrarSobreposicoes(caixas, tol = 0.01) {
  const info = caixas.map((c) => {
    const ax = eixosCaixa(c);
    const h = c.escala.map((v) => v / 2);
    const r = Math.hypot(...h);
    return { c, ax, h, r };
  });
  const pares = [];
  for (let i = 0; i < info.length; i++) {
    for (let j = i + 1; j < info.length; j++) {
      const A = info[i];
      const B = info[j];
      const D = new THREE.Vector3().subVectors(B.c.pos, A.c.pos);
      if (D.length() > A.r + B.r) continue;
      const eixos = [...A.ax, ...B.ax];
      for (const a of A.ax) for (const bb of B.ax) {
        const cr = new THREE.Vector3().crossVectors(a, bb);
        if (cr.lengthSq() > 1e-10) eixos.push(cr.normalize());
      }
      let separados = false;
      for (const L of eixos) {
        const ra = A.h.reduce((s, h, k) => s + h * Math.abs(A.ax[k].dot(L)), 0);
        const rb = B.h.reduce((s, h, k) => s + h * Math.abs(B.ax[k].dot(L)), 0);
        if (Math.abs(D.dot(L)) >= ra + rb - tol) {
          separados = true;
          break;
        }
      }
      if (!separados) pares.push([A.c.tag, B.c.tag, i, j]);
    }
  }
  return pares;
}
