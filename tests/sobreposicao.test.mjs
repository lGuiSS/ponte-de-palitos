// Verifica que nenhum palito do modelo 3D invade outro.  Rode: npm test
import { automatico, planoBarra, ensaioFlexao, alertasNos, planoDeCorte, projetoInicial, encaixes, pontaLivre, redimensionar, montarProjeto, grupoAutomatico, comprimento, analisar, importar, listaMateriais, referencia, TIPOS, passoNos, espacamento } from '../src/model.js';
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
// Palito real da turma: 112 × 10 × 2 mm.
const inicial = projetoInicial();
assert.deepEqual([inicial.palito.comprimento,inicial.palito.largura,inicial.palito.espessura],[112,10,2]);
assert.equal(passoNos(inicial.palito),102);
assert.equal(automatico(inicial).geometria.vao,612);
// Os valores exatos abaixo foram calculados para palitos de 100 mm.
const vazio = redimensionar(inicial,4,100);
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
assert.equal(vazio.palito.comprimento,100);
assert.equal(L,90);
assert.equal(vazio.geometria.vao,360);
const padraoAuto = automatico(vazio);
assert.equal(padraoAuto.geometria.vao,540);
assert.equal(padraoAuto.nos[1].x-padraoAuto.nos[0].x,90);
const personalizado = redimensionar(vazio,4,110,8);
assert.equal(passoNos(importar(personalizado).palito),102);
const legado = redimensionar(vazio,4,114);
legado.nos.forEach(o => o.x *= 114/104);
assert.equal(importar(legado).geometria.vao,416);
const perto = (x,y) => assert.ok(Math.abs(x-y)<1e-6,`${x} ≠ ${y}`);
for (const total of [45,95,96,100,101,109,110,114,117,180,218,224,350,620]) {
  for (const camadas of [1,2,3,6,12]) for (const sobreposicao of [undefined,5,16]) {
    const palito = {...vazio.palito,sobreposicao};
    const plano = planoDeCorte(total,palito,camadas);
    const todas = plano.fileiras.flat();
    perto(plano.madeira,todas.reduce((s,p)=>s+p.len,0));
    assert.equal(todas.length,plano.quantidade);
    for (const partes of plano.fileiras) {
      assert.equal(partes[0].inicio,0);
      assert.equal(partes.at(-1).fim,total);
      partes.forEach((pc,i)=>{
        assert.ok(pc.len>0 && pc.len<=vazio.palito.comprimento+1e-6);
        assert.equal(pc.rA && pc.rE,total===vazio.palito.comprimento);
        if (i) {
          const anterior=partes[i-1];
          assert.ok(!pc.rA && !anterior.rE);
          assert.equal(Math.abs(pc.plano-anterior.plano),1);
          assert.ok(pc.transpasse>0);
          perto(anterior.fim-pc.inicio,pc.transpasse);
        }
      });
    }
    todas.forEach((p,i) => {
      for (const q of todas.slice(i+1)) if (p.plano===q.plano)
        assert.ok(Math.min(p.fim,q.fim)-Math.max(p.inicio,q.inicio)<1e-6);
    });
  }
}
// Vão de 500 mm, oito painéis e altura de 75 mm.
const diagonal = Math.hypot(500/8,75);
const curta = planoBarra(diagonal,vazio.palito,1);
assert.ok(curta.inteiro && curta.alerta);
perto(curta.ponta,1.18593952558);
assert.equal(curta.quantidade,1);
assert.equal(curta.total,100);
assert.equal(planoBarra(98,vazio.palito,1).quantidade,1);
assert.equal(planoBarra(98.01,vazio.palito,1).quantidade,2);
assert.equal(planoBarra(90,vazio.palito,1).alerta,false);
assert.equal(planoBarra(75,vazio.palito,1).fileiras[0][0].len,85);
assert.equal(planoBarra(diagonal,{...vazio.palito,minimoNo:1.2},1).quantidade,2);
assert.equal(planoBarra(diagonal,legado.palito,1).quantidade,1);
const pratt = automatico(vazio,{vao:500,altura:75,paineis:8});
assert.ok(alertasNos(pratt).size>0);
const pecasPratt = montarPalitos(pratt,null,'madeira').pecas;
const diag = pratt.barras.find(b=>b.grupo==='diagonal');
const palitosDiag = pecasPratt.filter(p=>p.tag==='barra:'+diag.id);
assert.equal(palitosDiag.length,2*diag.camadas);
assert.ok(palitosDiag.every(pc=>pc.len===100 && pc.rA && pc.rE));
assert.deepEqual(encontrarSobreposicoes(pecasPratt),[]);
pratt.palito.minimoNo=2;
assert.equal(alertasNos(importar(pratt)).size,0);
const ensaio = ensaioFlexao(vazio.palito,80,200,0.4,1500);
perto(ensaio.E,7845.32);
perto(ensaio.mor,44.129925);
assert.equal(ensaioFlexao(vazio.palito,100,200,0.4,0).E,null);
assert.equal(ensaioFlexao(vazio.palito,80,200,0,0).E,null);
const exemplo = planoDeCorte(170,vazio.palito,1);
perto(exemplo.transpasse,10);
perto(exemplo.madeira,180);
perto(planoDeCorte(170,{...vazio.palito,sobreposicao:15},1).madeira,185);

for (const tipo of Object.keys(TIPOS)) {
  for (const [vao,altura,largura,paineis] of [[540,120,80,6],[624,120,80,6],[600,80,90,6],[850,234,170,7]]) {
    const p = automatico(vazio,{tipo,vao,altura,largura,paineis});
    p.barras[0].camadas=2;
    assert.deepEqual(importar(JSON.parse(JSON.stringify(p))),p);
    assert.ok(analisar(p).ok);
    const {pecas}=montarPalitos(p,null,'madeira');
    const materiais=listaMateriais(p);
    assert.equal(pecas.length,materiais.total);
    assert.equal(materiais.cortes.reduce((s,item)=>s+item.qtd,0),pecas.length);
    for (const item of materiais.cortes) {
      const usadas = pecas.filter(pc=>Number(!pc.rA)+Number(!pc.rE)===item.retas &&
        pc.len.toFixed(4)===item.len.toFixed(4));
      assert.equal(usadas.length,item.qtd);
    }
    assert.ok(pecas.some(pc=>pc.emenda));
    assert.ok(pecas.every(pc=>poseConfere(pc,p.palito.largura)));
    const mm=pecas.reduce((s,pc)=>s+pc.len,0);
    assert.ok(Math.abs(mm-materiais.linhas.reduce((s,l)=>s+l.comp,0))<1e-6);
    // Em ambas as orientações, mede o contato nas coordenadas finais do 3D.
    pecas.forEach((a,i) => {
      if (!a.emenda) return;
      const b = pecas[i+1];
      assert.equal(a.tag,b.tag);
      assert.equal(a.camada,b.camada);
      const d = b.pos.clone().sub(a.pos).applyQuaternion(a.quat.clone().invert());
      perto((a.len+b.len)/2-d.x,a.transpasse);
      perto(d.y,0);
      perto(Math.abs(d.z),p.palito.espessura);
      perto(Math.max(a.faixa[0],b.faixa[0]),Math.min(a.faixa[1],b.faixa[1]));
    });
    assert.deepEqual(encontrarSobreposicoes(pecas,1e-6),[],tipo);
  }
}
console.log('24 treliças automáticas com contato lateral sem interpenetração, cortes e migração verificados');
const casos = [];
for (const paineis of [2,4,6,7])
  for (const comprimento of [90,100,114,150])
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
