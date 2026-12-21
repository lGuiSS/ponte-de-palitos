import { useLayoutEffect, useMemo, useRef } from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls, GizmoHelper, GizmoViewport } from '@react-three/drei';
import * as THREE from 'three';
import { apoios, espacamento, comprimento, alertasNos } from './model.js';
import { montarPalitos, contornoPalito } from './palitos3d.js';

const S = 0.01; // 1 unidade 3D = 100 mm

const geoCache = new Map();
function geometriaPalito(len, b, t, rA, rE) {
  const chave = `${len.toFixed(8)}|${b}|${t}|${rA ? 1 : 0}${rE ? 1 : 0}`;
  if (!geoCache.has(chave)) {
    const pts = contornoPalito(len, b, rA, rE, 10);
    const forma = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x * S, y * S)));
    const prof = t * S;
    const g = new THREE.ExtrudeGeometry(forma, { depth: prof, bevelEnabled: false, curveSegments: 10 });
    g.translate(0, 0, -prof / 2);
    g.computeVertexNormals();
    geoCache.set(chave, g);
  }
  return geoCache.get(chave);
}

function GrupoPalitos({ geo, lista }) {
  const ref = useRef();
  useLayoutEffect(() => {
    const m = new THREE.Matrix4();
    const um = new THREE.Vector3(1, 1, 1);
    lista.forEach((c, i) => {
      m.compose(c.pos.clone().multiplyScalar(S), c.quat, um);
      ref.current.setMatrixAt(i, m);
      ref.current.setColorAt(i, c.cor);
    });
    ref.current.instanceMatrix.needsUpdate = true;
    if (ref.current.instanceColor) ref.current.instanceColor.needsUpdate = true;
    ref.current.computeBoundingSphere();
  }, [lista]);
  return (
    <instancedMesh key={lista.length} ref={ref} args={[geo, null, lista.length]} castShadow receiveShadow>
      <meshStandardMaterial roughness={0.75} />
    </instancedMesh>
  );
}

function Palitos({ pecas, palito }) {
  const grupos = useMemo(() => {
    const m = new Map();
    for (const pc of pecas) {
      const g = geometriaPalito(pc.len, palito.largura, palito.espessura, pc.rA, pc.rE);
      if (!m.has(g)) m.set(g, []);
      m.get(g).push(pc);
    }
    return [...m.entries()];
  }, [pecas, palito]);
  return grupos.map(([geo, lista], i) => <GrupoPalitos key={geo.uuid + lista.length} geo={geo} lista={lista} />);
}

// Delimita a face de contato sem encurtar ou deslocar nenhuma das peças.
function Emendas({ pecas, palito }) {
  const vertices = useMemo(() => {
    const pontos = [];
    const b = palito.largura/2 + 0.015, t = palito.espessura/2;
    for (const pc of pecas) {
      if (!pc.transpasse) continue;
      // Marcar as duas bordas da sobreposição, cada qual na peça que termina ali.
      for (const x of [!pc.rA && -pc.len/2, !pc.rE && pc.len/2]) {
        if (x === false) continue;
        const cantos = [[-b,-t],[b,-t],[b,t],[-b,t]].map(([y,z]) =>
          new THREE.Vector3(x,y,z).applyQuaternion(pc.quat).add(pc.pos).multiplyScalar(S));
        cantos.forEach((v,i) => pontos.push(...v.toArray(),...cantos[(i+1)%4].toArray()));
      }
    }
    return new Float32Array(pontos);
  }, [pecas,palito]);
  if (!vertices.length) return null;
  return <lineSegments frustumCulled={false}>
    <bufferGeometry><bufferAttribute attach="attributes-position" args={[vertices,3]} /></bufferGeometry>
    <lineBasicMaterial color="#51341d" />
  </lineSegments>;
}

