import { useId } from 'react';
import { LINHA_LISTA, cota, layoutPalitos } from './angulos.js';
import { contornoBarra, giroBarra } from './bordas.js';
import { espacamento } from './model.js';

const azul='#203956', marrom='#92400e', linha='#67798b', laranja='#b0480a';
const madeira={fill:'#e9b872',fillOpacity:.38,stroke:azul};

// Traço de cota horizontal com as marcas nas extremidades.
function Cota({x1,x2,y,texto,cor=linha,abaixo=false}) {
  const cabe=x2-x1>texto.length*1.8+1;
  return <g>
    <path d={`M${x1} ${y}H${x2} M${x1-.8} ${y+.8}l1.6 -1.6 M${x2-.8} ${y+.8}l1.6 -1.6`} stroke={cor} strokeWidth=".25" fill="none"/>
    {(cabe || abaixo) && <text x={(x1+x2)/2} y={abaixo ? y+3.4 : y-1} fontSize="3" textAnchor="middle" fill={cor===linha?azul:cor}>{texto}</text>}
  </g>;
}

// Palitos seguidos alternam entre duas alturas para mostrar onde se sobrepõem.
function Corrente({dados,X,y,sentido,borda}) {
  const {trechos,sobreposicoes}=dados;
  if(!trechos.length) return null;
  const fim=y+sentido*12;
  return <g>
    {sobreposicoes.map((s,i)=><g key={i}>
      <rect x={X(s.ini)} width={X(s.fim)-X(s.ini)} y={Math.min(borda,fim)} height={Math.abs(fim-borda)} fill={laranja} fillOpacity=".13"/>
      <text x={(X(s.ini)+X(s.fim))/2} y={fim+(sentido>0 ? 3.1 : -.9)} fontSize="3" textAnchor="middle" fill={laranja} fontWeight="bold">{cota(s.fim-s.ini)}</text>
    </g>)}
    {trechos.map((t,i)=><Cota key={t.id} x1={X(t.ini)} x2={X(t.fim)} y={y+sentido*(i%2 ? 9 : 3)} texto={cota(t.fim-t.ini)}/>)}
  </g>;
}

function Detalhe({d}) {
  const recorte=useId();
  const {no,nome,y,altura,sobreposicao}=d.detalhe, r=d.r;
  const w=78,x=198,e=Math.min(1.5,altura/(6.4*r)),cx=x+w/2,cy=y+altura-r*e-13;
  const px=v=>cx+(v-no.x)*e,py=v=>cy-(v-no.y)*e;
  const barras=d.barras.filter(b=>b.a.id===no.id || b.z.id===no.id);
  // A largura é cotada na barra horizontal que sai para a direita.
  const direita=barras.find(b=>Math.abs(b.v)<1e-6 && Math.max(b.a.x,b.z.x)>no.x+1e-6);
  const xl=x+w-9,m=sobreposicao;
  return <g>
    <text x={x} y={y-.5} fontWeight="bold">Ligação {nome} ampliada</text>
    <clipPath id={recorte}><rect x={x} y={y+1.5} width={w} height={altura-1.5}/></clipPath>
    <g clipPath={`url(#${recorte})`}>
      <g transform={`translate(${px(0)} ${py(0)}) scale(${e})`}>
        {barras.map(b=><path key={b.id} transform={giroBarra(b)} d={contornoBarra(b,r)} {...madeira} strokeWidth={.35/e}/>)}
      </g>
      <path d={`M${cx-1.5} ${cy}h3 M${cx} ${cy-1.5}v3`} stroke={azul} strokeWidth=".3"/>
    </g>
    {direita && <g stroke={laranja} strokeWidth=".3" fill="none">
      <path d={`M${xl} ${py(no.y+r)}V${py(no.y-r)} M${xl-.8} ${py(no.y+r)+.8}l1.6 -1.6 M${xl-.8} ${py(no.y-r)+.8}l1.6 -1.6`}/>
      <text x={xl+1.5} y={cy+1.1} stroke="none" fill={laranja} fontWeight="bold">{cota(2*r)}</text>
    </g>}
    {m && <>
      <path d={`M${px(m.ini)} ${py(no.y-r)}v5 M${px(m.fim)} ${py(no.y-r)}v5`} stroke={laranja} strokeWidth=".25"/>
      <Cota x1={px(m.ini)} x2={px(m.fim)} y={py(no.y-r)+4} texto={cota(m.fim-m.ini)} cor={laranja} abaixo/>
      <text x={px(m.fim)+3} y={py(no.y-r)+5} fontSize="3" fill={laranja}>sobreposição</text>
    </>}
  </g>;
}

