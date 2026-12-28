import {FolhaBordas, GuiasBorda, porPagina} from './FolhaBordas.jsx';
import {medirBordas} from './bordas.js';
import { FolhaCotada } from './Cotas.jsx';
import FolhaPalitos from './FolhaPalitos.jsx';
import { folhasCotadas, folhasPalitos } from './angulos.js';
import Guia3D, {opcoesNos} from './Guia3D.jsx';
import { espacamento } from './model.js';
import { useEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { comprimento, planoBarra, alertasNos } from './model.js';

import { ordemMontagem, numerarCortes, intervalos } from './ordem.js';
import { aba, paginar, distribuirGuias } from './paginacao.js';
import { LINHA, MIN, MAX, medidaValida, folhaCalibrada, lerMedida, guardarMedida } from './escala.js';

// Folhas de cotas para o desenho à mão, na ordem de impressão.
const REFERENCIAS = {
  palitos:{nome:'Tamanho dos palitos',titulo:'Cotas dos palitos',Folha:FolhaPalitos,folhas:folhasPalitos},
  nos:{nome:'Nó a nó',titulo:'Cotas de nó a nó',Folha:FolhaCotada,folhas:folhasCotadas},
  bordas:{nome:'Coordenadas das bordas',titulo:'Coordenadas das bordas',Folha:FolhaBordas,
    folhas:p=>Math.ceil(p.barras.length/porPagina),passo:porPagina},
};

const medida = mm => mm.toFixed(1).replace('.',',');

function mapa(projeto,papel) {
  const {nos,barras,palito} = projeto;
  const pontos = Object.fromEntries(nos.map(n=>[n.id,n]));
  const xs = nos.map(n=>n.x), ys = nos.map(n=>-n.y);
  const x = Math.min(...xs), y = Math.min(...ys);
  const w = Math.max(...xs)-x, h = Math.max(...ys)-y;
  const lados = barras.map(b=>{
    const a = pontos[b.a], fim = pontos[b.b];
    const L = comprimento(a,fim);
    const {fileiras,ponta,total} = planoBarra(L,palito,b.camadas);
    const angulo = Math.atan2(a.y-fim.y,fim.x-a.x)*180/Math.PI;
    return {id:b.id,x:a.x,y:-a.y,angulo,L,fileiras,ponta,total,transform:`translate(${a.x} ${-a.y}) rotate(${angulo})`};
  });
  const r=palito.largura/2;
  const raio=Math.max(r,...lados.map(b=>b.fileiras.some(f=>!f[0].rA || !f.at(-1).rE)
    ? Math.hypot(b.ponta,r) : b.ponta));
  // Somente as pontas que chegam às bordas externas consomem a margem lateral.
  const bordaX=0.4+Math.max(r,...lados.map(b=>{
    const dx=Math.cos(b.angulo*Math.PI/180);
    const alcance=b.fileiras.some(f=>!f[0].rA || !f.at(-1).rE)
      ? Math.hypot(b.ponta,r) : r+Math.max(0,b.ponta-r)*Math.abs(dx);
    const fim=b.x+b.L*dx;
    return alcance-Math.min(Math.min(b.x,fim)-x,x+w-Math.max(b.x,fim));
  }));
  const margem=raio+4;
  return {...paginar(nos,raio,bordaX,papel.largura,papel.util),lados,nos,avisos:alertasNos(projeto),r,x,y,w,h,margem,
    vista:[x-margem,y-margem,w+2*margem,h+2*margem].join(' ')};
}

// Contorno local da peça. Nos cortes, o arco é substituído por uma reta.
function contorno(pc,r) {
  const a = pc.inicio-r, b = pc.fim-r;
  const esq = pc.rA ? a+r : a, dir = pc.rE ? b-r : b;
  const arco = `A${r} ${r} 0 0 1`;
  return `M${esq} ${-r} H${dir} ${pc.rE ? arco+' '+dir+' '+r : 'V'+r}
    H${esq} ${pc.rA ? arco+' '+esq+' '+(-r) : ''} Z`;
}

function Lateral({dados,eixos,projecao,camada}) {
  const {lados,nos,r} = dados;
  return <g fill="none" stroke="#151515">
    {projecao && lados.map(b=>{
      const partes = camada ? b.fileiras[camada-1] || [] : b.fileiras.flat();
      if (!partes.length) return null;
      // Traçar o contorno comum apenas uma vez. Repetir o traço com
      // fases diferentes em cada camada preencheria as lacunas do tracejado.
      const total = b.total;
      const esquerda = partes.some(pc=>pc.rA), direita = partes.some(pc=>pc.rE);
      const cortes = new Set();
      for (const pc of partes) {
        if (!pc.rA && (pc.inicio>0 || esquerda)) cortes.add(pc.inicio-r);
        if (!pc.rE && (pc.fim<total-1e-6 || direita)) cortes.add(pc.fim-r);
      }
      return <g key={b.id} transform={`${b.transform} translate(${r-b.ponta} 0)`} strokeWidth=".32" strokeDasharray="2 1">
        <path d={contorno({inicio:0,fim:total,rA:esquerda,rE:direita},r)} />
        {[...cortes].map(x=><line key={x} x1={x} x2={x} y1={-r} y2={r} />)}
      </g>;
    })}
    {eixos && <>
      {lados.map(b=><line key={b.id} transform={b.transform} x2={b.L} strokeWidth=".24" />)}
      {nos.map(n=><circle key={n.id} cx={n.x} cy={-n.y} r={dados.avisos.has(n.id)?1.7:1.1} fill={dados.avisos.has(n.id)?"#ffdc30":"white"} strokeWidth=".3" />)}
    </>}
  </g>;
}

function Numeros({dados,ordem,camada}) {
  return <g fill="#172f54" fontFamily="Arial" fontWeight="bold" textAnchor="middle">
    {dados.lados.map(b=>{
      const ids=ordem.numeros.get(b.id);
      const inverter=b.angulo>90 || b.angulo< -90;
      return <g key={b.id} transform={b.transform}>
        {b.fileiras[0].map((_,j)=>{
          const lista=ids.filter((f,i)=>!camada || i===camada-1).map(f=>f[j]).sort((a,b)=>a-b);
          if(!lista.length) return null;
          const texto=intervalos(lista);
          const nivel='N'+intervalos(lista.map(n=>ordem.niveis.get(n)));
          const pc=b.fileiras[camada ? camada-1 : 0][j];
          let meio=(pc.inicio+pc.fim)/2-b.ponta;
          const largura=Math.min(pc.len*.78,3+texto.length*2.35+nivel.length*1.65);
          // Desloca o número ao longo da barra quando cair na linha de corte.
          const rad=b.angulo*Math.PI/180, dx=Math.cos(rad), dy=Math.sin(rad);
          const livre=t=>dados.cortesX.every(x=>Math.abs(b.x+dx*t-x)>Math.abs(dx)*largura/2+3)
            && dados.cortesY.every(y=>Math.abs(b.y+dy*t-y)>Math.abs(dy)*largura/2+3);
          if(!livre(meio)) {
            const ajuste=pc.len*.2;
            if(livre(meio-ajuste)) meio-=ajuste;
            else if(livre(meio+ajuste)) meio+=ajuste;
          }
          return <g key={j} transform={`translate(${meio} 0) rotate(${inverter?180:0})`}>
            <rect x={-largura/2} y="-2.5" width={largura} height="5" rx="1" fill="white"/>
            <text y="1.24" fontSize="3.6" textLength={largura-1.4} lengthAdjust="spacingAndGlyphs">{texto}<tspan fill="#714011" fontSize="2.8"> {nivel}</tspan></text>
          </g>;
        })}
      </g>;
    })}
  </g>;
}

function Regua() {
  return <svg width="68mm" height="7mm" viewBox="0 0 68 7">
    <path d="M1 1v5 M1 3.5H51 M51 1v5" stroke="black" strokeWidth=".25" />
    <text x="54" y="4.7" fontSize="3.4">50 mm</text>
  </svg>;
}

function Marcas({fx,fy}) {
  const cruz=(x,y)=><path key={x+'-'+y} transform={`translate(${x} ${y})`} d="M-2.6 0H2.6 M0 -2.6V2.6" stroke="#111" strokeWidth=".26"/>;
  return <>
    {fx.marcas.flatMap(x=>[aba,fy.tamanho-aba].map(y=>cruz(x-fx.de,y)))}
    {fy.marcas.flatMap(y=>[aba,fx.tamanho-aba].filter(x=>!fx.marcas.some(v=>Math.abs(v-fx.de-x)<1e-6)).map(x=>cruz(x,y-fy.de)))}
    <g stroke="#777" strokeWidth=".16" strokeDasharray="5 1 0.6 1">
      {fx.marcas.map(x=><line key={'x'+x} x1={x-fx.de} x2={x-fx.de} y1={aba} y2={fy.tamanho-aba}/>)}
      {fy.marcas.map(y=><line key={'y'+y} y1={y-fy.de} y2={y-fy.de} x1={aba} x2={fx.tamanho-aba}/>)}
    </g>
  </>;
}

function Divisoes({dados}) {
  const {x,y,w,h,margem,cortesX,cortesY}=dados;
  return <g stroke="#ac4800" strokeWidth=".65" strokeDasharray="4 2">
    {cortesX.map(v=><line key={'x'+v} x1={v} x2={v} y1={y-margem} y2={y+h+margem}/>)}
    {cortesY.map(v=><line key={'y'+v} y1={v} y2={v} x1={x-margem} x2={x+w+margem}/>)}
  </g>;
}

function GuiaCortes({itens,palito,ordem}) {
  const L = palito.comprimento, b = palito.largura;
  const escala = Math.min(1,145/L,10/b);
  return <>
    {ordem && <div style={{fontSize:'9pt'}}>{ordem.etapas} · Travessas, topo e pista da esquerda para a direita.</div>}
    <p>Corte a 90° nas linhas verticais. Guarde o trecho contínuo. {escala===1 ? 'Gabarito em escala 1:1.' : 'Esquema reduzido. Use as medidas da tabela.'}</p>
    <table>
      <thead><tr><th>Qtd.</th><th>Medida final</th><th>Pontas</th>{ordem && <th style={{width:"74mm"}}>Nº de montagem</th>}<th>Palito de {medida(L)} mm</th></tr></thead>
      <tbody>{itens.map(({qtd,len,retas,numeros,continuacao},i)=>{
        const x = retas===2 ? b/2 : 0;
        const marcas = retas===2 ? [x,x+len] : retas===1 ? [len] : [];
        return <tr key={i}>
          <td>{continuacao?'cont.':qtd}</td><td>{medida(len)} mm</td><td>{['Inteiro','1 reta','2 retas'][retas]}</td>
          {ordem && <td style={{fontSize:'8pt',maxWidth:'74mm',overflowWrap:'anywhere'}}>{numeros}</td>}
          <td><svg width={L*escala+4+'mm'} height="14mm" viewBox={`0 0 ${L*escala+4} 14`}>
            <g transform={`translate(2 7) scale(${escala})`} strokeWidth={0.32/escala} fill="none">
              <rect x="0" y={-b/2} width={L} height={b} rx={b/2} stroke="#777" strokeDasharray="1 1" />
              <path transform={`translate(${b/2} 0)`} d={contorno({inicio:x,fim:x+len,rA:retas!==2,rE:!retas},b/2)} stroke="#151515" />
              {marcas.map(v=><line key={v} x1={v} x2={v} y1={-6.6/escala} y2={6.6/escala} stroke="#8b2607" strokeWidth={0.55/escala} />)}
            </g>
          </svg></td>
        </tr>;
      })}</tbody>
    </table>
  </>;
}

function FolhaTeste() {
  return <div className="folha">
    <div className="cabecalho-molde"><b>Teste de escala da impressora</b><span>A4 na horizontal</span></div>
    <svg style={{margin:'25mm auto 12mm'}} width={LINHA+10+'mm'} height="16mm" viewBox={`-5 0 ${LINHA+10} 16`}>
      <g stroke="black" strokeWidth=".25">
        <path d={`M0 8H${LINHA}`}/>
        {Array.from({length:LINHA/10+1},(_,i)=><path key={i} d={`M${i*10} ${i%5?6:3}V8`}/>)}
        <path d={`M0 3V13 M${LINHA} 3V13`}/>
      </g>
    </svg>
    <div style={{fontSize:'12pt',lineHeight:1.6}}>
      <p>Meça com uma régua a distância entre os dois traços das extremidades.</p>
      <p>Digite o valor no campo <b>Linha de teste no papel</b>, em Imprimir molde. O valor correto é {LINHA} mm.</p>
      <p>Imprima os moldes na mesma impressora e com as mesmas opções usadas nesta folha.</p>
    </div>
  </div>;
}

export default function Molde({projeto,materiais,fechar}) {
  const dialogo = useRef(null);
  const [escolhidas,setEscolhidas]=useState({palitos:true,nos:true,bordas:false});
  const [cotar,setCotar]=useState(false);
  const [eixos,setEixos] = useState(true);
  const [projecao,setProjecao] = useState(true);
  const [cortes,setCortes] = useState(!!projeto.automatico);
  const opcoes=useMemo(()=>opcoesNos(projeto),[projeto]);
  const permite3D=opcoes.length>0 && espacamento(projeto).cabe;
  const [prever,setPrever]=useState(false);
  const [incluir3D,setIncluir3D]=useState(permite3D);
  const [idNo,setIdNo]=useState(String(opcoes[0]?.no.id));
  const alvo=opcoes.find(o=>String(o.no.id)===idNo);
  const [numerar,setNumerar] = useState(true);
  const ordem = useMemo(()=>ordemMontagem(projeto),[projeto]);
  const [aceita,setAceita] = useState(false);
  const [camada,setCamada] = useState(0);
  useEffect(()=>{dialogo.current.showModal();},[]);
  const [linha,setLinha] = useState(()=>String(lerMedida()));
  const linhaValida = linha!=='' && medidaValida(Number(linha));
  const papel = useMemo(()=>folhaCalibrada(linhaValida ? Number(linha) : LINHA),[linha,linhaValida]);
  const [teste,setTeste] = useState(false);
  const imprimirTeste = () => {
    window.addEventListener('afterprint',()=>setTeste(false),{once:true});
    flushSync(()=>setTeste(true));
    window.print();
  };
  const saida = teste ? folhaCalibrada() : papel;
  const dados = useMemo(()=>mapa(projeto,papel),[projeto,papel]);
  const max = Math.max(...dados.lados.map(b=>b.fileiras.length));
  const pelasBordas=cotar && escolhidas.bordas && projeto.barras.length>0;
  const desenho = <><Lateral {...{dados,eixos,projecao,camada}} />
    {pelasBordas && <GuiasBorda dados={medirBordas(projeto)}/>}
    {numerar && <Numeros dados={dados} ordem={ordem} camada={projecao ? camada : 0}/>}</>;
  const folhas = eixos || projecao ? dados.folhas : [];
  const bloqueado = folhas.length>0 && !dados.nosNos && !aceita;
  const lista = numerar ? numerarCortes(materiais.cortes,ordem) : materiais.cortes;
  const paginas = bloqueado ? [] : distribuirGuias(folhas,cortes ? lista : []);
  if(incluir3D && !bloqueado) paginas.splice(folhas.length,0,{vista3d:true,itens:[]});
  const cotadas=useMemo(()=>!cotar ? [] : Object.keys(REFERENCIAS).filter(id=>escolhidas[id]).flatMap(id=>{
    const {Folha,titulo,folhas,passo=1}=REFERENCIAS[id];
    return Array.from({length:folhas(projeto)},(_,i)=>({Folha,titulo,inicio:i*passo,itens:[]}));
  }),[cotar,escolhidas,projeto]);
  if(!bloqueado) paginas.unshift(...cotadas);
  const total = paginas.length;
  const titulo = [eixos && 'Eixos',projecao && (camada ? 'Projeção da camada '+camada : 'Projeção de todas as camadas')].filter(Boolean).join(' · ');
  return <>
    <dialog ref={dialogo} className="molde" onCancel={fechar} aria-label="Imprimir molde">
      <div className="molde-titulo"><h2>Molde de montagem</h2><button onClick={fechar}>Fechar</button></div>
      <div className="molde-opcoes">
        <label><input type="checkbox" checked={eixos} onChange={e=>setEixos(e.target.checked)} /> Eixos e nós</label>
        <label><input type="checkbox" checked={projecao} onChange={e=>setProjecao(e.target.checked)} /> Projeção tracejada</label>
        <label><input type="checkbox" checked={numerar} onChange={e=>setNumerar(e.target.checked)} /> Ordem de montagem</label>
        <label><input type="checkbox" disabled={!permite3D} checked={incluir3D} onChange={e=>setIncluir3D(e.target.checked)} /> Vistas 3D e ligação</label>
        <label><input type="checkbox" checked={cortes} onChange={e=>setCortes(e.target.checked)} /> Lista de cortes</label>
      </div>
      <div className="opcao-cotas">
        <label className="check"><input type="checkbox" checked={cotar} onChange={e=>setCotar(e.target.checked)}/> Cotas para redesenhar à mão</label>
        <button type="button" onClick={()=>{setCotar(true);setEixos(false);setProjecao(false);setIncluir3D(false);setCortes(false);}}>Somente cotas</button>
      </div>
      {cotar && <>
        <div className="molde-opcoes" role="group" aria-label="Folhas de cotas">
          {Object.entries(REFERENCIAS).map(([id,{nome}])=><label key={id}>
            <input type="checkbox" checked={escolhidas[id]} onChange={e=>setEscolhidas({...escolhidas,[id]:e.target.checked})}/> {nome}</label>)}
        </div>
        <p>Cada opção sai em folha separada, com o desenho reduzido.{pelasBordas && ' Nas coordenadas das bordas, trace as linhas laranja pela tabela e prolongue cada uma para enxergar o alinhamento depois de colocar o palito.'}</p>
        <div className="previa-cotada">{cotadas.map(({Folha,inicio},i)=><Folha key={i} projeto={projeto} inicio={inicio}/>)}</div>
      </>}
      {incluir3D && <label className="campo">Ampliar ligação
        <select value={idNo} onChange={e=>setIdNo(e.target.value)}>
          {opcoes.map(o=><option key={o.no.id} value={o.no.id}>{o.texto} · {o.grau} barras</option>)}
        </select></label>}
      {projecao && max>1 && <label className="campo">Projeção dos palitos
        <select value={camada} onChange={e=>setCamada(Number(e.target.value))}>
          <option value={0}>Todas as camadas</option>
          {Array.from({length:max},(_,i)=><option key={i} value={i+1}>Camada {i+1}</option>)}
        </select></label>}
      {!!folhas.length && <svg className="previa-molde" viewBox={dados.vista}>{desenho}<Divisoes dados={dados}/>
        {incluir3D && alvo && <circle cx={alvo.no.x} cy={-alvo.no.y} r={dados.r+2} fill="none" stroke="#ad4800" strokeWidth="1.8"/>}</svg>}
      {incluir3D && <p>A folha 3D inclui a ponte inteira e duas ampliações do nó selecionado. As peças aparecem juntas e separadas por nível.</p>}
      {incluir3D && <details className="prever-ligacao" onToggle={e=>setPrever(e.currentTarget.open)}>
        <summary>Ver ponte e ligação em 3D</summary>
        {prever && <Guia3D {...{projeto,alvo,ordem,numerar}}/>}
      </details>}
      {numerar && (folhas.length>0 || incluir3D || cortes) && <p><b>{ordem.etapas}</b><br/>Comece pela esquerda e feche um triângulo por vez. N1 é a face externa, junto ao molde. N2 fica sobre N1 e assim por diante. Encaixe sem cola e confira os níveis antes de colar. Espelhe a segunda lateral. Monte as peças transversais da esquerda para a direita.</p>}
      {!!folhas.length && <p>Use o molde nas duas laterais. {dados.cols} {dados.cols===1?'coluna':'colunas'} × {dados.linhas} {dados.linhas===1?'linha':'linhas'}.
        {folhas.length>1 && ' O tracejado laranja mostra as divisões do papel. Corte uma das folhas pela linha entre as cruzes e alinhe com as cruzes da outra.'}</p>}
      {folhas.length>1 && dados.nosNos && <p>Todas as divisões passam pelo centro dos nós.</p>}
      {!!folhas.length && !dados.nosNos && <label className="aviso-cola"><input type="checkbox" checked={aceita} onChange={e=>setAceita(e.target.checked)}/> O espaçamento dos nós impede o encaixe em A4 a 100%. Permitir divisões fora dos nós.</label>}
      {cortes && <p>A lista de cortes sai em folhas separadas no final da impressão. As peças da ponte completa são agrupadas por medida e tipo de ponta.</p>}
      <div className="calibracao">
        <label className="campo"><span>Linha de teste no papel</span>
          <span className="entrada"><input type="number" min={MIN} max={MAX} step="0.5" value={linha} aria-invalid={!linhaValida}
            onChange={e=>{
              setLinha(e.target.value);
              if(medidaValida(e.target.valueAsNumber)) guardarMedida(e.target.valueAsNumber);
            }}/><em>mm</em></span>
        </label>
        <button type="button" onClick={imprimirTeste}>Imprimir folha de teste</button>
        <p role="status">{!linhaValida ? `Digite um valor entre ${MIN} e ${MAX} mm. Fora disso, confira as opções de impressão.`
          : papel.fator===1 ? `Se a régua de 50 mm não sair com 50 mm, imprima a folha de teste, meça a linha de ${LINHA} mm e digite o valor.`
          : `Esta impressora faz 50 mm saírem com ${medida(50/papel.fator)} mm. O molde será impresso a ${medida(papel.fator*100)}% para compensar.`}</p>
      </div>
      <p>Selecione A4 na horizontal e desative cabeçalhos e rodapés. {(folhas.length>0 || cortes) && 'Use escala de 100% (tamanho real), as mesmas opções da folha de teste, e confira os 50 mm da régua impressa antes de montar.'}</p>
      <button className="ativo" disabled={!total || bloqueado || !linhaValida} onClick={()=>window.print()}>{total ? `Imprimir · ${total} ${total===1?'folha':'folhas'}` : bloqueado ? 'Confira as divisões acima' : 'Escolha o que imprimir'}</button>
    </dialog>
    <style>{`@page gabarito { margin:${saida.margemY}mm ${saida.margemX}mm; }
      .folha { width:${saida.largura}mm; height:${saida.altura}mm; zoom:${saida.fator}; }
      /* Extensões do navegador acrescentam elementos à página. Fora da página
         "gabarito", até um elemento vazio cria uma folha em branco no final. */
      @media print { html { page:gabarito; } html>:not(head,body), body>:not(#root) { display:none !important; } }`}</style>
    <div className="folhas-molde">
      {teste ? <FolhaTeste/> : paginas.map(({i,j,fx,fy,itens,vista3d,inicio,Folha,titulo:nomeFolha},idx)=><div className="folha" key={idx}>
        <div className="cabecalho-molde"><b>{projeto.nome} · {Folha ? nomeFolha : vista3d ? 'Montagem 3D' : fx ? 'Lateral 1:1' : 'Cortes da ponte completa'}</b>
          <span>{fx && `Linha ${j+1}/${dados.linhas} · Coluna ${i+1}/${dados.cols} · `}Folha {idx+1}/{total}{papel.fator!==1 && ` · Escala ${medida(papel.fator*100)}%`}</span>
          {!fx && !vista3d && !Folha && <Regua/>}</div>
        {Folha && <Folha projeto={projeto} inicio={inicio}/>}
        {vista3d && <Guia3D {...{projeto,alvo,ordem,numerar}}/>}
        {fx && <>
          <svg style={{margin:'auto'}} width={fx.tamanho+'mm'} height={fy.tamanho+'mm'} viewBox={`0 0 ${fx.tamanho} ${fy.tamanho}`}>
            <g transform={`translate(${-fx.de} ${-fy.de})`}>{desenho}</g>
            <Marcas fx={fx} fy={fy}/>
          </svg>
          <div className="cabecalho-molde"><span>{numerar ? 'Comece pela esquerda → · N1 junto ao molde, N2 sobre N1' : titulo}{folhas.length>1 && ' · Corte entre as cruzes e alinhe as folhas'}</span><Regua/></div>
          {numerar && fy.tamanho<papel.util-23 && <div style={{fontSize:'10pt',borderTop:'0.2mm solid #bbb',paddingTop:'2mm'}}>
            <b>Ordem de montagem</b> · {ordem.etapas}
            <p>Feche um triângulo por vez, da esquerda para a direita. Encaixe sem cola, usando calços para reservar os níveis inferiores. Confira os níveis antes de colar. Espelhe a segunda lateral.</p>
            {fy.tamanho<papel.util-50 && ordem.triangulos.length<=32 && <div style={{display:'grid',gridTemplateColumns:'repeat(8,1fr)',gap:'1mm',fontSize:'9pt'}}>
              {ordem.triangulos.map(([a,b],i)=><div key={a} style={{border:'0.2mm solid #c3c8cf',padding:'1mm',textAlign:'center'}}>
                Etapa {i+1} · <b>{a===b?a:a+'–'+b}</b>
              </div>)}
            </div>}
          </div>}
        </>}
        {!!itens.length && <GuiaCortes itens={itens} palito={projeto.palito} ordem={numerar ? ordem : null}/>}
      </div>)}
    </div>
  </>;
}
