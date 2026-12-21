// Modelo da ponte: geração de treliças, análise estrutural e lista de materiais.
// Unidades internas: comprimento em mm, força em N, tensão/módulo em MPa (N/mm²).

export const GRUPOS = {
  banzo_inf: { nome: 'Banzo inferior', cor: '#c0392b' },
  banzo_sup: { nome: 'Banzo superior', cor: '#2471a3' },
  diagonal: { nome: 'Diagonal', cor: '#7d3c98' },
  montante: { nome: 'Montante', cor: '#1e8449' },
};

export const TIPOS = {
  pratt: 'Pratt',
  howe: 'Howe',
  warren: 'Warren',
  warren_m: 'Warren com montantes',
  arco: 'Arco (banzo superior curvo)',
};

export const PADRAO = {
  geometria: { tipo: 'pratt', vao: 600, altura: 120, paineis: 6, largura: 80, andares: 1 },
  camadas: { banzo_inf: 3, banzo_sup: 3, diagonal: 2, montante: 2, transversina: 2 },
  opcoes: { travamentoSuperior: true, tabuleiro: true, folgaTabuleiro: 2, semCortes: true },
  palito: { comprimento: 114, largura: 10, espessura: 2, densidade: 0.6, deslocamento: 57 },
  material: { E: 8000, ft: 10, fc: 8 },
  carga: { total: 100, modo: 'distribuida' }, // N (100 N ≈ 10 kgf)
};

const arred = (v) => Math.round(v * 10) / 10;

// ---------- modo "sem cortes": toda barra tem o comprimento de 1 palito ----------
/** Distância entre nós para uma barra de 1 palito inteiro (pontas arredondadas centradas nos nós). */
export const modulo = (palito) => palito.comprimento - palito.largura;
export const alturaTriangulo = (a) => (a * Math.sqrt(3)) / 2;

/** Ponto da malha triangular mais próximo de (x, y). */
export function pontoMalha(x, y, a) {
  const h = alturaTriangulo(a);
  const r = Math.max(0, Math.round(y / h));
  const i = Math.round(x / a - r / 2);
  return { x: (i + r / 2) * a, y: r * h };
}

/**
 * Treliça triangular (Warren) com todas as barras de 1 palito: `paineis` triângulos
 * na base e `andares` fileiras de triângulos empilhadas (forma de trapézio).
 */
export function gerarTrelicaSemCorte(paineis, andares, palito, camadas) {
  const a = modulo(palito);
  const h = alturaTriangulo(a);
  const n = Math.max(1, Math.round(paineis));
  const R = Math.max(1, Math.min(Math.round(andares), n));
  const nos = [];
  const linhas = [];
  for (let r = 0; r <= R; r++) {
    const linha = [];
    for (let i = 0; i <= n - r; i++) {
      const no = { id: `n${nos.length}`, x: (i + r / 2) * a, y: r * h };
      nos.push(no);
      linha.push(no);
    }
    linhas.push(linha);
  }
  const barras = [];
  const add = (p, q, grupo) => barras.push({ id: `b${barras.length}`, a: p.id, b: q.id, grupo, camadas: camadas[grupo] });
  linhas.forEach((linha, r) => {
    const grupoH = r === 0 ? 'banzo_inf' : r === R ? 'banzo_sup' : 'diagonal';
    for (let i = 0; i < linha.length - 1; i++) add(linha[i], linha[i + 1], grupoH);
    if (r < R) {
      const cima = linhas[r + 1];
      for (let i = 0; i < cima.length; i++) {
        add(linha[i], cima[i], 'diagonal');
        add(cima[i], linha[i + 1], 'diagonal');
      }
    }
  });
  return { nos, barras };
}

/** Barras cujo comprimento não é exatamente 1 palito (no modo sem cortes). */
export function barrasForaDoPalito(projeto) {
  if (!projeto.opcoes?.semCortes) return [];
  const a = modulo(projeto.palito);
  const porId = Object.fromEntries(projeto.nos.map((n) => [n.id, n]));
  return projeto.barras.filter((b) => porId[b.a] && porId[b.b] && Math.abs(comprimento(porId[b.a], porId[b.b]) - a) > 0.5);
}

