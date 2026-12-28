import { planoBarra, comprimento } from './model.js';

// Contorno da barra em coordenadas locais, com as pontas redondas ou retas.
export function contornoBarra(b,r) {
  const a=-b.ponta,z=b.L+b.ponta;
  const i=b.esquerda?a+r:a,j=b.direita?z-r:z;
  const arco=`A${r} ${r} 0 0 1`;
  return `M${i} ${-r}H${j} ${b.direita?arco+' '+j+' '+r:'V'+r}H${i} ${b.esquerda?arco+' '+i+' '+(-r):''}Z`;
}
export const giroBarra = b => `translate(${b.a.x} ${-b.a.y}) rotate(${Math.atan2(-b.v,b.u)*180/Math.PI})`;

// Origem no canto inferior esquerdo do retângulo que envolve a lateral.
// Os limites incluem o avanço real, as pontas redondas e os cantos retos.
export function medirBordas(projeto) {
  const nos=new Map(projeto.nos.map(n=>[n.id,n]));
  const r=projeto.palito.largura/2;
  let xmin=Infinity,xmax=-Infinity,ymin=Infinity,ymax=-Infinity;
  const barras=projeto.barras.map(b=>{
    const a=nos.get(b.a),z=nos.get(b.b),L=comprimento(a,z);
    const u=(z.x-a.x)/L,v=(z.y-a.y)/L;
    const {ponta,fileiras,total}=planoBarra(L,projeto.palito,b.camadas);
    const local=(d,t)=>({x:a.x+u*d-v*t,y:a.y+v*d+u*t});
    function incluir(p,raio=0){
      xmin=Math.min(xmin,p.x-raio);xmax=Math.max(xmax,p.x+raio);
      ymin=Math.min(ymin,p.y-raio);ymax=Math.max(ymax,p.y+raio);
    }
    for(const f of fileiras){
      for(const [d,s,redonda] of [[-ponta,1,f[0].rA],[L+ponta,-1,f.at(-1).rE]]){
        if(redonda) incluir(local(d+s*r,0),r);
        else {incluir(local(d,r));incluir(local(d,-r));}
      }
    }
    // A reta comum a todas as camadas termina antes das pontas arredondadas.
    const ini=-ponta+(fileiras.some(f=>f[0].rA)?r:0);
    const fim=L+ponta-(fileiras.some(f=>f.at(-1).rE)?r:0);
    // Borda superior no topo, inferior na base e esquerda nos montantes.
    const s=Math.abs(u)<1e-7 ? Math.sign(v) : Math.sign(u)*(b.grupo==='banzo_inf'?-1:1);
    const lado=r*s;
    const A=local(ini,lado),B=local(fim,lado);
    const troca=Math.abs(u)<1e-7 ? v<0 : u<0;
    return {id:b.id,a,z,L,u,v,local,ponta,total,emenda:fileiras[0].length>1,ini,fim,lado,
      esquerda:fileiras.some(f=>f[0].rA),direita:fileiras.some(f=>f.at(-1).rE),
      A:troca?B:A,B:troca?A:B};
  });
  barras.sort((a,b)=>a.A.x-b.A.x || a.A.y-b.A.y);
  const base=barras.filter(b=>Math.abs(b.v)<1e-8 && b.lado*b.u<0);
  const origemX=base.length ? Math.min(...base.map(b=>Math.min(b.a.x,b.z.x)-b.ponta)) : xmin;
  const fimBase=base.length ? Math.max(...base.map(b=>Math.max(b.a.x,b.z.x)+b.ponta)) : xmax;
  const origemY=base.length ? Math.min(...base.map(b=>b.a.y-r)) : ymin;
  return {barras,xmin,xmax,ymin,ymax,r,origemX,origemY,fimBase,temBase:base.length>0};
}
