// Verifica que nenhum palito do modelo 3D invade outro.  Rode: npm test
import { projetoInicial, encaixes, pontaLivre, redimensionar, montarProjeto, grupoAutomatico, comprimento, analisar, importar, listaMateriais, referencia, TIPOS, passoNos, espacamento } from '../src/model.js';
import * as THREE from 'three';
import { montarPalitos, encontrarSobreposicoes, contornoPalito } from '../src/palitos3d.js';

// confere que a peça desenhada (posição + rotação) coincide com o contorno verificado
function poseConfere(pc, b) {
  const pts = contornoPalito(pc.len, b, pc.rA, pc.rE);
  return pts.every(([u, v], i) => {
    const P = new THREE.Vector3(u, v, 0).applyQuaternion(pc.quat).add(pc.pos);
    const c = pc.cont[i];
    const [x, y] = pc.plano === 'xy' ? [P.x, P.y] : [P.x, P.z];
    return Math.abs(x - c.x) < 1e-6 && Math.abs(y - c.y) < 1e-6;
  });
}

import assert from 'node:assert/strict';
for (const tipo of Object.keys(TIPOS)) assert.ok(referencia(tipo).barras.length);
const vazio = projetoInicial();
assert.equal(vazio.barras.length, 0);
assert.equal(analisar(vazio).ok, false);
assert.throws(() => montarProjeto(vazio, [{id:'b',a:'n0_0',b:'n4_0',camadas:1,grupo:'diagonal'}]));
// distância entre nós: as pontas arredondadas ficam centradas nos nós
const L = passoNos(vazio.palito);
const primeiro = vazio.nos[0];
for (const angulo of [17.3,45,90,132,-73,270]) {
  const fim = {...pontaLivre(primeiro,angulo,L),id:'n8'};
  const p = montarProjeto({...vazio,nos:[...vazio.nos,fim]},[
    {id:'b0',a:primeiro.id,b:fim.id,camadas:2,grupo:grupoAutomatico(primeiro,fim)}
  ]);
  assert.equal(p.barras[0].grupo, angulo===90 || angulo===270 ? 'montante' : 'diagonal');
  const novo = importar(JSON.parse(JSON.stringify(redimensionar(p,4,135))));
  const D135 = 135 - vazio.palito.largura;
  assert.ok(Math.abs(comprimento(novo.nos[0],novo.nos.at(-1))-D135)<1e-7);
  assert.ok(Math.abs(novo.geometria.vao - 4*D135) < 1e-9);
  const pontos = encaixes(fim,p.nos,L);
  assert.ok(pontos.length);
  for (const q of pontos) {
    assert.ok(Math.abs(comprimento(q,fim)-L)<1e-6);
    assert.ok(p.nos.some(n=> n.id!==fim.id && Math.abs(comprimento(q,n)-L)<1e-6));
  }
  fim.x+=1;
  assert.throws(()=>montarProjeto({...p,nos:[...vazio.nos,fim]}));
}
function malha(n,L) {
  const pontos = [];
  for(let j=0;j<=2;j++) for(let i=j;i<=2*n-j;i+=2)
    pontos.push({id:`n${i}_${j}`,x:i*L/2,y:j*L*Math.sqrt(3)/2});
  return pontos;
}
const casos = [];
for (const paineis of [2,4,6,7])
  for (const comprimento of [90,114,150])
    for (const niveis of [1,2])
      for (const [ci,cs,d] of [[3,3,2],[1,1,1],[4,2,3],[2,5,4]])
        casos.push({paineis, comprimento, niveis, ci,cs,d});
let falhas = 0, bloqueadas = 0;
for (const c of casos) {
  const base = projetoInicial();
  base.geometria.paineis = c.paineis;
  base.palito.comprimento = c.comprimento;
  Object.assign(base.camadas, {banzo_inf:c.ci,banzo_sup:c.cs,diagonal:c.d});
  const D = passoNos(base.palito);
  const pontos = malha(c.paineis,D).filter(n => n.y < c.niveis*D);
  const barras = [];
  for (const a of pontos) for (const b of pontos) {
    if (a.id >= b.id || Math.abs(comprimento(a,b)-D)>1e-6) continue;
    const grupo = grupoAutomatico(a,b);
    barras.push({id:'b'+barras.length,a:a.id,b:b.id,grupo,camadas:base.camadas[grupo]});
  }
  const p = importar(JSON.parse(JSON.stringify(montarProjeto({...base,nos:pontos},barras))));
  const resultado = analisar(p);
  if (!espacamento(p).cabe) {
    assert.equal(resultado.ok, false);
    assert.match(resultado.msg, /camadas/);
    bloqueadas++;
    continue;
  }
  assert.ok(resultado.ok && Number.isFinite(resultado.cargaRuptura));
  assert.ok(Object.values(resultado.barras).every(b => Math.abs(b.L-D)<1e-6));
  const { pecas } = montarPalitos(p, null, 'madeira');
  assert.equal(pecas.length, listaMateriais(p).total);
  assert.ok(pecas.every(pc => pc.len === c.comprimento && pc.rA && pc.rE));
  const ruins = pecas.filter((pc) => !poseConfere(pc, p.palito.largura));
  if (ruins.length) { falhas++; console.log('FALHA pose', JSON.stringify(c), ruins.length); continue; }
  const pares = encontrarSobreposicoes(pecas);
  if (pares.length) {
    falhas++;
    console.log('FALHA', JSON.stringify(c), pares.length, 'pares; ex.:', pares.slice(0, 3).map((x) => x.slice(0, 2).join(' x ')).join(' | '));
  }
}
console.log(`${casos.length - falhas}/${casos.length} configurações verificadas, incluindo ${bloqueadas} bloqueadas por excesso de camadas`);
process.exit(falhas ? 1 : 0);
