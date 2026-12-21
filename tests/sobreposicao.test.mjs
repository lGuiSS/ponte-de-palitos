// Verifica que nenhum palito do modelo 3D invade outro.  Rode: npm test
import { projetoInicial, gerarConforme, TIPOS, barrasForaDoPalito, listaMateriais, secaoTransversal } from '../src/model.js';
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

const casos = [];
for (const tipo of Object.keys(TIPOS))
  for (const paineis of [4, 6, 7])
    for (const [ci, cs, d, m] of [[3, 3, 2, 2], [1, 1, 1, 1], [4, 2, 3, 1], [2, 5, 4, 3]])
      for (const altura of [120, 60])
        for (const deslocamento of [57, 30, 0])
        casos.push({ tipo, paineis, altura, deslocamento, camadas: { banzo_inf: ci, banzo_sup: cs, diagonal: d, montante: m, transversina: 2 } });

// modo sem cortes: toda barra, transversina, travamento e pista deve ser 1 palito inteiro
for (const paineis of [1, 2, 3, 5, 8])
  for (const andares of [1, 2, 3])
    for (const [ci, cs, d] of [[3, 3, 2], [1, 1, 1], [4, 2, 3], [2, 5, 4]])
      casos.push({ semCortes: true, tipo: 'warren', paineis, andares, deslocamento: 57, camadas: { banzo_inf: ci, banzo_sup: cs, diagonal: d, montante: 2, transversina: 2 } });

let falhas = 0;
let emendadas = 0;
for (const c of casos) {
  const p = projetoInicial();
  p.geometria = { ...p.geometria, tipo: c.tipo, paineis: c.paineis, altura: c.altura, andares: c.andares };
  p.camadas = c.camadas;
  p.palito = { ...p.palito, deslocamento: c.deslocamento };
  p.opcoes = { ...p.opcoes, semCortes: !!c.semCortes };
  Object.assign(p, gerarConforme(p));
  const { pecas } = montarPalitos(p, null, 'madeira');
  if (c.semCortes) {
    // se as treliças ficarem grossas demais, a transversina precisa de emenda (o app avisa)
    const { inteira } = secaoTransversal(p);
    const cortados = pecas.filter(
      (pc) => (inteira || pc.tag.startsWith('barra:')) && (Math.abs(pc.len - p.palito.comprimento) > 0.5 || !pc.rA || !pc.rE)
    );
    const fora = barrasForaDoPalito(p);
    const mat = listaMateriais(p).total;
    if (!inteira) emendadas++;
    if (cortados.length || fora.length || mat !== pecas.length) {
      falhas++;
      console.log('FALHA sem cortes', JSON.stringify(c), cortados.length, 'peças cortadas', fora.length, 'barras fora', mat, '!=', pecas.length);
      continue;
    }
  }
  const ruins = pecas.filter((pc) => !poseConfere(pc, p.palito.largura));
  if (ruins.length) { falhas++; console.log('FALHA pose', JSON.stringify(c), ruins.length); continue; }
  const pares = encontrarSobreposicoes(pecas);
  if (pares.length) {
    falhas++;
    console.log('FALHA', JSON.stringify(c), pares.length, 'pares; ex.:', pares.slice(0, 3).map((x) => x.slice(0, 2).join(' x ')).join(' | '));
  }
}
console.log(`${casos.length - falhas}/${casos.length} configurações sem sobreposição (${emendadas} sem cortes com transversina emendada por excesso de camadas)`);
process.exit(falhas ? 1 : 0);
