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
  geometria: { tipo: 'warren', paineis: 4 },
  camadas: { banzo_inf: 3, banzo_sup: 3, diagonal: 2, montante: 2, transversina: 2 },
  opcoes: { travamentoSuperior: true, tabuleiro: true, folgaTabuleiro: 2 },
  palito: { comprimento: 114, largura: 10, espessura: 2, densidade: 0.6 },
  material: { E: 8000, ft: 10, fc: 8 },
  carga: { total: 100, modo: 'distribuida' }, // N (100 N ≈ 10 kgf)
};

const arred = (v) => Math.round(v * 10) / 10;

export function grupoAutomatico(a, b, yBase = 0) {
  const dx = Math.abs(a.x - b.x);
  const dy = Math.abs(a.y - b.y);
  if (dy < 1e-6 && Math.abs(a.y - yBase) < 1e-6) return 'banzo_inf';
  if (dx < 1e-6) return 'montante';
  if (dy < 0.15 * dx) return 'banzo_sup';
  return 'diagonal';
}

/** Gera nós e barras de UMA treliça lateral a partir dos parâmetros. */
export function referencia(tipo) {
  const geo = { tipo, vao: 600, altura: 120, paineis: 6 };
  const camadas = PADRAO.camadas;
  const { vao: L, altura: H } = geo;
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

// Os apoios e as cargas seguem o tabuleiro, mesmo com barras abaixo dele.
function nosDaBase(nos) {
  const marcados = nos.filter(n => n.base);
  const y = Math.min(...nos.map(n => n.y));
  const base = marcados.length ? marcados : nos.filter(n => Math.abs(n.y-y)<1e-6);
  return base.sort((a,b) => a.x-b.x);
}

export function apoios(nos) {
  const base = nosDaBase(nos);
  if (base.length < 2) return null;
  return { fixo: base[0].id, movel: base[base.length - 1].id, yBase: base[0].y };
}

/** Cargas nodais em UMA treliça (a carga total é dividida entre as duas treliças laterais). */
export function cargasNodais(nos, carga) {
  const ap = apoios(nos);
  if (!ap) return {};
  const P = carga.total / 2;
  const base = nosDaBase(nos);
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
  if (!espacamento(projeto).cabe) return { ...res, msg: 'Reduza as camadas. As duas laterais não cabem no comprimento da travessa.' };
  if (!(carga.total > 0)) return { ...res, msg: 'Escolha uma carga maior que zero.' };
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
 * Distância entre nós de uma barra de 1 palito inteiro. As pontas arredondadas
 * ficam centradas nos nós, então os palitos de uma ligação se sobrepõem
 * (deslocados na espessura), como na modelagem do Revit.
 */
export const passoNos = (palito) => palito.comprimento - palito.largura;

export function baseDoVao(n, L) {
  return Array.from({length:n+1}, (_,i) => ({id:`n${2*i}_0`, x:i*L, y:0, base:true}));
}

// Cada interseção permite ligar os dois nós com dois palitos inteiros.
export function encaixes(origem, nos, L) {
  const opcoes = [];
  for (const n of nos) {
    const d = comprimento(origem,n);
    if (d < 1e-7 || d > 2*L + 1e-7) continue;
    const h = Math.sqrt(Math.max(0,L*L - d*d/4));
    for (const sinal of [-1,1]) {
      const ponto = {
        x: (origem.x+n.x)/2 - sinal*h*(n.y-origem.y)/d,
        y: (origem.y+n.y)/2 + sinal*h*(n.x-origem.x)/d,
      };
      if (![...nos,...opcoes].some(o => comprimento(o,ponto)<1e-6)) opcoes.push(ponto);
    }
  }
  return opcoes;
}

export function pontaLivre(origem, angulo, L) {
  const rad = angulo*Math.PI/180;
  return { x:origem.x + L*Math.cos(rad), y:origem.y + L*Math.sin(rad) };
}

export function redimensionar(p, n, L) {
  const escala = (L - p.palito.largura) / passoNos(p.palito);
  const nos = p.nos.filter(o => !o.base).map(o => ({...o,x:o.x*escala,y:o.y*escala}));
  return montarProjeto({...p, nos, geometria:{...p.geometria,paineis:n},
    palito:{...p.palito,comprimento:L}}, n < p.geometria.paineis ? [] : p.barras);
}

export function montarProjeto(p, barras = p.barras) {
  const L = passoNos(p.palito);
  const n = p.geometria.paineis;
  if (!Number.isFinite(L) || L < 20 || !Number.isInteger(n) || n < 2 || n > 20)
    throw Error('Dimensões inválidas.');
  const pontos = baseDoVao(n,L);
  const baseIds = new Set(pontos.map(o => o.id));
  for (const o of p.nos ?? []) {
    if (baseIds.has(o.id)) continue;
    if (!/^n[0-9]+(_[0-9]+)?$/.test(o.id) || !Number.isFinite(o.x) || !Number.isFinite(o.y) ||
        pontos.some(q => q.id === o.id || comprimento(o,q)<1e-7))
      throw Error('Ponto inválido ou repetido.');
    pontos.push({id:o.id,x:o.x,y:o.y});
  }
  const mapa = new Map(pontos.map(no => [no.id, no]));
  const usados = new Set();
  const pares = new Set();
  const ids = new Set();
  for (const b of barras) {
    const a = mapa.get(b.a), fim = mapa.get(b.b);
    const par = [b.a,b.b].sort().join('/');
    if (!a || !fim || Math.abs(comprimento(a,fim)-L) > 1e-6 ||
        pares.has(par) || ids.has(b.id) || !Object.hasOwn(GRUPOS,b.grupo) ||
        !Number.isInteger(b.camadas) || b.camadas < 1 || b.camadas > 12)
      throw Error('Use um projeto com barras de um palito inteiro entre dois nós.');
    pares.add(par);
    ids.add(b.id);
    usados.add(b.a);
    usados.add(b.b);
  }
  const nos = pontos.filter(no => no.base || usados.has(no.id));
  const geometria = { ...p.geometria, vao: n*L, altura: Math.max(...nos.map(no => no.y)) - Math.min(...nos.map(no => no.y)), largura: L };
  return { ...p, geometria, nos, barras };
}

export function importar(p) {
  if (p.versao !== 2) throw Error('Projeto antigo com cortes. Abra um arquivo criado no modo de palitos inteiros.');
  const positivos = [p.palito.largura, p.palito.espessura, p.palito.densidade,
    p.material.E, p.material.ft, p.material.fc];
  if (positivos.some(v => !Number.isFinite(v) || v <= 0) ||
      p.palito.largura < 1 || p.palito.largura > p.palito.comprimento/2 ||
      p.palito.comprimento > 1000 || !Number.isFinite(p.carga.total) ||
      !Number.isFinite(p.opcoes.folgaTabuleiro) || p.opcoes.folgaTabuleiro < 0 ||
      Object.keys(PADRAO.camadas).some(k => !Number.isInteger(p.camadas[k]) || p.camadas[k] < 1 || p.camadas[k] > 12))
    throw Error('Parâmetros do projeto inválidos.');
  let novo;
  try {
    novo = montarProjeto(p);
  } catch (erro) {
    // projetos salvos quando a distância entre nós era o comprimento do palito
    const esc = passoNos(p.palito) / p.palito.comprimento;
    p = { ...p, nos: p.nos.map((n) => ({ ...n, x: n.x * esc, y: n.y * esc })) };
    try {
      novo = montarProjeto(p);
    } catch {
      throw erro;
    }
  }
  if (p.nos.length !== novo.nos.length || novo.nos.some(n => {
    const original = p.nos.find(o => o.id === n.id);
    return !original || !(comprimento(n, original) < 1e-6);
  })) throw Error('Os pontos do arquivo não correspondem à montagem.');
  return novo;
}

// Palitos transversais entre as travessas da base.
export function pistaPorPainel(p) {
  return Math.max(0, Math.floor(passoNos(p.palito) / (p.palito.largura + p.opcoes.folgaTabuleiro)) - 1);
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
  const colocadas = [];
  const lado = (a,b,c) => (b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
  for (const b of ordem) {
    const n = b.camadas;
    const a = porId[b.a], fim = porId[b.b];
    const vizinhas = colocadas.filter(o => {
      const c = porId[o.a], d = porId[o.b];
      return a===c || a===d || fim===c || fim===d ||
        (lado(a,fim,c)*lado(a,fim,d)<0 && lado(c,d,a)*lado(c,d,fim)<0);
    });
    const k0 = -Math.floor(n / 2);
    for (let d = 0; d < 200; d++) {
      const kk = k0 + (d % 2 ? (d + 1) / 2 : -d / 2);
      const livre = vizinhas.every((o) => kk + n <= k[o.id] || k[o.id] + o.camadas <= kk);
      if (livre) {
        k[b.id] = kk;
        break;
      }
    }
    colocadas.push(b);
  }
  let kMin = 0;
  let kMax = 0;
  for (const b of validas) {
    kMin = Math.min(kMin, k[b.id]);
    kMax = Math.max(kMax, k[b.id] + b.camadas);
  }
  return { k, kMin, kMax };
}

export function espacamento(p) {
  const { k, kMin, kMax } = atribuirCamadas(p.nos, p.barras);
  const { comprimento: L, largura: b, espessura: t } = p.palito;
  const minimo = 2*kMax*t;
  const maximo = L - b + 2*kMin*t; // faces externas dentro da parte reta da travessa
  return { k, W: Math.max(minimo, Math.min(0.75*L, maximo)), cabe: minimo <= maximo };
}

/** Lista de materiais para a ponte completa, contando os palitos do modelo 3D. */
export function listaMateriais(projeto) {
  const { nos, barras, palito, geometria, camadas, opcoes } = projeto;
  const porId = Object.fromEntries(nos.map((n) => [n.id, n]));
  const { comprimento: Ls, largura: b, espessura: t } = palito;
  const linhas = [];
  const porGrupo = {};
  for (const br of barras) {
    if (!porId[br.a] || !porId[br.b]) continue;
    const L = comprimento(porId[br.a], porId[br.b]);
    const g = (porGrupo[br.grupo] = porGrupo[br.grupo] || { qtd: 0, palitos: 0, comp: 0 });
    g.qtd += 2;
    g.palitos += 2 * br.camadas;
    g.comp += 2 * L;
  }
  for (const [g, v] of Object.entries(porGrupo)) linhas.push({ item: GRUPOS[g]?.nome || g, ...v });
  const ap = apoios(nos);
  const compTrans = Ls;
  const porTrans = camadas.transversina;
  const nInf = nos.filter(n => n.base).length;
  linhas.push({ item: 'Transversinas inferiores', qtd: nInf, palitos: nInf * porTrans, comp: nInf * compTrans });
  if (opcoes.travamentoSuperior) {
    const nSup = nos.length - nInf;
    linhas.push({ item: 'Travamento superior', qtd: nSup, palitos: nSup * porTrans, comp: nSup * compTrans });
  }
  if (opcoes.tabuleiro && ap) {
    const qtd = geometria.paineis * pistaPorPainel(projeto);
    linhas.push({ item: 'Tabuleiro (pista)', qtd, palitos: qtd, comp: qtd * Ls });
  }
  const total = linhas.reduce((s, l) => s + l.palitos, 0);
  const volPalito = (Ls * b * t) / 1000; // cm³
  const massa = total * volPalito * palito.densidade * 1.1; // +10% de cola
  return { linhas, total, massa, volPalito };
}

export function projetoInicial() {
  const base = structuredClone(PADRAO);
  return montarProjeto({ nome: 'Minha ponte', versao: 2, ...base, barras: [] });
}

export const N_PARA_KGF = 1 / 9.80665;
