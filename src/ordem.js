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
  const x=b=>Math.min(nos.get(b.a).x,nos.get(b.b).x);
  const barras=[...p.barras].sort((a,b)=>k[a.id]-k[b.id] || x(a)-x(b));
  for(const b of barras) {
    const {fileiras}=planoBarra(comprimento(nos.get(b.a),nos.get(b.b)),p.palito,b.camadas);
    const ids=fileiras.map(f=>f.map(()=>0));
    const pecas=fileiras.flatMap((f,i)=>f.map((pc,j)=>({pc,i,j})));
    pecas.sort((a,b)=>a.pc.plano-b.pc.plano || a.pc.inicio-b.pc.inicio);
    for(const {pc,i,j} of pecas) ids[i][j]=registrar(pc);
    numeros.set(b.id,ids);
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
  return {numeros,etapas:etapas.join(' · '),porMedida};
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
