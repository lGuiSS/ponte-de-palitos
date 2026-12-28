import { apoios, espacamento } from './model.js';
import { LINHA_LISTA, cota, layoutCotado, pontosCotados } from './angulos.js';

const mm=v=>String(+v.toFixed(2)).replace('.',',');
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
export function FolhaCotada({projeto,inicio=0}) {
  const d=layoutCotado(projeto);
  const {X,Y,pontos,minX,maxX,minY,maxY,base}=d;
  const xs=[...new Set(pontos.map(n=>+n.x.toFixed(6)))];
  const ap=apoios(pontos);
  const porId=new Map(pontos.map(n=>[n.id,n]));
  const x0=ap?d.x0:minX,x1=ap?porId.get(ap.movel).x:maxX;
  const azul='#203956', marrom='#92400e', linha='#67798b', laranja='#b0480a';
  const yx=base+15,yv=base+25,r=projeto.palito.largura/2;
  const [menor,maior]=d.ponta;
  const linhas=d.listas[inicio] ?? [], topoLista=inicio ? 14 : d.inicioLista;

  return <svg viewBox="0 0 280 180" width="280mm" height="180mm" fontFamily="Arial" fontSize="3.3" fill={azul}>
    <path stroke={azul} strokeWidth=".45" d="M0 0.3H280"/>
    <text x="1" y="5.5" fontWeight="bold">Cotas e ângulos entre os eixos das barras · mm{inicio>0 && ' · continuação'}</text>
    <text x="279" y="5.5" textAnchor="end">Largura entre laterais · {cota(espacamento(projeto).W)} mm</text>
    {inicio===0 && <>
      <g stroke={linha} strokeWidth=".23" fill="none">
        {xs.map(v=><path key={v} d={`M${X(v)} ${Y(Math.min(...pontos.filter(n=>Math.abs(n.x-v)<1e-6).map(n=>n.y)))+2}V${yx+2}`} strokeDasharray="1 1"/>)}
        <path d={`M${X(minX)} ${yx}H${X(maxX)} M${X(x0)} ${yx+2}V${yv+2} M${X(x1)} ${yx+2}V${yv+2} M${X(x0)} ${yv}H${X(x1)}`}/>
        {maxY>minY && <path d={`M${X(pontos.find(n=>n.y===maxY).x)} ${Y(maxY)}H${X(minX)-14} M${X(pontos.find(n=>n.y===minY).x)} ${base}H${X(minX)-14} M${X(minX)-12} ${Y(maxY)}V${base}`}/>}
      </g>
      <g stroke={azul} strokeWidth=".58">
        {d.barras.map(b=><line key={b.id} x1={b.x1} y1={b.y1} x2={b.x2} y2={b.y2}/>)}
      </g>
      <g stroke={laranja} strokeWidth=".3" fill="none">{d.angulos.map((a,i)=><path key={i} d={a.arco}/>)}</g>
      <g textAnchor="middle">
        {d.nos.map(n=><g key={n.id}>
          <circle cx={n.x} cy={n.y} r="1.3" stroke={azul} strokeWidth=".45" fill="white"/>
          <rect x={n.x-n.nome.length*1.05-.3} y={n.ty-1.8} width={n.nome.length*2.1+.6} height="3.6" fill="white"/>
          <text x={n.x} y={n.ty+1.2} fontWeight="bold" fill={marrom}>{n.nome}</text>
        </g>)}
        {d.cotas.map(c=><g key={c.id} transform={`translate(${c.x} ${c.y}) rotate(${c.graus})`}>
          <rect x={-c.w/2} y="-1.8" width={c.w} height="3.6" fill="white"/>
          <text y="1.15">{c.texto}</text>
        </g>)}
        {d.angulos.map((a,i)=><g key={i}>
          <rect x={a.x-a.w/2} y={a.y-a.h/2} width={a.w} height={a.h} fill="white"/>
          <text x={a.x} y={a.y+1.05} fontSize="3" fill={laranja}>{a.texto}</text>
        </g>)}
        {xs.map((v,i)=>{
          const passo=v-xs[i-1],texto=cota(passo);
          return <g key={v}>
            <path d={`M${X(v)-1.1} ${yx+1.2}l2.2 -2.4`} stroke={azul} strokeWidth=".38"/>
            {i>0 && passo*d.k>texto.length*1.95+1 && <text x={X(v-passo/2)} y={yx-1.6}>{texto}</text>}
          </g>;
        })}
        <text x={(X(x0)+X(x1))/2} y={yv-1.5} fontSize="4" fontWeight="bold">Vão · {cota(x1-x0)} mm</text>
        {maxY>minY && <text transform={`translate(${X(minX)-14} ${(Y(maxY)+base)/2}) rotate(-90)`} fontWeight="bold">{cota(maxY-minY)} mm</text>}
      </g>
    </>}
    {linhas.map((l,i)=><text key={i} x="1" y={topoLista+i*LINHA_LISTA} fontSize="3"
      fontWeight={l.titulo?'bold':'normal'} style={{whiteSpace:'pre'}}>{l.titulo ?? l.texto}</text>)}
    <path d="M0 164H280" stroke={azul} strokeWidth=".35"/>
    <text x="1" y="169.5" fontWeight="bold">Trace a base e marque os nós. Em cada nó, abra o ângulo com o transferidor, marque o comprimento da barra e feche um triângulo por vez.</text>
    <text x="1" y="174">Confira o vão e a altura no final. Centre cada palito na linha, com {cota(r)} mm para cada lado. A ponta passa {menor===maior ? menor : `de ${menor} a ${maior}`} mm do centro do nó.</text>
    <text x="1" y="178.5">Desenho reduzido. Use as medidas indicadas, sem medir o papel.</text>
  </svg>;
}
