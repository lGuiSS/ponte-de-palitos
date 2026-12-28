import assert from 'node:assert/strict';
import { analisar, projetoInicial, automatico, importar, TIPOS } from '../src/model.js';

const perto = (x,y) => assert.ok(Math.abs(x-y)<1e-6, `${x} ≠ ${y}`);
const viga = projetoInicial();
viga.nos = viga.nos.slice(0,3);
viga.barras = [0,1].map(i=>({id:'b'+i,a:viga.nos[i].id,b:viga.nos[i+1].id,camadas:2,grupo:'banzo_inf'}));
viga.carga = {total:20,modo:'centro'};
assert.equal(analisar(viga).ok,false);
viga.opcoes.ligacoes='rigidas';
const r=analisar(viga);
assert.ok(r.ok);
const P=10, L=viga.nos[2].x-viga.nos[0].x, I=4*10**3/12;
perto(r.flecha,P*L**3/(48*viga.material.E*I));
perto(r.barras.b0.V,P/2);
perto(r.barras.b1.V,-P/2);
perto(r.barras.b0.Ma,0);
perto(r.barras.b0.Mb,P*L/4);
perto(r.barras.b1.Ma,P*L/4);
perto(r.barras.b1.Mb,0);
perto(r.barras.b0.N,0);
perto(r.maxUso,(P*L/4)*5/I/viga.material.fc);
viga.nos.push({id:'solto',x:60,y:70});
assert.equal(analisar(viga).ok,false);

for (const tipo of Object.keys(TIPOS)) for (const modo of ['centro','distribuida']) {
  const p=automatico(projetoInicial(),{tipo});
  p.carga.modo=modo;
  const a=analisar(p);
  assert.ok(a.ok && Object.values(a.barras).every(b=>b.V===0 && b.Ma===0 && b.Mb===0));
  p.opcoes.ligacoes='rigidas';
  const r=analisar(importar(JSON.parse(JSON.stringify(p))));
  assert.ok(r.ok && r.flecha>0 && Number.isFinite(r.cargaRuptura));
  const nos=Object.fromEntries(p.nos.map(n=>[n.id,n]));
  const saldo=Object.fromEntries(p.nos.map(n=>[n.id,[0,(r.reacoes[n.id]||0)-(r.cargas[n.id]||0),0]]));
  for (const b of p.barras) {
    const {N,V,Ma,Mb,L}=r.barras[b.id];
    const c=(nos[b.b].x-nos[b.a].x)/L, s=(nos[b.b].y-nos[b.a].y)/L;
    const x=N*c+V*s, y=N*s-V*c;
    saldo[b.a][0]+=x; saldo[b.a][1]+=y; saldo[b.a][2]+=Ma;
    saldo[b.b][0]-=x; saldo[b.b][1]-=y; saldo[b.b][2]-=Mb;
  }
  for (const f of Object.values(saldo)) f.forEach(x=>perto(x,0));
}
console.log('Viga biapoiada, instabilidade e equilíbrio dos 12 pórticos verificados');
