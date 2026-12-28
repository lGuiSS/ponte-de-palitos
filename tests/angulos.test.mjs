import assert from 'node:assert/strict';
import { angulosEntreBarras, folhasCotadas, grau, layoutCotado } from '../src/angulos.js';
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

// Treliças trianguladas: três ângulos por triângulo, somando 180°, e nenhuma medida perdida.
let casos = 0;
for (const tipo of Object.keys(TIPOS)) for (const paineis of [2,4,6,7,8,12,20]) for (const altura of [60,120,300]) {
  const p = automatico(PADRAO,{tipo,paineis,altura,vao:540});
  const angulos = angulosEntreBarras(p), d = layoutCotado(p);
  const triangulos = p.barras.length-p.nos.length+1;
  // O topo reentrante do arco acrescenta ângulos externos menores que 180°.
  if (tipo!=='arco') assert.equal(angulos.length,3*triangulos,`${tipo} ${paineis}`);
  if (tipo!=='arco') assert(Math.abs(angulos.reduce((s,a)=>s+a.graus,0)-180*triangulos)<1e-6);
  const nomes = d.listas.flat().flatMap(l=>l.texto?.match(/P\d+(–P\d+)+/g) ?? []);
  const listados = tracos => nomes.filter(n=>n.split('–').length===tracos+1).length;
  assert.equal(d.cotas.length+listados(1),p.barras.length);
  assert.equal(d.angulos.length+listados(2),angulos.length);
  casos++;
}
console.log(`Ângulos e cotas conferidos em ${casos} treliças`);
