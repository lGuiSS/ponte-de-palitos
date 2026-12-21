import { useLayoutEffect, useMemo, useRef } from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls, GizmoHelper, GizmoViewport } from '@react-three/drei';
import * as THREE from 'three';
import { apoios, comprimento } from './model.js';
import { montarPalitos } from './palitos3d.js';

const S = 0.01; // 1 unidade 3D = 100 mm

function Palitos({ caixas }) {
  const ref = useRef();
  useLayoutEffect(() => {
    const m = new THREE.Matrix4();
    caixas.forEach((c, i) => {
      m.compose(c.pos.clone().multiplyScalar(S), c.quat, new THREE.Vector3(...c.escala).multiplyScalar(S));
      ref.current.setMatrixAt(i, m);
      ref.current.setColorAt(i, c.cor);
    });
    ref.current.instanceMatrix.needsUpdate = true;
    if (ref.current.instanceColor) ref.current.instanceColor.needsUpdate = true;
    ref.current.computeBoundingSphere();
  }, [caixas]);
  return (
    <instancedMesh key={caixas.length} ref={ref} args={[null, null, caixas.length]} castShadow receiveShadow>
      <boxGeometry args={[1, 1, 1]} />
      <meshStandardMaterial roughness={0.75} />
    </instancedMesh>
  );
}

function Cena({ projeto, analise, modoCor }) {
  const { caixas, xc, yBase } = useMemo(() => montarPalitos(projeto, analise, modoCor), [projeto, analise, modoCor]);
  const ap = apoios(projeto.nos);
  const porId = Object.fromEntries(projeto.nos.map((n) => [n.id, n]));
  const W = projeto.geometria.largura;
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
      <Palitos caixas={caixas} />
      {/* mesas de apoio */}
      {mesas.map((m) => (
        <mesh key={m.i} position={[m.x * S, (yBase - 10 - 150) * S, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.2, 3, (W + 200) * S]} />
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
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, (yBase - 310) * S, 0]} receiveShadow>
        <planeGeometry args={[60, 60]} />
        <meshStandardMaterial color="#f3f4f6" />
      </mesh>
      <gridHelper args={[60, 120, '#cbd5e1', '#e5e7eb']} position={[0, (yBase - 309) * S, 0]} />
    </>
  );
}

export default function View3D({ projeto, analise, modoCor, canvasRef }) {
  const vao = projeto.geometria.vao * S;
  return (
    <Canvas
      shadows
      camera={{ position: [vao * 0.75, vao * 0.5, vao * 1.25], fov: 38, near: 0.01, far: 200 }}
      gl={{ preserveDrawingBuffer: true, antialias: true }}
      onCreated={({ gl }) => canvasRef && (canvasRef.current = gl.domElement)}
    >
      <color attach="background" args={['#eef2f7']} />
      <Cena projeto={projeto} analise={analise} modoCor={modoCor} />
      <OrbitControls makeDefault target={[0, projeto.geometria.altura * S * 0.4, 0]} />
      <GizmoHelper alignment="bottom-right" margin={[60, 60]}>
        <GizmoViewport labelColor="white" axisHeadScale={0.9} />
      </GizmoHelper>
    </Canvas>
  );
}

export { comprimento };
