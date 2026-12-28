import { apoios, espacamento, comprimento } from './model.js';

const mm=v=>String(+v.toFixed(2)).replace('.',',');
export function pontosCotados(nos) {
  const ap=apoios(nos);
  const x0=nos.find(n=>n.id===ap?.fixo)?.x ?? Math.min(...nos.map(n=>n.x));
  const y0=ap?.yBase ?? Math.min(...nos.map(n=>n.y));
  const pontos=[...nos].sort((a,b)=>a.x-b.x || a.y-b.y);
  return {x0,y0,pontos};
}

export function Cotas({nos,r}) {
  const {pontos,y0}=pontosCotados(nos);
  const xs=[...new Set(pontos.map(n=>+n.x.toFixed(5)))];
  const topo=-Math.max(...nos.map(n=>n.y)), base=-Math.min(...nos.map(n=>n.y));
  const y=base+r(79), x=xs[0]-r(37);
  const pontosX=xs.map(v=>Math.min(...nos.filter(n=>Math.abs(n.x-v)<1e-5).map(n=>n.y)));
  const fonte=r(14);
  const xTopo=pontos.find(n=>-n.y===topo).x;
  return <g pointerEvents="none" stroke="#475569" strokeWidth={r(1)} fontSize={fonte} fontWeight="700" textAnchor="middle">
    {xs.map((v,i)=>{
      const d=v-xs[i-1], texto=mm(d);
      const cabe=i && d>r(7+texto.length*8);
      return <g key={v}>
        <line x1={v} y1={-pontosX[i]+r(10)} x2={v} y2={y+r(6)} strokeDasharray={r(4)} opacity=".58"/>
        <path d={`M${v-r(4)} ${y+r(4)}l${r(8)} ${-r(8)}`}/>
        {cabe && <text x={v-d/2} y={y-r(6)} stroke="none" fill="#263750">{texto}</text>}
      </g>;
    })}
    <line x1={xs[0]} x2={xs.at(-1)} y1={y} y2={y}/>
    {base-topo>r(20) && <>
      <path d={`M${xs[0]-r(10)} ${base}H${x-r(5)} M${xTopo-r(12)} ${topo}H${x-r(5)} M${x} ${topo}V${base}`}/>
      <text transform={`translate(${x-r(6)} ${(base+topo)/2}) rotate(-90)`} fill="#263750" stroke="none">{mm(base-topo)}</text>
    </>}
    {pontos.map((n,i)=><text key={n.id} x={n.x} y={-n.y+(n.y<=y0?r(39):-r(14))}
      fill="#743e0c" stroke="white" paintOrder="stroke" strokeWidth={r(4)} fontSize={r(13)}>P{i+1}</text>)}
  </g>;
}

export function Coordenadas({projeto}) {
  const {pontos,x0,y0}=pontosCotados(projeto.nos);
  return <div className="coordenadas">
    <div><b>Centros dos nós · mm</b> — Meça X para a direita e Y para cima a partir do apoio esquerdo. Largura entre laterais <b>{mm(espacamento(projeto).W)} mm</b>.</div>
    <div className="rolar-cotas" tabIndex={0}><table aria-label="Posições dos nós em milímetros"><tbody>
      {['Nó','X','Y'].map((label,j)=><tr key={label}><th scope="row">{label}</th>{pontos.map((n,i)=>
        <td key={n.id}>{j===0?'P'+(i+1):mm(j===1?n.x-x0:n.y-y0)}</td>)}</tr>)}
    </tbody></table></div>
  </div>;
}


