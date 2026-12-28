import {medirBordas} from './bordas.js';
import {espacamento} from './model.js';

const mm=v=>String(+v.toFixed(2)).replace('.',',');
const tinta='#193653',ref='#ae4509';
export const porPagina=32;

export function GuiasBorda({dados,escala=1}) {
  return <g fill="none" stroke={ref}>
    {dados.barras.map(b=>{
      const {local,lado,ini,fim,ponta,L}=b;
      const p=local(ini,lado),q=local(fim,lado);
      const a=local(-ponta-6,lado),z=local(L+ponta+6,lado);
      return <g key={b.id} strokeWidth={.45/escala}>
        <path d={`M${a.x} ${-a.y}L${p.x} ${-p.y} M${q.x} ${-q.y}L${z.x} ${-z.y}`} strokeDasharray={1/escala} strokeWidth={.27/escala}/>
        <line x1={p.x} y1={-p.y} x2={q.x} y2={-q.y}/>
      </g>;
    })}
  </g>;
}

export function FolhaBordas({projeto,inicio=0}) {
  const dados=medirBordas(projeto);
  const {barras,xmin,xmax,ymin,ymax,r,origemX,origemY,fimBase,temBase}=dados;
  const w=xmax-xmin,h=ymax-ymin;
  const k=Math.min(240/w,44/h,1);
  const X=x=>144+(x-(xmin+xmax)/2)*k;
  const Y=y=>39-(y-(ymin+ymax)/2)*k;
  const x=X(xmin),y=Y(ymin),xx=X(xmax),yy=Y(ymax);
  const verticais=barras.filter(b=>Math.abs(b.u)<1e-7).map(b=>b.A.x);
  const marcas=[...new Set([origemX,...verticais,fimBase])].sort((a,b)=>a-b);
  const grupo=barras.slice(inicio,inicio+porPagina);
  const colunas=Math.ceil(grupo.length/2);
  return <svg width="280mm" height="180mm" viewBox="0 0 280 180" fill={tinta} fontSize="3.3" fontFamily="Arial">
    <path stroke={tinta} strokeWidth=".45" d="M0 .3H280"/>
    <text x="1" y="5.5" fontWeight="bold">Bordas de referência · mm</text>
    <text x="279" y="5.5" textAnchor="end">Palito de {mm(2*r)} mm de largura · Laterais a {mm(espacamento(projeto).W)} mm</text>
    <g stroke="#768598" strokeWidth=".22" fill="none">
      <rect x={x} y={yy} width={w*k} height={h*k} strokeDasharray="1.3 1"/>
      <path d={`M${x} ${y}V75 M${xx} ${y}V75 M${x} 73H${xx} M${x} ${y}H${x-11} M${x} ${yy}H${x-11} M${x-9} ${y}V${yy}`}/>
    </g>
    <g transform={`translate(${X(0)} ${Y(0)}) scale(${k})`}>
      {barras.map(b=>{
        const a=-b.ponta,z=b.L+b.ponta;
        const i=b.esquerda?a+r:a,j=b.direita?z-r:z;
        const arco=`A${r} ${r} 0 0 1`;
        return <path key={b.id} transform={`translate(${b.a.x} ${-b.a.y}) rotate(${Math.atan2(-b.v,b.u)*180/Math.PI})`}
          d={`M${i} ${-r}H${j} ${b.direita?arco+' '+j+' '+r:'V'+r}H${i} ${b.esquerda?arco+' '+i+' '+(-r):''}Z`}
          fill="none" stroke={tinta} strokeWidth={.24/k}/>;
      })}
      <GuiasBorda dados={dados} escala={k}/>
    </g>
    <g textAnchor="middle" fontWeight="bold">
      {barras.map((b,i)=>{
        const m=b.local((b.ini+b.fim)/2,0);
        return <g key={b.id} transform={`translate(${X(m.x)} ${Y(m.y)})`}>
          <rect x="-2.6" y="-1.65" width="5.2" height="3.3" fill="white"/>
          <text y="1.04" fontSize="3">{i+1}</text>
        </g>;
      })}
      <text x="144" y="71.4">Comprimento externo · {mm(w)} mm</text>
      <text transform={`translate(${x-11} 35) rotate(-90)`}>{mm(h)} mm</text>
    </g>
    <g stroke={ref} strokeWidth=".2">
      {marcas.map((m,i)=>{
        const ant=marcas[i-1],ini=ant+(verticais.includes(ant)?2*r:0);
        const gap=m-ini;
        return <g key={m}>
          <path d={`M${X(m)} ${Y(origemY)}V67`} strokeDasharray=".8 .8"/>
          <path d={`M${X(m)-.8} 66.8l1.6 -1.6`}/>
          {verticais.includes(m) && <>
            <path d={`M${X(m+2*r)} ${Y(origemY)}V67`} strokeDasharray=".8 .8"/>
            <path d={`M${X(m+2*r)-.8} 66.8l1.6 -1.6`}/>
          </>}
          {gap>0 && <line x1={X(ini)} x2={X(m)} y1="66" y2="66"/>}
          {gap*k>mm(gap).length*2+1 &&
            <text stroke="none" fill={ref} fontSize="3" textAnchor="middle" x={X((ini+m)/2)} y="64.7">{mm(gap)}</text>}
        </g>;
      })}
    </g>
    <circle cx={X(origemX)} cy={Y(origemY)} r=".9" fill={ref}/>
    <text x={X(origemX)-7} y={Y(origemY)+5.7} fill={ref} fontWeight="bold">0,0</text>
    <text x="1" y="80" fontWeight="bold">Barra · dois pontos da borda laranja</text>
    <text x="279" y="80" textAnchor="end">Origem {temBase?'na ponta esquerda e borda inferior do banzo':'no canto inferior esquerdo externo'} · X para a direita e Y para cima</text>
    {[0,1].map(c=><g key={c} transform={`translate(${c*143} 82)`}>
      {['Barra','X inicial','Y inicial','X final','Y final'].map((s,j)=><text key={j} x={j*27+10} y="3.6" fontWeight="bold" textAnchor="middle">{s}</text>)}
      {grupo.slice(c*colunas,(c+1)*colunas).map((b,i)=><g key={b.id} transform={`translate(0 ${5+i*4.65})`}>
        <path d="M0 0H136" stroke="#b3beca" strokeWidth=".16"/>
        {[inicio+c*colunas+i+1,mm(b.A.x-origemX),mm(b.A.y-origemY),mm(b.B.x-origemX),mm(b.B.y-origemY)].map((s,j)=>
          <text key={j} x={j*27+10} y="3.48" fill={j?tinta:ref} fontWeight={j?'normal':'bold'} textAnchor="middle">{s}</text>)}
      </g>)}
    </g>)}
    <path d="M0 163H280" stroke={tinta} strokeWidth=".35"/>
    <text x="1" y="169" fontWeight="bold">Marque a origem. Para cada barra, una os dois pontos e prolongue a linha além das pontas. Alinhe a borda reta do palito à linha.</text>
    <text x="1" y="175">Borda a {mm(r)} mm do eixo, medidos perpendicularmente. {"Em laranja, espaços livres entre bordas. "}Valores negativos ficam à esquerda ou abaixo da origem. Vista reduzida.</text>
  </svg>;
}
