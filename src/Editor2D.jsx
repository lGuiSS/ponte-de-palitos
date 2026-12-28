import { Cotas, Coordenadas } from './Cotas.jsx';
import {MousePointer2, Eraser, Plus, Magnet, Ruler} from 'lucide-react';
import { useState, useEffect, useRef } from 'react';
import { GRUPOS, apoios, planoBarra, alertasNos, encaixes, pontaLivre, comprimento, grupoAutomatico, N_PARA_KGF, passoNos } from './model.js';

const MODOS = [
  { id: 'barra', rotulo: 'Barra', dica: 'Escolha um nó para começar.' },
  { id: 'selecionar', rotulo: 'Selecionar', dica: 'Clique numa barra para editá-la.' },
  { id: 'apagar', rotulo: 'Apagar', dica: 'Clique num nó ou numa barra para apagar.' },
];

export function corUso(r, alvo) {
  if (!r) return '#888';
  const u = Math.min(r.uso, 1.5);
  if (alvo === 'grupo') return null;
  // tração azul, compressão vermelha; intensidade pela taxa de uso
  const t = Math.min(1, u);
  const base = r.tracao ? [37, 99, 235] : [220, 38, 38];
  const cinza = [190, 190, 190];
  const c = cinza.map((v, i) => Math.round(v + (base[i] - v) * (0.25 + 0.75 * t)));
  return `rgb(${c.join(',')})`;
}

