import assert from 'node:assert/strict';
import { EXEMPLOS, criarExemplo, exemploAberto } from '../src/exemplos.js';
import { alertasNos, espacamento, importar, listaMateriais } from '../src/model.js';
import { montarPalitos, encontrarSobreposicoes } from '../src/palitos3d.js';
import { paginar } from '../src/paginacao.js';

// Peças da ponte completa: [quantidade, medida final, pontas retas].
const esperado = {
  warren:[[84,112,0]],
  pratt:[[64,112,0],[42,80,1]],
  howe:[[64,112,0],[42,80,1]],
};

for (const id of Object.keys(EXEMPLOS)) {
  const p = criarExemplo(id);
  assert.deepEqual(listaMateriais(p).cortes.map(c=>[c.qtd,+c.len.toFixed(4),c.retas]),esperado[id],id);
  const {cabe,alertaTransversal} = espacamento(p);
  assert(cabe && !alertaTransversal,id);
  assert.equal(alertasNos(p).size,0,id);
  assert.deepEqual(encontrarSobreposicoes(montarPalitos(p).pecas),[],id);
  assert(paginar(p.nos,8.3,8.3).nosNos,id);

  assert.equal(exemploAberto(p),id);
  assert.equal(exemploAberto(importar(JSON.parse(JSON.stringify(p)))),id);
  assert.equal(exemploAberto({...p,camadas:{...p.camadas,diagonal:2}}),'');
}
console.log('Exemplos fáceis conferidos: peças, cortes, ligações e molde');
