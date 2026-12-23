import { N_PARA_KGF } from './model.js';

export const diagramas = { N:'Esforço normal', V:'Esforço cortante', M:'Momento fletor' };
const unidade = tipo => tipo==='M' ? 'kgf·cm' : 'kgf';
export function valor(v,tipo) {
  const x = v*N_PARA_KGF/(tipo==='M'?10:1);
  if (Math.abs(x)<1e-8) return '0';
  return (x>0?'+':'') + x.toLocaleString('pt-BR',{maximumSignificantDigits:3});
}
const cor = v => v<0 ? '#c2410c' : '#0369a1';
const extremos = (r,tipo) => tipo==='M' ? [r.Ma,r.Mb] : [r[tipo],r[tipo]];

// O eixo local vai de A a B. Se M troca de sinal, separar o preenchimento no zero.
function Faixa({l,a,b,escala}) {
  const xs = a*b<0 ? [0,a/(a-b),1] : [0,1];
  const y = x => -(a+(b-a)*x)*escala;
  return xs.slice(1).map((fim,i)=>{
    const inicio=xs[i];
    const tinta=cor(a+(b-a)*(inicio+fim)/2);
    return <path key={i} d={`M${inicio*l} 0 V${y(inicio)} L${fim*l} ${y(fim)} V0`}
      fill={tinta} fillOpacity=".26" stroke={tinta} strokeWidth="1.6" vectorEffect="non-scaling-stroke" />;
  });
}

export default function Diagrama({projeto,analise,tipo,selecao,selecionar}) {
  const {nos,barras}=projeto;
  const impresso = !selecionar;
  const pontos=Object.fromEntries(nos.map(n=>[n.id,n]));
  const xs=nos.map(n=>n.x), ys=nos.map(n=>-n.y);
  const x=Math.min(...xs), y=Math.min(...ys);
  const w=Math.max(...xs)-x, h=Math.max(...ys)-y;
  const margem=Math.max(w,h)*0.115;
  const dados=barras.map(barra=>{
    const r=analise.barras[barra.id];
    const [a,b]=extremos(r,tipo);
    return {barra,r,a,b,max:Math.max(Math.abs(a),Math.abs(b))};
  });
  const pico=dados.reduce((p,q)=>p.max>=q.max?p:q);
  const atual=dados.find(d=>d.barra.id===selecao) || pico;
  const vazio=pico.max<1e-7;
  const escala=vazio?0:Math.min(margem*0.65,projeto.geometria.vao/projeto.geometria.paineis*0.34)/pico.max;
  const resumo=d=>`${d.barra.id} · ${d.barra.a} → ${d.barra.b} · ${tipo==='M'?'A '+valor(d.a,tipo)+' / B '+valor(d.b,tipo):valor(d.a,tipo)} ${unidade(tipo)}`;
  return <div className="diagrama">
    <div className="diag-topo"><b>{diagramas[tipo]} ({unidade(tipo)})</b>
      <span style={{color:cor(1)}}>+ {tipo==='N'?'Tração':'Positivo'}</span>
      <span style={{color:cor(-1)}}>− {tipo==='N'?'Compressão':'Negativo'}</span>
      <span>Máx. absoluto · {valor(pico.max,tipo).replace('+','')} {unidade(tipo)}</span>
    </div>
    {vazio && <p className="aviso">{!analise.rigido && tipo!=='N' ?
      'Com nós articulados e cargas nos nós, as barras só transmitem esforço normal. Este diagrama é zero em toda a ponte.' :
      'Este esforço é zero em todas as barras para esta carga.'}</p>}
    <svg className="diag-ponte" role="group" aria-label={diagramas[tipo]} viewBox={`${x-margem} ${y-margem} ${w+2*margem} ${h+2*margem}`}>
      {dados.map(d=>{
        const A=pontos[d.barra.a], B=pontos[d.barra.b];
        const angulo=Math.atan2(A.y-B.y,B.x-A.x)*180/Math.PI;
        const sel=atual===d;
        return <g key={d.barra.id} transform={`translate(${A.x} ${-A.y}) rotate(${angulo})`}
          role={impresso?undefined:"button"} tabIndex={impresso?undefined:0} aria-label={resumo(d)} aria-pressed={sel}
          onClick={()=>selecionar?.(d.barra.id)} onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();selecionar?.(d.barra.id);}}}>
          <title>{resumo(d)}</title>
          <line x2={d.r.L} stroke="transparent" strokeWidth="15" vectorEffect="non-scaling-stroke"/>
          {!vazio && d.max>1e-7 && <Faixa l={d.r.L} a={d.a} b={d.b} escala={escala}/>}
          <line x2={d.r.L} stroke={sel?'#7c3aed':'#475569'} strokeWidth={sel?4:1.6} vectorEffect="non-scaling-stroke"/>
        </g>;
      })}
      {nos.map(n=><circle key={n.id} cx={n.x} cy={-n.y} r={margem*.045} stroke="#334155" fill="white" pointerEvents="none"/>)}
      {['a','b'].map(k=>{
        const n=pontos[atual.barra[k]];
        return <text key={k} x={n.x} y={-n.y-margem*.13} fill="#6d28d9" stroke="white" strokeWidth={margem*.05}
          paintOrder="stroke" fontSize={margem*.24} textAnchor="middle" fontWeight="bold" pointerEvents="none">{k.toUpperCase()}</text>;
      })}
    </svg>
    <div className="diag-detalhe">
      <b>{resumo(atual)}</b>
      <svg viewBox="0 0 480 90" aria-label="Diagrama local da barra selecionada">
        <g transform="translate(90 45)">
          {atual.max>1e-7 && <Faixa l={300} a={atual.a} b={atual.b} escala={34/atual.max}/>}
          <line x2="300" stroke="#475569"/>
          <text x="-8" y="4" textAnchor="end">A {valor(atual.a,tipo)}</text>
          <text x="308" y="4">B {valor(atual.b,tipo)}</text>
        </g>
      </svg>
      <small>{impresso?'Em destaque, a barra de maior valor absoluto.':'Clique em uma barra para ampliar.'} O eixo local vai de A para B. {tipo==='M'?'Momento positivo traciona a face inferior local.':tipo==='V'?'Cortante positivo indica momento crescente de A para B.':'O esforço normal é constante em cada barra.'}</small>
    </div>
  </div>;
}
