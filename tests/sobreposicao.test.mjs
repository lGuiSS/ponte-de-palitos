// Verifica que nenhum palito do modelo 3D invade outro.  Rode: npm test
import { projetoInicial, gerarTrelica, TIPOS } from '../src/model.js';
import { montarPalitos, encontrarSobreposicoes } from '../src/palitos3d.js';

const casos = [];
for (const tipo of Object.keys(TIPOS))
  for (const paineis of [4, 6, 7])
    for (const [ci, cs, d, m] of [[3, 3, 2, 2], [1, 1, 1, 1], [4, 2, 3, 1], [2, 5, 4, 3]])
      for (const altura of [120, 60])
        casos.push({ tipo, paineis, altura, camadas: { banzo_inf: ci, banzo_sup: cs, diagonal: d, montante: m, transversina: 2 } });

let falhas = 0;
for (const c of casos) {
  const p = projetoInicial();
  p.geometria = { ...p.geometria, tipo: c.tipo, paineis: c.paineis, altura: c.altura };
  p.camadas = c.camadas;
  Object.assign(p, gerarTrelica(p.geometria, p.camadas));
  const { caixas } = montarPalitos(p, null, 'madeira');
  const pares = encontrarSobreposicoes(caixas);
  if (pares.length) {
    falhas++;
    console.log('FALHA', JSON.stringify(c), pares.length, 'pares; ex.:', pares.slice(0, 3).map((x) => x.slice(0, 2).join(' x ')).join(' | '));
  }
}
console.log(`${casos.length - falhas}/${casos.length} configurações sem sobreposição`);
process.exit(falhas ? 1 : 0);
