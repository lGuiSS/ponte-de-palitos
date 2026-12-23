import assert from 'node:assert/strict';
import { automatico, PADRAO, TIPOS, listaMateriais } from '../src/model.js';
import { ordemMontagem, numerarCortes } from '../src/ordem.js';

for (const tipo of Object.keys(TIPOS)) for (const paineis of [4,6,9,10,12]) {
  for(const tabuleiro of [false,true]) {
    const p=automatico({...PADRAO,opcoes:{...PADRAO.opcoes,tabuleiro,travamentoSuperior:tabuleiro}},{tipo,paineis,altura:80});
    const ordem=ordemMontagem(p);
    const lateral=[...ordem.numeros.values()].flat(2);
    const ids=[...ordem.porMedida.values()].flat().sort((a,b)=>a-b);
    assert.deepEqual(ids,Array.from({length:ids.length},(_,i)=>i+1));
    assert.equal(ordem.numeros.size,p.barras.length);
    const {cortes,total}=listaMateriais(p);
    assert.equal(ids.length+lateral.length,total);
    for (const c of cortes) {
      const numeros=ordem.porMedida.get(c.len.toFixed(4)+'/'+c.retas);
      assert.equal(c.qtd,numeros.length+numeros.filter(n=>n<=lateral.length).length);
    }
    assert(numerarCortes(cortes,ordem).every(c=>c.numeros));
  }
}
console.log('Ordem de montagem e lista de cortes conferidas em 50 configurações');
