// Monta a ponte palito por palito, como na modelagem do Revit:
// - cada palito tem pontas arredondadas; nas barras, as pontas ficam centradas nos nós;
// - em cada ligação as barras ficam deslocadas na espessura (empilhadas lado a lado),
//   sobrepondo-se na vista lateral sem se atravessarem;
// - barras com várias camadas têm emendas desencontradas (deslocamento entre camadas);
// - transversinas passam por baixo do banzo inferior, o travamento por cima do
//   banzo superior e a pista apoia sobre as transversinas.
import * as THREE from 'three';
import { apoios, atribuirCamadas, nosTravamento, pecasFileira, pistaSemCorte, secaoTransversal } from './model.js';

const FOLGA_Z = 0.02; // mm entre camadas (só para não haver faces coincidentes)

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

/** Contorno 2D de um palito (no eixo local: comprimento em x, largura em y). */
export function contornoPalito(len, b, rA, rE, seg = 8) {
  const r = b / 2;
  const h = len / 2;
  const pts = [];
  // lado inicial (x = -h)
  if (rA) {
    for (let i = 0; i <= seg; i++) {
      const a = Math.PI / 2 + (i * Math.PI) / seg;
      pts.push([-h + r + r * Math.cos(a), r * Math.sin(a)]);
    }
  } else {
    pts.push([-h, r], [-h, -r]);
  }
  if (rE) {
    for (let i = 0; i <= seg; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / seg;
      pts.push([h - r + r * Math.cos(a), r * Math.sin(a)]);
    }
  } else {
    pts.push([h, -r], [h, r]);
  }
  return pts;
}

