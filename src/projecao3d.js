import { Vector3 } from 'three';
import { montarPalitos, contornoPalito } from './palitos3d.js';
import { GRUPOS } from './model.js';

// Projeção ortográfica em milímetros. O buffer de profundidade permite imprimir
// as mesmas peças do 3D sem depender de WebGL ou da posição da câmera interativa.
function desenhar(canvas,pecas,palito,direcao,centro,janela) {
  const ctx=canvas.getContext('2d');
  if(!ctx) return;
  const w=canvas.width,h=canvas.height;
  const z=new Vector3(...direcao).normalize();
  const x=new Vector3(z.z,0,-z.x).normalize(), y=z.clone().cross(x);
  const projetar=v=>[v.dot(x),-v.dot(y),v.dot(z)];
  const luz=new Vector3(-.4,.8,.55).normalize();
  const dados=ctx.createImageData(w,h), pixels=dados.data;
  pixels.fill(255);
  const depth=new Float32Array(w*h).fill(-Infinity);
  const donos=new Uint32Array(w*h);
  let xmin=Infinity,xmax=-Infinity,ymin=Infinity,ymax=-Infinity;
  const formas=pecas.map(pc=>{
    const cont=contornoPalito(pc.len,palito.largura,pc.rA,pc.rE,12);
    const faces=[-1,1].map(s=>cont.map(([u,v])=>{
      const q=new Vector3(u,v,s*palito.espessura/2).applyQuaternion(pc.quat).add(pc.pos);
      const [a,b,c]=projetar(q);
      xmin=Math.min(xmin,a);xmax=Math.max(xmax,a);ymin=Math.min(ymin,b);ymax=Math.max(ymax,b);
      return [a,b,c];
    }));
    return {pc,faces,cont};
  });
  if(!formas.length) return;
  const [cx,cy]=centro ? projetar(centro) : [(xmin+xmax)/2,(ymin+ymax)/2];
  const escala=janela ? h/janela : .94*Math.min(w/(xmax-xmin),h/(ymax-ymin));
  // Todas as faces são convexas. Interpolar z entre as duas bordas de cada linha.
  function face(pts,normal,pc,id) {
    normal.applyQuaternion(pc.quat);
    if(normal.dot(z)<=0) return;
    const fator=.58+.39*Math.max(0,normal.dot(luz))+.16*normal.dot(z);
    const cor=pc.rgb.map(v=>Math.min(255,Math.round(v*fator)));
    const ys=pts.map(q=>q[1]);
    const fim=Math.min(h,Math.ceil(Math.max(...ys)));
    for(let j=Math.max(0,Math.ceil(Math.min(...ys)));j<fim;j++){
      let a=Infinity,b=-Infinity,za=0,zb=0;
      for(let k=0;k<pts.length;k++){
        const v=pts[k],u=pts[(k+1)%pts.length];
        if((v[1]>j)===(u[1]>j)) continue;
        const f=(j-v[1])/(u[1]-v[1]),xx=v[0]+f*(u[0]-v[0]),zz=v[2]+f*(u[2]-v[2]);
        if(xx<a){a=xx;za=zz;}
        if(xx>b){b=xx;zb=zz;}
      }
      if(!(b>a))continue;
      const dz=(zb-za)/(b-a);
      for(let i=Math.max(0,Math.ceil(a));i<Math.min(w,b);i++){
        const off=j*w+i,d=za+dz*(i-a);
        if(d<=depth[off])continue;
        depth[off]=d;donos[off]=id;
        pixels[off*4]=cor[0];pixels[off*4+1]=cor[1];pixels[off*4+2]=cor[2];
      }
    }
  }
  formas.forEach(({pc,faces:[a,b],cont},i)=>{
    for(const v of [a,b])for(const q of v){q[0]=(q[0]-cx)*escala+w/2;q[1]=(q[1]-cy)*escala+h/2}
    face(a,new Vector3(0,0,-1),pc,i+1);
    face(b,new Vector3(0,0,1),pc,i+1);
    cont.forEach(([u,v],j)=>{
      const k=(j+1)%cont.length;
      face([a[j],b[j],b[k],a[k]],new Vector3(cont[k][1]-v,u-cont[k][0],0).normalize(),pc,i+1);
    });
  });
  for(let i=w;i<donos.length;i++){
    if(donos[i] && (donos[i]!==donos[i-1] || donos[i]!==donos[i-w]))
      for(let c=0;c<3;c++)pixels[i*4+c]*=.55;
  }
  ctx.putImageData(dados,0,0);
  return ponto=>{
    const [u,v]=projetar(ponto);
    return [(u-cx)*escala+w/2,(v-cy)*escala+h/2];
  };
}

export function vistasDaPonte(projeto,no,telas) {
  const {pecas,xc}=montarPalitos(projeto,null,'madeira');
  const {palito,barras}=projeto;
  const barrasNo=new Map(barras.filter(b=>b.a===no.id || b.b===no.id).map(b=>['barra:'+b.id,b]));
  for(const pc of pecas) pc.rgb=pc.cor.clone().convertLinearToSRGB().toArray().map(v=>v*255);
  const localizar=desenhar(telas[0],pecas,palito,[.64,.44,1],null,null);
  const ligacao=pecas.filter(pc=>pc.pos.z>0 && barrasNo.has(pc.tag) &&
    (barrasNo.get(pc.tag).a===no.id ? pc.inicio===0 : !pc.emenda));
  if(!ligacao.length) return;
  const zs=ligacao.map(pc=>pc.pos.z),zc=(Math.min(...zs)+Math.max(...zs))/2;
  const centro=new Vector3(no.x-xc,no.y,zc);
  // Localiza o nó na mesma lateral usada nas duas ampliações.
  if(localizar){
    const ctx=telas[0].getContext('2d');
    const [u,v]=localizar(centro);
    ctx.beginPath();ctx.arc(u,v,22,0,2*Math.PI);
    ctx.lineWidth=9;ctx.strokeStyle='#ffffff';ctx.stroke();
    ctx.lineWidth=5;ctx.strokeStyle='#a7440a';ctx.stroke();
  }
  const alcance=Math.max(5*palito.largura,Math.max(...zs)-Math.min(...zs)+3*palito.largura);
  desenhar(telas[1],ligacao,palito,[.64,.54,1],centro,alcance);
  const fator=Math.max(1,Math.min(6,alcance/(Math.max(...zs)-Math.min(...zs)||1)));
  const abertas=ligacao.map(pc=>{
    const pos=pc.pos.clone();
    pos.z=zc+(pos.z-zc)*fator;
    const hex=GRUPOS[barrasNo.get(pc.tag).grupo].cor;
    return {...pc,pos,rgb:hex.slice(1).match(/../g).map(c=>parseInt(c,16))};
  });
  desenhar(telas[2],abertas,palito,[-1,.5,.85],centro,alcance*1.28);
}
