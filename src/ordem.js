import { espacamento, planoDeCorte, posicoesPista, comprimento, planoBarra } from './model.js';

export function intervalos(ids) {
  const blocos=[];
  for (const n of ids) {
    const ultimo=blocos.at(-1);
    if (ultimo && ultimo[1]+1===n) ultimo[1]=n;
    else blocos.push([n,n]);
  }
  return blocos.map(([a,b])=>a===b?String(a):a+'–'+b).join(', ');
}

// As faces triangulares são identificadas pelas três ligações entre seus nós.
// Uma barra compartilhada pertence à primeira etapa que a utiliza.
function sequencia(barras,nos,k) {
  const adj=new Map([...nos.keys()].map(id=>[id,new Map()]));
  for(const b of barras) {
    adj.get(b.a).set(b.b,b);
    adj.get(b.b).set(b.a,b);
  }
  const faces=[];
  for(const [id,ligacoes] of adj) {
    const a=nos.get(id);
    for(const [j,ab] of ligacoes) for(const [l,ac] of ligacoes) {
      if(!(id<j && j<l)) continue;
      const bc=adj.get(j).get(l);
      if(!bc) continue;
      const b=nos.get(j),c=nos.get(l);
      if(Math.abs((b.x-a.x)*(c.y-a.y)-(c.x-a.x)*(b.y-a.y))<1e-6) continue;
      faces.push({x:(a.x+b.x+c.x)/3, lados:[ab,ac,bc]});
    }
  }
  faces.sort((a,b)=>a.x-b.x);
  const x=b=>(nos.get(b.a).x+nos.get(b.b).x)/2;
  const feitas=new Set(), grupos=[];
  function incluir(lados) {
    const novas=lados.filter(b=>!feitas.has(b));
    if(!novas.length) return;
    novas.sort((a,b)=>k[a.id]-k[b.id] || x(a)-x(b));
    grupos.push(novas);
    novas.forEach(b=>feitas.add(b));
  }
  for(const face of faces) incluir(face.lados);
  // Desenhos livres também podem ter barras fora das faces fechadas.
  for(const b of [...barras].sort((a,b)=>x(a)-x(b))) incluir([b]);
  return grupos;
}

// A segunda lateral usa o mesmo gabarito e a mesma sequência, espelhada.
export function ordemMontagem(p) {
  const {k,travessa}=espacamento(p);
  const nos=new Map(p.nos.map(n=>[n.id,n]));
  const numeros=new Map(), porMedida=new Map(), etapas=[];
  let proximo=1;
  function registrar(pc) {
    const chave=pc.len.toFixed(4)+'/'+(Number(!pc.rA)+Number(!pc.rE));
    if(!porMedida.has(chave)) porMedida.set(chave,[]);
    porMedida.get(chave).push(proximo);
    return proximo++;
  }
  const niveis=new Map(),triangulos=[];
  const minimo=Math.min(0,...Object.values(k));
  for(const grupo of sequencia(p.barras,nos,k)) {
    const primeiro=proximo;
    for(const b of grupo) {
      const {fileiras}=planoBarra(comprimento(nos.get(b.a),nos.get(b.b)),p.palito,b.camadas);
      const ids=fileiras.map(f=>f.map(()=>0));
      const pecas=fileiras.flatMap((f,i)=>f.map((pc,j)=>({pc,i,j})));
      const sentido=nos.get(b.a).x<nos.get(b.b).x ? 1 : -1;
      pecas.sort((a,b)=>a.pc.plano-b.pc.plano || sentido*(a.pc.inicio-b.pc.inicio));
      for(const {pc,i,j} of pecas) {
        const numero=registrar(pc);
        ids[i][j]=numero;
        niveis.set(numero,k[b.id]+pc.plano-minimo+1);
      }
      numeros.set(b.id,ids);
    }
    triangulos.push([primeiro,proximo-1]);
  }
  if(proximo>1) etapas.push('Laterais 1–'+(proximo-1)+' (2×)');
  function serie(nome,qtd,camadas) {
    if(!qtd) return;
    const inicio=proximo;
    const pcs=planoDeCorte(travessa,p.palito,camadas).fileiras.flat().sort((a,b)=>a.plano-b.plano || a.inicio-b.inicio);
    for(let i=0;i<qtd;i++) pcs.forEach(registrar);
    etapas.push(nome+' '+inicio+(inicio===proximo-1?'':'–'+(proximo-1)));
  }
  const base=p.nos.filter(n=>n.base).length;
  serie('Travessas',base,p.camadas.transversina);
  if(p.opcoes.travamentoSuperior) serie('Topo',p.nos.length-base,p.camadas.transversina);
  if(p.opcoes.tabuleiro) serie('Pista',posicoesPista(p).length,1);
  return {numeros,niveis,triangulos,etapas:etapas.join(' · '),porMedida};
}

// Limita o texto de cada célula para preservar a escala e a altura das folhas.
export function numerarCortes(cortes,ordem) {
  return cortes.flatMap(c=>{
    const ids=ordem.porMedida.get(c.len.toFixed(4)+'/'+c.retas) || [];
    const grupos=[''];
    for (const faixa of intervalos(ids).split(', ')) {
      const linha=grupos.at(-1);
      if(linha.length+faixa.length>92) grupos.push(faixa);
      else grupos[grupos.length-1]=linha ? linha+', '+faixa : faixa;
    }
    return grupos.map((numeros,i)=>({...c,numeros,continuacao:i>0}));
  });
}
