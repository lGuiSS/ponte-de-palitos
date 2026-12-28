import { PADRAO, automatico } from './model.js';

// A montagem mais fácil de cada treliça com palitos de 112 × 10 × 2 mm.
// Largura de 90 mm deixa inteiras as travessas, o travamento e a pista.
const umaCamada = Object.fromEntries(Object.keys(PADRAO.camadas).map(k=>[k,1]));

export const EXEMPLOS = {
  warren: { nome:'Warren fácil', resumo:'sem cortes',
    nota:'Todos os palitos são inteiros, com os nós a 102 mm.',
    geometria:{tipo:'warren',vao:510,altura:88.3,largura:90,paineis:5} },
  pratt: { nome:'Pratt fácil', resumo:'cortes de 80 mm',
    nota:'Peças horizontais e verticais da lateral têm 80 mm. As inclinadas são palitos inteiros e sobram 1,5 mm a mais em cada ponta.',
    geometria:{tipo:'pratt',vao:560,altura:70,largura:90,paineis:8} },
  howe: { nome:'Howe fácil', resumo:'cortes de 80 mm',
    nota:'Peças horizontais e verticais da lateral têm 80 mm. As inclinadas são palitos inteiros e sobram 1,5 mm a mais em cada ponta.',
    geometria:{tipo:'howe',vao:560,altura:70,largura:90,paineis:8} },
};

export function criarExemplo(id) {
  const {nome,geometria} = EXEMPLOS[id];
  return automatico({...structuredClone(PADRAO),nome,versao:2,camadas:{...umaCamada},nos:[],barras:[]},geometria);
}

// Identifica o exemplo aberto enquanto as medidas e as camadas não mudarem.
const montagem = p => JSON.stringify([p.nos,p.barras,p.geometria.largura,p.camadas,
  p.palito.comprimento,p.palito.largura,p.palito.espessura,p.palito.minimoNo ?? 1,p.palito.sobreposicao ?? p.palito.largura]);
const montagens = Object.keys(EXEMPLOS).map(id=>[id,montagem(criarExemplo(id))]);

export function exemploAberto(p) {
  if (!p.automatico) return '';
  const atual = montagem(p);
  return montagens.find(([,m])=>m===atual)?.[0] ?? '';
}
