import { apoios, comprimento, planoBarra } from './model.js';

const arredondar = v => String(+v.toFixed(1)).replace('.',',');
export const cota = arredondar;
export const grau = v => arredondar(v)+'°';

export function pontosCotados(nos) {
  const ap=apoios(nos);
  const x0=nos.find(n=>n.id===ap?.fixo)?.x ?? Math.min(...nos.map(n=>n.x));
  const y0=ap?.yBase ?? Math.min(...nos.map(n=>n.y));
  const pontos=[...nos].sort((a,b)=>a.x-b.x || a.y-b.y);
  return {x0,y0,pontos};
}

// Ângulos entre barras vizinhas em cada nó. O vão externo, de 180° ou mais,
// não ajuda a desenhar e fica de fora.
export function angulosEntreBarras({nos,barras}) {
  const mapa=new Map(nos.map(n=>[n.id,n]));
  return nos.flatMap(no=>{
    const saidas=barras.filter(b=>b.a===no.id || b.b===no.id).map(b=>{
      const outro=mapa.get(b.a===no.id ? b.b : b.a);
      return {outro,rad:Math.atan2(outro.y-no.y,outro.x-no.x)};
    }).sort((a,b)=>a.rad-b.rad);
    return saidas.map((s,i)=>{
      const prox=saidas[(i+1)%saidas.length];
      const abertura=(prox.rad-s.rad+2*Math.PI)%(2*Math.PI);
      return {no,de:s.outro,ate:prox.outro,ini:s.rad,abertura,graus:abertura*180/Math.PI};
    }).filter(a=>a.graus>0.05 && a.graus<179.95);
  });
}

// Caixas de texto e barras como polígonos convexos, no papel em mm.
const caixa=(x,y,w,h,rad=0)=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j])=>{
  const u=i*w/2,v=j*h/2,c=Math.cos(rad),s=Math.sin(rad);
  return {x:x+u*c-v*s,y:y+u*s+v*c};
});
function tocam(A,B) {
  for(const p of [A,B]) for(let i=0;i<p.length;i++) {
    const a=p[i],b=p[(i+1)%p.length],nx=a.y-b.y,ny=b.x-a.x;
    const lim=q=>{const v=q.map(o=>o.x*nx+o.y*ny);return [Math.min(...v),Math.max(...v)];};
    const [a0,a1]=lim(A),[b0,b1]=lim(B);
    if(a1<=b0 || b1<=a0) return false;
  }
  return true;
}

const LARGURA=240, ALTURA=108, TOPO=18, ARCO=4.2, FIM=161, LINHA=4.4, CARACTERES=158;

function quebrar(titulo,grupos) {
  const linhas=[];
  for(const [valor,nomes] of grupos) {
    let atual=valor+': ';
    nomes.forEach((nome,i)=>{
      const parte=nome+(i<nomes.length-1 ? ', ' : '');
      if(atual.length+parte.length>CARACTERES) {linhas.push(atual);atual='      ';}
      atual+=parte;
    });
    linhas.push(atual);
  }
  return linhas.length ? [{titulo},...linhas.map(texto=>({texto}))] : [];
}
function agrupar(itens) {
  const grupos=new Map();
  for(const {texto,nome} of itens) grupos.set(texto,[...(grupos.get(texto) || []),nome]);
  return grupos;
}