/** Distância entre os planos das duas treliças. Sem cortes, a transversina é 1 palito inteiro. */
export function larguraEfetiva(projeto) {
  return secaoTransversal(projeto).W;
}

/**
 * Largura entre as treliças e se a transversina cabe num palito inteiro.
 * Se as treliças ficarem grossas demais (muitas camadas), não sobra espaço para a
 * pista com transversinas de 1 palito; então a largura aumenta e a transversina
 * precisa de emenda (avisamos o aluno).
 */
export function secaoTransversal(projeto) {
  if (!projeto.opcoes?.semCortes) return { W: projeto.geometria.largura, inteira: false };
  const { kMin, kMax } = atribuirCamadas(projeto.nos, projeto.barras);
  const { comprimento: Ls, largura: b, espessura: t } = projeto.palito;
  const W = Ls - b + 2 * kMin * t;
  const minimo = 2 * kMax * t + b + 2; // espaço para ao menos uma fila de pista
  if (W >= minimo) return { W, inteira: true };
  return { W: minimo, inteira: false };
}

/** Nós onde vai o travamento superior: fora da base e sem barras subindo a partir deles. */
export function nosTravamento(nos, barras, yBase) {
  const porId = Object.fromEntries(nos.map((n) => [n.id, n]));
  const sobe = new Set();
  for (const b of barras) {
    const A = porId[b.a];
    const B = porId[b.b];
    if (!A || !B) continue;
    if (B.y > A.y + 1e-6) sobe.add(A.id);
    if (A.y > B.y + 1e-6) sobe.add(B.id);
  }
  return nos.filter((n) => n.y > yBase + 1e-6 && !sobe.has(n.id));
}

/** Gera a treliça conforme o modo do projeto. */
export function gerarConforme(p) {
  return p.opcoes?.semCortes
    ? gerarTrelicaSemCorte(p.geometria.paineis, p.geometria.andares ?? 1, p.palito, p.camadas)
    : gerarTrelica(p.geometria, p.camadas);
}

export function grupoAutomatico(a, b, yBase = 0) {
  const dx = Math.abs(a.x - b.x);
  const dy = Math.abs(a.y - b.y);
  if (dy < 1e-6 && Math.abs(a.y - yBase) < 1e-6) return 'banzo_inf';
  if (dx < 1e-6) return 'montante';
  if (dy < 0.15 * dx) return 'banzo_sup';
  return 'diagonal';
}

/** Gera nós e barras de UMA treliça lateral a partir dos parâmetros. */
export function gerarTrelica(geo, camadas) {
  const { tipo, vao: L, altura: H } = geo;
  let n = Math.max(2, Math.round(geo.paineis));
  const nos = [];
  const barras = [];
  let idNo = 0;
  const addNo = (x, y) => {
    const no = { id: `n${idNo++}`, x: arred(x), y: arred(y) };
    nos.push(no);
    return no;
  };
  const addBarra = (a, b, grupo) => {
    barras.push({ id: `b${barras.length}`, a: a.id, b: b.id, grupo, camadas: camadas[grupo] });
  };
  const p = L / n;
  const inf = [];
  for (let i = 0; i <= n; i++) inf.push(addNo(i * p, 0));
  for (let i = 0; i < n; i++) addBarra(inf[i], inf[i + 1], 'banzo_inf');

  if (tipo === 'warren' || tipo === 'warren_m') {
    const sup = [];
    for (let i = 0; i < n; i++) sup.push(addNo((i + 0.5) * p, H));
    for (let i = 0; i < n - 1; i++) addBarra(sup[i], sup[i + 1], 'banzo_sup');
    for (let i = 0; i < n; i++) {
      addBarra(inf[i], sup[i], 'diagonal');
      addBarra(sup[i], inf[i + 1], 'diagonal');
    }
    if (tipo === 'warren_m') {
      // montantes ligando o banzo superior a nós intermediários do banzo inferior
      // (dividimos cada painel inferior ao meio)
      const novas = [];
      for (let i = 0; i < n; i++) {
        const m = addNo((i + 0.5) * p, 0);
        novas.push(m);
        addBarra(m, sup[i], 'montante');
      }
      // refaz o banzo inferior passando pelos nós intermediários
      for (let k = barras.length - 1; k >= 0; k--) if (barras[k].grupo === 'banzo_inf') barras.splice(k, 1);
      const todos = [...inf, ...novas].sort((a, b) => a.x - b.x);
      for (let i = 0; i < todos.length - 1; i++) addBarra(todos[i], todos[i + 1], 'banzo_inf');
    }
  } else {
    if (n % 2 === 1) n += 0; // painéis ímpares funcionam; o painel central fica com X simples
    const alturaEm = (x) => (tipo === 'arco' ? Math.max(H * 0.35, (4 * H * x * (L - x)) / (L * L)) : H);
    const sup = [null];
    for (let i = 1; i < n; i++) sup.push(addNo(i * p, alturaEm(i * p)));
    for (let i = 1; i < n - 1; i++) addBarra(sup[i], sup[i + 1], 'banzo_sup');
    addBarra(inf[0], sup[1], 'banzo_sup'); // pernas de extremidade
    addBarra(sup[n - 1], inf[n], 'banzo_sup');
    for (let i = 1; i < n; i++) addBarra(inf[i], sup[i], 'montante');
    const meio = n / 2;
    for (let i = 1; i < n - 1; i++) {
      // painel entre i e i+1
      const esquerda = i + 1 <= meio;
      const direita = i >= meio;
      const pratt = tipo !== 'howe';
      if (esquerda) addBarra(pratt ? sup[i] : inf[i], pratt ? inf[i + 1] : sup[i + 1], 'diagonal');
      else if (direita) addBarra(pratt ? inf[i] : sup[i], pratt ? sup[i + 1] : inf[i + 1], 'diagonal');
      else addBarra(sup[i], inf[i + 1], 'diagonal'); // painel central de n ímpar
    }
  }
  barras.forEach((b, i) => (b.id = `b${i}`));
  return { nos, barras };
}