// Vista reduzida com o contorno dos palitos. Todas as cotas são reais, em mm.
export default function FolhaPalitos({projeto,inicio=0}) {
  const d=layoutPalitos(projeto);
  const {X,Y,k,r,borda,avanco,base,superior,inferior,detalhe}=d;
  const linhas=d.listas[inicio] ?? [], topoLista=inicio ? 14 : d.inicioLista;
  const {esquerda:xmin,direita:xmax,baixo:ymin,cima:ymax}=borda, yb=Y(ymin);
  const yTotal=base+(inferior.trechos.length ? 31 : 12), yt=Y(ymax);
  const primeiro=superior.trechos[0];
  const palito=projeto.palito;
  const passos=[
    `Trace a borda inferior com ${cota(xmax-xmin)} mm e a borda superior ${cota(ymax-ymin)} mm acima.`,
    `Desenhe os palitos com ${cota(2*r)} mm de largura e marque onde cada um começa e termina.`,
    'As faixas laranja são as sobreposições entre palitos seguidos.',
    'Nos demais, centre as pontas nos pontos P e confira os ângulos entre as bordas.',
    'Confira o comprimento de cada palito, de ponta a ponta.',
  ];

  return <svg viewBox="0 0 280 180" width="280mm" height="180mm" fontFamily="Arial" fontSize="3.3" fill={azul}>
    <path stroke={azul} strokeWidth=".45" d="M0 0.3H280"/>
    <text x="1" y="5.5" fontWeight="bold">Cotas pelo contorno dos palitos · mm{inicio>0 && ' · continuação'}</text>
    <text x="279" y="5.5" textAnchor="end">Palito de {cota(palito.comprimento)} × {cota(2*r)} mm · Largura entre laterais {cota(espacamento(projeto).W)} mm</text>
    {inicio===0 && <>
      <Corrente dados={superior} X={X} y={yt-6.5-avanco*k} borda={yt} sentido={-1}/>
      <Corrente dados={inferior} X={X} y={base+7.5} borda={yb} sentido={1}/>
      {primeiro && primeiro.ini-xmin>.05 && <>
        <path d={`M${X(xmin)} ${yt-11}V${base}`} stroke={linha} strokeWidth=".2" strokeDasharray="1 1"/>
        <Cota x1={X(xmin)} x2={X(primeiro.ini)} y={yt-9.5-avanco*k} texto={cota(primeiro.ini-xmin)}/>
      </>}
      <g transform={`translate(${X(0)} ${Y(0)}) scale(${k})`}>
        {d.barras.map(b=><path key={b.id} transform={giroBarra(b)} d={contornoBarra(b,r)} {...madeira} strokeWidth={.28/k}/>)}
      </g>
      <g stroke={laranja} strokeWidth=".3" fill="none">{d.angulos.map((a,i)=><path key={i} d={a.arco}/>)}</g>
      <g textAnchor="middle">
        {d.nos.map(n=><g key={n.id}>
          <circle cx={n.x} cy={n.y} r=".45"/>
          <rect x={n.x-n.nome.length*1.05-.3} y={n.ty-1.8} width={n.nome.length*2.1+.6} height="3.6" fill="white"/>
          <text x={n.x} y={n.ty+1.2} fontWeight="bold" fill={marrom}>{n.nome}</text>
        </g>)}
        {d.cotas.map(c=><text key={c.id} transform={`translate(${c.x} ${c.y}) rotate(${c.graus})`} y="1.15">{c.texto}</text>)}
        {d.angulos.map((a,i)=><g key={i}>
          <rect x={a.x-a.w/2} y={a.y-a.h/2} width={a.w} height={a.h} fill="white"/>
          <text x={a.x} y={a.y+1.05} fontSize="3" fill={laranja}>{a.texto}</text>
        </g>)}
        <path d={`M${X(xmin)} ${base+6}V${yTotal+1.5} M${X(xmax)} ${base+6}V${yTotal+1.5} M${X(xmin)} ${yTotal}H${X(xmax)} M${X(xmin)-1.5} ${yt}H${X(xmin)-14} M${X(xmin)-1.5} ${yb}H${X(xmin)-14} M${X(xmin)-12} ${yt}V${yb}`}
          stroke={linha} strokeWidth=".23" fill="none"/>
        <text x={(X(xmin)+X(xmax))/2} y={yTotal-1.5} fontSize="4" fontWeight="bold">Comprimento de borda a borda · {cota(xmax-xmin)} mm</text>
        <text transform={`translate(${X(xmin)-14} ${(yt+yb)/2}) rotate(-90)`} fontWeight="bold">{cota(ymax-ymin)} mm</text>
      </g>
      {detalhe && <>
        <Detalhe d={d}/>
        <text x="1" y={detalhe.y-.5} fontWeight="bold">Como desenhar</text>
        {passos.map((p,i)=><text key={i} x="1" y={detalhe.y+6+i*5.4}>{i+1}. {p}</text>)}
      </>}
    </>}
    {linhas.map((l,i)=><text key={i} x="1" y={topoLista+i*LINHA_LISTA} fontSize="3"
      fontWeight={l.titulo?'bold':'normal'} style={{whiteSpace:'pre'}}>{l.titulo ?? l.texto}</text>)}
    <path d="M0 164H280" stroke={azul} strokeWidth=".35"/>
    <text x="1" y="169.5" fontWeight="bold">O número em cada barra é o comprimento de ponta a ponta. As faixas laranja mostram a sobreposição entre palitos seguidos.</text>
    <text x="1" y="174">Todos têm {cota(2*r)} mm de largura. Os ângulos valem para as bordas e para os eixos.{avanco>.05 && ` Algumas pontas passam até ${cota(avanco)} mm das bordas.`}</text>
    <text x="1" y="178.5">Desenho reduzido. Use as medidas indicadas, sem medir o papel.{d.emendas && ' O asterisco indica barra emendada, com as peças na lista de cortes.'}</text>
  </svg>;
}