export default function Editor2D({ projeto, setProjeto, analise, selecao, setSelecao, colorir, mostrarValores, cotas }) {
  const [modo, setModo] = useState(projeto.automatico ? 'selecionar' : 'barra');
  const [inicioBarra, setInicioBarra] = useState(null);
  const { nos, barras } = projeto;
  const L = passoNos(projeto.palito); // distância entre nós (pontas centradas nos nós)
  const pontos = nos;
  const avisos = alertasNos(projeto);
  const svg = useRef(null);
  const [previa, setPrevia] = useState(null);
  const [graus, setGraus] = useState('90');
  const [ajuda, setAjuda] = useState(true);
  const soltar = () => { setInicioBarra(null); setPrevia(null); };
  useEffect(() => {
    const tecla = e => { if (e.key === 'Escape') soltar(); };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, []);
  useEffect(() => setPrevia(null), [L, nos]);
  const porId = Object.fromEntries(pontos.map(n => [n.id, n]));
  const origem = porId[inicioBarra];
  const vizinho = n => origem && Math.abs(comprimento(origem,n)-L) < 1e-6;
  const sugestoes = origem && ajuda ? encaixes(origem,nos,L) : [];
  const xs = nos.map((n) => n.x);
  const ys = pontos.map((n) => n.y);
  const minX = Math.min(0, ...xs);
  const maxX = Math.max(projeto.geometria.vao, ...xs);
  const minY = Math.min(0, ...ys);
  const maxY = Math.max(L, ...ys);
  const larg = maxX - minX;
  const marg = Math.max(1.15*L, larg * 0.09);
  const vb = { x: minX - marg, y: -(maxY + marg), w: larg + 2 * marg, h: maxY - minY + 2 * marg };
  const esc = Math.min(L/32, vb.w / 750); // tamanho de traço proporcional

  if(cotas) vb.h+=Math.max(0,esc*136-marg);
  const atualizar = (fn) => setProjeto((p) => ({ ...p, ...fn(p) }));
  const novoId = (pref, lista) => {
    let i = lista.length;
    while (lista.some((o) => o.id === `${pref}${i}`)) i++;
    return `${pref}${i}`;
  };

  const fixar = ponta => {
    const atual = nos.find(n => comprimento(n,ponta)<1e-6);
    const fim = atual || {...ponta, id:novoId('n',nos)};
    if (!vizinho(fim)) return;
    const existe = barras.some(b => (b.a===origem.id && b.b===fim.id) || (b.b===origem.id && b.a===fim.id));
    if (!existe) {
      const grupo = grupoAutomatico(origem,fim);
      const barra = {id:novoId('b',barras),a:origem.id,b:fim.id,grupo,camadas:projeto.camadas[grupo]};
      atualizar(pr => ({nos: atual ? pr.nos : [...pr.nos,fim], barras:[...pr.barras,barra]}));
    }
    setInicioBarra(fim.id);
    setPrevia(null);
    setSelecao(null);
  };

  const projetar = ev => {
    const cursor = svg.current.createSVGPoint();
    cursor.x = ev.clientX;
    cursor.y = ev.clientY;
    const p = cursor.matrixTransform(svg.current.getScreenCTM().inverse());
    const angulo = Math.atan2(-p.y-origem.y,p.x-origem.x)*180/Math.PI;
    const livre = pontaLivre(origem,angulo,L);
    const candidatos = [...nos.filter(vizinho), ...sugestoes];
    if (ajuda) for (const a of [0,90,180,270]) candidatos.push(pontaLivre(origem,a,L));
    let alvo = livre, menor = ajuda ? L*0.075 : 1e-6;
    for (const q of candidatos) {
      const d = comprimento(livre,q);
      if (d < menor) { menor = d; alvo = q; }
    }
    return alvo;
  };

  const clicarFundo = ev => {
    if (origem && modo === 'barra') fixar(projetar(ev));
    else setSelecao(null);
  };

  const clicarNo = (ev, no) => {
    ev.stopPropagation();
    setPrevia(null);
    if (modo === 'apagar') {
      atualizar(pr => ({barras:pr.barras.filter(b => b.a !== no.id && b.b !== no.id)}));
      setSelecao(null);
    } else if (modo === 'barra') {
      if (vizinho(no)) fixar(no);
      else setInicioBarra(no.id === inicioBarra ? null : no.id);
    }
  };

  const clicarBarra = (ev, barra) => {
    ev.stopPropagation();
    if (modo === 'barra') clicarFundo(ev);
    else if (modo === 'apagar') atualizar((pr) => ({ barras: pr.barras.filter((b) => b.id !== barra.id) }));
    else if (modo === 'selecionar') setSelecao(barra.id);
  };

  const ap = analise?.apoios || apoios(nos);
  const r = (v) => v * esc;
  const fmtN = (N) => `${(Math.abs(N) * N_PARA_KGF).toFixed(1)}`;

  return (
    <div className="editor2d">
      <div className="barra-ferramentas">
        {!projeto.automatico && MODOS.map((m) => (
          <button
            key={m.id}
            className={modo === m.id ? 'ativo' : ''}
            onClick={() => {
              setModo(m.id);
              soltar();
            }}
            aria-pressed={modo===m.id} title={m.dica}
          >
            {m.id==='barra'?<Plus/>:m.id==='selecionar'?<MousePointer2/>:<Eraser/>}{m.rotulo}
          </button>
        ))}
        {projeto.automatico ? <span className="dica">Clique em uma barra para ver os cortes. Faixas verdes indicam a sobreposição na primeira camada.</span> : origem ? <button onClick={soltar}>Soltar (Esc)</button> :
          <span className="dica">{modo==='barra' ? '' : MODOS.find(m => m.id===modo).dica}</span>}
      </div>
      {modo === 'barra' && <div className="barra-ferramentas angulo">
        <label><Magnet/><input type="checkbox" checked={ajuda} onChange={e=>setAjuda(e.target.checked)} /> Encaixes</label>
        <form onSubmit={e => {e.preventDefault(); if (origem && graus !== '') fixar(pontaLivre(origem,Number(graus),L));}}>
          <label htmlFor="graus">Ângulo</label><input id="graus" aria-label="Ângulo em graus" type="number" step="any" min="-360" max="360" required value={graus} onChange={e=>setGraus(e.target.value)} /> °
          <button disabled={!origem}>Adicionar</button>
        </form>
        <span className="dica">{L} mm entre nós · {previa && origem ? (Math.atan2(previa.y-origem.y,previa.x-origem.x)*180/Math.PI).toFixed(1)+'°' : '0° → · 90° ↑'}</span>
      </div>}
      <div className="prancheta">
        <span className="elevacao"><Ruler/>Elevação lateral</span>
        {modo==='barra' && !origem && !barras.length && <div className="instrucao">Escolha o primeiro nó<small>Clique em um ponto da base para começar.</small></div>}
      <svg
        ref={svg}
        onPointerMove={e => { if (origem) setPrevia(projetar(e)); }}
        onPointerLeave={() => setPrevia(null)}
        onContextMenu={e => {e.preventDefault(); soltar();}}
        viewBox={`${vb.x} ${vb.y} ${vb.w} ${vb.h}`}
        onClick={clicarFundo}
        className={`modo-${modo}`}
      >
        <defs>
          <marker id="seta" viewBox="0 0 10 10" refX="10" refY="5" markerWidth="5" markerHeight="5" orient="auto">
            <path d="M0,0 L10,5 L0,10 z" fill="#ea580c" />
          </marker>
        </defs>
        {!barras.length && <line x1="0" y1="0" x2={projeto.geometria.vao} y2="0" stroke="#b99474" strokeWidth={r(1.5)} strokeDasharray={r(6)}/>}
        {!barras.length && modo==='barra' && !origem && nos.map(n=><circle key={n.id} cx={n.x} cy={-n.y} r={r(17)} fill="#f7b44c" opacity=".24" pointerEvents="none"/>)}
        {/* cota do vão */}
        {ap && (
          <g className="cota">
            {(() => {
              const a = porId[ap.fixo];
              const b = porId[ap.movel];
              const y = cotas ? -minY+r(115) : -ap.yBase+r(85);
              return (
                <>
                  <line x1={a.x} y1={y} x2={b.x} y2={y} stroke="#6b7280" strokeWidth={r(1)} />
                  <line x1={a.x} y1={y - r(6)} x2={a.x} y2={y + r(6)} stroke="#6b7280" strokeWidth={r(1)} />
                  <line x1={b.x} y1={y - r(6)} x2={b.x} y2={y + r(6)} stroke="#6b7280" strokeWidth={r(1)} />
                  <text x={(a.x + b.x) / 2} y={y - r(5)} fontSize={r(16)} fontWeight="700" textAnchor="middle" fill="#374151">
                    Vão · {(b.x - a.x).toFixed(0)} mm
                  </text>
                </>
              );
            })()}
          </g>
        )}
        {barras.map((b) => {
          const A = porId[b.a];
          const B = porId[b.b];
          if (!A || !B) return null;
          const res = analise?.barras?.[b.id];
          const cor = colorir && res ? corUso(res) : GRUPOS[b.grupo]?.cor;
          const sel = selecao === b.id;
          const critica = analise?.critica === b.id;
          const plano = projeto.automatico && planoBarra(comprimento(A,B),projeto.palito,b.camadas);
          return (
            <g key={b.id} onClick={(e) => clicarBarra(e, b)} className="barra" role={modo==='barra'?undefined:'button'} tabIndex={modo==='barra'?undefined:0}
               aria-label={`Barra ${b.id} · ${GRUPOS[b.grupo].nome}`} onKeyDown={e=>{if(modo!=='barra' && (e.key==='Enter'||e.key===' ')){e.preventDefault();clicarBarra(e,b);}}}>
              <line x1={A.x} y1={-A.y} x2={B.x} y2={-B.y} stroke="transparent" strokeWidth={r(14)} />
              {sel && <line x1={A.x} y1={-A.y} x2={B.x} y2={-B.y} stroke="#93c5fd" strokeWidth={r(12)} strokeLinecap="round" />}
              <line
                x1={A.x}
                y1={-A.y}
                x2={B.x}
                y2={-B.y}
                stroke={cor}
                strokeWidth={r(2 + b.camadas * 1.6)}
                strokeLinecap="round"
                strokeDasharray={critica ? `${r(8)} ${r(4)}` : undefined}
              />
              {projeto.automatico && <g pointerEvents="none" transform={`translate(${A.x} ${-A.y}) rotate(${Math.atan2(A.y-B.y,B.x-A.x)*180/Math.PI})`}>
                {plano.fileiras[0].slice(1).map(pc =>
                  <rect key={pc.inicio} x={pc.inicio-plano.ponta} width={pc.transpasse}
                    y={-r(4+b.camadas)} height={r(8+2*b.camadas)} fill="#34d399" fillOpacity={0.8} stroke="#065f46" strokeWidth={r(1)} />)}
              </g>}
              {mostrarValores && res && (
                <text
                  x={(A.x + B.x) / 2}
                  y={-(A.y + B.y) / 2 - r(4)}
                  fontSize={r(10.5)}
                  textAnchor="middle"
                  className="rotulo-esforco"
                  fill={res.tracao ? '#1d4ed8' : '#b91c1c'}
                >
                  {res.tracao ? 'T' : 'C'} {fmtN(res.N)}
                </text>
              )}
            </g>
          );
        })}
        {/* apoios */}
        {ap &&
          [ap.fixo, ap.movel].map((id, i) => {
            const n = porId[id];
            const s = r(14);
            return (
              <g key={id} pointerEvents="none">
                <path d={`M${n.x},${-n.y} l${-s},${s * 1.4} l${2 * s},0 z`} fill="#9ca3af" stroke="#374151" strokeWidth={r(1)} />
                {i === 1 && <line x1={n.x - s * 1.2} y1={-n.y + s * 1.75} x2={n.x + s * 1.2} y2={-n.y + s * 1.75} stroke="#374151" strokeWidth={r(1.5)} />}
              </g>
            );
          })}
        {/* cargas */}
        {analise?.cargas &&
          Object.entries(analise.cargas).map(([id, P]) => {
            const n = porId[id];
            if (!n || P <= 0) return null;
            const h = r(24 + 26 * Math.min(1, P / (projeto.carga.total / 2)));
            return (
              <line key={id} x1={n.x} y1={-n.y + r(8)} x2={n.x} y2={-n.y + r(8) + h} stroke="#ea580c" strokeWidth={r(2)} markerEnd="url(#seta)" pointerEvents="none" />
            );
          })}
        {origem && <g>
          <circle cx={origem.x} cy={-origem.y} r={L} fill="none" stroke="#94a3b8" strokeWidth={r(1)} strokeDasharray={r(5)} pointerEvents="none" />
          {sugestoes.map((q,i) => <circle key={i} cx={q.x} cy={-q.y} r={r(6)} fill="white" stroke="#0d9488" strokeWidth={r(1.5)} style={{cursor:'pointer'}}
            onClick={e=>{e.stopPropagation();fixar(q);}} />)}
          {previa && <g pointerEvents="none">
            <line x1={origem.x} y1={-origem.y} x2={previa.x} y2={-previa.y} stroke="#b45309" strokeWidth={r(6)} strokeLinecap="round" opacity=".65" />
            <circle cx={previa.x} cy={-previa.y} r={r(5)} fill="#fbbf24" />
          </g>}
        </g>}
        {modo==='barra' && pontos.map(n=><circle key={'alvo'+n.id} cx={n.x} cy={-n.y} r={Math.min(L*.25,r(23))}
          fill="transparent" stroke="transparent" strokeWidth={8} vectorEffect="non-scaling-stroke" style={{cursor:'pointer'}}
          onClick={e=>clicarNo(e,n)}/>)}
        {pontos.map((n) => (
          <circle
            key={n.id}
            cx={n.x}
            cy={-n.y}
            r={r(inicioBarra === n.id ? 11 : 8)}
            className={`no ${avisos.has(n.id) ? 'pouca-cola' : ''} ${inicioBarra === n.id ? 'inicio' : vizinho(n) ? 'vizinho' : ''}`}
            role={modo==="selecionar"?undefined:"button"} tabIndex={modo==="selecionar"?undefined:0} aria-label={`Nó ${n.id} · ${n.x.toFixed(1)}, ${n.y.toFixed(1)} mm`}
            onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault(); clicarNo(e,n);}}}
            onClick={(e) => clicarNo(e, n)}
            strokeWidth={r(1.5)}
          >{avisos.has(n.id) && <title>Pouca sobra para colagem · {avisos.get(n.id).toFixed(2)} mm</title>}</circle>
        ))}
        {cotas && <Cotas nos={nos} r={r}/>}
      </svg>
      </div>
      {cotas && <Coordenadas projeto={projeto}/>}
      {avisos.size>0 && <div className="legenda"><span><i style={{background:'#ffda24'}} /> Amarelo · confira a colagem nas pontas</span></div>}
      <Legenda colorir={colorir} />
    </div>
  );
}

function Legenda({ colorir }) {
  if (colorir)
    return (
      <div className="legenda">
        <span><i style={{ background: 'rgb(37,99,235)' }} /> tração</span>
        <span><i style={{ background: 'rgb(220,38,38)' }} /> compressão</span>
        <span>cor mais forte = barra mais solicitada · tracejado = barra crítica</span>
      </div>
    );
  return (
    <div className="legenda">
      {Object.entries(GRUPOS).map(([k, g]) => (
        <span key={k}><i style={{ background: g.cor }} /> {g.nome}</span>
      ))}
      <span>espessura da linha = nº de camadas</span>
    </div>
  );
}

export { comprimento };
