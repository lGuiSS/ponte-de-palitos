import { useRef, useState } from 'react';
import { GRUPOS, apoios, comprimento, grupoAutomatico, N_PARA_KGF, modulo, pontoMalha, alturaTriangulo } from './model.js';

const MODOS = [
  { id: 'mover', rotulo: 'Selecionar / mover', dica: 'Arraste os nós. Clique numa barra para editá-la.' },
  { id: 'no', rotulo: '+ Nó', dica: 'Clique numa área vazia para criar um nó.' },
  { id: 'barra', rotulo: '+ Barra', dica: 'Clique em um nó e depois em outro para ligá-los.' },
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

export default function Editor2D({ projeto, setProjeto, analise, selecao, setSelecao, colorir, mostrarValores, semCortes, foraDoPalito = [] }) {
  const svgRef = useRef(null);
  const [modo, setModo] = useState('mover');
  const [arrasto, setArrasto] = useState(null);
  const [inicioBarra, setInicioBarra] = useState(null);
  const [cursor, setCursor] = useState(null);
  const [aviso, setAviso] = useState('');
  const a = modulo(projeto.palito);
  const ruins = new Set(foraDoPalito.map((b) => b.id));
  const { nos, barras } = projeto;
  const porId = Object.fromEntries(nos.map((n) => [n.id, n]));
  const grade = 5;

  const xs = nos.map((n) => n.x);
  const ys = nos.map((n) => n.y);
  const minX = Math.min(0, ...xs);
  const maxX = Math.max(projeto.geometria.vao, ...xs);
  const minY = Math.min(0, ...ys);
  const maxY = semCortes ? Math.max(...ys, 0) + alturaTriangulo(a) : Math.max(projeto.geometria.altura, ...ys);
  const larg = maxX - minX;
  const marg = Math.max(40, larg * 0.08);
  const vb = { x: minX - marg, y: -(maxY + marg), w: larg + 2 * marg, h: maxY - minY + 3 * marg };
  const esc = vb.w / 900; // tamanho de traço proporcional

  const ponto = (ev) => {
    const svg = svgRef.current;
    const pt = svg.createSVGPoint();
    pt.x = ev.clientX;
    pt.y = ev.clientY;
    const p = pt.matrixTransform(svg.getScreenCTM().inverse());
    if (semCortes) return pontoMalha(p.x, -p.y, a);
    return { x: Math.round(p.x / grade) * grade, y: Math.round(-p.y / grade) * grade };
  };

  const atualizar = (fn) => setProjeto((p) => ({ ...p, ...fn(p) }));
  const novoId = (pref, lista) => {
    let i = lista.length;
    while (lista.some((o) => o.id === `${pref}${i}`)) i++;
    return `${pref}${i}`;
  };

  const clicarFundo = (ev) => {
    if (modo === 'no') {
      const p = ponto(ev);
      if (nos.some((n) => n.x === p.x && n.y === p.y)) return;
      atualizar((pr) => ({ nos: [...pr.nos, { id: novoId('n', pr.nos), ...p }] }));
    } else {
      setSelecao(null);
      setInicioBarra(null);
    }
  };

  const clicarNo = (ev, no) => {
    ev.stopPropagation();
    if (modo === 'apagar') {
      atualizar((pr) => ({
        nos: pr.nos.filter((n) => n.id !== no.id),
        barras: pr.barras.filter((b) => b.a !== no.id && b.b !== no.id),
      }));
    } else if (modo === 'barra') {
      if (!inicioBarra) setInicioBarra(no.id);
      else if (inicioBarra !== no.id) {
        const a = inicioBarra;
        const existe = barras.some((b) => (b.a === a && b.b === no.id) || (b.b === a && b.a === no.id));
        const L = comprimento(porId[a], no);
        if (semCortes && Math.abs(L - modulo(projeto.palito)) > 0.5) {
          setAviso(`Essa barra teria ${L.toFixed(0)} mm. Sem cortes, cada barra liga nós vizinhos da malha (${modulo(projeto.palito).toFixed(0)} mm).`);
          return;
        }
        setAviso('');
        if (!existe)
          atualizar((pr) => {
            const ap = apoios(pr.nos);
            const grupo = grupoAutomatico(porId[a], no, ap ? ap.yBase : 0);
            return { barras: [...pr.barras, { id: novoId('b', pr.barras), a, b: no.id, grupo, camadas: pr.camadas[grupo] }] };
          });
        setInicioBarra(no.id); // continua a partir do último nó
      }
    }
  };

  const clicarBarra = (ev, barra) => {
    ev.stopPropagation();
    if (modo === 'apagar') atualizar((pr) => ({ barras: pr.barras.filter((b) => b.id !== barra.id) }));
    else if (modo === 'mover') setSelecao(barra.id);
  };

  const mover = (ev) => {
    const p = ponto(ev);
    setCursor(p);
    if (arrasto) atualizar((pr) => ({ nos: pr.nos.map((n) => (n.id === arrasto ? { ...n, ...p } : n)) }));
  };

  const ap = analise?.apoios || apoios(nos);
  const r = (v) => v * esc;
  const fmtN = (N) => `${(Math.abs(N) * N_PARA_KGF).toFixed(1)}`;

  return (
    <div className="editor2d">
      <div className="barra-ferramentas">
        {MODOS.map((m) => (
          <button
            key={m.id}
            className={modo === m.id ? 'ativo' : ''}
            onClick={() => {
              setModo(m.id);
              setInicioBarra(null);
            }}
            title={m.dica}
          >
            {m.rotulo}
          </button>
        ))}
        <span className="dica">{MODOS.find((m) => m.id === modo).dica}</span>
        {aviso && <span className="aviso-editor">{aviso}</span>}
        {cursor && (
          <span className="coord">
            x {cursor.x.toFixed(0)} · y {cursor.y.toFixed(0)} mm
          </span>
        )}
      </div>
      <svg
        ref={svgRef}
        viewBox={`${vb.x} ${vb.y} ${vb.w} ${vb.h}`}
        onMouseMove={mover}
        onMouseUp={() => setArrasto(null)}
        onMouseLeave={() => {
          setArrasto(null);
          setCursor(null);
        }}
        onClick={clicarFundo}
        className={`modo-${modo}`}
      >
        <defs>
          <pattern id="grade" width={20} height={20} patternUnits="userSpaceOnUse" x={0} y={0}>
            <path d="M 20 0 L 0 0 0 20" fill="none" stroke="#e5e7eb" strokeWidth={r(0.8)} />
          </pattern>
          <marker id="seta" viewBox="0 0 10 10" refX="10" refY="5" markerWidth="5" markerHeight="5" orient="auto">
            <path d="M0,0 L10,5 L0,10 z" fill="#ea580c" />
          </marker>
        </defs>
        <rect x={vb.x} y={vb.y} width={vb.w} height={vb.h} fill={semCortes ? '#fff' : 'url(#grade)'} />
        {semCortes && pontosMalha(vb, a).map((p, i) => <circle key={i} cx={p.x} cy={-p.y} r={r(2.2)} className="malha" />)}
        {/* cota do vão */}
        {ap && (
          <g className="cota">
            {(() => {
              const a = porId[ap.fixo];
              const b = porId[ap.movel];
              const y = -ap.yBase + r(85);
              return (
                <>
                  <line x1={a.x} y1={y} x2={b.x} y2={y} stroke="#6b7280" strokeWidth={r(1)} />
                  <line x1={a.x} y1={y - r(6)} x2={a.x} y2={y + r(6)} stroke="#6b7280" strokeWidth={r(1)} />
                  <line x1={b.x} y1={y - r(6)} x2={b.x} y2={y + r(6)} stroke="#6b7280" strokeWidth={r(1)} />
                  <text x={(a.x + b.x) / 2} y={y - r(5)} fontSize={r(13)} textAnchor="middle" fill="#374151">
                    vão = {(b.x - a.x).toFixed(0)} mm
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
          return (
            <g key={b.id} onClick={(e) => clicarBarra(e, b)} className="barra">
              <line x1={A.x} y1={-A.y} x2={B.x} y2={-B.y} stroke="transparent" strokeWidth={r(14)} />
              {sel && <line x1={A.x} y1={-A.y} x2={B.x} y2={-B.y} stroke="#facc15" strokeWidth={r(12)} strokeLinecap="round" />}
              {ruins.has(b.id) && <line x1={A.x} y1={-A.y} x2={B.x} y2={-B.y} stroke="#ef4444" strokeWidth={r(10)} strokeOpacity={0.45} strokeLinecap="round" />}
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
        {nos.map((n) => (
          <circle
            key={n.id}
            cx={n.x}
            cy={-n.y}
            r={r(inicioBarra === n.id ? 8 : 5.5)}
            className={`no ${inicioBarra === n.id ? 'inicio' : ''}`}
            onMouseDown={(e) => {
              if (modo === 'mover') {
                e.stopPropagation();
                setArrasto(n.id);
              }
            }}
            onClick={(e) => clicarNo(e, n)}
            strokeWidth={r(1.5)}
          />
        ))}
        {modo === 'barra' && inicioBarra && cursor && (
          <line x1={porId[inicioBarra]?.x} y1={-porId[inicioBarra]?.y} x2={cursor.x} y2={-cursor.y} stroke="#9ca3af" strokeDasharray={`${r(5)} ${r(4)}`} strokeWidth={r(1.5)} pointerEvents="none" />
        )}
      </svg>
      <Legenda colorir={colorir} />
    </div>
  );
}

function pontosMalha(vb, a) {
  const h = alturaTriangulo(a);
  const pts = [];
  const rMax = Math.floor(-vb.y / h);
  for (let r = 0; r <= rMax; r++) {
    const i0 = Math.floor(vb.x / a - r / 2) - 1;
    const i1 = Math.ceil((vb.x + vb.w) / a - r / 2) + 1;
    for (let i = i0; i <= i1; i++) pts.push({ x: (i + r / 2) * a, y: r * h });
  }
  return pts;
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
