import {useEffect, useRef, useState} from 'react';
import { MousePointer2 } from 'lucide-react';

// Contagem curta inspirada no Count Up do React Bits, sem dependência de animação.
export function CountUp({to}) {
  const [valor,setValor]=useState(to);
  const atual=useRef(to);
  useEffect(()=>{
    const de=atual.current;
    if(de===to) return;
    if(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      atual.current=to; setValor(to); return;
    }
    let frame;
    const inicio=performance.now();
    function avancar(t) {
      const progresso=Math.min(1,Math.max(0,(t-inicio)/280));
      atual.current=Math.round(to+(de-to)*(1-progresso)**3);
      setValor(atual.current);
      if(progresso<1) frame=requestAnimationFrame(avancar);
    }
    frame=requestAnimationFrame(avancar);
    return ()=>cancelAnimationFrame(frame);
  },[to]);
  return <b aria-label={String(to)}>{valor}</b>;
}

export function Marca(){
  return <svg width="41" height="32" viewBox="0 0 44 32" aria-hidden="true">
    <g stroke="#f4bd60" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" fill="none">
      <path d="M2 24L12 7H32L42 24H2L12 7L22 24L32 7M2 28H42"/>
    </g>
    {[2,12,22,32,42].map((x,i)=><circle key={x} cx={x} cy={i%2?7:24} r="2" fill="#fff1cd"/>)}
  </svg>
}

export function Palito({palito,auto}) {
  return <div className="ficha">
    <h2>Palito de madeira</h2>
    <svg viewBox="0 0 264 124" role="img" aria-label="Dimensões do palito">
      <defs>
        <linearGradient id="madeira" x2="0.3" y2="1">
          <stop stopColor="#fae4bb"/><stop offset=".54" stopColor="#edc68e"/><stop offset="1" stopColor="#e5b878"/>
        </linearGradient>
        <clipPath id="perfil"><rect width="216" height="21" rx="10.5"/></clipPath>
      </defs>
      <g transform="translate(23 78) rotate(-15)">
        <rect width="216" height="21" rx="10.5" y="4" fill="#b17a40"/>
        <rect width="216" height="21" rx="10.5" fill="url(#madeira)" stroke="#c28d4e" strokeWidth=".8"/>
        <g clipPath="url(#perfil)" stroke="#a26322" strokeWidth=".6" opacity=".36" fill="none">
          {Array.from({length:16},(_,i)=><path key={i} d={`M${i*43%160-46} ${i*1.5} q36 ${i%3-2} 70 0 t90 0`}/>)}
          <ellipse cx="126" cy="13" rx="15" ry="2"/><ellipse cx="126" cy="13" rx="7" ry="1"/>
        </g>
        <path d="M0 -3v-13m0 6h216m0 -6v13" fill="none" stroke="#8b6c4c" strokeWidth=".85"/>
        <rect x="79" y="-19" width="58" height="17" fill="#faf7f1"/>
        <text x="108" y="-6" textAnchor="middle" fontSize="12" fontWeight="700" fill="#664422">{palito.comprimento} mm</text>
      </g>
    </svg>
    <div className="medidas"><span>Largura <b>{palito.largura} mm</b></span><span>Espessura <b>{palito.espessura} mm</b></span></div>
    <p className="nota"><MousePointer2 size={16}/>{auto?'Clique em uma barra para ver as camadas e os cortes.':'Use Selecionar para conferir as camadas de cada barra.'}</p>
  </div>;
}
