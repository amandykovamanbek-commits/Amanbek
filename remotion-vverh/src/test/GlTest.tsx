import { ThreeCanvas } from "@remotion/three";
import { useCurrentFrame, useVideoConfig } from "remotion";
import { UnsignedByteType } from "three";
import { EffectComposer, Bloom, DepthOfField, Vignette } from "@react-three/postprocessing";

export const GlTest: React.FC = () => {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  return (
    <ThreeCanvas width={width} height={height} camera={{ position: [0, 0, 6], fov: 40 }} gl={{ preserveDrawingBuffer: true, antialias: false }}>
      <color attach="background" args={["#2a1e1a"]} />
      <fog attach="fog" args={["#3a2a3a", 4, 14]} />
      <ambientLight intensity={0.4} />
      <pointLight position={[2, 3, 4]} intensity={40} color="#f2b544" />
      {Array.from({ length: 30 }).map((_, i) => (
        <mesh key={i} position={[Math.sin(i * 1.7) * 3, Math.cos(i * 2.3) * 4, -i * 0.4]} rotation={[frame * 0.01, i, 0]}>
          <boxGeometry args={[0.8, 0.8, 0.8]} />
          <meshStandardMaterial color={i % 3 ? "#8a4b2a" : "#3fb8a6"} emissive={i % 5 === 0 ? "#3fb8a6" : "#000"} emissiveIntensity={3} />
        </mesh>
      ))}
      <EffectComposer multisampling={0} frameBufferType={UnsignedByteType}>
        <DepthOfField focusDistance={0.02} focalLength={0.05} bokehScale={4} />
        <Bloom intensity={0.8} luminanceThreshold={0.8} mipmapBlur />
        <Vignette darkness={0.6} />
      </EffectComposer>
    </ThreeCanvas>
  );
};
