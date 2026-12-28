import {useLayoutEffect, useRef, useMemo} from 'react';
import { GRUPOS, comprimento, ajusteBarra } from './model.js';
import { ordemMontagem, intervalos } from './ordem.js';
import { vistasDaPonte } from './projecao3d.js';
import { pontosCotados } from './angulos.js';

const mm=v=>String(+v.toFixed(2)).replace('.',',');
export function opcoesNos(projeto) {
  const {x0,y0,pontos}=pontosCotados(projeto.nos);
  const graus=new Map();
  for(const b of projeto.barras) for(const id of [b.a,b.b]) graus.set(id,(graus.get(id)||0)+1);
  return pontos.map((n,i)=>({no:n,grau:graus.get(n.id)||0,
    texto:`P${i+1} · X ${mm(n.x-x0)} · Y ${mm(n.y-y0)} mm`}))
    .filter(item=>item.grau).sort((a,b)=>b.grau-a.grau);
}

export default function Guia3D({projeto,alvo,ordem,numerar=true,relatorio=false}) {
  const ref=useRef(null);
  const item=useMemo(()=>alvo || opcoesNos(projeto)[0],[alvo,projeto]);
  const no=item?.no;
  useLayoutEffect(()=>{
    if(!no)return;
    const pintar=()=>vistasDaPonte(projeto,no,ref.current.querySelectorAll('canvas'));
    // Renderize o relatório só ao imprimir, para não atrasar a edição das barras.
    if(!relatorio) pintar();
    else {
      window.addEventListener('beforeprint',pintar);
      return ()=>window.removeEventListener('beforeprint',pintar);
    }
  },[projeto,no,relatorio]);
  if(!no)return null;
  const seq=ordem || ordemMontagem(projeto);
  const pontos=new Map(projeto.nos.map(n=>[n.id,n]));
  const linhas=projeto.barras.filter(b=>b.a===no.id || b.b===no.id).map(b=>{
    const ids=seq.numeros.get(b.id).map(f=>b.a===no.id?f[0]:f.at(-1)).sort((a,b)=>a-b);
    const outro=pontos.get(no.id===b.a?b.b:b.a);
    const ponta=ajusteBarra(comprimento(no,outro),projeto.palito).ponta;
    return {b,ids,niveis:ids.map(n=>seq.niveis.get(n)),ponta,outro};
  }).sort((a,b)=>a.niveis[0]-b.niveis[0]);
  const banzos=linhas.filter(l=>l.b.grupo.startsWith('banzo') && Math.abs(l.outro.y-no.y)<1e-6);
  const esq=banzos.find(l=>l.outro.x<no.x),dir=banzos.find(l=>l.outro.x>no.x);
  return <div ref={ref} className={'guia3d'+(relatorio?' guia-relatorio':'')}>
    {relatorio && <h2>Montagem 3D · {projeto.nome}</h2>}
    <canvas width="2100" height="520" aria-label="Vista geral da ponte em perspectiva"/>
    <div className="titulo-no"><b>Ligação em {item.texto}</b> · Detalhes de uma lateral, sem travessas · Imagens sem escala</div>
    <div className="detalhes3d">
      <div><canvas width="960" height="740" aria-label="Ligação montada"/><b>1 · Ligação montada</b></div>
      <div><canvas width="960" height="740" aria-label="Ligação em vista explodida"/><b>2 · Níveis separados para visualização</b></div>
      <div className="niveis3d"><b>Da face externa para a interna</b>
        {linhas.map(({b,ids,niveis,ponta})=><div key={b.id}>
          <i style={{borderColor:GRUPOS[b.grupo].cor}}/>
          <strong>N{intervalos(niveis)} · {GRUPOS[b.grupo].nome}</strong>
          <div>{numerar && 'Nº '+intervalos(ids)+' · '}Avanço de {mm(ponta)} mm</div>
        </div>)}
        {esq && dir && <div><b>Sobreposição horizontal dos banzos</b><br/>{mm(esq.ponta+dir.ponta)} mm em projeção</div>}
        <small>Avanço medido do centro do nó à ponta. N1 é o nível mais externo da lateral.</small>
      </div>
    </div>
  </div>;
}
