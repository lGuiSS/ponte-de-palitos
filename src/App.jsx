import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import Editor2D from './Editor2D.jsx';
import { GRUPOS, TIPOS, N_PARA_KGF, analisar, gerarConforme, listaMateriais, projetoInicial, comprimento, modulo, alturaTriangulo, larguraEfetiva, barrasForaDoPalito, secaoTransversal } from './model.js';

const View3D = lazy(() => import('./View3D.jsx'));
const CHAVE = 'ponte-palitos:v1';

function carregar() {
  try {
    const s = localStorage.getItem(CHAVE);
    if (s) return { ...projetoInicial(), ...JSON.parse(s) };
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
        <input type="number" value={valor} min={min} max={max} step={passo} onChange={(e) => e.target.value !== '' && onChange(Number(e.target.value))} />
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
  const [layout, setLayout] = useState('ambos');
  const [aba, setAba] = useState('resultados');
  const canvasRef = useRef(null);
  const arquivoRef = useRef(null);

  useEffect(() => {
    localStorage.setItem(CHAVE, JSON.stringify(projeto));
  }, [projeto]);

  const analise = useMemo(() => analisar(projeto), [projeto]);
  const materiais = useMemo(() => listaMateriais(projeto), [projeto]);

  const set = (secao, campo, valor) =>
    setProjeto((p) => {
      const np = { ...p, [secao]: { ...p[secao], [campo]: valor } };
      // sem cortes: mudar o palito muda o tamanho das barras, então redesenha a treliça
      if (secao === 'palito' && np.opcoes.semCortes && !np.editado && (campo === 'comprimento' || campo === 'largura'))
        return { ...np, ...gerarConforme(np) };
      return np;
    });

  const setSemCortes = (v) =>
    setProjeto((p) => {
      const np = { ...p, opcoes: { ...p.opcoes, semCortes: v }, editado: false };
      return { ...np, ...gerarConforme(np) };
    });

  const setGeo = (campo, valor) =>
    setProjeto((p) => {
      const geometria = { ...p.geometria, [campo]: valor };
      if (campo === 'largura' || p.editado) return { ...p, geometria };
      return { ...p, geometria, ...gerarConforme({ ...p, geometria }) };
    });

  const regenerar = () => {
    setProjeto((p) => ({ ...p, ...gerarConforme(p), editado: false }));
    setSelecao(null);
  };

  const setCamadasGrupo = (grupo, n) =>
    setProjeto((p) => ({
      ...p,
      camadas: { ...p.camadas, [grupo]: n },
      barras: p.barras.map((b) => (b.grupo === grupo ? { ...b, camadas: n } : b)),
    }));

  const setProjetoEditado = (fn) => setProjeto((p) => ({ ...fn(p), editado: true }));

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
        setProjeto({ ...projetoInicial(), ...JSON.parse(t) });
        setSelecao(null);
      } catch {
        alert('Arquivo inválido.');
      }
    });
    ev.target.value = '';
  };
  const imagem3D = () => canvasRef.current && baixar(canvasRef.current.toDataURL('image/png'), `${projeto.nome || 'ponte'}-3d.png`);
  const novo = () => {
    setProjeto(projetoInicial());
    setSelecao(null);
  };

  const kg = (N) => (N * N_PARA_KGF).toFixed(1);
  const g = projeto.geometria;
  const semCortes = !!projeto.opcoes.semCortes;
  const a = modulo(projeto.palito);
  const vaoSC = g.paineis * a;
  const alturaSC = (g.andares ?? 1) * alturaTriangulo(a);
  const foraDoPalito = barrasForaDoPalito(projeto);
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
          <button onClick={imagem3D} disabled={layout === '2d'}>Imagem 3D</button>
          <button onClick={() => window.print()}>Imprimir relatório</button>
          <input ref={arquivoRef} type="file" accept=".json,application/json" hidden onChange={abrirJSON} />
        </nav>
      </header>

      <aside className="esquerda">
        <section>
          <h2>1. Modelo da treliça</h2>
          <label className="check destaque">
            <input type="checkbox" checked={semCortes} onChange={(e) => setSemCortes(e.target.checked)} />
            Sem cortar palitos (cada barra = 1 palito)
          </label>
          {semCortes ? (
            <>
              <Num rotulo="Triângulos na base" valor={g.paineis} onChange={(v) => setGeo('paineis', Math.min(20, Math.max(1, Math.round(v))))} min={1} max={20} />
              <Num rotulo="Andares de triângulos" valor={g.andares ?? 1} onChange={(v) => setGeo('andares', Math.min(4, Math.max(1, Math.round(v))))} min={1} max={4} />
              <table className="dados medidas">
                <tbody>
                  <tr><td>Barra (centro a centro dos nós)</td><td>{a.toFixed(0)} mm</td></tr>
                  <tr><td>Vão</td><td>{vaoSC.toFixed(0)} mm</td></tr>
                  <tr><td>Altura</td><td>{alturaSC.toFixed(0)} mm</td></tr>
                  <tr><td>Largura entre treliças</td><td>{larguraEfetiva(projeto).toFixed(0)} mm</td></tr>
                </tbody>
              </table>
              <p className="nota">Todas as barras têm o tamanho de um palito inteiro, então os triângulos são equiláteros. A largura é a que permite fazer as transversinas com um palito inteiro.</p>
            </>
          ) : (
            <>
          <label className="campo">
              <span>Tipo</span>
              <select value={g.tipo} onChange={(e) => setGeo('tipo', e.target.value)}>
                {Object.entries(TIPOS).map(([k, v]) => (
                  <option key={k} value={k}>{v}</option>
                ))}
              </select>
            </label>
            <Num rotulo="Vão (entre apoios)" valor={g.vao} onChange={(v) => setGeo('vao', v)} min={100} max={2000} passo={10} unidade="mm" />
            <Num rotulo="Altura" valor={g.altura} onChange={(v) => setGeo('altura', v)} min={20} max={600} passo={5} unidade="mm" />
            <Num rotulo="Nº de painéis" valor={g.paineis} onChange={(v) => setGeo('paineis', Math.max(2, Math.round(v)))} min={2} max={20} />
            <Num rotulo="Largura (entre treliças)" valor={g.largura} onChange={(v) => setGeo('largura', v)} min={30} max={400} passo={5} unidade="mm" />
            </>
          )}
          {projeto.editado ? (
            <div className="aviso">
              Você editou a treliça à mão, então mudar os números acima não a redesenha.
              <button onClick={regenerar}>Recriar a partir do modelo</button>
            </div>
          ) : (
            <p className="nota">Dica: depois de escolher o modelo, você pode arrastar nós e adicionar ou apagar barras no desenho.</p>
          )}
        </section>

        <section>
          <h2>2. Palitos por barra (camadas)</h2>
          {Object.entries(GRUPOS).filter(([k]) => !(semCortes && k === 'montante')).map(([k, gr]) => (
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
          <h2>3. Carga de teste</h2>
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
          <Num rotulo="Comprimento do palito" valor={projeto.palito.comprimento} onChange={(v) => set('palito', 'comprimento', v)} min={20} unidade="mm" />
          <Num rotulo="Largura do palito" valor={projeto.palito.largura} onChange={(v) => set('palito', 'largura', v)} min={1} passo={0.5} unidade="mm" />
          <Num rotulo="Espessura do palito" valor={projeto.palito.espessura} onChange={(v) => set('palito', 'espessura', v)} min={0.5} passo={0.1} unidade="mm" />
          <Num rotulo="Deslocamento das emendas" valor={projeto.palito.deslocamento ?? 57} onChange={(v) => set('palito', 'deslocamento', v)} min={0} unidade="mm" />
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
          <span className="sep" />
          <label className="check"><input type="checkbox" checked={colorir} onChange={(e) => setColorir(e.target.checked)} /> Cores de tração/compressão</label>
          <label className="check"><input type="checkbox" checked={mostrarValores} onChange={(e) => setMostrarValores(e.target.checked)} /> Mostrar esforços (kgf)</label>
        </div>
        {layout !== '3d' && (
          <div className="painel painel-2d">
            <h3>Elevação de uma treliça lateral</h3>
            <Editor2D
              projeto={projeto}
              setProjeto={setProjetoEditado}
              analise={analise.ok ? analise : null}
              selecao={selecao}
              setSelecao={setSelecao}
              colorir={colorir && analise.ok}
              semCortes={semCortes}
              foraDoPalito={foraDoPalito}
              mostrarValores={mostrarValores}
            />
          </div>
        )}
        {layout !== '2d' && (
          <div className="painel painel-3d">
            <h3>Modelo 3D <small>arraste para girar · roda do mouse para zoom · botão direito para mover</small></h3>
            <div className="canvas3d">
              <Suspense fallback={<div className="carregando">Carregando 3D…</div>}>
                <View3D projeto={projeto} analise={analise.ok ? analise : null} modoCor={colorir && analise.ok ? 'esforcos' : 'madeira'} canvasRef={canvasRef} />
              </Suspense>
            </div>
          </div>
        )}
      </main>

      <aside className="direita">
        <div className="abas">
          {[['resultados', 'Resultados'], ['materiais', 'Materiais'], ['ajuda', 'Como usar']].map(([k, v]) => (
            <button key={k} className={aba === k ? 'ativo' : ''} onClick={() => setAba(k)}>{v}</button>
          ))}
        </div>

        {aba === 'resultados' && (
          <>
            {semCortes && !secaoTransversal(projeto).inteira && (
              <div className="erro">
                As treliças ficaram grossas demais (muitas camadas) para a transversina de 1 palito inteiro. Reduza as camadas ou as transversinas vão precisar de emenda.
              </div>
            )}
            {foraDoPalito.length > 0 && (
              <div className="erro">
                {foraDoPalito.length} barra(s) não têm o tamanho de 1 palito ({a.toFixed(0)} mm entre nós) e precisariam de corte. Elas estão marcadas em vermelho no desenho.
              </div>
            )}
            {!analise.ok ? (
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

            <section className="selecionada">
              <h2>Barra selecionada</h2>
              {!barraSel ? (
                <p className="nota">Clique numa barra do desenho (modo “Selecionar / mover”) para ver e mudar seus palitos.</p>
              ) : (
                <>
                  <label className="campo">
                    <span>Tipo de barra</span>
                    <select value={barraSel.grupo} onChange={(e) => setBarra('grupo', e.target.value)}>
                      {Object.entries(GRUPOS).map(([k, gr]) => (
                        <option key={k} value={k}>{gr.nome}</option>
                      ))}
                    </select>
                  </label>
                  <div className="linha-camada">
                    <span>Camadas de palito</span>
                    <Contador valor={barraSel.camadas} onChange={(n) => setBarra('camadas', n)} />
                  </div>
                  <table className="dados">
                    <tbody>
                      <tr><td>Comprimento</td><td>{comprimento(porId[barraSel.a], porId[barraSel.b]).toFixed(1)} mm</td></tr>
                      <tr><td>Palitos (por treliça)</td><td>{Math.ceil(comprimento(porId[barraSel.a], porId[barraSel.b]) / projeto.palito.comprimento - 1e-9) * barraSel.camadas}</td></tr>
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

      <Relatorio projeto={projeto} analise={analise} materiais={materiais} eficiencia={eficiencia} />
    </div>
  );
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
        Contagem considerando palitos de {projeto.palito.comprimento} × {projeto.palito.largura} × {projeto.palito.espessura} mm, emendas
        desencontradas entre camadas e as duas treliças laterais. Comprem uns 15% a mais para perdas. Peso inclui ~10% de cola.
      </p>
    </section>
  );
}

function Ajuda() {
  return (
    <section className="ajuda">
      <h2>Como usar</h2>
      <ol>
        <li><b>Escolha o modelo</b> da treliça (Pratt, Howe, Warren…) e ajuste vão, altura e número de painéis.</li>
        <li><b>Ajuste o desenho:</b> arraste nós, crie nós e barras novas ou apague o que não quiser. Toda barra deve formar triângulos.</li>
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
        Treliça {TIPOS[g.tipo]} · vão {g.vao} mm · altura {g.altura} mm · {g.paineis} painéis · largura {g.largura} mm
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
