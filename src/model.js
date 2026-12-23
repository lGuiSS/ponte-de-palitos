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
  warren_curva: 'Warren curva',
  arco: 'Arco (banzo superior curvo)',
};

export const PADRAO = {
  geometria: { tipo: 'warren', paineis: 4 },
  camadas: { banzo_inf: 3, banzo_sup: 3, diagonal: 2, montante: 2, transversina: 2 },
  opcoes: { ligacoes: 'articuladas', travamentoSuperior: true, tabuleiro: true, folgaTabuleiro: 2 },
  palito: { comprimento: 100, largura: 10, espessura: 2, densidade: 0.6 },
  material: { E: 8000, ft: 10, fc: 8 },
  carga: { total: 100, modo: 'distribuida' }, // N (100 N ≈ 10 kgf)
};



export function grupoAutomatico(a, b, yBase = 0) {
  const dx = Math.abs(a.x - b.x);
  const dy = Math.abs(a.y - b.y);
  if (dy < 1e-6 && Math.abs(a.y - yBase) < 1e-6) return 'banzo_inf';
  if (dx < 1e-6) return 'montante';
  if (dy < 0.15 * dx) return 'banzo_sup';
  return 'diagonal';
}

/** Gera nós e barras de UMA treliça lateral a partir dos parâmetros. */
export function referencia(tipo, geo = { vao:600, altura:120, paineis:6 }, camadas = PADRAO.camadas) {
  const { vao: L, altura: H } = geo;
  const n = Math.max(2, Math.round(geo.paineis));
  const nos = [];
  const barras = [];
  let idNo = 0;
  const addNo = (x, y) => {
    const no = { id: `n${idNo++}`, x, y, base: y === 0 };
    nos.push(no);
    return no;
  };
  const addBarra = (a, b, grupo) => {
    barras.push({ id: `b${barras.length}`, a: a.id, b: b.id, grupo, camadas: camadas[grupo] });
  };
  const p = L / n;
  const curva=tipo==='warren_curva';
  // Perfis simétricos de referência em mm, escalados com o vão e a altura.
  // Com 6 painéis, os nós do topo se deslocam para encurtar os banzos inclinados.
  // Com 7, as extremidades usam triângulos de semibase 30 e altura 40.
  const base7=[0,60,150,230,310,390,480,540];
  // Arco com tirante inferior e oito painéis simétricos. Com 540 × 75 mm
  // e uma camada, os cortes resultam em múltiplos de 5 mm.
  const modulado=tipo==='arco' && geo.arcoModulado===true && n===8;
  const baseArco=[0,75,155,235,270,305,385,465,540];
  const perfilArco=[0,35,60,75,75,75,60,35,0];
  const base=modulado ? baseArco : curva && n===7 ? base7 : null;
  const inf = [];
  for (let i = 0; i <= n; i++) inf.push(addNo(base ? L*base[i]/540 : i*p, 0));
  for (let i = 0; i < n; i++) addBarra(inf[i], inf[i + 1], 'banzo_inf');

  if (tipo === 'warren' || tipo === 'warren_m' || curva) {
    const sup = [];
    for (let i = 0; i < n; i++) {
      const j=Math.min(i,n-1-i);
      let x=(inf[i].x+inf[i+1].x)/2, y=H;
      if(curva && n===6) {
        const u=[51,138,225][j]/540;
        x=L*(i===j ? u : 1-u);
        y=H*[70,75,77][j]/77;
      } else if(curva && n===7) {
        y=H*[40,70,75,75][j]/75;
      } else if(curva) {
        const pico=Math.floor((n-1)/2)+0.5;
        y=H*(i+0.5)*(n-i-0.5)/(pico*(n-pico));
      }
      sup.push(addNo(x,y));
    }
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
    const alturaEm = (x) => (tipo === 'arco' ? Math.max(H * 0.35, (4 * H * x * (L - x)) / (L * L)) : H);
    const sup = [null];
    for (let i = 1; i < n; i++) sup.push(addNo(inf[i].x, modulado ? H*perfilArco[i]/75 : alturaEm(inf[i].x)));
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

export function automatico(p, campos = {}) {
  const g = { tipo:'pratt', vao:Math.min(2000,6*passoNos(p.palito)), altura:120, largura:80, paineis:6,
    ...(p.automatico ? p.geometria : {}), ...campos };
  const {vao,altura,largura,paineis,tipo} = g;
  if (!Object.hasOwn(TIPOS,tipo) || !Number.isInteger(paineis) || paineis<2 || paineis>20 ||
      ![vao,altura,largura].every(Number.isFinite) || vao<100 || vao>2000 ||
      altura<20 || altura>600 || largura<30 || largura>400)
    throw Error('Dimensões da treliça inválidas.');
  if(tipo!=='arco' || paineis!==8) delete g.arcoModulado;
  const desenho = referencia(tipo,g,p.camadas);
  if (p.automatico && tipo === p.geometria.tipo && paineis === p.geometria.paineis) {
    desenho.barras.forEach((b,i) => {
      const n = p.barras[i]?.camadas;
      if (Number.isInteger(n) && n>=1 && n<=12) b.camadas=n;
    });
  }
  return {...p, automatico:true, geometria:g, ...desenho};
}

// Cada trecho muda de plano na emenda. A mudança começa numa face do
// conjunto e avança até a outra, liberando uma posição antes de reutilizá-la.
export function dividir(total, palito, camada = 0, camadas = 1) {
  const {comprimento:L, largura:b} = palito;
  const unico = (len,rA,rE) => [{inicio:0,fim:len,len,rA,rE,plano:camada,transpasse:0}];
  if (Math.abs(total-L)<1e-6) return unico(L,true,true);
  if (total<=L-b/2) return unico(total,camada%2===0,camada%2!==0);

  // Para cortar as duas pontas retas sobra L-b. Uma emenda ocupa
  // 'camadas' faixas consecutivas de contato ao longo da barra.
  const util = L-b;
  const alvo = Math.min(palito.sobreposicao ?? b, util/(3*camadas));
  const vao = total-b;
  const n = vao <= 2*util-camadas*alvo+1e-8 ? 2 :
    Math.ceil(vao/(util-camadas*alvo)-1e-10);
  const passo = vao/n;
  const transpasse = Math.min(alvo, passo/camadas);
  const inicioJunta = i => {
    const ordem = i%2 ? camadas-1-camada : camada;
    return b/2 + i*passo + (ordem-camadas/2)*transpasse;
  };
  return Array.from({length:n},(_,i) => {
    const inicio = i===0 ? 0 : inicioJunta(i);
    const fim = i===n-1 ? total : inicioJunta(i+1)+transpasse;
    return {inicio,fim,len:fim-inicio,rA:i===0,rE:i===n-1,plano:camada+i%2,transpasse};
  });
}

// A reserva de espessura e a contagem usam o mesmo corte que o modelo 3D.
export function planoDeCorte(total,palito,camadas) {
  const fileiras = Array.from({length:camadas},(_,j)=>dividir(total,palito,j,camadas));
  const trechos = fileiras[0].length;
  const transpasse = fileiras[0][0].transpasse;
  return {fileiras,transpasse,planos:camadas+(trechos>1 ? 1 : 0),
    quantidade:camadas*trechos,madeira:camadas*(total+(trechos-1)*transpasse)};
}

// A folga no nó é medida do eixo até a extremidade da peça.
// Limitar o excesso a uma largura por ponta evita sobras longas em barras curtas.
export const minimoNo = p => Math.min(p.minimoNo ?? 1, p.largura/2);

export function ajusteBarra(entreNos,palito) {
  const raio = palito.largura/2;
  const sobra = (palito.comprimento-entreNos)/2;
  const inteiro = sobra >= minimoNo(palito)-1e-7 && sobra <= palito.largura+1e-7;
  const ponta = inteiro ? sobra : raio;
  const total = inteiro ? palito.comprimento : entreNos+2*ponta;
  return {total,ponta,inteiro,alerta:ponta < raio-1e-7};
}

export function planoBarra(entreNos,palito,camadas) {
  const ajuste = ajusteBarra(entreNos,palito);
  return {...ajuste,...planoDeCorte(ajuste.total,palito,camadas)};
}

export function alertasNos(projeto) {
  const pontos = new Map(projeto.nos.map(n=>[n.id,n]));
  const avisos = new Map();
  for (const b of projeto.barras) {
    const d = comprimento(pontos.get(b.a),pontos.get(b.b));
    const {ponta,alerta} = ajusteBarra(d,projeto.palito);
    if (alerta) for (const id of [b.a,b.b])
      avisos.set(id,Math.min(avisos.get(id) ?? Infinity,ponta));
  }
  return avisos;
}

// Flexão em três pontos. Massas em g, comprimentos em mm, resultados em MPa.
export function ensaioFlexao({largura:b,espessura:h,comprimento},L,massa,flecha,ruptura) {
  const N = 9.80665/1000;
  const valido = L>0 && L<comprimento && b>0 && h>0;
  const E = valido && massa>0 && flecha>0 ? N*massa*L**3/(4*b*h**3*flecha) : null;
  const mor = valido && ruptura>0 ? 3*N*ruptura*L/(2*b*h**2) : null;
  return {E,mor};
}

export function comprimento(a, b) {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

export function secao(barra, palito) {
  const b = palito.largura; // no plano da treliça
  const t = palito.espessura * barra.camadas; // fora do plano (palitos colados lado a lado)
  const A = b * t;
  const I = Math.min((t * b ** 3) / 12, (b * t ** 3) / 12);
  return { A, I, Iplano:t*b**3/12, b, t };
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

// Pórtico de Euler-Bernoulli. Cada nó rígido compartilha uma rotação
// entre as barras incidentes. Ambos os apoios permitem o giro.
const produto = (v,u) => v.reduce((s,x,i)=>s+x*u[i],0);
function elemento(b, A, B, idx, gl, palito, E) {
  const L = comprimento(A,B);
  const c = (B.x-A.x)/L, s = (B.y-A.y)/L;
  const sec = secao(b,palito);
  const dofs = [b.a,b.b].flatMap(id=>Array.from({length:gl},(_,i)=>gl*idx[id]+i));
  const axial = gl===3 ? [-c,-s,0,c,s,0] : [-c,-s,c,s];
  const k = E*sec.A/L;
  const K = axial.map(x=>axial.map(y=>k*x*y));
  // Rotações relativas à corda deformada. Matriz local EI/L [[4,2],[2,4]].
  const ra = [-s/L,c/L,1,s/L,-c/L,0];
  const rb = [-s/L,c/L,0,s/L,-c/L,1];
  const f = 2*E*sec.Iplano/L;
  if (gl===3) {
    for (let i=0;i<6;i++) for (let j=0;j<6;j++)
      K[i][j] += f*(ra[i]*(2*ra[j]+rb[j])+rb[i]*(ra[j]+2*rb[j]));
  }
  function esforcos(u) {
    const d = dofs.map(i=>u[i]);
    const N = k*produto(axial,d);
    const a = gl===3 ? produto(ra,d) : 0;
    const z = gl===3 ? produto(rb,d) : 0;
    // Momentos internos em N·mm, positivos quando tracionam a face inferior local.
    const Ma = -f*(2*a+z), Mb = f*(a+2*z);
    return {N,Ma,Mb,V:(Mb-Ma)/L};
  }
  return {b,L,sec,dofs,K,esforcos};
}

/** Análise linear de uma lateral sob cargas nodais. */
export function analisar(projeto) {
  const { nos, barras, palito, material, carga } = projeto;
  const res = { ok: false, msg: '', esforcos: {}, deslocamentos: {}, reacoes: {}, barras: {} };
  if (!espacamento(projeto).cabe) return { ...res, msg: 'Reduza as camadas. As duas laterais não cabem no comprimento da travessa.' };
  if (!(carga.total > 0)) return { ...res, msg: 'Escolha uma carga maior que zero.' };
  const ap = apoios(nos);
  if (!ap) return { ...res, msg: 'Defina pelo menos dois nós na base para os apoios.' };
  const idx = Object.fromEntries(nos.map((n, i) => [n.id, i]));
  const porId = Object.fromEntries(nos.map((n) => [n.id, n]));
  const rigido = projeto.opcoes.ligacoes === 'rigidas';
  const gl = rigido ? 3 : 2;
  const ndof = nos.length * gl;
  const grauLib = 2 * nos.length - 3;
  if (!rigido && barras.length < grauLib)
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
    const el = elemento(b,A,B,idx,gl,palito,material.E);
    el.dofs.forEach((i,r)=>el.dofs.forEach((j,c)=>{ K[i][j]+=el.K[r][c]; }));
    info.push(el);
  }
  const F = new Array(ndof).fill(0);
  const cargas = cargasNodais(nos, carga);
  for (const [id,P] of Object.entries(cargas)) F[gl*idx[id]+1] -= P;
  const presos = new Set([gl*idx[ap.fixo], gl*idx[ap.fixo]+1, gl*idx[ap.movel]+1]);
  const livres = [...Array(ndof).keys()].filter((d) => !presos.has(d));
  // Equilibrar as escalas de translações (mm) e rotações (rad).
  const escala = livres.map(i=>Math.sqrt(K[i][i]));
  const instavel = {...res,msg:rigido
    ? 'Pórtico instável. Verifique se há nós soltos ou partes desconectadas dos apoios.'
    : 'Treliça instável. Confira a triangulação e os nós soltos.'};
  if (escala.some(x=>!(x>0))) return instavel;
  const Kr = livres.map((i,r)=>livres.map((j,c)=>K[i][j]/(escala[r]*escala[c])));
  const Fr = livres.map((i,r)=>F[i]/escala[r]);
  const ur = resolverSistema(Kr,Fr);
  if (!ur) return instavel;
  const u = new Array(ndof).fill(0);
  livres.forEach((d, i) => (u[d] = ur[i]/escala[i]));
  let maxUso = 0;
  let critica = null;
  for (const { b,L,sec,esforcos } of info) {
    const { N,V,Ma,Mb } = esforcos(u);
    const { A,I,Iplano } = sec;
    const capEuler = Math.PI**2*material.E*I/L**2;
    const tracao = N>=0;
    const capacidade = tracao ? material.ft*A : Math.min(material.fc*A,capEuler);
    // Tensões extremas N/A ± M/W. Com cargas apenas nos nós, M é linear.
    const flexao = Math.max(Math.abs(Ma),Math.abs(Mb))*sec.b/(2*Iplano);
    const usoT = (N/A+flexao)/material.ft;
    const usoC = (-N/A+flexao)/material.fc;
    const usoE = -N/capEuler; // flambagem simplificada, comprimento efetivo L
    const uso = Math.max(usoT,usoC,usoE);
    const modo = uso===usoE ? 'flambagem' : (uso===usoT ? 'tração' : 'esmagamento')+
      (flexao>1e-8 ? ' com flexão' : '');
    res.barras[b.id] = {N,V,Ma,Mb,L,A,I,Iplano,capacidade,uso,modo,tracao};
    if (uso > maxUso) {
      maxUso = uso;
      critica = b.id;
    }
  }
  for (const n of nos) {
    const i = gl*idx[n.id];
    res.deslocamentos[n.id] = {x:u[i],y:u[i+1],rotacao:rigido ? u[i+2] : null};
  }
  if (!(maxUso>0)) return {...res,msg:'A carga atua diretamente nos apoios. Inclua um ponto de carga interno.'};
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
    ok: true, rigido,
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

export function redimensionar(p, n, L, largura = p.palito.largura) {
  const escala = (L - largura) / passoNos(p.palito);
  const nos = p.nos.filter(o => !o.base).map(o => ({...o,x:o.x*escala,y:o.y*escala}));
  return montarProjeto({...p, nos, geometria:{...p.geometria,paineis:n},
    palito:{...p.palito,comprimento:L,largura,minimoNo:minimoNo({...p.palito,largura})}}, n < p.geometria.paineis ? [] : p.barras);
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
      (p.palito.minimoNo != null && (!Number.isFinite(p.palito.minimoNo) || p.palito.minimoNo<0.1 || p.palito.minimoNo>p.palito.largura/2)) ||
      (p.palito.sobreposicao != null && (!Number.isFinite(p.palito.sobreposicao) || p.palito.sobreposicao<1)) ||
      p.palito.largura < 1 || p.palito.largura > p.palito.comprimento/2 ||
      !Number.isFinite(p.palito.comprimento) || passoNos(p.palito)<20 || p.palito.comprimento > 1000 || !Number.isFinite(p.carga.total) ||
      !Number.isFinite(p.opcoes.folgaTabuleiro) || p.opcoes.folgaTabuleiro < 0 ||
      Object.keys(PADRAO.camadas).some(k => !Number.isInteger(p.camadas[k]) || p.camadas[k] < 1 || p.camadas[k] > 12))
    throw Error('Parâmetros do projeto inválidos.');
  if (p.automatico) return automatico(p);
  // Também converte projetos antigos que só têm os pontos da base.
  if (p.nos.some(o => o.id === "n2_0" && Math.abs(o.x-p.palito.comprimento)<1e-6)) {
    const esc = passoNos(p.palito)/p.palito.comprimento;
    p = {...p,nos:p.nos.map(o=>({...o,x:o.x*esc,y:o.y*esc}))};
  }
  const novo = montarProjeto(p);
  if (p.nos.length !== novo.nos.length || novo.nos.some(n => {
    const original = p.nos.find(o => o.id === n.id);
    return !original || !(comprimento(n, original) < 1e-6);
  })) throw Error('Os pontos do arquivo não correspondem à montagem.');
  return novo;
}

// Palitos transversais entre as travessas da base.
export function posicoesPista(p) {
  const base = nosDaBase(p.nos);
  const xs = [];
  for (let i=1;i<base.length;i++) {
    const a = base[i-1].x, d = base[i].x-a;
    const qtd = Math.floor(d/(p.palito.largura+p.opcoes.folgaTabuleiro));
    for (let j=1;j<qtd;j++) xs.push(a+j*d/qtd);
  }
  return xs;
}

const CORDAS = new Set(['banzo_inf', 'banzo_sup']);

/**
 * Deslocamento na espessura: escolhe a camada inicial (em nº de palitos) de cada
 * barra para que as barras que chegam no mesmo nó fiquem lado a lado, sem se
 * atravessarem, e o mais perto possível do plano central da treliça.
 */
export function atribuirCamadas(nos, barras, palito) {
  const porId = Object.fromEntries(nos.map((n) => [n.id, n]));
  const validas = barras.filter((b) => porId[b.a] && porId[b.b] && b.a !== b.b);
  const xm = (b) => Math.min(porId[b.a].x, porId[b.b].x);
  const ordem = [
    ...validas.filter((b) => CORDAS.has(b.grupo)).sort((p, q) => xm(p) - xm(q)),
    ...validas.filter((b) => !CORDAS.has(b.grupo)).sort((p, q) => xm(p) - xm(q)),
  ];
  const k = {};
  const ocupacao = {};
  const colocadas = [];
  const lado = (a,b,c) => (b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
  for (const b of ordem) {
    const a = porId[b.a], fim = porId[b.b];
    const n = planoBarra(comprimento(a,fim),palito,b.camadas).planos;
    ocupacao[b.id] = n;
    const vizinhas = colocadas.filter(o => {
      const c = porId[o.a], d = porId[o.b];
      return a===c || a===d || fim===c || fim===d ||
        (lado(a,fim,c)*lado(a,fim,d)<0 && lado(c,d,a)*lado(c,d,fim)<0);
    });
    const k0 = -Math.floor(n / 2);
    for (let d = 0; d < 200; d++) {
      const kk = k0 + (d % 2 ? (d + 1) / 2 : -d / 2);
      const livre = vizinhas.every((o) => kk + n <= k[o.id] || k[o.id] + ocupacao[o.id] <= kk);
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
    kMax = Math.max(kMax, k[b.id] + ocupacao[b.id]);
  }
  return { k, kMin, kMax };
}

export function espacamento(p) {
  const { k, kMin, kMax } = atribuirCamadas(p.nos, p.barras, p.palito);
  const { comprimento: L, largura: b, espessura: t } = p.palito;
  const minimo = 2*kMax*t;
  const maximo = L - b + 2*kMin*t; // faces externas dentro da parte reta da travessa
  const W = p.automatico ? p.geometria.largura : Math.max(minimo, Math.min(0.75*L, maximo));
  const transversal = ajusteBarra(W-2*kMin*t,p.palito);
  const travessa = p.automatico ? transversal.total : L;
  return { k,W,travessa,alertaTransversal:p.automatico && transversal.alerta,cabe: W>=minimo && (p.automatico || minimo<=maximo) };
}

/** Lista de materiais para a ponte completa, contando os palitos do modelo 3D. */
export function listaMateriais(projeto) {
  const { nos, barras, palito, camadas, opcoes } = projeto;
  const porId = Object.fromEntries(nos.map((n) => [n.id, n]));
  const { comprimento: Ls, largura: b, espessura: t } = palito;
  const linhas = [];

  // Peças com um único corte podem ser viradas. Agrupar pelas pontas
  // preservadas e pela medida final, independentemente da orientação.
  const cortes = new Map();
  function contar(plano, repeticoes) {
    if (!repeticoes) return;
    for (const fileira of plano.fileiras) for (const pc of fileira) {
      const retas = Number(!pc.rA)+Number(!pc.rE);
      const chave = retas+'-'+pc.len.toFixed(4);
      if (!cortes.has(chave)) cortes.set(chave,{retas,len:pc.len,qtd:0});
      cortes.get(chave).qtd += repeticoes;
    }
  }
  const porGrupo = {};
  for (const br of barras) {
    if (!porId[br.a] || !porId[br.b]) continue;
    const L = comprimento(porId[br.a], porId[br.b]);
    const g = (porGrupo[br.grupo] = porGrupo[br.grupo] || { qtd: 0, palitos: 0, comp: 0 });
    g.qtd += 2;
    const plano = planoBarra(L,palito,br.camadas);
    contar(plano,2);
    g.palitos += 2 * plano.quantidade;
    g.comp += 2 * plano.madeira;

  }
  for (const [g, v] of Object.entries(porGrupo)) linhas.push({ item: GRUPOS[g]?.nome || g, ...v });
  const ap = apoios(nos);
  const compTrans = espacamento(projeto).travessa;
  const trans = planoDeCorte(compTrans,palito,camadas.transversina);
  const nInf = nos.filter(n => n.base).length;
  contar(trans,nInf);
  linhas.push({ item: 'Transversinas inferiores', qtd: nInf, palitos: nInf * trans.quantidade, comp: nInf * trans.madeira });
  if (opcoes.travamentoSuperior) {
    const nSup = nos.length - nInf;
    contar(trans,nSup);
    linhas.push({ item: 'Travamento superior', qtd: nSup, palitos: nSup * trans.quantidade, comp: nSup * trans.madeira });
  }
  if (opcoes.tabuleiro && ap) {
    const qtd = posicoesPista(projeto).length;
    const pista = planoDeCorte(compTrans,palito,1);
    contar(pista,qtd);
    linhas.push({ item: 'Tabuleiro (pista)', qtd, palitos: qtd*pista.quantidade, comp: qtd * pista.madeira });
  }
  const total = linhas.reduce((s, l) => s + l.palitos, 0);
  const volPalito = (Ls * b * t) / 1000; // cm³
  const massa = linhas.reduce((s,l)=>s+l.comp,0) / Ls * volPalito * palito.densidade * 1.1; // +10% de cola
  return { linhas, total, massa, volPalito, cortes:[...cortes.values()].sort((a,b)=>b.len-a.len || a.retas-b.retas) };
}

export function projetoInicial() {
  const base = structuredClone(PADRAO);
  return montarProjeto({ nome: 'Minha ponte', versao: 2, ...base, barras: [] });
}

export const N_PARA_KGF = 1 / 9.80665;