function Cena({ projeto, analise, modoCor }) {
  const { pecas, xc, yBase, zExt } = useMemo(() => montarPalitos(projeto, analise, modoCor), [projeto, analise, modoCor]);
  const ap = apoios(projeto.nos);
  const porId = Object.fromEntries(projeto.nos.map((n) => [n.id, n]));
  const { W, alertaTransversal } = espacamento(projeto);
  const avisos = alertasNos(projeto);
  const piso = Math.min(...projeto.nos.map(n => n.y)) - 310;
  const mesas = ap
    ? [porId[ap.fixo].x - xc, porId[ap.movel].x - xc].map((x, i) => ({ x: x + (i === 0 ? -60 : 60), i }))
    : [];
  const cargas = analise?.cargas ? Object.entries(analise.cargas).filter(([, P]) => P > 0) : [];
  const Pmax = Math.max(...cargas.map(([, P]) => P), 1);
  return (
    <>
      <ambientLight intensity={0.55} />
      <directionalLight position={[4, 8, 5]} intensity={1.6} castShadow shadow-mapSize={[2048, 2048]} shadow-camera-left={-8} shadow-camera-right={8} shadow-camera-top={8} shadow-camera-bottom={-8} />
      <hemisphereLight args={['#dbeafe', '#a16207', 0.35]} />
      <Palitos pecas={pecas} palito={projeto.palito} />
      <Emendas pecas={pecas} palito={projeto.palito} />
      {projeto.nos.filter(n=>avisos.has(n.id) || (alertaTransversal && (n.base || projeto.opcoes.travamentoSuperior))).flatMap(n =>
        [-1,1].map(lado =>
          <mesh key={n.id+':'+lado} position={[(n.x-xc)*S,n.y*S,lado*(zExt+0.5)*S]}>
            <ringGeometry args={[projeto.palito.largura*S*0.4,projeto.palito.largura*S*0.74,32]} />
            <meshBasicMaterial color="#ffda24" side={THREE.DoubleSide} toneMapped={false} />
          </mesh>
        ))}
      {/* mesas de apoio */}
      {mesas.map((m) => (
        <mesh key={m.i} position={[m.x * S, (yBase - 10 - 150) * S, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.2, 3, (2 * zExt + 160) * S]} />
          <meshStandardMaterial color="#cbd5e1" />
        </mesh>
      ))}
      {/* setas de carga (aplicada no banzo inferior das duas treliças) */}
      {cargas.flatMap(([id, P]) =>
        [-1, 1].map((lado) => {
          const n = porId[id];
          if (!n) return null;
          const h = 0.25 + 0.5 * (P / Pmax);
          return (
            <group key={id + lado} position={[(n.x - xc) * S, (n.y - 15) * S - h / 2, (lado * W * S) / 2]}>
              <mesh>
                <cylinderGeometry args={[0.012, 0.012, h, 8]} />
                <meshStandardMaterial color="#ea580c" />
              </mesh>
              <mesh position={[0, -h / 2 - 0.04, 0]} rotation={[Math.PI, 0, 0]}>
                <coneGeometry args={[0.04, 0.09, 12]} />
                <meshStandardMaterial color="#ea580c" />
              </mesh>
            </group>
          );
        })
      )}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, piso * S, 0]} receiveShadow>
        <planeGeometry args={[60, 60]} />
        <meshStandardMaterial color="#f3f4f6" />
      </mesh>
      <gridHelper args={[60, 120, '#cbd5e1', '#e5e7eb']} position={[0, (piso + 1) * S, 0]} />
    </>
  );
}

export default function View3D({ projeto, analise, modoCor, canvasRef }) {
  const xs = projeto.nos.map(n=>n.x), ys = projeto.nos.map(n=>n.y);
  const centro = (Math.min(...ys)+Math.max(...ys))*S/2;
  const vao = Math.max(Math.max(...xs)-Math.min(...xs),projeto.geometria.altura*1.25)*S;
  return (
    <Canvas
      shadows
      camera={{ position: [vao * 0.75, centro + vao * 0.5, vao * 1.25], fov: 38, near: 0.01, far: 2000 }}
      gl={{ preserveDrawingBuffer: true, antialias: true }}
      onCreated={({ gl }) => canvasRef && (canvasRef.current = gl.domElement)}
    >
      <color attach="background" args={['#eef2f7']} />
      <Cena projeto={projeto} analise={analise} modoCor={modoCor} />
      <OrbitControls makeDefault target={[0, centro, 0]} />
      <GizmoHelper alignment="bottom-right" margin={[60, 60]}>
        <GizmoViewport labelColor="white" axisHeadScale={0.9} />
      </GizmoHelper>
    </Canvas>
  );
}

export { comprimento };
