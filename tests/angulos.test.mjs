import assert from 'node:assert/strict';
import { angulosEntreBarras, folhasCotadas, folhasPalitos, grau, layoutCotado, layoutPalitos } from '../src/angulos.js';
import { criarExemplo } from '../src/exemplos.js';
import { PADRAO, TIPOS, automatico } from '../src/model.js';

const valores = p => [...new Set(angulosEntreBarras(p).map(a=>grau(a.graus)))].sort();
assert.deepEqual(valores(criarExemplo('warren')),['60°']);
assert.deepEqual(valores(criarExemplo('pratt')),['45°','90°']);
assert.deepEqual(valores(criarExemplo('howe')),['45°','90°']);

// Nos exemplos, todas as medidas cabem no desenho de uma folha.
for (const id of ['warren','pratt','howe']) {
  const p = criarExemplo(id), d = layoutCotado(p);
  assert.equal(d.cotas.length,p.barras.length,id);
  assert.equal(d.angulos.length,d.totalAngulos,id);
  assert.equal(folhasCotadas(p),1,id);
}

// Cotas pelo contorno: [comprimento, altura, recuo do topo, sobreposição, barras].
const bordas = {warren:[520,98.3,51,10,['112']],pratt:[570,80,70,10,['112','80']],howe:[570,80,70,10,['112','80']]};
for (const [id,[total,altura,recuo,sobreposicao,medidas]] of Object.entries(bordas)) {
  const p = criarExemplo(id), d = layoutPalitos(p), perto = (a,b) => assert(Math.abs(a-b)<1e-6,`${id}: ${a} ≠ ${b}`);
  perto(d.borda.direita-d.borda.esquerda,total);
  perto(d.borda.cima-d.borda.baixo,altura);
  perto(d.superior.trechos[0].ini-d.borda.esquerda,recuo);
  for (const nivel of [d.inferior,d.superior]) {
    assert.equal(nivel.sobreposicoes.length,nivel.trechos.length-1);
    nivel.sobreposicoes.forEach(s=>perto(s.fim-s.ini,sobreposicao));
  }
  assert.deepEqual([...new Set(d.barras.map(b=>b.texto))].sort(),medidas);
  assert.equal(folhasPalitos(p),1);
  assert(d.detalhe);
}

// Treliças trianguladas: três ângulos por triângulo, somando 180°, e nenhuma medida perdida.
let casos = 0;
for (const tipo of Object.keys(TIPOS)) for (const paineis of [2,4,6,7,8,12,20]) for (const altura of [60,120,300]) {
  const p = automatico(PADRAO,{tipo,paineis,altura,vao:540});
  const angulos = angulosEntreBarras(p);
  const triangulos = p.barras.length-p.nos.length+1;
  // O topo reentrante do arco acrescenta ângulos externos menores que 180°.
  if (tipo!=='arco') assert.equal(angulos.length,3*triangulos,`${tipo} ${paineis}`);
  if (tipo!=='arco') assert(Math.abs(angulos.reduce((s,a)=>s+a.graus,0)-180*triangulos)<1e-6);
  for (const d of [layoutCotado(p),layoutPalitos(p)]) {
    const nomes = d.listas.flat().flatMap(l=>l.texto?.match(/P\d+(–P\d+)+/g) ?? []);
    const listados = tracos => nomes.filter(n=>n.split('–').length===tracos+1).length;
    assert.equal(d.cotas.length+listados(1),p.barras.length);
    assert.equal(d.angulos.length+listados(2),angulos.length);
  }
  casos++;
}
console.log(`Ângulos e cotas conferidos em ${casos} treliças`);
