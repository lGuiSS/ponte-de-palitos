import Guia3D from './Guia3D.jsx';
import {FilePlus2, FolderOpen, Save, Printer, ImageDown, Pencil, Box, DraftingCompass, Weight, Layers3, PackageOpen, ArrowRight, Plus, Minus, ScanLine, ChartNoAxesCombined, SlidersHorizontal, Menu, X} from 'lucide-react';
import { CountUp, Palito, Marca } from './Oficina.jsx';
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import Molde from './Molde.jsx';
import Diagrama, {diagramas,valor} from './Diagrama.jsx';
import Editor2D from './Editor2D.jsx';
import { EXEMPLOS, criarExemplo, exemploAberto } from './exemplos.js';
import { GRUPOS, TIPOS, N_PARA_KGF, analisar, automatico, planoBarra, minimoNo, alertasNos, ensaioFlexao, passoNos, redimensionar, montarProjeto, espacamento, importar, listaMateriais, projetoInicial, comprimento } from './model.js';

const View3D = lazy(() => import('./View3D.jsx'));
const CHAVE = 'ponte-palitos:v2';

function carregar(chave = CHAVE) {
  try {
    const s = localStorage.getItem(chave);
    if (s) return importar(JSON.parse(s));
  } catch {
    /* ignora */
  }
  return chave === CHAVE ? projetoInicial() : null;
}

function Num({ rotulo, valor, onChange, min, max, passo = 1, unidade }) {
  return (
    <label className="campo">
      <span>{rotulo}</span>
      <span className="entrada">
        <input type="number" key={valor} defaultValue={valor} min={min} max={max} step={passo}
          onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur(); }}
          onBlur={e => {
            const v = e.target.valueAsNumber;
            if (!Number.isFinite(v) || v < min || v > max) e.target.value = valor;
            else if (v !== valor) onChange(v);
          }} />
        {unidade && <em>{unidade}</em>}
      </span>
    </label>
  );
}

function Contador({ nome, valor, onChange, min = 1, max = 12 }) {
  return (
    <span className="contador">
      <button aria-label={'Diminuir '+nome} disabled={valor<=min} onClick={()=>onChange(valor-1)}><Minus size={14}/></button>
      <b>{valor}</b>
      <button aria-label={'Aumentar '+nome} disabled={valor>=max} onClick={()=>onChange(valor+1)}><Plus size={14}/></button>
    </span>
  );
}

function automaticoOuLivre(p) {
  if (!p.automatico) return automatico(p);
  const base = projetoInicial();
  return montarProjeto({...base, nome:p.nome, palito:p.palito, camadas:p.camadas,
    material:p.material, opcoes:p.opcoes, carga:p.carga});
}

