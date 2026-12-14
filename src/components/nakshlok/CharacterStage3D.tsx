import { Component, Suspense, useEffect, useState, type ReactNode } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { Volume2, VolumeX } from 'lucide-react';
import type { GatekeeperExpression } from '../../types/naksh';
import { BalHanuman3D, Madhav3D } from './CharacterModels3D';
import { CharacterGlbModel, type NakshModelKey } from './CharacterAssets3D';
import { speakCharacterLine, stopCharacterSpeech } from './cosmicHierarchy';

interface CharacterStage3DProps {
  character: 'hanuman' | 'madhav' | NakshModelKey;
  expression?: GatekeeperExpression;
  speechText?: string;
  title?: string;
  subtitle?: string;
  heightClass?: string;
  showPortal?: boolean;
  showExpressionBar?: boolean;
  showVoiceToggle?: boolean;
  actionButton?: ReactNode;
  onSelectCharacter?: () => void;
}

class StageErrorBoundary extends Component<
  { fallback: ReactNode; children: ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };
  static getDerivedStateFromError(): { hasError: boolean } {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) return this.props.fallback;
    return this.props.children;
  }
}

export function StageEnvironment() {
  const { gl, scene } = useThree();
  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    const room = new RoomEnvironment();
    const target = pmrem.fromScene(room, 0.04);
    scene.environment = target.texture;
    return () => {
      scene.environment = null;
      target.dispose();
      room.dispose();
      pmrem.dispose();
    };
  }, [gl, scene]);
  return null;
}

const hasWebGL = (() => {
  if (typeof document === 'undefined') return true;
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2') || c.getContext('webgl');
    if (gl) {
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return true;
    }
    return false;
  } catch {
    return false;
  }
})();

