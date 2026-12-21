import { useEffect, useMemo, useRef, useState } from 'react';
import { comprimento, planoBarra, alertasNos } from './model.js';

// Medidas do desenho em mm. As faixas comuns de 10 mm permitem alinhar as folhas.
const W = 270, H = 156, margem = 5;
const dx = W-2*margem, dy = H-2*margem;
const medida = mm => mm.toFixed(1).replace('.',',');

function mapa(projeto) {
  const {nos,barras,palito} = projeto;
  const pontos = Object.fromEntries(nos.map(n=>[n.id,n]));
  const xs = nos.map(n=>n.x), ys = nos.map(n=>-n.y);
  const x = Math.min(...xs), y = Math.min(...ys);
  const w = Math.max(...xs)-x, h = Math.max(...ys)-y;
  const cols = Math.ceil((w+2*palito.largura+4)/dx);
  const linhas = Math.ceil((h+2*palito.largura+4)/dy);
  const folhas = [];
  for (let j=0;j<linhas;j++) for (let i=0;i<cols;i++)
    folhas.push({i,j,x:x+(w-dx*cols)/2+i*dx-margem,y:y+(h-dy*linhas)/2+j*dy-margem});
  const lados = barras.map(b=>{
    const a = pontos[b.a], fim = pontos[b.b];
    const L = comprimento(a,fim);
    const {fileiras,ponta,total} = planoBarra(L,palito,b.camadas);
    const angulo = Math.atan2(a.y-fim.y,fim.x-a.x)*180/Math.PI;
    return {id:b.id,L,fileiras,ponta,total,transform:`translate(${a.x} ${-a.y}) rotate(${angulo})`};
  });
  return {folhas,cols,linhas,lados,nos,avisos:alertasNos(projeto),r:palito.largura/2,
    vista:[x-palito.largura,y-palito.largura,w+2*palito.largura,h+2*palito.largura].join(' ')};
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

function Regua() {
  return <svg width="68mm" height="7mm" viewBox="0 0 68 7">
    <path d="M1 1v5 M1 3.5H51 M51 1v5" stroke="black" strokeWidth=".25" />
    <text x="54" y="4.7" fontSize="3.4">50 mm</text>
  </svg>;
}

function Marcas() {
  return [margem,W-margem].flatMap(x=>[margem,H-margem].map(y=>
    <path key={x+'-'+y} transform={`translate(${x} ${y})`} d="M-3 0H3 M0 -3V3" stroke="#111" strokeWidth=".28" />));
}

const porFolha = 10;
function GuiaCortes({itens,palito}) {
  const L = palito.comprimento, b = palito.largura;
  const escala = Math.min(1,145/L,10/b);
  return <>
    <p>Linhas verticais indicam os cortes a 90°. Guarde o trecho com contorno contínuo. {escala===1 ? 'Gabarito em escala 1:1.' : 'Esquema reduzido. Use as medidas da tabela.'}</p>
    <table>
      <thead><tr><th>Qtd.</th><th>Medida final</th><th>Pontas</th><th>Palito de {medida(L)} mm</th></tr></thead>
      <tbody>{itens.map(({qtd,len,retas},i)=>{
        const x = retas===2 ? b/2 : 0;
        const marcas = retas===2 ? [x,x+len] : retas===1 ? [len] : [];
        return <tr key={i}>
          <td>{qtd}</td><td>{medida(len)} mm</td><td>{['Inteiro','1 reta','2 retas'][retas]}</td>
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

export default function Molde({projeto,materiais,fechar}) {
  const dialogo = useRef(null);
  const [eixos,setEixos] = useState(true);
  const [projecao,setProjecao] = useState(true);
  const [cortes,setCortes] = useState(!!projeto.automatico);
  const [camada,setCamada] = useState(0);
  useEffect(()=>{dialogo.current.showModal();},[]);
  const dados = useMemo(()=>mapa(projeto),[projeto]);
  const max = Math.max(...dados.lados.map(b=>b.fileiras.length));
  const desenho = <Lateral {...{dados,eixos,projecao,camada}} />;
  const folhas = eixos || projecao ? dados.folhas : [];
  const guias = cortes ? Math.ceil(materiais.cortes.length/porFolha) : 0;
  const total = folhas.length+guias;
  const titulo = [eixos && 'Eixos',projecao && (camada ? 'Projeção da camada '+camada : 'Projeção de todas as camadas')].filter(Boolean).join(' · ');
  return <>
    <dialog ref={dialogo} className="molde" onCancel={fechar} aria-label="Imprimir molde">
      <div className="molde-titulo"><h2>Molde de montagem</h2><button onClick={fechar}>Fechar</button></div>
      <div className="molde-opcoes">
        <label><input type="checkbox" checked={eixos} onChange={e=>setEixos(e.target.checked)} /> Eixos e nós</label>
        <label><input type="checkbox" checked={projecao} onChange={e=>setProjecao(e.target.checked)} /> Projeção tracejada</label>
        <label><input type="checkbox" checked={cortes} onChange={e=>setCortes(e.target.checked)} /> Lista de cortes</label>
      </div>
      {projecao && max>1 && <label className="campo">Projeção dos palitos
        <select value={camada} onChange={e=>setCamada(Number(e.target.value))}>
          <option value={0}>Todas as camadas</option>
          {Array.from({length:max},(_,i)=><option key={i} value={i+1}>Camada {i+1}</option>)}
        </select></label>}
      {!!folhas.length && <svg className="previa-molde" viewBox={dados.vista}>{desenho}</svg>}
      {!!folhas.length && <p>Use o mesmo molde nas duas laterais. Alinhe as cruzes das folhas vizinhas. Folhas na horizontal × vertical · {dados.cols} × {dados.linhas}.</p>}
      {cortes && <p>O guia de corte inclui as duas laterais, as travessas e a pista, conforme o projeto. Ele agrupa as peças por medida e tipo de ponta.</p>}
      <p>Selecione A4 na horizontal, escala de 100% e desative cabeçalhos e rodapés. Confira os 50 mm da régua impressa antes de montar.</p>
      <button className="ativo" disabled={!total} onClick={()=>window.print()}>{total ? `Imprimir · ${total} ${total===1?'folha':'folhas'}` : 'Escolha o que imprimir'}</button>
    </dialog>
    <div className="folhas-molde">
      {folhas.map(({i,j,x,y},idx)=><div className="folha" key={idx}>
        <div className="cabecalho-molde"><b>{projeto.nome} · Lateral 1:1</b><span>Linha {j+1}/{dados.linhas} · Coluna {i+1}/{dados.cols} · Folha {idx+1}/{total}</span></div>
        <svg width={W+'mm'} height={H+'mm'} viewBox={`0 0 ${W} ${H}`}>
          <g transform={`translate(${-x} ${-y})`}>{desenho}</g><Marcas />
        </svg>
        <div className="cabecalho-molde"><span>{titulo} · Alinhe as cruzes das folhas vizinhas</span><Regua /></div>
      </div>)}
      {Array.from({length:guias},(_,i)=><div key={'c'+i} className="folha">
        <div className="cabecalho-molde"><b>{projeto.nome} · Cortes da ponte completa</b><span>Folha {folhas.length+i+1}/{total}</span><Regua /></div>
        <GuiaCortes itens={materiais.cortes.slice(i*porFolha,(i+1)*porFolha)} palito={projeto.palito} />
      </div>)}
    </div>
  </>;
}
