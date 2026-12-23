import assert from 'node:assert/strict';
import { referencia, TIPOS } from '../src/model.js';
import { paginar, distribuirGuias, W, H, aba } from '../src/paginacao.js';

const exemplo=paginar(referencia('warren',{vao:540,altura:45*Math.sqrt(3),paineis:6}).nos,5);
assert.deepEqual(exemplo.cortesX,[270]);
assert.equal(exemplo.folhas.length,2);
const guias=distribuirGuias(exemplo.folhas,[1,2,3,4]);
assert.deepEqual(guias.map(p=>p.itens),[[],[],[1,2,3,4]]);
assert.equal(distribuirGuias([],Array(11)).length,2);
assert.equal(paginar([{x:0,y:0},{x:500,y:0}],5).nosNos,false);
assert.equal(paginar([{x:0,y:0},{x:90,y:0}],5).folhas.length,1);
const alto=paginar([{x:0,y:0},{x:0,y:120},{x:0,y:240}],5);
assert.deepEqual(alto.cortesY,[-120]);
let total=0;
for (const tipo of Object.keys(TIPOS)) for(const paineis of [2,4,6,8,12,20])
for (const vao of [180,360,500,540,600,1080,2000]) for(const altura of [80,120,200,600]) {
  const {nos}=referencia(tipo,{vao,altura,paineis});
  const plano=paginar(nos,5);
  if(plano.nosNos) {
    for(const x of plano.cortesX) assert(nos.some(n=>n.x===x));
    for(const y of plano.cortesY) assert(nos.some(n=>-n.y===y));
  }
  for(const {fx,fy,i,j} of plano.folhas) {
    assert(fx.tamanho<=W+1e-6 && fy.tamanho<=H+1e-6);
    if(i) assert(Math.abs(fx.de+aba-plano.cortesX[i-1])<1e-6);
    if(j) assert(Math.abs(fy.de+aba-plano.cortesY[j-1])<1e-6);
  }
  const itens=Array.from({length:24},(_,i)=>i);
  const paginas=distribuirGuias(plano.folhas,itens);
  assert(paginas.slice(0,plano.folhas.length).every(p=>p.fx && !p.itens.length));
  const lista=paginas.slice(plano.folhas.length);
  assert(lista.every(p=>!p.fx && p.itens.length<=10));
  assert.deepEqual(lista.flatMap(p=>p.itens),itens);
  assert.equal(distribuirGuias(plano.folhas,[]).length,plano.folhas.length);
  total++;
}
console.log(total,'moldes verificados em A4');