// A folha de referência usa uma escala reduzida. Todas as cotas são reais, em mm.
export const nosPorFolha=48;
export function FolhaCotada({projeto,inicio=0}) {
  const {pontos,x0,y0}=pontosCotados(projeto.nos);
  const minX=pontos[0].x,maxX=pontos.at(-1).x;
  const minY=Math.min(...pontos.map(n=>n.y)),maxY=Math.max(...pontos.map(n=>n.y));
  const escala=Math.min(240/Math.max(1,maxX-minX),58/Math.max(1,maxY-minY));
  const X=v=>144+(v-(minX+maxX)/2)*escala;
  const Y=v=>43-(v-(maxY+minY)/2)*escala;
  const mapa=new Map(pontos.map(n=>[n.id,n]));
  const xs=[...new Set(pontos.map(n=>+n.x.toFixed(6)))];
  const ap=apoios(pontos);
  const xe=X(x0),xd=X(ap?mapa.get(ap.movel).x:maxX);
  const pagina=pontos.slice(inicio,inicio+nosPorFolha);
  const azul='#203956', marrom='#92400e', linha='#67798b';

  return <svg viewBox="0 0 280 180" width="280mm" height="180mm" fontFamily="Arial" fontSize="3.3" fill={azul}>
    <path stroke={azul} strokeWidth=".45" d="M0 0.3H280"/>
    <text x="1" y="5.5" fontWeight="bold">Cotas entre centros dos nós · mm</text>
    <text x="279" y="5.5" textAnchor="end">Largura entre laterais · {mm(espacamento(projeto).W)} mm</text>
    <g stroke={linha} strokeWidth=".23" fill="none">
      {xs.map(v=><path key={v} d={`M${X(v)} ${Y(Math.min(...pontos.filter(n=>Math.abs(n.x-v)<1e-6).map(n=>n.y)))+2} V87`} strokeDasharray="1 1"/>)}
      <path d={`M${X(minX)} 85H${X(maxX)} M${xe} 87V97 M${xd} 87V97 M${xe} 95H${xd}`}/>
      {maxY>minY && <path d={`M${X(pontos.find(n=>n.y===maxY).x)} ${Y(maxY)}H${X(minX)-14} M${X(pontos.find(n=>n.y===minY).x)} ${Y(minY)}H${X(minX)-14} M${X(minX)-12} ${Y(maxY)}V${Y(minY)}`}/>}
    </g>
    {projeto.barras.map(b=>{
      const a=mapa.get(b.a),f=mapa.get(b.b);
      return <line key={b.id} x1={X(a.x)} y1={Y(a.y)} x2={X(f.x)} y2={Y(f.y)} stroke={azul} strokeWidth=".58"/>;
    })}
    <g textAnchor="middle">
      {projeto.barras.map(b=>{
        const a=mapa.get(b.a),f=mapa.get(b.b),d=comprimento(a,f);
        if(Math.abs(a.y-f.y)<1e-6 && Math.abs(a.y-y0)<1e-6)return null;
        const texto=mm(d);
        if(d*escala<texto.length*1.85+6)return null;
        let angulo=Math.atan2(a.y-f.y,f.x-a.x)*180/Math.PI;
        if(angulo>90)angulo-=180;
        if(angulo< -90)angulo+=180;
        const largura=texto.length*1.86+1.5;
        return <g key={b.id} transform={`translate(${X((a.x+f.x)/2)} ${Y((a.y+f.y)/2)}) rotate(${angulo})`}>
          <rect x={-largura/2} y="-2" width={largura} height="4" fill="white"/>
          <text y="1.1">{texto}</text>
        </g>;
      })}
      {pontos.map((n,i)=><g key={n.id}>
        <circle cx={X(n.x)} cy={Y(n.y)} r="1.3" stroke={azul} strokeWidth=".45" fill="white"/>
        <rect x={X(n.x)-3.3} y={Y(n.y)+(n.y<=y0?2.45:-6.3)} width="6.6" height="4" fill="white"/>
        <text x={X(n.x)} y={Y(n.y)+(n.y<=y0?5.7:-3.1)} fontWeight="bold" fill={marrom}>P{i+1}</text>
      </g>)}
      {xs.map((v,i)=>{
        const d=v-xs[i-1];
        return <g key={v}>
          <path d={`M${X(v)-1.1} 86.2l2.2 -2.4`} stroke={azul} strokeWidth=".38"/>
          {i>0 && d*escala>mm(d).length*1.95+1 && <text x={X(v-d/2)} y="83.4">{mm(d)}</text>}
        </g>;
      })}
      <text x={(xe+xd)/2} y="93.5" fontSize="4" fontWeight="bold">Vão · {mm((xd-xe)/escala)} mm</text>
      {maxY>minY && <text transform={`translate(${X(minX)-14} 43) rotate(-90)`} fontWeight="bold">{mm(maxY-minY)} mm</text>}
    </g>
    <text x="1" y="104" fontWeight="bold">Posições acumuladas a partir do apoio esquerdo · mm</text>
    {Array.from({length:Math.ceil(pagina.length/16)},(_,i)=>{
      const grupo=pagina.slice(i*16,i*16+16), passo=Math.min(26,264/grupo.length);
      return <g key={i} transform={`translate(0 ${107+i*18})`}>
        {['Nó','X','Y'].map((nome,j)=><g key={nome} transform={`translate(0 ${5.4*j})`}>
          <path d="M0 0H280" stroke="#9aabbc" strokeWidth=".18"/>
          <text x="1" y="4" fontWeight="bold">{nome}</text>
          {grupo.map((n,k)=><text key={n.id} textAnchor="middle" x={14+passo*(k+.5)} y="4" fill={j?azul:marrom}
            fontSize={j?3:3.2} fontWeight={j?'normal':'bold'}>{j===0?'P'+(inicio+i*16+k+1):mm(j===1?n.x-x0:n.y-y0)}</text>)}
        </g>)}
      </g>;
    })}
    <path d="M0 163H280" stroke={azul} strokeWidth=".35"/>
    <text x="1" y="169" fontWeight="bold">Desenho de referência · use as medidas indicadas, sem medir o papel.</text>
    <text x="1" y="175">Trace a base. Marque cada X a partir da mesma origem. Com um esquadro, marque Y na vertical e una os pontos conforme a figura.</text>
  </svg>;
}