/** Monta a lista de palitos da ponte inteira. Coordenadas em mm, x centrado no vão. */
export function montarPalitos(projeto, analise, modoCor) {
  const { nos, barras, palito, geometria, camadas, opcoes } = projeto;
  const porId = Object.fromEntries(nos.map((n) => [n.id, n]));
  const { comprimento: Ls, largura: b, espessura: t } = palito;
  const desl = palito.deslocamento ?? Ls / 2;
  const { W, inteira } = secaoTransversal(projeto);
  const semCortes = !!opcoes.semCortes;
  const xs = nos.map((n) => n.x);
  const xc = (Math.min(...xs) + Math.max(...xs)) / 2;
  const pecas = [];
  let seed = 1;

  const validas = barras.filter((br) => porId[br.a] && porId[br.b] && br.a !== br.b);
  const { k, kMin, kMax } = atribuirCamadas(nos, validas);

  /**
   * Fileira(s) de palitos ao longo de p0->p1 (p0/p1 são os extremos das peças, já
   * incluindo as pontas). eixoLarg: direção da largura; eixoEsp: direção da espessura;
   * camadasZ: lista com a coordenada (ao longo de eixoEsp) da face de cada camada.
   * plano: 'xy' (barras das treliças) ou 'xz' (transversinas e pista).
   */
  const fileira = (p0, p1, eixoLarg, eixoEsp, camadasZ, cor, tag, plano) => {
    const dir = new THREE.Vector3().subVectors(p1, p0);
    const total = dir.length();
    if (total < 1) return;
    dir.normalize();
    const base = new THREE.Matrix4().makeBasis(dir, eixoLarg, eixoEsp);
    if (base.determinant() < 0) throw new Error('base de palito não é destra');
    const quat = new THREE.Quaternion().setFromRotationMatrix(base);
    camadasZ.forEach((z0, j) => {
      for (const pc of pecasFileira(total, Ls, desl, j)) {
        const len = pc.e - pc.a;
        const meio = (pc.a + pc.e) / 2;
        const pos = p0.clone().addScaledVector(dir, meio).addScaledVector(eixoEsp, z0 + t / 2);
        // contorno no plano da peça (para a verificação de sobreposição)
        const cont = contornoPalito(len, b, pc.rA, pc.rE).map(([u, v]) => {
          const P = pos.clone().addScaledVector(dir, u).addScaledVector(eixoLarg, v);
          return plano === 'xy' ? { x: P.x, y: P.y } : { x: P.x, y: P.z };
        });
        const faixa = [z0 + FOLGA_Z / 2, z0 + t - FOLGA_Z / 2];
        pecas.push({ pos, quat, len, rA: pc.rA, rE: pc.rE, cor: cor ?? corMadeira(seed++), tag, plano, cont, faixa });
      }
    });
  };

  const ap = apoios(nos);
  const yBase = ap ? ap.yBase : 0;
  for (const lado of [-1, 1]) {
    // treliça da esquerda (z<0) e da direita (z>0), espelhadas
    const zc = (lado * W) / 2;
    const eixoEsp = new THREE.Vector3(0, 0, -lado); // camadas crescem para dentro da ponte
    for (const br of validas) {
      const A = porId[br.a];
      const B = porId[br.b];
      const d = new THREE.Vector3(B.x - A.x, B.y - A.y, 0).normalize();
      const p0 = new THREE.Vector3(A.x - xc, A.y, 0).addScaledVector(d, -b / 2);
      const p1 = new THREE.Vector3(B.x - xc, B.y, 0).addScaledVector(d, b / 2);
      // largura no plano; o sinal mantém a base (dir, largura, espessura) destra
      const perp = new THREE.Vector3(-d.y, d.x, 0).multiplyScalar(-lado);
      const cor = modoCor === 'esforcos' ? corEsforco(analise?.barras?.[br.id]) : null;
      // face de cada camada medida ao longo de eixoEsp, a partir do plano da treliça
      const camadasZ = [];
      for (let j = 0; j < br.camadas; j++) camadasZ.push((k[br.id] + j) * t);
      const ini = pecas.length;
      fileira(p0, p1, perp, eixoEsp, camadasZ, cor, `barra:${br.id}`, 'xy');
      for (let i = ini; i < pecas.length; i++) pecas[i].pos.z += zc; // plano da treliça
    }
  }
  // faixa de espessura (em z) de cada palito das treliças
  for (const pc of pecas) {
    if (pc.plano !== 'xy') continue;
    const zmin = pc.pos.z - t / 2 + FOLGA_Z / 2;
    pc.faixa = [zmin, zmin + t - FOLGA_Z];
  }

  // extremos verticais junto a cada nó (para apoiar transversinas e travamento)
  const extremos = (no) => {
    let mx = no.y + b / 2;
    let mn = no.y - b / 2;
    for (const pc of pecas) {
      if (pc.plano !== 'xy' || !pc.tag.startsWith('barra:')) continue;
      for (const p of recorteFaixa(pc.cont, no.x - xc - b / 2, no.x - xc + b / 2)) {
        mx = Math.max(mx, p.y);
        mn = Math.min(mn, p.y);
      }
    }
    return { mx, mn };
  };

  const corTrans = modoCor === 'esforcos' ? new THREE.Color('#a3a3a3') : null;
  const nt = camadas.transversina;
  const Tt = nt * t;
  const X = new THREE.Vector3(1, 0, 0);
  const Y = new THREE.Vector3(0, 1, 0);
  const zExt = W / 2 - kMin * t; // face externa
  const zTrans = inteira ? Ls / 2 : zExt; // sem cortes: transversina = 1 palito inteiro
  const zInt = W / 2 - kMax * t; // face interna
  const topos = [];
  const travados = new Set(opcoes.travamentoSuperior ? nosTravamento(nos, validas, yBase).map((n) => n.id) : []);
  for (const n of nos) {
    const naBase = Math.abs(n.y - yBase) < 1e-6;
    if (!naBase && !travados.has(n.id)) continue;
    const { mx, mn } = extremos(n);
    const y0 = naBase ? mn - Tt - 0.02 : mx + 0.02;
    if (naBase) topos.push(mn - 0.02);
    const camadasY = [];
    for (let j = 0; j < nt; j++) camadasY.push(y0 + j * t);
    const ini = pecas.length;
    fileira(new THREE.Vector3(n.x - xc, 0, -zTrans), new THREE.Vector3(n.x - xc, 0, zTrans), X, Y, camadasY, corTrans, `trans:${n.id}`, 'xz');
    for (let i = ini; i < pecas.length; i++) {
      const pc = pecas[i];
      const ymin = pc.pos.y - t / 2 + FOLGA_Z / 2;
      pc.faixa = [ymin, ymin + t - FOLGA_Z];
    }
  }
  const fixarFaixaY = (ini) => {
    for (let i = ini; i < pecas.length; i++) {
      const pc = pecas[i];
      const ymin = pc.pos.y - t / 2 + FOLGA_Z / 2;
      pc.faixa = [ymin, ymin + t - FOLGA_Z];
    }
  };
  if (opcoes.tabuleiro && ap && topos.length && zInt > 3) {
    const yT = Math.max(...topos) + 0.02; // apoia sobre as transversinas
    if (semCortes) {
      // palitos inteiros no sentido do vão, de uma transversina à outra
      const Zneg = new THREE.Vector3(0, 0, -1);
      for (const f of pistaSemCorte(nos, yBase, 2 * zInt - 1, b, opcoes.folgaTabuleiro)) {
        const ini = pecas.length;
        fileira(new THREE.Vector3(f.x0 - xc - b / 2, 0, f.z), new THREE.Vector3(f.x1 - xc + b / 2, 0, f.z), Zneg, Y, [yT + f.nivel * t], corTrans, 'pista', 'xz');
        fixarFaixaY(ini);
      }
    } else {
      const x0 = porId[ap.fixo].x;
      const x1 = porId[ap.movel].x;
      const passo = b + opcoes.folgaTabuleiro;
      const e = zInt - 0.5;
      for (let x = x0 + b / 2; x <= x1 - b / 2 + 1e-6; x += passo) {
        const ini = pecas.length;
        fileira(new THREE.Vector3(x - xc, 0, -e), new THREE.Vector3(x - xc, 0, e), X, Y, [yT], corTrans, 'pista', 'xz');
        fixarFaixaY(ini);
      }
    }
  }
  return { pecas, xc, yBase, zExt: Math.max(zExt, zTrans), W };
}

