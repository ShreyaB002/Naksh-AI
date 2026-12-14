import { useState } from 'react';
import { Flame, Shield, Sparkles, Swords, Trophy, X, Zap } from 'lucide-react';
import type {
  BossBattleDefinition,
  BossQuestion,
  EvolutionStageId,
  PowerId,
} from '../../types/naksh';
import { BOSS_CATALOG } from './cosmicHierarchy';

interface BossBattleArenaProps {
  isOpen: boolean;
  onClose: () => void;
  learnerLevel: number;
  evolutionStage: EvolutionStageId;
  unlockedPowers: PowerId[];
  defeatedBosses: string[];
  targetSkillContext?: string;
  onVictory: (boss: BossBattleDefinition, xpEarned: number) => Promise<void>;
  onAskMadhavMistake: (topic: string, mistakeSummary: string) => void;
}

export default function BossBattleArena({
  isOpen,
  onClose,
  learnerLevel,
  evolutionStage,
  unlockedPowers,
  defeatedBosses,
  targetSkillContext,
  onVictory,
  onAskMadhavMistake,
}: BossBattleArenaProps) {
  const [selectedBoss, setSelectedBoss] = useState<BossBattleDefinition>(BOSS_CATALOG[0]);
  const [questions, setQuestions] = useState<BossQuestion[]>([]);
  const [loading, setLoading] = useState(false);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [bossHp, setBossHp] = useState(100);
  const [learnerShield, setLearnerShield] = useState(100);
  const [kavachUsed, setKavachUsed] = useState(false);
  const [tejasActive, setTejasActive] = useState(false);
  const [hintRevealed, setHintRevealed] = useState(false);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [battleState, setBattleState] = useState<'select' | 'combat' | 'victory' | 'defeat'>('select');
  const [correctCount, setCorrectCount] = useState(0);
  const [savingWin, setSavingWin] = useState(false);

  if (!isOpen) return null;

  const hasSmriti = unlockedPowers.includes('Smriti');
  const hasTejas = unlockedPowers.includes('Tejas');
  const hasKavach = unlockedPowers.includes('Kavach');

  const startEncounter = async (boss: BossBattleDefinition) => {
    setSelectedBoss(boss);
    setLoading(true);
    setBattleState('combat');
    setCurrentIdx(0);
    setBossHp(boss.hp);
    setLearnerShield(100);
    setKavachUsed(false);
    setHintRevealed(false);
    setSelectedOption(null);
    setCorrectCount(0);

    try {
      const res = await fetch('/api/ai/boss-battle', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          domain: boss.domain,
          bossName: boss.name,
          learnerLevel,
          evolutionStage,
          targetSkillContext,
        }),
      });
      const data = (await res.json()) as { questions?: BossQuestion[] };
      if (Array.isArray(data.questions) && data.questions.length > 0) {
        setQuestions(data.questions);
      } else {
        throw new Error('No boss questions generated');
      }
    } catch {
      setQuestions([
        {
          id: 'fallback-1',
          prompt: `In ${boss.domain}, which approach best prevents cascading failures under unexpected input?`,
          options: [
            'Validate invariants at system boundaries and isolate state mutations',
            'Ignore edge cases until production logs show failures',
            'Duplicate global mutable state across modules',
            'Skip automated checks to deploy faster',
          ],
          correctIndex: 0,
          explanation: 'Boundary validation and isolated state mutations prevent invalid state from propagating.',
          hint: 'Think about where bad data first enters a system.',
        },
        {
          id: 'fallback-2',
          prompt: `Which habit yields the strongest long-term mastery in ${boss.domain}?`,
          options: [
            'Copying snippets without understanding assumptions',
            'Testing edge cases and tracing why each step holds',
            'Avoid reviewing mistakes after assessments',
            'Memorizing syntax without building small experiments',
          ],
          correctIndex: 1,
          explanation: 'Tracing invariants and testing edge cases builds transferable mastery.',
          hint: 'Mastery relies on understanding invariants, not rote memory.',
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const currentQuestion = questions[currentIdx];

  const handleAnswer = (optIdx: number) => {
    if (selectedOption !== null || !currentQuestion) return;
    setSelectedOption(optIdx);

    const isCorrect = optIdx === currentQuestion.correctIndex;
    const damagePerHit = Math.ceil(selectedBoss.hp / Math.max(1, questions.length - 1));

    if (isCorrect) {
      setCorrectCount((c) => c + 1);
      setBossHp((hp) => Math.max(0, hp - damagePerHit));
    } else if (hasKavach && !kavachUsed) {
      setKavachUsed(true);
    } else {
      setLearnerShield((s) => Math.max(0, s - 35));
    }
  };

  const handleNext = async () => {
    if (bossHp <= 0 || currentIdx >= questions.length - 1) {
      const won = bossHp <= 0 || correctCount >= Math.ceil(questions.length / 2);
      if (won) {
        setBattleState('victory');
        setSavingWin(true);
        const bonusMultiplier = tejasActive ? 1.25 : 1;
        const totalXp = Math.round(selectedBoss.xpReward * bonusMultiplier);
        try {
          await onVictory(selectedBoss, totalXp);
        } finally {
          setSavingWin(false);
        }
      } else {
        setBattleState('defeat');
      }
      return;
    }

    if (learnerShield <= 0) {
      setBattleState('defeat');
      return;
    }

    setCurrentIdx((i) => i + 1);
    setSelectedOption(null);
    setHintRevealed(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75">
      <div className="w-full max-w-3xl rounded-2xl border border-[#7654DA]/50 bg-[#10172F] shadow-2xl overflow-hidden flex flex-col max-h-[88vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/10 bg-[#181F44]">
          <div className="flex items-center gap-2.5">
            <Swords className="w-5 h-5 text-[#F2BB58]" />
            <div>
              <h3 className="text-base font-bold text-white">Cosmic Guardian Boss Arena</h3>
              <p className="text-xs text-slate-300">
                Adaptive knowledge battles scaled to Level {learnerLevel} · {evolutionStage}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg border border-white/10 text-slate-300 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto flex-1 space-y-4">
          {battleState === 'select' && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs text-slate-300">
                  Choose any Domain Guardian below to challenge for XP, Companion bonds, and Constellation power.
                </p>
                {hasTejas && (
                  <button
                    type="button"
                    onClick={() => setTejasActive((v) => !v)}
                    className={`px-3 py-1 rounded-lg border text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5 ${
                      tejasActive
                        ? 'border-[#F2BB58] bg-[#F2BB58]/20 text-[#F2BB58]'
                        : 'border-white/15 bg-white/5 text-slate-300'
                    }`}
                  >
                    <Flame className="w-3.5 h-3.5" />
                    Tejas (+25% XP): {tejasActive ? 'Armed' : 'Arm Power'}
                  </button>
                )}
              </div>

              <div className="grid sm:grid-cols-2 gap-3.5">
                {BOSS_CATALOG.map((boss) => {
                  const defeated = defeatedBosses.includes(boss.id);
                  return (
                    <div
                      key={boss.id}
                      className="rounded-xl border border-white/15 bg-[#0A1022] p-4 flex flex-col justify-between gap-3"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] uppercase tracking-wider font-semibold text-[#26C7E8]">
                            {boss.domain}
                          </span>
                          {defeated && (
                            <span className="text-[11px] font-semibold text-[#F2BB58] inline-flex items-center gap-1">
                              <Trophy className="w-3 h-3" /> Conquered
                            </span>
                          )}
                        </div>
                        <h4 className="text-base font-bold text-white mt-1">{boss.name}</h4>
                        <p className="text-xs text-slate-400 mt-0.5">{boss.title}</p>
                      </div>

                      <div className="space-y-2">
                        <div className="text-[11px] text-slate-300 flex items-center justify-between">
                          <span>Reward: +{boss.xpReward} XP</span>
                          <span>
                            {boss.unlockCompanion ? `Bond: ${boss.unlockCompanion}` : ''}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => void startEncounter(boss)}
                          className="w-full py-2 rounded-lg bg-gradient-to-r from-[#7654DA] to-[#26C7E8] text-white text-xs font-semibold hover:opacity-95 cursor-pointer"
                        >
                          {defeated ? 'Rematch Guardian' : 'Challenge Guardian'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}

          {battleState === 'combat' && (
            <div className="space-y-4">
              {/* HP & Shield Bars */}
              <div className="grid sm:grid-cols-2 gap-4 rounded-xl border border-white/10 bg-[#0A1022] p-3.5">
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="font-semibold text-rose-300">{selectedBoss.name}</span>
                    <span className="text-slate-300">{bossHp} / {selectedBoss.hp} HP</span>
                  </div>
                  <div className="h-2.5 rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-rose-500 to-amber-400 transition-all"
                      style={{ width: `${Math.round((bossHp / selectedBoss.hp) * 100)}%` }}
                    />
                  </div>
                </div>
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="font-semibold text-[#26C7E8]">Explorer Focus Shield</span>
                    <span className="text-slate-300">
                      {learnerShield}% {hasKavach && !kavachUsed ? '· Kavach Ready' : ''}
                    </span>
                  </div>
                  <div className="h-2.5 rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-[#26C7E8] to-emerald-400 transition-all"
                      style={{ width: `${learnerShield}%` }}
                    />
                  </div>
                </div>
              </div>

              {loading ? (
                <div className="py-12 text-center space-y-2">
                  <Sparkles className="w-7 h-7 text-[#26C7E8] animate-spin mx-auto" />
                  <p className="text-sm text-slate-200">
                    Summoning {selectedBoss.name}&apos;s adaptive {selectedBoss.domain} trials...
                  </p>
                </div>
              ) : currentQuestion ? (
                <div className="space-y-4">
                  <div className="flex items-center justify-between text-xs text-slate-400">
                    <span>
                      Trial {currentIdx + 1} of {questions.length}
                    </span>
                    {hasSmriti && !hintRevealed && selectedOption === null && (
                      <button
                        type="button"
                        onClick={() => setHintRevealed(true)}
                        className="px-2.5 py-1 rounded border border-[#26C7E8]/40 bg-[#26C7E8]/10 text-[#26C7E8] text-xs cursor-pointer inline-flex items-center gap-1"
                      >
                        <Zap className="w-3.5 h-3.5" /> Use Smriti Hint
                      </button>
                    )}
                  </div>

                  <p className="text-base font-semibold text-white leading-relaxed">
                    {currentQuestion.prompt}
                  </p>

                  {hintRevealed && (
                    <div className="rounded-lg border border-[#26C7E8]/35 bg-[#26C7E8]/10 p-3 text-xs text-cyan-100">
                      <strong>Smriti Insight:</strong> {currentQuestion.hint}
                    </div>
                  )}

                  <div className="grid gap-2.5">
                    {currentQuestion.options.map((opt, idx) => {
                      const answered = selectedOption !== null;
                      const isCorrect = idx === currentQuestion.correctIndex;
                      const isChosen = idx === selectedOption;
                      let cls = 'border-white/15 bg-[#0A1022] text-slate-200 hover:border-[#26C7E8]';
                      if (answered) {
                        if (isCorrect) cls = 'border-emerald-400 bg-emerald-500/15 text-emerald-100';
                        else if (isChosen) cls = 'border-rose-400 bg-rose-500/15 text-rose-100';
                        else cls = 'border-white/10 bg-[#0A1022]/60 text-slate-400';
                      }
                      return (
                        <button
                          key={idx}
                          type="button"
                          disabled={answered}
                          onClick={() => handleAnswer(idx)}
                          className={`text-left px-4 py-3 rounded-xl border text-xs sm:text-sm transition-colors cursor-pointer ${cls}`}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>

                  {selectedOption !== null && (
                    <div className="rounded-xl border border-white/15 bg-[#161F42] p-4 space-y-3">
                      <p className="text-xs text-slate-100 leading-relaxed">
                        {currentQuestion.explanation}
                      </p>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        {selectedOption !== currentQuestion.correctIndex ? (
                          <button
                            type="button"
                            onClick={() =>
                              onAskMadhavMistake(
                                `${selectedBoss.domain}: ${selectedBoss.name}`,
                                `Question: ${currentQuestion.prompt} | My answer: ${currentQuestion.options[selectedOption]} | Correct: ${currentQuestion.options[currentQuestion.correctIndex]}`,
                              )
                            }
                            className="px-3 py-1.5 rounded-lg border border-[#26C7E8]/50 bg-[#26C7E8]/15 text-xs text-[#26C7E8] font-medium cursor-pointer"
                          >
                            Ask Madhav to Explain Mistake
                          </button>
                        ) : (
                          <span className="text-xs text-emerald-300 font-medium flex items-center gap-1">
                            <Shield className="w-3.5 h-3.5" /> Direct Strike!
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => void handleNext()}
                          className="px-4 py-2 rounded-lg bg-[#F2BB58] text-[#10172F] text-xs font-bold cursor-pointer hover:bg-[#fbcd74]"
                        >
                          {currentIdx >= questions.length - 1 || bossHp <= 0 ? 'Finish Battle' : 'Next Trial'}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ) : null}
            </div>
          )}

          {battleState === 'victory' && (
            <div className="py-8 text-center space-y-4">
              <div className="w-14 h-14 rounded-2xl bg-[#F2BB58]/20 border border-[#F2BB58] flex items-center justify-center mx-auto">
                <Trophy className="w-7 h-7 text-[#F2BB58]" />
              </div>
              <h4 className="text-xl font-bold text-white">
                {selectedBoss.name} Vanquished!
              </h4>
              <p className="text-sm text-slate-300 max-w-md mx-auto">
                You answered {correctCount} of {questions.length} trials accurately, earning{' '}
                <strong className="text-[#F2BB58]">
                  +{Math.round(selectedBoss.xpReward * (tejasActive ? 1.25 : 1))} XP
                </strong>
                {selectedBoss.unlockCompanion ? ` and strengthening your bond with ${selectedBoss.unlockCompanion}` : ''}.
              </p>
              <div className="flex justify-center gap-3 pt-2">
                <button
                  type="button"
                  disabled={savingWin}
                  onClick={() => setBattleState('select')}
                  className="px-4 py-2 rounded-xl border border-white/15 bg-white/5 text-xs text-white font-semibold cursor-pointer"
                >
                  {savingWin ? 'Recording Victory...' : 'Choose Another Guardian'}
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-xl bg-[#26C7E8] text-[#10172F] text-xs font-bold cursor-pointer"
                >
                  Return to Universe
                </button>
              </div>
            </div>
          )}

          {battleState === 'defeat' && (
            <div className="py-8 text-center space-y-4">
              <h4 className="text-xl font-bold text-rose-300">Shield Depleted — Regroup &amp; Learn</h4>
              <p className="text-sm text-slate-300 max-w-md mx-auto">
                {selectedBoss.name} held the sector this round. Consult Madhav to strengthen the gaps and strike back!
              </p>
              <div className="flex justify-center gap-3">
                <button
                  type="button"
                  onClick={() =>
                    onAskMadhavMistake(
                      selectedBoss.domain,
                      `Help me prepare for a rematch against ${selectedBoss.name} in ${selectedBoss.domain}.`,
                    )
                  }
                  className="px-4 py-2 rounded-xl border border-[#26C7E8]/50 bg-[#26C7E8]/15 text-xs text-[#26C7E8] font-semibold cursor-pointer"
                >
                  Train with Madhav
                </button>
                <button
                  type="button"
                  onClick={() => void startEncounter(selectedBoss)}
                  className="px-4 py-2 rounded-xl bg-[#F2BB58] text-[#10172F] text-xs font-bold cursor-pointer"
                >
                  Retry Battle
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