// Posiciona as medidas sem sobrepor barras ou outros textos. O que não cabe
// no desenho vai para uma lista, para nenhuma medida se perder.
export function layoutCotado(projeto) {
  const {pontos,x0,y0}=pontosCotados(projeto.nos);
  const mapa=new Map(pontos.map(n=>[n.id,n]));
  const minX=pontos[0].x,maxX=pontos.at(-1).x;
  const minY=Math.min(...pontos.map(n=>n.y)),maxY=Math.max(...pontos.map(n=>n.y));
  const k=Math.min(LARGURA/Math.max(1,maxX-minX),ALTURA/Math.max(1,maxY-minY));
  const X=v=>146+(v-(minX+maxX)/2)*k, Y=v=>TOPO+(maxY-v)*k;
  const nome=new Map(pontos.map((n,i)=>[n.id,'P'+(i+1)]));

  const nos=pontos.map(n=>({id:n.id,nome:nome.get(n.id),x:X(n.x),y:Y(n.y),ty:Y(n.y)+(n.y<=y0+1e-6 ? 4.6 : -4.4)}));
  const ocupadas=nos.flatMap(n=>[caixa(n.x,n.y,2.6,2.6),caixa(n.x,n.ty,nome.get(n.id).length*2.1+.6,3.6)]);
  const barras=projeto.barras.map(b=>{
    const a=mapa.get(b.a),f=mapa.get(b.b);
    return {id:b.id,a,f,L:comprimento(a,f),x1:X(a.x),y1:Y(a.y),x2:X(f.x),y2:Y(f.y)};
  });
  const eixos=new Map(barras.map(b=>[b.id,
    caixa((b.x1+b.x2)/2,(b.y1+b.y2)/2,b.L*k,.5,Math.atan2(b.y2-b.y1,b.x2-b.x1))]));

  const fora=[], cotas=[];
  for(const b of barras) {
    const texto=cota(b.L),w=texto.length*1.8+1.2;
    let rad=Math.atan2(b.y2-b.y1,b.x2-b.x1);
    if(rad>Math.PI/2+1e-9) rad-=Math.PI;
    if(rad<=-Math.PI/2+1e-9) rad+=Math.PI;
    const x=(b.x1+b.x2)/2,y=(b.y1+b.y2)/2,area=caixa(x,y,w,3.6,rad);
    const livre=b.L*k>w+5 && !ocupadas.some(o=>tocam(area,o)) &&
      ![...eixos].some(([id,e])=>id!==b.id && tocam(area,e));
    if(livre) {ocupadas.push(area);cotas.push({id:b.id,texto,x,y,w,graus:rad*180/Math.PI});}
    else fora.push({texto:texto+' mm',nome:[b.a,b.f].map(n=>nome.get(n.id)).join('–')});
  }

  const angulos=[], angulosFora=[];
  for(const a of angulosEntreBarras(projeto)) {
    const texto=grau(a.graus),hw=(texto.length*1.65+.4)/2,hh=1.35;
    const meio=a.ini+a.abertura/2,ux=Math.cos(meio),uy=-Math.sin(meio);
    const apoio=(nx,ny)=>hw*Math.abs(nx)+hh*Math.abs(ny);
    const lado=Math.max(...[a.ini,a.ini+a.abertura].map(t=>apoio(Math.sin(t),Math.cos(t))));
    const raio=Math.max(ARCO+.5+apoio(ux,uy),(lado+.6)/Math.sin(a.abertura/2));
    const cx=X(a.no.x),cy=Y(a.no.y),x=cx+raio*ux,y=cy+raio*uy;
    const area=caixa(x,y,2*hw,2*hh);
    const curto=Math.min(comprimento(a.no,a.de),comprimento(a.no,a.ate))*k;
    // Além das barras do ângulo, o texto pertence ao vértice mais próximo.
    const perto=nos.every(n=>n.id===a.no.id || Math.hypot(n.x-x,n.y-y)>raio);
    if(curto>ARCO+2 && perto && !ocupadas.some(o=>tocam(area,o)) && ![...eixos.values()].some(e=>tocam(area,e))) {
      ocupadas.push(area);
      const p=t=>`${cx+ARCO*Math.cos(t)} ${cy-ARCO*Math.sin(t)}`;
      angulos.push({texto,x,y,w:2*hw,h:2*hh,arco:`M${p(a.ini)}A${ARCO} ${ARCO} 0 0 0 ${p(a.ini+a.abertura)}`});
    } else angulosFora.push({texto,nome:[a.de,a.no,a.ate].map(n=>nome.get(n.id)).join('–')});
  }

  const linhas=[...quebrar('Comprimentos que não couberam no desenho',agrupar(fora)),
    ...quebrar('Ângulos que não couberam no desenho · o vértice é o nó do meio',agrupar(angulosFora))];
  const base=Y(minY), inicioLista=base+34;
  const cabem=Math.max(0,Math.floor((FIM-inicioLista)/LINHA)+1), porFolha=Math.floor((FIM-14)/LINHA);
  const listas=[linhas.slice(0,cabem)];
  for(let i=cabem;i<linhas.length;i+=porFolha) listas.push(linhas.slice(i,i+porFolha));

  const pontas=projeto.barras.map(b=>planoBarra(comprimento(mapa.get(b.a),mapa.get(b.b)),projeto.palito,b.camadas).ponta);
  return {k,X,Y,pontos,minX,maxX,minY,maxY,x0,base,nos,barras,cotas,angulos,listas,inicioLista,
    totalAngulos:angulos.length+angulosFora.length,ponta:[Math.min(...pontas),Math.max(...pontas)].map(cota)};
}

export const LINHA_LISTA=LINHA;
export const folhasCotadas=projeto=>layoutCotado(projeto).listas.length;
