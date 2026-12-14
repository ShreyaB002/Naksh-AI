import React from 'react';
import type { CompanionId, EvolutionStageId, GatekeeperExpression } from '../../types/naksh';
import { ExactCharacterImage } from './ExactCharacterImageView';

interface BalHanuman3DProps {
  expression?: GatekeeperExpression;
  position?: [number, number, number];
  scale?: number;
  showPortal?: boolean;
  onClick?: () => void;
}

interface Madhav3DProps {
  expression?: GatekeeperExpression;
  position?: [number, number, number];
  scale?: number;
  onClick?: () => void;
}

/**
 * Bal Hanuman Gatekeeper — Exact image asset matching reference screenshots
 */
export function BalHanuman3D({
  expression,
  position = [0, 0, 0],
  scale = 1,
  showPortal = false,
  onClick,
}: BalHanuman3DProps) {
  return (
    <div className="relative flex items-center justify-center p-2" onClick={onClick}>
      <ExactCharacterImage
        characterKey="bal_hanuman"
        className="w-48 h-48 md:w-64 md:h-64 object-cover rounded-3xl shadow-2xl border-2 border-amber-500/60"
        alt="Bal Hanuman"
      />
    </div>
  );
}

/**
 * Krishna / Madhav Guide — Exact image asset matching reference screenshots
 */
export function Madhav3D({
  expression = 'idle',
  position = [0, 0, 0],
  scale = 1,
  onClick,
}: Madhav3DProps) {
  return (
    <div className="relative flex items-center justify-center p-2" onClick={onClick}>
      <ExactCharacterImage
        characterKey="krishna"
        className="w-44 h-44 md:w-56 md:h-56 object-cover rounded-3xl shadow-2xl border-2 border-purple-500/60"
        alt="Krishna Madhav"
      />
    </div>
  );
}

/**
 * Learner Evolution Avatar — Exact image asset matching reference screenshots
 */
export function LearnerAvatar3D({
  stage,
  heroId = 'arjun',
  position = [0, 0, 0],
  scale = 1,
}: {
  stage: EvolutionStageId;
  heroId?: string;
  position?: [number, number, number];
  scale?: number;
}) {
  return (
    <div className="relative flex items-center justify-center p-2">
      <ExactCharacterImage
        characterKey={heroId || 'arjun'}
        className="w-36 h-36 md:w-48 md:h-48 object-cover rounded-2xl shadow-xl border-2 border-cyan-500/60"
        alt="Learner Avatar"
      />
    </div>
  );
}

/**
 * Distinct Mythological Companions — Exact image assets matching reference screenshots
 */
export function MythologicalCompanion3D({
  companion,
  position = [0, 0, 0],
  scale = 1,
}: {
  companion: CompanionId | string;
  position?: [number, number, number];
  scale?: number;
}) {
  const companionKey =
    companion === 'Garuda'
      ? 'garuda'
      : companion === 'Airavata'
      ? 'airavata'
      : companion === 'Hamsa'
      ? 'hamsa'
      : 'garuda';

  return (
    <div className="relative flex items-center justify-center p-2">
      <ExactCharacterImage
        characterKey={companionKey}
        className="w-28 h-28 md:w-36 md:h-36 object-cover rounded-2xl shadow-xl border-2 border-amber-400/50"
        alt={String(companion)}
      />
    </div>
  );
}