export function comprimento(a, b) {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

export function secao(barra, palito) {
  const b = palito.largura; // no plano da treliça
  const t = palito.espessura * barra.camadas; // fora do plano (palitos colados lado a lado)
  const A = b * t;
  const I = Math.min((t * b ** 3) / 12, (b * t ** 3) / 12);
  return { A, I, b, t };
}

/** Apoios: nó mais à esquerda e mais à direita na cota mais baixa. */
export function apoios(nos) {
  if (nos.length < 2) return null;
  const yMin = Math.min(...nos.map((n) => n.y));
  const base = nos.filter((n) => Math.abs(n.y - yMin) < 1e-6).sort((a, b) => a.x - b.x);
  if (base.length < 2) return null;
  return { fixo: base[0].id, movel: base[base.length - 1].id, yBase: yMin };
}

/** Cargas nodais em UMA treliça (a carga total é dividida entre as duas treliças laterais). */
export function cargasNodais(nos, carga) {
  const ap = apoios(nos);
  if (!ap) return {};
  const P = carga.total / 2;
  const base = nos.filter((n) => Math.abs(n.y - ap.yBase) < 1e-6).sort((a, b) => a.x - b.x);
  const out = {};
  if (carga.modo === 'centro') {
    const xm = (base[0].x + base[base.length - 1].x) / 2;
    let melhor = base[0];
    for (const n of base) if (Math.abs(n.x - xm) < Math.abs(melhor.x - xm)) melhor = n;
    out[melhor.id] = P;
  } else {
    const Ltot = base[base.length - 1].x - base[0].x;
    base.forEach((n, i) => {
      const esq = i > 0 ? (n.x - base[i - 1].x) / 2 : 0;
      const dir = i < base.length - 1 ? (base[i + 1].x - n.x) / 2 : 0;
      out[n.id] = (P * (esq + dir)) / (Ltot || 1);
    });
  }
  return out;
}

function resolverSistema(K, F) {
  const n = F.length;
  const A = K.map((linha, i) => [...linha, F[i]]);
  let maxDiag = 0;
  for (let i = 0; i < n; i++) maxDiag = Math.max(maxDiag, Math.abs(K[i][i]));
  for (let c = 0; c < n; c++) {
    let piv = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(A[r][c]) > Math.abs(A[piv][c])) piv = r;
    if (Math.abs(A[piv][c]) < maxDiag * 1e-9) return null;
    [A[c], A[piv]] = [A[piv], A[c]];
    for (let r = c + 1; r < n; r++) {
      const f = A[r][c] / A[c][c];
      if (f === 0) continue;
      for (let k = c; k <= n; k++) A[r][k] -= f * A[c][k];
    }
  }
  const x = new Array(n).fill(0);
  for (let i = n - 1; i >= 0; i--) {
    let s = A[i][n];
    for (let k = i + 1; k < n; k++) s -= A[i][k] * x[k];
    x[i] = s / A[i][i];
  }
  return x;
}

