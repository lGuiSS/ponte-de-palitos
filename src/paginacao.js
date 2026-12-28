// Milímetros no A4 paisagem. Cada divisão repete 3,5 mm de cada lado.
export const W = 282.5, H = 170, aba = 3.5;
const eps = 1e-6;

// Entre soluções com o mesmo número de folhas, equilibra o tamanho dos trechos.
export function dividirEixo(coordenadas, limite, borda) {
  const nos = [...new Set(coordenadas)].sort((a,b)=>a-b);
  const inicio = nos[0]-borda, fim = nos.at(-1)+borda;
  const pontos = [inicio,...nos.slice(1,-1),fim];
  const planos = [{n:0,custo:0}];
  for (let i=1;i<pontos.length;i++) {
    for (let j=i-1;j>=0;j--) {
      const tamanho = pontos[i]-pontos[j]+(j ? aba : 0)+(i===pontos.length-1 ? 0 : aba);
      if (tamanho>limite+eps) break;
      if (!planos[j]) continue;
      const n = planos[j].n+1, custo = planos[j].custo+tamanho*tamanho;
      const atual = planos[i];
      if (!atual || n<atual.n || (n===atual.n && custo<atual.custo))
        planos[i] = {n,custo,anterior:j};
    }
  }
  const cortes = [];
  const possivel = !!planos[pontos.length-1];
  if (possivel) {
    for (let i=planos.length-1; planos[i].anterior>0;) {
      i=planos[i].anterior;
      cortes.unshift(pontos[i]);
    }
  } else {
    // Só se imprime esta alternativa com autorização explícita na prévia.
    const n=Math.ceil((fim-inicio)/(limite-2*aba));
    for(let i=1;i<n;i++) cortes.push(inicio+(fim-inicio)*i/n);
  }
  const limites = [inicio,...cortes,fim];
  const faixas = limites.slice(1).map((b,i)=>{
    const a=limites[i], de=a-(i ? aba : 0), ate=b+(i<cortes.length ? aba : 0);
    return {de, tamanho:ate-de, marcas:[i ? a : null,i<cortes.length ? b : null].filter(v=>v!==null)};
  });
  return {possivel,cortes,faixas};
}

export function paginar(nos,raio,bordaX=raio+1,largura=W,altura=H) {
  const horizontal = dividirEixo(nos.map(n=>n.x),largura,bordaX);
  const vertical = dividirEixo(nos.map(n=>-n.y),altura,raio+8);
  const folhas = vertical.faixas.flatMap((fy,j)=>horizontal.faixas.map((fx,i)=>({i,j,fx,fy})));
  return {folhas,cols:horizontal.faixas.length,linhas:vertical.faixas.length,
    nosNos:horizontal.possivel && vertical.possivel, cortesX:horizontal.cortes,cortesY:vertical.cortes};
}

export function distribuirGuias(folhas,itens) {
  const paginas=folhas.map(f=>({...f,itens:[]}));
  const porFolha=10;
  for(let i=0;i<itens.length;i+=porFolha) {
    paginas.push({itens:itens.slice(i,i+porFolha)});
  }
  return paginas;
}