export function CharacterStage3D({
  character,
  expression: externalExpression,
  speechText,
  title,
  subtitle,
  heightClass = 'h-56',
  showPortal = false,
  showExpressionBar = true,
  showVoiceToggle = true,
  actionButton,
  onSelectCharacter,
}: CharacterStage3DProps) {
  const [localExpr, setLocalExpr] = useState<GatekeeperExpression>(
    externalExpression ?? (character === 'hanuman' || character === 'bal_hanuman' ? 'greeting' : 'idle'),
  );
  const [speaking, setSpeaking] = useState(false);

  useEffect(() => {
    if (externalExpression) {
      setLocalExpr(externalExpression);
    }
  }, [externalExpression]);

  useEffect(() => {
    return () => {
      stopCharacterSpeech();
    };
  }, []);

  const activeExpression = externalExpression ?? localExpr;
  const isHanuman = character === 'hanuman' || character === 'bal_hanuman';
  const voiceKey = isHanuman ? 'hanuman' : 'madhav';

  const handleToggleVoice = () => {
    if (!speechText) return;
    if (speaking) {
      stopCharacterSpeech();
      setSpeaking(false);
      setLocalExpr(isHanuman ? 'encouraging' : 'idle');
      return;
    }
    setSpeaking(true);
    setLocalExpr('talking');
    void speakCharacterLine(speechText, voiceKey, () => {
      setSpeaking(false);
      setLocalExpr(isHanuman ? 'encouraging' : 'idle');
    });
  };

  const quickMoods: Array<{ id: GatekeeperExpression; label: string }> = isHanuman
    ? [
        { id: 'waving', label: 'Wave' },
        { id: 'walking', label: 'Walk' },
        { id: 'talking', label: 'Talk' },
        { id: 'celebrating', label: 'Celebrate' },
      ]
    : [
        { id: 'idle', label: 'Calm' },
        { id: 'talking', label: 'Guide' },
        { id: 'waving', label: 'Greet' },
        { id: 'thinking', label: 'Analyze' },
      ];

  const accentHex = isHanuman ? '#F2BB58' : '#26C7E8';
  const bgGradient = isHanuman
    ? 'bg-[radial-gradient(circle_at_top,_rgba(249,115,22,0.24),_#0B1124_78%)]'
    : 'bg-[radial-gradient(circle_at_top,_rgba(38,199,232,0.22),_#0B1124_78%)]';

  const fallbackView = (
    <div className={`${heightClass} flex flex-col items-center justify-center p-4 text-center ${bgGradient}`}>
      <p className="text-xs font-mono text-[#F2BB58] uppercase">
        {title || (isHanuman ? 'Bal Hanuman · Gatekeeper' : 'Madhav · Personal Guide')}
      </p>
      <p className="text-xs text-slate-300 mt-1 max-w-xs">
        Interactive 3D character preview requires WebGL acceleration.
      </p>
    </div>
  );

  return (
    <div className="rounded-xl border border-[#263D78] bg-[#10172F] overflow-hidden flex flex-col">
      {(title || showVoiceToggle || actionButton) && (
        <div className="px-4 py-2.5 border-b border-[#263D78] flex items-center justify-between gap-3 bg-[#0D1329]">
          <div className="min-w-0">
            {subtitle && (
              <p className="text-[11px] font-mono uppercase tracking-wider truncate" style={{ color: accentHex }}>
                {subtitle}
              </p>
            )}
            {title && (
              <p className="text-sm font-semibold text-white truncate">{title}</p>
            )}
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {showVoiceToggle && speechText && (
              <button
                type="button"
                onClick={handleToggleVoice}
                title={speaking ? 'Stop voice' : 'Hear character speak'}
                className="p-1.5 rounded-lg border border-[#263D78] text-slate-200 hover:border-[#26C7E8] hover:text-white cursor-pointer transition-colors"
              >
                {speaking ? <Volume2 className="w-3.5 h-3.5 text-[#26C7E8]" /> : <VolumeX className="w-3.5 h-3.5" />}
              </button>
            )}
            {actionButton}
          </div>
        </div>
      )}

      {/* 3D Canvas Stage (Zero backdrop-blur overlays) */}
      <div className={`relative w-full ${heightClass} ${bgGradient}`}>
        {hasWebGL ? (
          <StageErrorBoundary fallback={fallbackView}>
            <Suspense
              fallback={
                <div className="w-full h-full flex items-center justify-center text-xs font-mono text-slate-300">
                  Loading 3D Companion...
                </div>
              }
            >
              <Canvas
                dpr={[1, 1.5]}
                camera={{ position: [0, 0.32, showPortal ? 2.85 : 2.35], fov: 40 }}
                gl={{ antialias: true, powerPreference: 'high-performance' }}
              >
                <StageEnvironment />
                <ambientLight intensity={0.68} />
                <directionalLight position={[2.2, 3.2, 3]} intensity={1.9} color="#FFFBEB" />
                <pointLight
                  position={[-2, 1.2, 2]}
                  intensity={1.35}
                  color={isHanuman ? '#26C7E8' : '#F2BB58'}
                />
                {character === 'hanuman' || character === 'bal_hanuman' ? (
                  <BalHanuman3D
                    expression={activeExpression}
                    position={[0, -0.02, 0]}
                    scale={1.06}
                    showPortal={showPortal}
                    onClick={onSelectCharacter}
                  />
                ) : character === 'madhav' ? (
                  <Madhav3D
                    expression={activeExpression}
                    position={[0, -0.02, 0]}
                    scale={1.06}
                    onClick={onSelectCharacter}
                  />
                ) : (
                  <CharacterGlbModel
                    modelKey={character}
                    expression={activeExpression}
                    position={[0, -0.75, 0]}
                    scale={1.08}
                    onClick={onSelectCharacter}
                  />
                )}
                <OrbitControls
                  enableZoom={false}
                  enablePan={false}
                  minPolarAngle={1.05}
                  maxPolarAngle={1.9}
                />
              </Canvas>
            </Suspense>
          </StageErrorBoundary>
        ) : (
          fallbackView
        )}

        {showExpressionBar && (
          <div className="absolute bottom-2 left-2.5 right-2.5 flex items-center justify-between gap-2 pointer-events-auto">
            <span className="text-[10px] font-mono uppercase tracking-wider px-2 py-0.5 rounded bg-[#0B1022]/90 border border-[#263D78] text-slate-300">
              Drag 3D · {activeExpression}
            </span>
            <div className="flex items-center gap-1">
              {quickMoods.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setLocalExpr(m.id)}
                  className={`px-2 py-0.5 rounded text-[10px] font-medium border cursor-pointer transition-colors ${
                    activeExpression === m.id
                      ? 'border-[#26C7E8] bg-[#26C7E8]/25 text-white'
                      : 'border-[#263D78] bg-[#0B1022]/90 text-slate-300 hover:text-white'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Speech Bubble */}
      {speechText && (
        <div className="px-4 py-3 border-t border-[#263D78] bg-[#0B1022] text-xs text-slate-200 leading-relaxed">
          <span className="font-mono font-semibold mr-1.5" style={{ color: accentHex }}>
            {isHanuman ? 'Bal Hanuman:' : title ? `${title.split('·')[0].trim()}:` : 'Madhav:'}
          </span>
          {speechText}
        </div>
      )}
    </div>
  );
}