// ---------- geometria 2D ----------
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
  const em = (xv) => (p, q) => ({ x: xv, y: p.y + ((xv - p.x) / (q.x - p.x)) * (q.y - p.y) });
  return clip(clip(poly, (p) => p.x >= x0, em(x0)), (p) => p.x <= x1, em(x1));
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

/** true se dois polígonos convexos se invadem mais que `tol` (encostar não conta). */
export function invadem2D(A, B, tol = 0.01) {
  for (const poly of [A, B]) {
    for (let i = 0; i < poly.length; i++) {
      const p = poly[i];
      const q = poly[(i + 1) % poly.length];
      const L = Math.hypot(q.x - p.x, q.y - p.y);
      if (L < 1e-9) continue;
      const ax = { x: -(q.y - p.y) / L, y: (q.x - p.x) / L };
      const [a0, a1] = projetar(A, ax);
      const [b0, b1] = projetar(B, ax);
      if (Math.min(a1, b1) - Math.max(a0, b0) <= tol) return false;
    }
  }
  return true;
}

const cruza = (a, b, tol) => Math.min(a[1], b[1]) - Math.max(a[0], b[0]) > tol;

/**
 * Verificação de sobreposição: retorna os pares de palitos que se atravessam.
 * Barras: contorno no plano xy + faixa em z. Transversinas/pista: contorno em xz + faixa em y.
 */
export function encontrarSobreposicoes(pecas, tol = 0.01) {
  const caixa = (pc) => {
    const xs = pc.cont.map((p) => p.x);
    const ys = pc.cont.map((p) => p.y);
    return [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  };
  const info = pecas.map((pc) => ({ pc, bb: caixa(pc) }));
  const pares = [];
  for (let i = 0; i < info.length; i++) {
    for (let j = i + 1; j < info.length; j++) {
      const A = info[i].pc;
      const B = info[j].pc;
      let bate;
      if (A.plano === B.plano) {
        const a = info[i].bb;
        const c = info[j].bb;
        if (!cruza([a[0], a[1]], [c[0], c[1]], tol) || !cruza([a[2], a[3]], [c[2], c[3]], tol)) continue;
        bate = cruza(A.faixa, B.faixa, tol) && invadem2D(A.cont, B.cont, tol);
      } else {
        const P = A.plano === 'xy' ? A : B; // contorno (x,y), faixa z
        const Q = A.plano === 'xy' ? B : A; // contorno (x,z), faixa y
        const qx = Q.cont.map((p) => p.x);
        const qz = Q.cont.map((p) => p.y);
        if (!cruza(P.faixa, [Math.min(...qz), Math.max(...qz)], tol)) continue;
        const ret = [
          { x: Math.min(...qx), y: Q.faixa[0] },
          { x: Math.max(...qx), y: Q.faixa[0] },
          { x: Math.max(...qx), y: Q.faixa[1] },
          { x: Math.min(...qx), y: Q.faixa[1] },
        ];
        bate = invadem2D(P.cont, ret, tol);
      }
      if (bate) pares.push([A.tag, B.tag, i, j]);
    }
  }
  return pares;
}
