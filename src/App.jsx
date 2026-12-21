import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import Editor2D from './Editor2D.jsx';
import { GRUPOS, TIPOS, N_PARA_KGF, analisar, referencia, redimensionar, montarProjeto, espacamento, importar, listaMateriais, projetoInicial, comprimento } from './model.js';

const View3D = lazy(() => import('./View3D.jsx'));
const CHAVE = 'ponte-palitos:v2';

function carregar() {
  try {
    const s = localStorage.getItem(CHAVE);
    if (s) return importar(JSON.parse(s));
  } catch {
    /* ignora */
  }
  return projetoInicial();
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

function Contador({ valor, onChange, min = 1, max = 12 }) {
  return (
    <span className="contador">
      <button onClick={() => onChange(Math.max(min, valor - 1))}>−</button>
      <b>{valor}</b>
      <button onClick={() => onChange(Math.min(max, valor + 1))}>+</button>
    </span>
  );
}

export default function App() {
  const [projeto, setProjeto] = useState(carregar);
  const [selecao, setSelecao] = useState(null);
  const [colorir, setColorir] = useState(true);
  const [mostrarValores, setMostrarValores] = useState(false);
  const [documento, setDocumento] = useState(0);
  const [layout, setLayout] = useState('2d');
  const [aba, setAba] = useState('resultados');
  const canvasRef = useRef(null);
  const arquivoRef = useRef(null);

  useEffect(() => {
    localStorage.setItem(CHAVE, JSON.stringify(projeto));
  }, [projeto]);

  const [livre, setLivre] = useState(false);
  const [testado, setTestado] = useState(null);
  const [tipo, setTipo] = useState('warren');
  const revelar = livre || testado === projeto;
  const analise = useMemo(() => revelar ? analisar(projeto) : { ok: false }, [projeto, revelar]);
  const materiais = useMemo(() => listaMateriais(projeto), [projeto]);

  const set = (secao, campo, valor) => setProjeto((p) => ({ ...p, [secao]: { ...p[secao], [campo]: valor } }));

  const dimensionar = (n, L) => {
    if (n < g.paineis && projeto.barras.length && !confirm('Reduzir o vão reinicia a montagem. Continuar?')) return;
    try {
      setProjeto(redimensionar(projeto,n,L));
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
  const imagem3D = () => canvasRef.current && baixar(canvasRef.current.toDataURL('image/png'), `${projeto.nome || 'ponte'}-3d.png`);
  const novo = () => {
    setProjeto(projetoInicial());
    setDocumento(i => i+1);
    setLivre(false);
    setAba('resultados');
    setSelecao(null);
  };

  const kg = (N) => (N * N_PARA_KGF).toFixed(1);
  const g = projeto.geometria;
  const cabe = espacamento(projeto).cabe;
  const eficiencia = analise.ok ? (analise.cargaRuptura * N_PARA_KGF * 1000) / materiais.massa : 0;
  const resSel = barraSel && analise.barras?.[barraSel.id];
  const porId = Object.fromEntries(projeto.nos.map((n) => [n.id, n]));

  return (
    <div className={`app layout-${layout}`}>
      <header>
        <div className="marca">
          <span className="logo">⟁</span>
          <div>
            <h1>Ponte de Palitos</h1>
            <small>projeto, cálculo e visualização 3D</small>
          </div>
        </div>
        <input className="nome" value={projeto.nome} onChange={(e) => setProjeto((p) => ({ ...p, nome: e.target.value }))} aria-label="Nome do projeto" />
        <nav>
          <button onClick={novo}>Novo</button>
          <button onClick={() => arquivoRef.current.click()}>Abrir</button>
          <button onClick={salvarJSON}>Salvar arquivo</button>
          <button onClick={imagem3D} disabled={!cabe || layout === '2d'}>Imagem 3D</button>
          <button disabled={!analise.ok} onClick={() => window.print()}>Imprimir relatório</button>
          <input ref={arquivoRef} type="file" accept=".json,application/json" hidden onChange={abrirJSON} />
        </nav>
      </header>

      <aside className="esquerda">
        <section>
          <h2>1. Planeje a ponte</h2>
          <label className="campo"><span>Modo</span>
            <select value={livre ? 'livre' : 'desafio'} onChange={e => {
              setLivre(e.target.value === 'livre');
              setTestado(null);
              setAba('resultados');
            }}>
              <option value="desafio">Desafio por etapas</option>
              <option value="livre">Análise ao vivo</option>
            </select>
          </label>
          <label className="campo">
            <span>Referência</span>
            <select value={tipo} onChange={(e) => setTipo(e.target.value)}>
              {Object.entries(TIPOS).map(([k, v]) => (
                <option key={k} value={k}>{v}</option>
              ))}
            </select>
          </label>
          <Esquema tipo={tipo} />
          <p className="nota">Observe como as barras se ligam. O esquema é só uma referência e pode ter comprimentos diferentes.</p>
          <Num rotulo="Palito inteiro" valor={projeto.palito.comprimento} onChange={v => dimensionar(g.paineis, Math.min(1000, Math.max(20, v)))} min={Math.max(20, projeto.palito.largura * 2)} max={1000} unidade="mm" />
          <div className="linha-camada"><span>Painéis na base</span>
            <Contador valor={g.paineis} min={2} max={20} onChange={n => dimensionar(n, projeto.palito.comprimento)} />
          </div>
          <p className="nota">Vão de {g.vao} mm · Altura de {g.altura.toFixed(1)} mm</p>
        </section>
        <section>
          <h2>2. Monte e reforce</h2>
          {Object.entries(GRUPOS).map(([k, gr]) => (
            <div className="linha-camada" key={k}>
              <span><i style={{ background: gr.cor }} />{gr.nome}</span>
              <Contador valor={projeto.camadas[k]} onChange={(n) => setCamadasGrupo(k, n)} />
            </div>
          ))}
          <div className="linha-camada">
            <span><i style={{ background: '#a3a3a3' }} />Transversinas</span>
            <Contador valor={projeto.camadas.transversina} onChange={(n) => set('camadas', 'transversina', n)} />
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
          <h2>3. Configure o teste</h2>
          <Num rotulo="Carga total" valor={Number(kg(projeto.carga.total))} onChange={(v) => set('carga', 'total', v / N_PARA_KGF)} min={0} passo={0.5} unidade="kgf" />
          <label className="campo">
            <span>Aplicação</span>
            <select value={projeto.carga.modo} onChange={(e) => set('carga', 'modo', e.target.value)}>
              <option value="distribuida">Distribuída nos nós do tabuleiro</option>
              <option value="centro">Concentrada no meio do vão</option>
            </select>
          </label>
        </section>

        <details>
          <summary>4. Palito e madeira (avançado)</summary>
          <Num rotulo="Largura do palito" valor={projeto.palito.largura} onChange={(v) => set('palito', 'largura', v)} min={1} max={projeto.palito.comprimento / 2} passo={0.5} unidade="mm" />
          <Num rotulo="Espessura do palito" valor={projeto.palito.espessura} onChange={(v) => set('palito', 'espessura', v)} min={0.5} passo={0.1} unidade="mm" />
          <Num rotulo="Densidade" valor={projeto.palito.densidade} onChange={(v) => set('palito', 'densidade', v)} min={0.1} passo={0.05} unidade="g/cm³" />
          <Num rotulo="Módulo de elasticidade E" valor={projeto.material.E} onChange={(v) => set('material', 'E', v)} min={100} passo={100} unidade="MPa" />
          <Num rotulo="Resistência à tração" valor={projeto.material.ft} onChange={(v) => set('material', 'ft', v)} min={0.1} passo={0.5} unidade="MPa" />
          <Num rotulo="Resistência à compressão" valor={projeto.material.fc} onChange={(v) => set('material', 'fc', v)} min={0.1} passo={0.5} unidade="MPa" />
          <p className="nota">As resistências já descontam as emendas com cola. Façam um ensaio com os seus palitos e ajustem estes valores.</p>
        </details>
      </aside>

      <main>
        <div className="seletor-vista">
          {[['ambos', '2D + 3D'], ['2d', 'Só desenho 2D'], ['3d', 'Só 3D']].map(([k, v]) => (
            <button key={k} className={layout === k ? 'ativo' : ''} onClick={() => setLayout(k)}>{v}</button>
          ))}
          {analise.ok && <>
          <span className="sep" />
          <label className="check"><input type="checkbox" checked={colorir} onChange={(e) => setColorir(e.target.checked)} /> Cores de tração/compressão</label>
          <label className="check"><input type="checkbox" checked={mostrarValores} onChange={(e) => setMostrarValores(e.target.checked)} /> Mostrar esforços (kgf)</label></>}
        </div>
        {layout !== '3d' && (
          <div className="painel painel-2d">
            <h3>Elevação de uma treliça lateral</h3>
            <Editor2D
              key={documento + "/" + g.paineis}
              projeto={projeto}
              setProjeto={setProjetoEditado}
              analise={analise.ok ? analise : null}
              selecao={selecao}
              setSelecao={setSelecao}
              colorir={colorir && analise.ok}
              mostrarValores={mostrarValores}
            />
          </div>
        )}
        {layout !== '2d' && (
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
          {[['resultados', revelar ? 'Resultados' : 'Montagem'], ['materiais', 'Materiais'], ['ajuda', 'Como usar']].map(([k, v]) => (
            <button key={k} className={aba === k ? 'ativo' : ''} onClick={() => setAba(k)}>{v}</button>
          ))}
        </div>

        {aba === 'resultados' && (
          <>
            {!livre && (
              <section className="desafio">
                <h2>{analise.ok ? 'Compare os resultados' : 'Monte sua ponte'}</h2>
                <p>{projeto.barras.length} barras por lateral · {materiais.total} palitos na ponte</p>
                {analise.ok ? <p>Qual barra você reforçaria? Edite a ponte para iniciar outra tentativa.</p> : <>
                  <p>Clique em um ponto da base, gire o palito e clique para fixar a ponta. Os círculos vazios sugerem encaixes. Só as pontas criam ligações.</p>
                  <p>Antes do teste, quanto você acha que a ponte pesa e que carga ela suporta?</p>
                  <button className="ativo" disabled={!projeto.barras.length} onClick={() => setTestado(projeto)}>Testar ponte</button>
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
                  <span>{analise.maxUso > 1 ? 'A carga de teste rompe a ponte!' : `Carga de teste usa ${(analise.maxUso * 100).toFixed(0)}% da capacidade`}</span>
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
                  <span>deslocamento vertical máximo</span>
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

            {analise.ok && <p className="nota">Estimativa para comparar projetos. O modelo idealiza as ligações nas pontas. Na montagem real, a área de colagem pode reduzir o vão e a resistência.</p>}
            <section className="selecionada">
              <h2>Barra selecionada</h2>
              {!barraSel ? (
                <p className="nota">Clique numa barra do desenho (modo “Selecionar”) para ver e mudar seus palitos.</p>
              ) : (
                <>
                  <p>{GRUPOS[barraSel.grupo].nome}</p>
                  <div className="linha-camada">
                    <span>Camadas de palito</span>
                    <Contador valor={barraSel.camadas} onChange={(n) => setBarra('camadas', n)} />
                  </div>
                  <table className="dados">
                    <tbody>
                      <tr><td>Comprimento</td><td>{comprimento(porId[barraSel.a], porId[barraSel.b]).toFixed(1)} mm</td></tr>
                      <tr><td>Palitos (por treliça)</td><td>{barraSel.camadas}</td></tr>
                      {resSel && (
                        <>
                          <tr><td>Esforço</td><td className={resSel.tracao ? 'tr' : 'co'}>{resSel.tracao ? 'Tração' : 'Compressão'} {kg(Math.abs(resSel.N))} kgf</td></tr>
                          <tr><td>Resiste até</td><td>{kg(resSel.capacidade)} kgf ({resSel.modo})</td></tr>
                          <tr><td>Uso</td><td><Medidor v={resSel.uso} /></td></tr>
                        </>
                      )}
                    </tbody>
                  </table>
                  <button className="perigo" onClick={() => { setProjetoEditado((p) => ({ ...p, barras: p.barras.filter((b) => b.id !== selecao) })); setSelecao(null); }}>
                    Apagar barra
                  </button>
                </>
              )}
            </section>
          </>
        )}

        {aba === 'materiais' && <Materiais materiais={materiais} projeto={projeto} />}
        {aba === 'ajuda' && <Ajuda />}
      </aside>

      {analise.ok && <Relatorio projeto={projeto} analise={analise} materiais={materiais} eficiencia={eficiencia} />}
    </div>
  );
}

function Esquema({ tipo }) {
  const { nos, barras } = referencia(tipo);
  const mapa = Object.fromEntries(nos.map(n => [n.id,n]));
  return <svg viewBox="-12 -12 624 144" role="img" aria-label={TIPOS[tipo]} width="100%">
    {barras.map(b => <line key={b.id} x1={mapa[b.a].x} y1={120-mapa[b.a].y}
      x2={mapa[b.b].x} y2={120-mapa[b.b].y} stroke={GRUPOS[b.grupo].cor} strokeWidth="6" strokeLinecap="round" />)}
  </svg>;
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
        Contagem considerando palitos de {projeto.palito.comprimento} × {projeto.palito.largura} × {projeto.palito.espessura} mm nas duas treliças e nas peças transversais. Cada camada usa um palito inteiro. Peso inclui ~10% de cola.
      </p>
    </section>
  );
}

function Ajuda() {
  return (
    <section className="ajuda">
      <h2>Como usar</h2>
      <ol>
        <li>Compare as referências e escolha quantos palitos vão formar o vão.</li>
        <li>Em <b>+ Barra</b>, escolha um ponto e clique na direção desejada ou informe o ângulo. O último ponto inicia a próxima barra. Use Esc para soltar. Os cruzamentos sem nó não são colados. Um quadrado articulado pode se deformar mesmo com todos os lados completos. A análise verifica a estabilidade. Use Apagar para desfazer ligações.</li>
        <li>Em Desafio, monte primeiro e pressione <b>Testar ponte</b>. Cada alteração oculta a estimativa até o próximo teste.</li>
        <li><b>Defina as camadas</b> de palitos de cada tipo de barra. Mais camadas = barra mais forte e mais pesada.</li>
        <li><b>Veja os resultados:</b> azul é tração, vermelho é compressão. Barras comprimidas e longas podem <i>flambar</i> (envergar).</li>
        <li><b>Otimize:</b> busque a maior <i>eficiência</i> (carga ÷ peso), reforçando só as barras críticas.</li>
        <li><b>Salve o arquivo</b> e imprima o relatório com a lista de palitos para a construção.</li>
      </ol>
      <h3>Conceitos</h3>
      <p><b>Banzos</b> são as barras de cima e de baixo; <b>montantes</b> são verticais; <b>diagonais</b> ligam os banzos. <b>Transversinas</b> ligam as duas treliças e seguram a pista.</p>
      <p>O cálculo trata a ponte como treliça ideal (nós articulados, cargas só nos nós) e é uma estimativa para comparar soluções. A ponte real costuma romper antes, nas colagens.</p>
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
        Treliça do aluno · vão {g.vao} mm · altura {g.altura.toFixed(1)} mm · {g.paineis} painéis · largura {g.largura} mm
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
          <h2>Barras de uma treliça lateral</h2>
          <table>
            <thead><tr><th>Barra</th><th>Tipo</th><th>Comp. (mm)</th><th>Camadas</th><th>Esforço (kgf)</th><th>Capacidade (kgf)</th><th>Uso</th></tr></thead>
            <tbody>
              {projeto.barras.map((b) => {
                const r = analise.barras[b.id];
                if (!r) return null;
                return (
                  <tr key={b.id}>
                    <td>{b.id}</td><td>{GRUPOS[b.grupo]?.nome}</td><td>{r.L.toFixed(0)}</td><td>{b.camadas}</td>
                    <td>{r.tracao ? 'T' : 'C'} {kg(Math.abs(r.N))}</td><td>{kg(r.capacidade)}</td><td>{(r.uso * 100).toFixed(0)}%</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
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