/** Análise linear de treliça plana pelo método da rigidez. */
export function analisar(projeto) {
  const { nos, barras, palito, material, carga } = projeto;
  const res = { ok: false, msg: '', esforcos: {}, deslocamentos: {}, reacoes: {}, barras: {} };
  const ap = apoios(nos);
  if (!ap) return { ...res, msg: 'Defina pelo menos dois nós na base para os apoios.' };
  const idx = Object.fromEntries(nos.map((n, i) => [n.id, i]));
  const porId = Object.fromEntries(nos.map((n) => [n.id, n]));
  const ndof = nos.length * 2;
  const grauLib = 2 * nos.length - 3;
  if (barras.length < grauLib)
    return {
      ...res,
      msg: `Estrutura instável: tem ${barras.length} barras, mas precisa de pelo menos ${grauLib} (2·nós − 3). Adicione barras para formar triângulos.`,
    };
  const K = Array.from({ length: ndof }, () => new Array(ndof).fill(0));
  const info = [];
  for (const b of barras) {
    const A = porId[b.a];
    const B = porId[b.b];
    if (!A || !B) continue;
    const L = comprimento(A, B);
    if (L < 1e-6) continue;
    const c = (B.x - A.x) / L;
    const s = (B.y - A.y) / L;
    const { A: area } = secao(b, palito);
    const k = (material.E * area) / L;
    const dofs = [2 * idx[b.a], 2 * idx[b.a] + 1, 2 * idx[b.b], 2 * idx[b.b] + 1];
    const v = [-c, -s, c, s];
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) K[dofs[i]][dofs[j]] += k * v[i] * v[j];
    info.push({ b, L, v, dofs, k });
  }
  const F = new Array(ndof).fill(0);
  const cargas = cargasNodais(nos, carga);
  for (const [id, P] of Object.entries(cargas)) F[2 * idx[id] + 1] -= P;
  const presos = new Set([2 * idx[ap.fixo], 2 * idx[ap.fixo] + 1, 2 * idx[ap.movel] + 1]);
  const livres = [...Array(ndof).keys()].filter((d) => !presos.has(d));
  const Kr = livres.map((i) => livres.map((j) => K[i][j]));
  const Fr = livres.map((i) => F[i]);
  const ur = resolverSistema(Kr, Fr);
  if (!ur)
    return {
      ...res,
      msg: 'Estrutura instável (mecanismo): algum trecho pode se mover sem deformar as barras. Verifique se tudo está triangulado e se não há nós soltos.',
    };
  const u = new Array(ndof).fill(0);
  livres.forEach((d, i) => (u[d] = ur[i]));
  let maxUso = 0;
  let critica = null;
  for (const { b, L, v, dofs, k } of info) {
    let along = 0;
    for (let i = 0; i < 4; i++) along += v[i] * u[dofs[i]];
    const N = k * along; // + tração, − compressão
    const { A, I } = secao(b, palito);
    const capT = material.ft * A;
    const capEuler = (Math.PI ** 2 * material.E * I) / (L * L);
    const capC = Math.min(material.fc * A, capEuler);
    const tracao = N >= 0;
    const capacidade = tracao ? capT : capC;
    const uso = Math.abs(N) / capacidade;
    const modo = tracao ? 'tração' : capEuler < material.fc * A ? 'flambagem' : 'esmagamento';
    res.barras[b.id] = { N, L, A, I, capacidade, uso, modo, tracao };
    if (uso > maxUso) {
      maxUso = uso;
      critica = b.id;
    }
  }
  for (const n of nos) res.deslocamentos[n.id] = { x: u[2 * idx[n.id]], y: u[2 * idx[n.id] + 1] };
  // reações por equilíbrio global
  const totalP = Object.values(cargas).reduce((a, b) => a + b, 0);
  const xa = porId[ap.fixo].x;
  const xb = porId[ap.movel].x;
  const momento = Object.entries(cargas).reduce((s, [id, P]) => s + P * (porId[id].x - xa), 0);
  const Rb = momento / (xb - xa);
  res.reacoes = { [ap.fixo]: totalP - Rb, [ap.movel]: Rb };
  const flecha = Math.max(0, ...Object.values(res.deslocamentos).map((d) => -d.y));
  return {
    ...res,
    ok: true,
    maxUso,
    critica,
    flecha,
    cargaRuptura: maxUso > 0 ? carga.total / maxUso : Infinity,
    cargas,
    apoios: ap,
  };
}

