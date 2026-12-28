// Compensa impressoras que reduzem ou ampliam a página inteira.
// A folha de teste sai sempre sem correção e traz uma linha de LINHA mm.
import { W, H } from './paginacao.js';

export const LINHA = 200, MIN = 180, MAX = 210;
const CHAVE = 'ponte-palitos:linha-teste';
const RODAPE = 24; // cabeçalho e rodapé da folha do molde, em mm

export const medidaValida = v => Number.isFinite(v) && v>=MIN && v<=MAX;

// Todas as medidas da folha estão em mm no papel, já com a escala da impressora.
// Se a página é reduzida ao imprimir, as margens encolhem no PDF para que o
// molde ampliado continue cabendo.
export function folhaCalibrada(medida = LINHA) {
  const fator = medidaValida(medida) ? LINHA/medida : 1;
  const largura = Math.min(W,295/fator), altura = Math.min(H+RODAPE,206.5/fator);
  return {fator,largura,altura,util:altura-RODAPE,
    margemX:(297-largura*fator)/2-0.25, margemY:(210-altura*fator)/2-1};
}

export function lerMedida() {
  try {
    const v = Number(localStorage.getItem(CHAVE));
    return medidaValida(v) ? v : LINHA;
  } catch {
    return LINHA;
  }
}

export function guardarMedida(v) {
  try { localStorage.setItem(CHAVE,v); } catch { /* sem armazenamento, vale só nesta janela */ }
}