export default function App() {
  const [projeto, setProjeto] = useState(carregar);
  const [cotas,setCotas] = useState(false);
  const [molde, setMolde] = useState(false);
  const [selecao, setSelecao] = useState(null);
  const [colorir, setColorir] = useState(true);
  const [grafico,setGrafico] = useState('');
  const [mostrarValores, setMostrarValores] = useState(false);
  const [documento, setDocumento] = useState(0);
  const [menu,setMenu] = useState(false);
  useEffect(()=>{
    if (!menu) return;
    const fechar=e=>{if(!e.target.closest('header')) setMenu(false)};
    document.addEventListener('pointerdown',fechar);
    return ()=>document.removeEventListener('pointerdown',fechar);
  },[menu]);
  const [tela,setTela] = useState('editor');
  const [layout, setLayout] = useState('2d');
  const [aba, setAba] = useState('resultados');
  const canvasRef = useRef(null);
  const arquivoRef = useRef(null);

  const [outroDesenho, guardarOutro] = useState(() => carregar(CHAVE + ':outro'));
  useEffect(() => {
    localStorage.setItem(CHAVE, JSON.stringify(projeto));
    localStorage.setItem(CHAVE + ':outro', JSON.stringify(outroDesenho));
  }, [projeto, outroDesenho]);

  const [livre, setLivre] = useState(false);
  const [testado, setTestado] = useState(null);
  const auto = !!projeto.automatico;
  const alternar = () => {
    const destino = outroDesenho && !!outroDesenho.automatico !== auto ? outroDesenho : automaticoOuLivre(projeto);
    guardarOutro(projeto);
    setProjeto(destino);
    setSelecao(null);
    setTestado(null);
    setDocumento(i => i+1);
    setAba('resultados');
  };
  const configurar = campos => {
    setProjeto(p => automatico(p, campos));
    setSelecao(null);
  };
  useEffect(()=>{setGrafico('');},[documento]);
  const revelar = livre || testado === projeto;
  const analise = useMemo(() => revelar ? analisar(projeto) : { ok: false }, [projeto, revelar]);
  const materiais = useMemo(() => listaMateriais(projeto), [projeto]);

  const set = (secao, campo, valor) => setProjeto((p) => ({ ...p, [secao]: { ...p[secao], [campo]: valor } }));

  const dimensionar = (n, L, largura = projeto.palito.largura) => {
    if (auto) {
      setProjeto(p => ({...p,palito:{...p.palito,comprimento:L,largura,minimoNo:minimoNo({...p.palito,largura})}}));
      return;
    }
    if (n < g.paineis && projeto.barras.length && !confirm('Reduzir o vão reinicia a montagem. Continuar?')) return;
    try {
      setProjeto(redimensionar(projeto,n,L,largura));
    } catch (erro) {
      alert(erro.message);
    }
    setSelecao(null);
  };

  const setCamadasGrupo = (grupo, n) =>
    setProjeto((p) => ({
      ...p,
      camadas: { ...p.camadas, [grupo]: n },
      barras: p.barras.map((b) => (b.grupo === grupo ? { ...b, camadas: n } : b)),
    }));

  const setProjetoEditado = (fn) => setProjeto((p) => montarProjeto(fn(p)));

  const barraSel = projeto.barras.find((b) => b.id === selecao);
  const setBarra = (campo, valor) =>
    setProjeto((p) => ({ ...p, editado: true, barras: p.barras.map((b) => (b.id === selecao ? { ...b, [campo]: valor } : b)) }));

  const salvarJSON = () => {
    const blob = new Blob([JSON.stringify(projeto, null, 2)], { type: 'application/json' });
    baixar(URL.createObjectURL(blob), `${projeto.nome || 'ponte'}.ponte.json`);
  };
  const abrirJSON = (ev) => {
    const f = ev.target.files?.[0];
    if (!f) return;
    f.text().then((t) => {
      try {
        setProjeto(importar(JSON.parse(t)));
        setTela("editor");setLayout("2d");
        guardarOutro(null);
        setDocumento(i => i+1);
        setLivre(false);
        setAba('resultados');
        setSelecao(null);
      } catch (erro) {
        alert(erro.message);
      }
    });
    ev.target.value = '';
  };
  const exemplo = useMemo(()=>exemploAberto(projeto),[projeto]);
  const abrirExemplo = id => {
    if (!id) return;
    // O exemplo ocupa o desenho automático. O livre fica guardado e volta ao trocar o modo.
    const substituido = auto ? projeto : outroDesenho;
    if (substituido?.automatico && !exemploAberto(substituido) &&
      !confirm('Abrir o exemplo substitui a sua ponte do desenho automático. Continuar?')) return;
    if (!auto) guardarOutro(projeto);
    setProjeto(criarExemplo(id));
    setTela('editor');setLayout('2d');
    setDocumento(i => i+1);
    setTestado(null);
    setAba('resultados');
    setSelecao(null);
  };
  const imagem3D = () => canvasRef.current && baixar(canvasRef.current.toDataURL('image/png'), `${projeto.nome || 'ponte'}-3d.png`);
  const novo = () => {
    guardarOutro(null);
    setTela('editor');setLayout('2d');
    setGrafico('');
    setProjeto(projetoInicial());
    setDocumento(i => i+1);
    setLivre(false);
    setAba('resultados');
    setSelecao(null);
  };

  const kg = (N) => (N * N_PARA_KGF).toFixed(1);
  const g = projeto.geometria;
  const {cabe,alertaTransversal} = espacamento(projeto);
  const avisos = useMemo(()=>alertasNos(projeto),[projeto]);
  const eficiencia = analise.ok ? (analise.cargaRuptura * N_PARA_KGF * 1000) / materiais.massa : 0;
  const resSel = barraSel && analise.barras?.[barraSel.id];
  const porId = Object.fromEntries(projeto.nos.map((n) => [n.id, n]));

  return (
    <div className={`app tela-${tela}`} onKeyDown={e=>{if(e.key==='Escape')setMenu(false)}}>
      <a className="pular" href="#desenho" onClick={()=>setTela('editor')}>Ir ao desenho</a>
      <header>
        <div className="marca"><Marca/><h1>Ponte de Palitos</h1></div>
        <label className="projeto-nome"><span>Projeto</span><input className="nome" value={projeto.nome} onChange={(e) => setProjeto((p) => ({ ...p, nome: e.target.value }))} aria-label="Nome do projeto" /><Pencil size={14}/></label>
        <button className="menu-mobile" aria-expanded={menu} aria-label="Ações do projeto" onClick={()=>setMenu(!menu)}>{menu?<X/>:<Menu/>}</button>
        <nav className={menu?'aberto':''} aria-label="Arquivo" onClick={e=>{if(e.target.closest('button')) setMenu(false)}}>
          <button onClick={novo}><FilePlus2/>Novo</button>
          <button onClick={() => arquivoRef.current.click()}><FolderOpen/>Abrir</button>
          <button onClick={salvarJSON}><Save/>Salvar</button>
          <button onClick={imagem3D} disabled={!cabe || layout === '2d'} title="Salvar a vista 3D como PNG"><ImageDown/>Imagem 3D</button>
          <button disabled={!projeto.barras.length} onClick={() => setMolde(true)}><ScanLine/>Imprimir molde</button>
          <button disabled={!analise.ok} onClick={() => window.print()}><Printer/>Imprimir relatório</button>
          <input ref={arquivoRef} type="file" accept=".json,application/json" hidden onChange={abrirJSON} />
        </nav>
      </header>

      <div className="navegacao-mobile">
        { [['projeto','Projeto',SlidersHorizontal],['editor','Desenho',DraftingCompass],['teste',revelar?'Resultados':'Montagem',Layers3]].map(([id,rotulo,Icon])=>
          <button key={id} aria-pressed={tela===id} onClick={()=>{setTela(id);setMenu(false)}}><Icon/>{rotulo}</button>)}
      </div>
      <aside className="esquerda" aria-label="Configurações do projeto">
        <section>
          <h2><span className="passo">1</span>Planeje a ponte</h2>
          <label className="campo"><span>Exemplo fácil</span>
            <select value={exemplo} onChange={e=>abrirExemplo(e.target.value)}>
              <option value="">Escolha</option>
              {Object.entries(EXEMPLOS).map(([id,x])=><option key={id} value={id}>{x.nome.replace(' fácil','')} · {x.resumo}</option>)}
            </select>
          </label>
          {exemplo && <p className="nota">{EXEMPLOS[exemplo].nota}</p>}
          <label className="campo"><span>Desenho</span>
            <select value={auto ? 'auto' : 'manual'} onChange={alternar}>
              <option value="manual">Livre</option>
              <option value="auto">Automático</option>
            </select>
          </label>
          <label className="campo"><span>Avaliação</span>
            <select value={livre ? 'livre' : 'desafio'} onChange={e => {
              setLivre(e.target.value === 'livre');
              setTestado(null);
              setAba('resultados');
            }}>
              <option value="desafio">Desafio</option>
              <option value="livre">Análise ao vivo</option>
            </select>
          </label>
          {auto && <>
            <label className="campo"><span>Treliça</span>
              <select value={g.tipo} onChange={e => configurar({tipo:e.target.value})}>
                {Object.entries(TIPOS).map(([k,v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </label>
            {g.tipo==='arco' && <>
              <label className="check"><input type="checkbox" checked={!!g.arcoModulado}
                onChange={e=>configurar(e.target.checked ? {arcoModulado:true,paineis:8} : {arcoModulado:false})}/>
                Arco com 8 painéis de larguras diferentes</label>
              <p className="nota">{g.arcoModulado
                ? 'Para cortes em múltiplos de 5 mm, use vão de 540 mm, altura e largura de 75 mm, palitos de 100 × 10 × 2 mm e uma camada por barra. Alterar o número de painéis restaura a parábola.'
                : 'Para um arco mais alto, experimente 8 painéis, vão de 540 mm, altura de 120 mm e largura de 70 mm.'}</p>
            </>}
            {g.tipo==='warren_curva' && <p className="nota">Com vão de 540 mm e largura de 85 mm, use 6 painéis e altura de 77 mm para a curva suave ou 7 painéis e 75 mm para a curva mais acentuada.</p>}
            <Num rotulo="Vão" valor={g.vao} min={100} max={2000} unidade="mm" onChange={vao=>configurar({vao})} />
            <Num rotulo="Altura" valor={g.altura} min={20} max={600} unidade="mm" onChange={altura=>configurar({altura})} />
            <Num rotulo="Largura entre laterais" valor={g.largura} min={30} max={400} unidade="mm" onChange={largura=>configurar({largura})} />
          </>}
          <Num rotulo="Palito inteiro" valor={projeto.palito.comprimento} onChange={v => dimensionar(g.paineis, Math.min(1000, Math.max(20, v)))} min={Math.max(20+projeto.palito.largura, projeto.palito.largura * 2)} max={1000} unidade="mm" />
          <div className="linha-camada"><span>Painéis na base</span>
            <Contador nome="painéis" valor={g.paineis} min={2} max={20} onChange={n => auto ? configurar({paineis:n}) : dimensionar(n, projeto.palito.comprimento)} />
          </div>
          {auto ? <>
            <Num rotulo="Mínimo por ponta no nó" valor={minimoNo(projeto.palito)}
              onChange={v => set('palito','minimoNo',v)} min={0.1} max={projeto.palito.largura/2} passo={0.1} unidade="mm" />
            <Num rotulo="Sobreposição da emenda" valor={projeto.palito.sobreposicao ?? projeto.palito.largura}
              onChange={v => set('palito','sobreposicao',v)} min={1} max={projeto.palito.comprimento} passo={0.5} unidade="mm" />
            <p className="nota">O app prioriza o palito inteiro se cada ponta passar do nó entre {minimoNo(projeto.palito)} e {projeto.palito.largura} mm. A emenda une dois palitos na mesma barra.</p>
            {(avisos.size>0 || alertaTransversal) && <div className="aviso-cola" role="status">
              <b>Confira a colagem</b>
              {avisos.size>0 && <div>{avisos.size} nós em amarelo por lateral</div>}
              {alertaTransversal && <div>Pouca sobra nas travessas</div>}
              <div>Menos de {projeto.palito.largura/2} mm por ponta. O alerta considera a geometria, sem medir a força da cola.</div>
            </div>}
          </> :
            <p className="nota">{+passoNos(projeto.palito).toFixed(2)} mm entre os centros dos nós.</p>}
        </section>
        <section>
          <h2><span className="passo">2</span>Monte e reforce</h2>
          {Object.entries(GRUPOS).map(([k, gr]) => (
            <div className="linha-camada" key={k}>
              <span><i style={{ background: gr.cor }} />{gr.nome}</span>
              <Contador nome={gr.nome} valor={projeto.camadas[k]} onChange={(n) => setCamadasGrupo(k, n)} />
            </div>
          ))}
          <div className="linha-camada">
            <span><i style={{ background: '#a3a3a3' }} />Transversinas</span>
            <Contador nome="transversinas" valor={projeto.camadas.transversina} onChange={(n) => set('camadas', 'transversina', n)} />
          </div>
          <label className="check">
            <input type="checkbox" checked={projeto.opcoes.travamentoSuperior} onChange={(e) => set('opcoes', 'travamentoSuperior', e.target.checked)} />
            Travamento superior entre as treliças
          </label>
          <label className="check">
            <input type="checkbox" checked={projeto.opcoes.tabuleiro} onChange={(e) => set('opcoes', 'tabuleiro', e.target.checked)} />
            Tabuleiro (pista) de palitos
          </label>
        </section>

        <section>
          <h2><span className="passo">3</span>Configure o teste</h2>
          <label className="campo"><span>Nós</span>
            <select value={projeto.opcoes.ligacoes ?? 'articuladas'} onChange={e=>set('opcoes','ligacoes',e.target.value)}>
              <option value="articuladas">Articulados</option>
              <option value="rigidas">Rígidos</option>
            </select>
          </label>
          <p className="nota">{projeto.opcoes.ligacoes==='rigidas'?'As barras giram juntas no nó e transmitem momentos. Os apoios continuam livres para girar.':'As barras podem girar entre si. Só transmitem tração ou compressão.'}</p>
          <Num rotulo="Carga total" valor={Number(kg(projeto.carga.total))} onChange={(v) => set('carga', 'total', v / N_PARA_KGF)} min={0} passo={0.5} unidade="kgf" />
          <label className="campo">
            <span>Aplicação</span>
            <select value={projeto.carga.modo} onChange={(e) => set('carga', 'modo', e.target.value)}>
              <option value="distribuida">Distribuída</option>
              <option value="centro">No centro</option>
            </select>
          </label>
        </section>

        <details>
          <summary>Palito e madeira</summary>
          <Num rotulo="Largura do palito" valor={projeto.palito.largura} onChange={(v) => dimensionar(g.paineis,projeto.palito.comprimento,v)} min={1} max={Math.min(projeto.palito.comprimento/2,projeto.palito.comprimento-20)} passo={0.5} unidade="mm" />
          <Num rotulo="Espessura do palito" valor={projeto.palito.espessura} onChange={(v) => set('palito', 'espessura', v)} min={0.5} passo={0.1} unidade="mm" />
          <Num rotulo="Densidade" valor={projeto.palito.densidade} onChange={(v) => set('palito', 'densidade', v)} min={0.1} passo={0.05} unidade="g/cm³" />
          <Num rotulo="Módulo de elasticidade E" valor={projeto.material.E} onChange={(v) => set('material', 'E', v)} min={100} passo={100} unidade="MPa" />
          <Num rotulo="Resistência à tração" valor={projeto.material.ft} onChange={(v) => set('material', 'ft', v)} min={0.1} passo={0.5} unidade="MPa" />
          <Num rotulo="Resistência à compressão" valor={projeto.material.fc} onChange={(v) => set('material', 'fc', v)} min={0.1} passo={0.5} unidade="MPa" />
          <p className="nota">Tração e compressão são estimativas independentes. O modelo não calcula a resistência da cola.</p>
        </details>
        <Ensaio palito={projeto.palito} aplicar={E=>set('material','E',E)} />
      </aside>

      <main id="desenho" tabIndex={-1} data-enter="">
        <div className="seletor-vista" role="group" aria-label="Visualização da ponte">
          <div className="vistas">
          {[['2d', '2D'], ['3d', '3D']].map(([k, v]) => (
            <button key={k} aria-pressed={layout === k} className={layout === k ? 'ativo' : ''} onClick={() => setLayout(k)}>{k==='2d'?<DraftingCompass/>:<Box/>}{v}</button>
          ))}
          </div>
          {layout==='2d' && !(analise.ok && grafico) && <label className="check"><input type="checkbox" checked={cotas} onChange={e=>setCotas(e.target.checked)}/> Cotas</label>}
          <div className="medidas"><span>Vão <b>{+g.vao.toFixed(1)} mm</b></span><span>Altura <b>{+g.altura.toFixed(1)} mm</b></span></div>
          {analise.ok && <>
          {layout==='2d' && <label className="campo"><span>Diagrama</span>
            <select value={grafico} onChange={e=>{setGrafico(e.target.value);setAba('resultados');}}>
              <option value="">Desenho da ponte</option>
              {Object.entries(diagramas).map(([k,v])=><option key={k} value={k}>{v} ({k})</option>)}
            </select>
          </label>}
          <span className="sep" />
          {(layout==='3d'||!grafico) && <>
          <label className="check"><input type="checkbox" checked={colorir} onChange={(e) => setColorir(e.target.checked)} /> Cores de tração/compressão</label>
          {layout === '2d' && <label className="check"><input type="checkbox" checked={mostrarValores} onChange={(e) => setMostrarValores(e.target.checked)} /> Mostrar normal (kgf)</label>}</>}</>}
        </div>
        {layout === '2d' ? (
          <div className="painel painel-2d">
            {analise.ok && grafico ? <Diagrama projeto={projeto} analise={analise} tipo={grafico}
              selecao={selecao} selecionar={id=>{setSelecao(id);setAba('resultados');}} /> : <>

            <Editor2D
              key={documento + "/" + g.paineis}
              projeto={projeto}
              setProjeto={setProjetoEditado}
              analise={analise.ok ? analise : null}
              selecao={selecao}
              setSelecao={id => { setSelecao(id); if (id) {setAba('resultados');if (window.matchMedia?.('(max-width:960px)').matches) setTela('teste');} }}
              colorir={colorir && analise.ok}
              cotas={cotas} mostrarValores={mostrarValores}
            /></>}
          </div>
        ) : (
          <div className="painel painel-3d">
            <h3>Modelo 3D <small>arraste para girar · roda do mouse para zoom · botão direito para mover</small></h3>
            <div className="canvas3d">
              <Suspense fallback={<div className="carregando">Carregando 3D…</div>}>
                {!cabe ? <div className="erro">Reduza as camadas para as laterais caberem nas travessas.</div> : <View3D projeto={projeto} analise={analise.ok ? analise : null} modoCor={colorir && analise.ok ? 'esforcos' : 'madeira'} canvasRef={canvasRef} />}
              </Suspense>
            </div>
          </div>
        )}
      </main>

      <aside className="direita">
        <div className="abas">
          {[['resultados', revelar ? 'Resultados' : 'Montagem'], ['materiais', 'Materiais']].map(([k, v]) => (
            <button key={k} className={aba === k ? 'ativo' : ''} aria-pressed={aba===k} onClick={() => setAba(k)}>{k==='materiais'?<PackageOpen/>:revelar?<ChartNoAxesCombined/>:<Layers3/>}{v}</button>
          ))}
        </div>

        {aba === 'resultados' && (
          <>
            {!livre && (
              <section className="desafio">
                <h2>{analise.ok ? 'Compare os resultados' : 'Teste de carga'}</h2>
                <div className="totais">
                  <div><CountUp to={projeto.barras.length}/><span>Barras por lateral</span></div>
                  <div><CountUp to={materiais.total}/><span>Palitos na ponte</span></div>
                </div>
                {analise.ok ? <p>Qual barra você reforçaria? Edite a ponte para iniciar outra tentativa.</p> : <>
                  <p>{!projeto.barras.length ? 'Monte a lateral da ponte para liberar o teste.' : 'Qual carga você acha que a ponte vai suportar?'}</p>
                  <button className="ativo" disabled={!projeto.barras.length} onClick={() => setTestado(projeto)}><Weight/>Testar ponte<ArrowRight/></button>
                </>}
              </section>
            )}
            {!revelar ? null : !analise.ok ? (
              <div className="erro">{analise.msg}</div>
            ) : (
              <div className="cartoes">
                <div className={`cartao ${analise.maxUso > 1 ? 'ruim' : 'bom'}`}>
                  <small>Carga de ruptura estimada</small>
                  <b>{kg(analise.cargaRuptura)} kgf</b>
                  <span>{analise.maxUso > 1 ? 'A carga de teste supera o limite estimado.' : `Carga de teste usa ${(analise.maxUso * 100).toFixed(0)}% da capacidade`}</span>
                </div>
                <div className="cartao">
                  <small>Peso estimado</small>
                  <b>{materiais.massa.toFixed(0)} g</b>
                  <span>{materiais.total} palitos</span>
                </div>
                <div className="cartao">
                  <small>Eficiência</small>
                  <b>{eficiencia.toFixed(0)}×</b>
                  <span>carga de ruptura ÷ peso da ponte</span>
                </div>
                <div className="cartao">
                  <small>Flecha no teste</small>
                  <b>{analise.flecha.toFixed(2)} mm</b>
                  <span>máximo para baixo nos nós</span>
                </div>
                {analise.critica && (
                  <div className="cartao largo">
                    <small>Barra crítica (tracejada no desenho)</small>
                    <b>
                      {GRUPOS[projeto.barras.find((b) => b.id === analise.critica)?.grupo]?.nome} · {analise.barras[analise.critica].modo}
                    </b>
                    <button className="link" onClick={() => setSelecao(analise.critica)}>selecionar barra</button>
                  </div>
                )}
              </div>
            )}

            {analise.ok && <p className="nota">Estimativa para comparar projetos. {analise.rigido?'Pórtico plano com flexão e esforço normal. Flambagem estimada com o comprimento da barra. A resistência ao cortante não é verificada.':'Treliça articulada.'} A resistência da cola não é verificada. Na montagem real, a área de colagem pode reduzir o vão e a resistência.</p>}
            <section className="selecionada">
              {barraSel && <h2>Barra selecionada</h2>}
              {!barraSel ? (
                <Palito palito={projeto.palito} auto={auto}/>
              ) : (
                <>
                  <p>{GRUPOS[barraSel.grupo].nome}</p>
                  <div className="linha-camada">
                    <span>Camadas de palito</span>
                    <Contador nome="camadas da barra" valor={barraSel.camadas} onChange={(n) => setBarra('camadas', n)} />
                  </div>
                  {auto && <Cortes barra={barraSel} nos={porId} palito={projeto.palito} />}
                  <table className="dados">
                    <tbody>
                      <tr><td>Entre nós</td><td>{comprimento(porId[barraSel.a], porId[barraSel.b]).toFixed(1)} mm</td></tr>
                      <tr><td>Palitos (por treliça)</td><td>{planoBarra(comprimento(porId[barraSel.a],porId[barraSel.b]),projeto.palito,barraSel.camadas).quantidade}</td></tr>
                      {resSel && (
                        <>
                          <tr><td>Sentido A → B</td><td>{barraSel.a} → {barraSel.b}</td></tr>
                          <tr><td>Normal</td><td>{valor(resSel.N,'N')} kgf</td></tr>
                          <tr><td>Cortante</td><td>{valor(resSel.V,'V')} kgf</td></tr>
                          <tr><td>Momento em A</td><td>{valor(resSel.Ma,'M')} kgf·cm</td></tr>
                          <tr><td>Momento em B</td><td>{valor(resSel.Mb,'M')} kgf·cm</td></tr>
                          <tr><td>Limite axial isolado</td><td>{kg(resSel.capacidade)} kgf</td></tr>
                          <tr><td>Uso</td><td><Medidor v={resSel.uso} /></td></tr>
                        </>
                      )}
                    </tbody>
                  </table>
                  {!auto && <button className="perigo" onClick={() => { setProjetoEditado((p) => ({ ...p, barras: p.barras.filter((b) => b.id !== selecao) })); setSelecao(null); }}>
                    Apagar barra
                  </button>}
                </>
              )}
            </section>
          </>
        )}

        {aba === 'materiais' && <Materiais materiais={materiais} projeto={projeto} />}
      </aside>

      {molde && <Molde projeto={projeto} materiais={materiais} fechar={() => setMolde(false)} />}
      {!molde && analise.ok && <Relatorio projeto={projeto} analise={analise} materiais={materiais} eficiencia={eficiencia} />}
    </div>
  );
}

function Ensaio({palito,aplicar}) {
  const [leituras, setLeituras] = useState({vao:'',massa:'',flecha:'',ruptura:''});
  const {vao,massa,flecha,ruptura} = leituras;
  const {E,mor} = ensaioFlexao(palito,+vao,+massa,+flecha,+ruptura);
  const campo = (id,nome,unidade) => <label className="campo">
    <span>{nome}</span>
    <span className="entrada">
      <input type="number" min="0" step="any" value={leituras[id]}
        onChange={e=>setLeituras({...leituras,[id]:e.target.value})} />
      <em>{unidade}</em>
    </span>
  </label>;
  return <details className="ensaio">
    <summary>Ensaio de flexão</summary>
    <p className="nota">Apoie o palito deitado em duas bases. Aplique a carga no centro. Use a largura de {palito.largura} mm e a espessura de {palito.espessura} mm ou ajuste as medidas acima.</p>
    <svg viewBox="0 0 240 86" width="100%" role="img" aria-label="Palito em dois apoios com carga central e flecha vertical medida no meio do vão">
      <path d="M20 45h200" stroke="#71717a" strokeDasharray="4 3" />
      <path d="M15 42 Q120 69 225 42" stroke="#b45309" strokeWidth="4" fill="none"/>
      <path d="M28 45l-8 13h16z M212 45l-8 13h16z" fill="#64748b"/>
      <path d="M120 20v24m-5-6 5 6 5-6 M28 66v8m0-4h184m0-4v8" fill="none" stroke="#334155" strokeWidth="1.4"/>
      <g fontSize="11" textAnchor="middle" fill="#334155"><text x="120" y="14">Carga central</text><text x="120" y="83">Vão entre apoios</text></g>
    </svg>
    <p className="nota">Compare duas leituras no trecho elástico. Digite a massa acrescentada e quanto o centro baixou entre elas. Ao retirar o peso, o palito deve voltar à posição inicial.</p>
    {campo('vao','Vão entre apoios','mm')}
    {campo('massa','Massa acrescentada','g')}
    {campo('flecha','Aumento da flecha','mm')}
    {vao && (+vao<=0 || +vao>=palito.comprimento) && <p className="erro">O vão deve ser positivo e menor que o palito.</p>}
    {E>0 && <div className="aviso">E aparente ≈ {Math.round(E).toLocaleString('pt-BR')} MPa
      <button disabled={E<100 || !Number.isFinite(E)} onClick={()=>aplicar(Math.round(E))}>Usar E no projeto</button>
    </div>}
    <p className="nota">Opcional, apenas se houver dados de ruptura de um ensaio protegido. Inclua o peso do suporte da carga.</p>
    {campo('ruptura','Massa na ruptura','g')}
    {mor>0 && <p className="nota"><b>Resistência à flexão ≈ {mor.toFixed(1)} MPa</b></p>}
    <p className="nota">A resistência à flexão não substitui a tração nem a compressão. <a href="https://cwc.ca/wp-content/uploads/2025/08/Lab-1-Flexural-Timber_FINAL.pdf#page=10" target="_blank" rel="noreferrer">Fórmulas do Canadian Wood Council</a></p>
  </details>;
}

function Cortes({barra,nos,palito}) {
  const entreNos = comprimento(nos[barra.a],nos[barra.b]);
  const {total,ponta,alerta,inteiro,fileiras,transpasse,planos,madeira} = planoBarra(entreNos,palito,barra.camadas);
  const pct = v => (100*v/total)+'%';
  return <div className="cortes">
    <strong>Barra montada · {total.toFixed(1)} mm</strong>
    <small>{entreNos.toFixed(2)} mm entre nós + {ponta.toFixed(2)} mm em cada ponta</small>
    {inteiro && <small>Um palito inteiro por camada</small>}
    {alerta && <div className="aviso-cola">Pouca sobra para colar nas duas pontas. Confira a ligação antes de montar.</div>}
    {transpasse>0 && <small>O palito inteiro não cobre a distância com o mínimo de {minimoNo(palito)} mm por ponta.</small>}
    <small>{transpasse ? `Sobreposição por emenda · ${transpasse.toFixed(1)} mm` : 'Sem emendas'}</small>
    <div className="fileira" role="img" aria-label="Vista pela espessura da barra. O verde indica as faces em contato nas emendas."
      style={{height:planos*13}}>
      {fileiras.map((partes,i) => partes.map((pc,j)=>
        <span key={i+'-'+j} title={`Camada ${i+1} · ${pc.len.toFixed(1)} mm`} style={{
          left:pct(pc.inicio),width:pct(pc.len),top:pc.plano*13,
          background:j%2 ? '#d79d60' : '#edc18b',
          borderRadius:`${pc.rA?6:0}px ${pc.rE?6:0}px ${pc.rE?6:0}px ${pc.rA?6:0}px`}} />
      ))}
      {fileiras.map((partes,i) => partes.slice(1).map(pc=>
        <i key={i+'-'+pc.inicio} style={{left:pct(pc.inicio),width:pct(transpasse),top:(i+1)*13-2}} />
      ))}
    </div>
    {transpasse>0 && <small className="contato">Verde · contato entre as faces</small>}
    {fileiras.map((partes,i)=><small key={i}>Camada {i+1} · {partes.map(pc=>pc.len.toFixed(1)).join(' + ')} mm</small>)}
    {transpasse>0 && <small>Madeira usada por barra · {madeira.toFixed(1)} mm</small>}
  </div>;
}

function Medidor({ v }) {
  const pct = Math.min(100, v * 100);
  const cor = v > 1 ? '#dc2626' : v > 0.7 ? '#f59e0b' : '#16a34a';
  return (
    <span className="medidor">
      <span style={{ width: `${pct}%`, background: cor }} />
      <em>{(v * 100).toFixed(0)}%</em>
    </span>
  );
}

function Materiais({ materiais, projeto }) {
  return (
    <section>
      <h2>Lista de materiais (ponte completa)</h2>
      <p className="nota">Use <b>Imprimir molde</b> para conferir quantidades por medida e marcas de corte. Meça desde a ponta que vai manter. Se as duas pontas forem retas, faça o primeiro corte e meça a partir dele.</p>
      <table className="dados">
        <thead>
          <tr><th>Item</th><th>Peças</th><th>Palitos</th></tr>
        </thead>
        <tbody>
          {materiais.linhas.map((l) => (
            <tr key={l.item}><td>{l.item}</td><td>{l.qtd}</td><td>{l.palitos}</td></tr>
          ))}
          <tr className="total"><td>Total</td><td /><td>{materiais.total}</td></tr>
        </tbody>
      </table>
      <p className="nota">
        Contagem considerando palitos de {projeto.palito.comprimento} × {projeto.palito.largura} × {projeto.palito.espessura} mm nas duas treliças e nas peças transversais. {projeto.automatico ? 'Um palito por trecho, sem reaproveitar sobras. O peso inclui a madeira das sobreposições.' : 'Cada camada usa um palito inteiro.'} Peso inclui ~10% de cola.
      </p>
    </section>
  );
}

function Relatorio({ projeto, analise, materiais, eficiencia }) {
  const kg = (N) => (N * N_PARA_KGF).toFixed(1);
  const g = projeto.geometria;
  return (
    <div className="relatorio">
      <h1>Relatório: {projeto.nome}</h1>
      <p>
        {projeto.automatico ? TIPOS[g.tipo] : "Desenho livre"} · vão {g.vao} mm · altura {g.altura.toFixed(1)} mm · {g.paineis} painéis · largura {g.largura} mm
      </p>
      {analise.ok && (
        <p>
          Carga de ruptura estimada: <b>{kg(analise.cargaRuptura)} kgf</b> · peso {materiais.massa.toFixed(0)} g · eficiência {eficiencia.toFixed(0)}× · flecha para {kg(projeto.carga.total)} kgf: {analise.flecha.toFixed(2)} mm
        </p>
      )}
      <h2>Lista de materiais</h2>
      <table>
        <thead><tr><th>Item</th><th>Peças</th><th>Comprimento total (mm)</th><th>Palitos</th></tr></thead>
        <tbody>
          {materiais.linhas.map((l) => (
            <tr key={l.item}><td>{l.item}</td><td>{l.qtd}</td><td>{l.comp.toFixed(0)}</td><td>{l.palitos}</td></tr>
          ))}
          <tr><td><b>Total</b></td><td /><td /><td><b>{materiais.total}</b></td></tr>
        </tbody>
      </table>
      {analise.ok && (
        <>
          <h2>Esforços por lateral · Nós {analise.rigido?'rígidos':'articulados'}</h2>
          <p>Normal e cortante em kgf. Momentos em kgf·cm. A → B é o sentido local da barra. A estimativa não verifica ruptura por cisalhamento ou falha nas colagens.</p>
          <table>
            <thead><tr><th>Barra</th><th>Tipo</th><th>Comp. (mm)</th><th>Camadas</th><th>A → B</th><th>N</th><th>V</th><th>M A</th><th>M B</th><th>Uso</th></tr></thead>
            <tbody>
              {projeto.barras.map((b) => {
                const r = analise.barras[b.id];
                if (!r) return null;
                return (
                  <tr key={b.id}>
                    <td>{b.id}</td><td>{GRUPOS[b.grupo]?.nome}</td><td>{r.L.toFixed(0)}</td><td>{b.camadas}</td>
                    <td>{b.a} → {b.b}</td><td>{valor(r.N,'N')}</td><td>{valor(r.V,'V')}</td><td>{valor(r.Ma,'M')}</td><td>{valor(r.Mb,'M')}</td><td>{(r.uso * 100).toFixed(0)}%</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <Guia3D projeto={projeto} relatorio numerar={false}/>
          <div className="diagramas-impressos">
            <h2>Diagramas de uma lateral · Nós {analise.rigido?'rígidos':'articulados'}</h2>
            {Object.keys(diagramas).map(tipo=><Diagrama key={tipo} tipo={tipo} projeto={projeto} analise={analise} />)}
          </div>
        </>
      )}
    </div>
  );
}

function baixar(url, nome) {
  const a = document.createElement('a');
  a.href = url;
  a.download = nome;
  a.click();
}
