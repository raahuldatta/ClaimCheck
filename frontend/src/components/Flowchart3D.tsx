import { Canvas, useThree } from '@react-three/fiber';
import { useMemo } from 'react';
import * as THREE from 'three';
import './Flowchart3D.css';

interface Flowchart3DProps {
  variant: 'steps' | 'questions';
  className?: string;
}

interface FlowNode {
  x: number;
  y: number;
  width: number;
  height: number;
}

function FlowchartScene({ variant }: Pick<Flowchart3DProps, 'variant'>) {
  const { size } = useThree();
  const nodes = useMemo<FlowNode[]>(() => {
    const worldHeight = 2 * 13 * Math.tan((42 * Math.PI) / 360);
    const worldWidth = worldHeight * (size.width / Math.max(size.height, 1));
    if (variant === 'steps') {
      return size.width < 640
        ? [1.9, 0, -1.9].map((y) => ({ x: 0, y, width: worldWidth * 0.88, height: 1.35 }))
        : [-0.31, 0, 0.31].map((x) => ({
            x: x * worldWidth,
            y: 0,
            width: worldWidth * 0.27,
            height: 2,
          }));
    }

    return size.width < 640
      ? [4, 2.4, 0.8, -0.8, -2.4, -4].map((y) => ({
          x: 0,
          y,
          width: worldWidth * 0.88,
          height: 1.25,
        }))
      : [
          [-0.26, 2.6],
          [0.26, 2.6],
          [-0.26, 0],
          [0.26, 0],
          [-0.26, -2.6],
          [0.26, -2.6],
        ].map(([x, y]) => ({ x: x * worldWidth, y, width: worldWidth * 0.47, height: 2 }));
  }, [size.height, size.width, variant]);

  const connections = useMemo(() => {
    if (variant === 'steps') return [[0, 1], [1, 2]];
    if (size.width < 640) return nodes.slice(0, -1).map((_, index) => [index, index + 1]);
    return [[0, 1], [1, 3], [3, 2], [2, 4], [4, 5]];
  }, [nodes, size.width, variant]);

  const connectorTransforms = useMemo(
    () =>
      connections.map(([fromIndex, toIndex]) => {
        const from = nodes[fromIndex];
        const to = nodes[toIndex];
        const start = new THREE.Vector3(from.x, from.y, 0);
        const end = new THREE.Vector3(to.x, to.y, 0);
        const direction = end.clone().sub(start);
        const rotation = new THREE.Quaternion().setFromUnitVectors(
          new THREE.Vector3(0, 1, 0),
          direction.clone().normalize(),
        );
        return {
          position: [(start.x + end.x) / 2, (start.y + end.y) / 2, -0.18] as [number, number, number],
          rotation,
          length: direction.length(),
        };
      }),
    [connections, nodes],
  );

  return (
    <>
      <ambientLight intensity={1.4} />
      <directionalLight position={[3, 5, 6]} intensity={1.5} />
      {connectorTransforms.map(({ position, rotation, length }, index) => (
        <mesh key={`connector-${index}`} position={position} quaternion={rotation}>
          <cylinderGeometry args={[0.035, 0.035, length, 8]} />
          <meshStandardMaterial color="#5fa8c9" emissive="#1e5b74" emissiveIntensity={0.45} />
        </mesh>
      ))}
      {nodes.map((node, index) => (
        <mesh key={`node-${index}`} position={[node.x, node.y, 0]}>
          <boxGeometry args={[node.width, node.height, 0.34]} />
          <meshStandardMaterial
            color={index % 2 === 0 ? '#2e86ab' : '#1e5b74'}
            roughness={0.34}
            metalness={0.18}
            transparent
            opacity={0.72}
          />
        </mesh>
      ))}
    </>
  );
}

export function Flowchart3D({ variant, className = '' }: Flowchart3DProps) {
  if (typeof window === 'undefined' || !('WebGLRenderingContext' in window)) return null;

  return (
    <div aria-hidden="true" className={`flowchart-canvas ${className}`}>
      <Canvas
        camera={{ position: [0, 0, 13], fov: 42 }}
        dpr={[1, 1.5]}
        gl={{ alpha: true, antialias: true }}
      >
        <FlowchartScene variant={variant} />
      </Canvas>
    </div>
  );
}