/**
 * Divide uma fileira de comprimento `total` em palitos de comprimento `Ls`.
 * A camada `j` começa deslocada de j·desloc, para as emendas não coincidirem.
 * Cada peça diz se suas pontas são arredondadas (ponta original do palito ou
 * ponta no nó) ou retas (corte feito na emenda).
 */
export function pecasFileira(total, Ls, desloc, j, minimo = 12) {
  if (total <= Ls + 0.5) return [{ a: 0, e: total, rA: true, rE: true }]; // cabe num palito inteiro
  const o = (((j * desloc) % Ls) + Ls) % Ls;
  const cortes = [];
  let s = 0;
  let e = Math.min(total, o > 1e-6 ? Ls - o : Ls);
  if (e < minimo && total > minimo) e = Math.min(total, minimo);
  while (s < total - 1e-6) {
    cortes.push([s, e]);
    s = e;
    e = Math.min(total, s + Ls);
  }
  const n = cortes.length;
  if (n > 1 && cortes[n - 1][1] - cortes[n - 1][0] < minimo) {
    const falta = minimo - (cortes[n - 1][1] - cortes[n - 1][0]);
    cortes[n - 2][1] -= falta;
    cortes[n - 1][0] -= falta;
  }
  return cortes.map(([a, b]) => {
    const inteiro = b - a >= Ls - 1e-6;
    return { a, e: b, rA: inteiro || a < 1e-6, rE: inteiro || b > total - 1e-6 };
  });
}

const CORDAS = new Set(['banzo_inf', 'banzo_sup']);

/**
 * Deslocamento na espessura: escolhe a camada inicial (em nº de palitos) de cada
 * barra para que as barras que chegam no mesmo nó fiquem lado a lado, sem se
 * atravessarem, e o mais perto possível do plano central da treliça.
 */
export function atribuirCamadas(nos, barras) {
  const porId = Object.fromEntries(nos.map((n) => [n.id, n]));
  const validas = barras.filter((b) => porId[b.a] && porId[b.b] && b.a !== b.b);
  const xm = (b) => Math.min(porId[b.a].x, porId[b.b].x);
  const ordem = [
    ...validas.filter((b) => CORDAS.has(b.grupo)).sort((p, q) => xm(p) - xm(q)),
    ...validas.filter((b) => !CORDAS.has(b.grupo)).sort((p, q) => xm(p) - xm(q)),
  ];
  const k = {};
  const noNo = {};
  for (const b of ordem) {
    const n = b.camadas;
    const vizinhas = [...(noNo[b.a] || []), ...(noNo[b.b] || [])];
    const k0 = -Math.floor(n / 2);
    for (let d = 0; d < 200; d++) {
      const kk = k0 + (d % 2 ? (d + 1) / 2 : -d / 2);
      const livre = vizinhas.every((o) => kk + n <= k[o.id] || k[o.id] + o.camadas <= kk);
      if (livre) {
        k[b.id] = kk;
        break;
      }
    }
    (noNo[b.a] = noNo[b.a] || []).push(b);
    (noNo[b.b] = noNo[b.b] || []).push(b);
  }
  let kMin = 0;
  let kMax = 0;
  for (const b of validas) {
    kMin = Math.min(kMin, k[b.id]);
    kMax = Math.max(kMax, k[b.id] + b.camadas);
  }
  return { k, kMin, kMax };
}

/**
 * Pista sem cortes: palitos inteiros no sentido do vão, apoiados de uma
 * transversina à seguinte, em faixas alternadas para as pontas não se cruzarem.
 */
