import assert from 'node:assert/strict';
import { automatico, PADRAO, TIPOS, listaMateriais, espacamento, planoBarra, comprimento, alertasNos, analisar, importar } from '../src/model.js';
import { ordemMontagem, numerarCortes } from '../src/ordem.js';

// Os perfis curvos de 540 mm têm cortes exatos com palitos de 100 mm.
const palito100={...PADRAO.palito,comprimento:100};

for (const tipo of Object.keys(TIPOS)) for (const paineis of [4,6,9,10,12]) {
  for(const tabuleiro of [false,true]) {
    const p=automatico({...PADRAO,opcoes:{...PADRAO.opcoes,tabuleiro,travamentoSuperior:tabuleiro}},{tipo,paineis,altura:80});
    const ordem=ordemMontagem(p);
    const {k}=espacamento(p);
    const min=Math.min(0,...Object.values(k));
    const nos=new Map(p.nos.map(n=>[n.id,n]));
    const montadas=new Set();
    const ligacoes=new Map();
    for(const b of p.barras) {
      const {fileiras}=planoBarra(comprimento(nos.get(b.a),nos.get(b.b)),p.palito,b.camadas);
      fileiras.forEach((f,i)=>f.forEach((pc,j)=>{
        const numero=ordem.numeros.get(b.id)[i][j];
        assert.equal(ordem.niveis.get(numero),k[b.id]+pc.plano-min+1);
      }));
    }
    let ultimoX=-Infinity;
    for(const [a,b] of ordem.triangulos) {
      let novos=0;
      const antes=montadas.size;
      for(const br of p.barras) {
        const id=ordem.numeros.get(br.id).flat()[0];
        if(id<a || id>b) continue;
        const A=br.a,B=br.b;
        for(const C of ligacoes.get(A)||[]) if(ligacoes.get(B)?.has(C)){
          novos++;
          const x=(nos.get(A).x+nos.get(B).x+nos.get(C).x)/3;
          assert(x>=ultimoX-1e-6);
          ultimoX=x;
        }
        for(const [u,v] of [[A,B],[B,A]]) {
          if(!ligacoes.has(u)) ligacoes.set(u,new Set());
          ligacoes.get(u).add(v);
        }
        montadas.add(br.id);
      }
      assert.equal(novos,1);
      assert.equal(montadas.size-antes,antes===0?3:2);
    }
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
for(const paineis of [6,7]){
  const p=automatico({...PADRAO,versao:2,palito:palito100,camadas:Object.fromEntries(Object.keys(PADRAO.camadas).map(c=>[c,1]))},
    {tipo:'warren_curva',vao:540,altura:paineis===6?77:75,largura:85,paineis});
  assert.deepEqual(importar(JSON.parse(JSON.stringify(p))),p);
  assert(analisar(p).ok);
  assert.equal(alertasNos(p).size,0);
  assert.equal(espacamento(p).alertaTransversal,false);
  assert.deepEqual(listaMateriais(p).cortes.map(c=>[Math.round(c.len*1e6)/1e6,c.qtd]),
    paineis===6 ? [[100,95]] : [[100,92],[70,4],[60,8]]);
}
console.log('Triângulos, níveis e listas conferidos em',Object.keys(TIPOS).length*10,'configurações e nos dois perfis curvos');

for(const [altura,largura] of [[75,75],[120,70]]){
  const p=automatico({...PADRAO,versao:2,palito:palito100,camadas:Object.fromEntries(Object.keys(PADRAO.camadas).map(c=>[c,1]))},
    {tipo:'arco',vao:540,altura,largura,paineis:8,arcoModulado:altura===75});
  assert.deepEqual(importar(JSON.parse(JSON.stringify(p))),p);
  assert(analisar(p).ok);
  assert.equal(alertasNos(p).size,0);
  assert.equal(espacamento(p).alertaTransversal,false);
  assert.equal(ordemMontagem(p).triangulos.length,14);
  if(altura===75) assert.deepEqual(listaMateriais(p).cortes.map(c=>[Math.round(c.len*1e6)/1e6,c.qtd]),
    [[100,76],[85,10],[70,4],[60,8],[45,12]]);
  assert.equal(automatico(p,{paineis:9}).geometria.arcoModulado,undefined);
}