export function pistaSemCorte(nos, yBase, gap, b, folga) {
  const base = nos.filter((n) => Math.abs(n.y - yBase) < 1e-6).sort((p, q) => p.x - q.x);
  const passo = b + folga;
  const m = Math.floor((gap + folga) / passo);
  const out = [];
  if (m < 1) return out;
  for (let j = 0; j < base.length - 1; j++) {
    for (let l = 0; l < m; l++) {
      if (m > 1 && l % 2 !== j % 2) continue;
      // com uma só faixa, os palitos de painéis vizinhos sobem uma espessura (alternados)
      out.push({ x0: base[j].x, x1: base[j + 1].x, z: -((m - 1) / 2) * passo + l * passo, nivel: m > 1 ? 0 : j % 2 });
    }
  }
  return out;
}

/** Lista de materiais para a ponte completa, contando os palitos do modelo 3D. */
export function listaMateriais(projeto) {
  const { nos, barras, palito, geometria, camadas, opcoes } = projeto;
  const porId = Object.fromEntries(nos.map((n) => [n.id, n]));
  const { comprimento: Ls, largura: b, espessura: t } = palito;
  const desl = palito.deslocamento ?? Ls / 2;
  const contar = (total, nCam) => {
    let c = 0;
    for (let j = 0; j < nCam; j++) c += pecasFileira(total, Ls, desl, j).length;
    return c;
  };
  const linhas = [];
  const porGrupo = {};
  for (const br of barras) {
    if (!porId[br.a] || !porId[br.b]) continue;
    const L = comprimento(porId[br.a], porId[br.b]);
    const g = (porGrupo[br.grupo] = porGrupo[br.grupo] || { qtd: 0, palitos: 0, comp: 0 });
    g.qtd += 2;
    g.palitos += 2 * contar(L + b, br.camadas);
    g.comp += 2 * L;
  }
  for (const [g, v] of Object.entries(porGrupo)) linhas.push({ item: GRUPOS[g]?.nome || g, ...v });
  const ap = apoios(nos);
  const yBase = ap ? ap.yBase : 0;
  const { W, inteira } = secaoTransversal(projeto);
  const { kMin, kMax } = atribuirCamadas(nos, barras);
  const compTrans = inteira ? Ls : W - 2 * kMin * t; // da face externa de uma treliça à da outra
  const porTrans = contar(compTrans, camadas.transversina);
  const nInf = nos.filter((n) => Math.abs(n.y - yBase) < 1e-6).length;
  linhas.push({ item: 'Transversinas inferiores', qtd: nInf, palitos: nInf * porTrans, comp: nInf * compTrans });
  if (opcoes.travamentoSuperior) {
    const nSup = nosTravamento(nos, barras, yBase).length;
    linhas.push({ item: 'Travamento superior', qtd: nSup, palitos: nSup * porTrans, comp: nSup * compTrans });
  }
  if (opcoes.tabuleiro && ap) {
    const gap = W - 2 * kMax * t - 1;
    if (opcoes.semCortes) {
      const pistas = pistaSemCorte(nos, yBase, gap, b, opcoes.folgaTabuleiro);
      linhas.push({ item: 'Tabuleiro (pista)', qtd: pistas.length, palitos: pistas.length, comp: pistas.length * Ls });
    } else {
      const vao = porId[ap.movel].x - porId[ap.fixo].x;
      const qtd = Math.floor(vao / (b + opcoes.folgaTabuleiro));
      const compPista = Math.max(0, gap);
      linhas.push({ item: 'Tabuleiro (pista)', qtd, palitos: qtd * contar(compPista, 1), comp: qtd * compPista });
    }
  }
  const total = linhas.reduce((s, l) => s + l.palitos, 0);
  const volPalito = (Ls * b * t) / 1000; // cm³
  const massa = total * volPalito * palito.densidade * 1.1; // +10% de cola
  return { linhas, total, massa, volPalito };
}

export function projetoInicial() {
  const base = structuredClone(PADRAO);
  base.geometria.paineis = 5;
  const { nos, barras } = gerarConforme(base);
  return { nome: 'Minha ponte', ...base, nos, barras };
}

export const N_PARA_KGF = 1 / 9.80665;
