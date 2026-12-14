import { useState, type FormEvent } from 'react';
import { Award, CheckCircle2, LogOut, Trophy, Flame } from 'lucide-react';
import type { User } from 'firebase/auth';
import type { DiscoveryProfile, UserProfile } from '../types/naksh';

const EXPLORER_BADGE = '/src/assets/images/avatar_cosmic_explorer_1797184887172.jpg';

interface UserProfileViewProps {
  firebaseUser: User;
  userProfile: UserProfile;
  discoveryProfile: DiscoveryProfile | null;
  onUpdateName: (displayName: string) => Promise<void>;
  onLogout: () => Promise<void>;
}

export function UserProfileView({
  firebaseUser,
  userProfile,
  discoveryProfile,
  onUpdateName,
  onLogout,
}: UserProfileViewProps) {
  const [name, setName] = useState(userProfile.displayName);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      await onUpdateName(name.trim());
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 3000);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-4xl space-y-6">
      <div className="bg-[#10172F] border border-[#263D78] rounded-xl p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
        <div className="flex items-center gap-5">
          <div className="w-20 h-20 rounded-xl overflow-hidden border border-[#F2BB58]/60 bg-[#0B1022] shrink-0">
            <img
              src={userProfile.photoURL || EXPLORER_BADGE}
              alt={`${userProfile.displayName} explorer emblem`}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
          <div>
            <p className="text-xs font-mono text-[#26C7E8] mb-1">Explorer Profile</p>
            <h2 className="font-display text-2xl font-semibold text-white">{userProfile.displayName}</h2>
            <p className="text-xs text-slate-400 mt-0.5">{firebaseUser.email}</p>
            <div className="flex items-center gap-4 mt-2.5 text-xs font-mono">
              <span className="text-[#F2BB58] flex items-center gap-1 tabular-nums">
                <Trophy className="w-3.5 h-3.5" /> Level {userProfile.level} · {userProfile.xp} XP
              </span>
              <span className="text-white flex items-center gap-1 tabular-nums">
                <Flame className="w-3.5 h-3.5 text-[#F2BB58]" /> {userProfile.streak} Day Streak
              </span>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={onLogout}
          className="px-4 py-2 rounded-lg border border-[#263D78] text-xs font-medium text-slate-200 hover:border-rose-500/70 hover:text-rose-200 flex items-center gap-2 transition-colors cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Sign Out</span>
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <form onSubmit={handleSubmit} className="bg-[#10172F] border border-[#263D78] rounded-xl p-6 space-y-4">
          <h3 className="font-display text-lg font-semibold text-white">Account Identity</h3>
          <div>
            <label className="block text-xs text-slate-300 mb-1.5">Display Name</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full bg-[#0B1022] border border-[#263D78] rounded-lg px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#26C7E8]"
            />
          </div>
          <div className="flex items-center justify-between pt-2">
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-lg bg-[#26C7E8] text-[#0B1022] font-semibold text-xs hover:bg-[#49D3F0] transition-colors cursor-pointer"
            >
              {saving ? 'Updating...' : 'Save Changes'}
            </button>
            {savedNotice && (
              <span className="text-xs text-emerald-300 flex items-center gap-1">
                <CheckCircle2 className="w-4 h-4" /> Saved
              </span>
            )}
          </div>
        </form>

        <div className="bg-[#10172F] border border-[#263D78] rounded-xl p-6 space-y-3 text-xs">
          <h3 className="font-display text-lg font-semibold text-white">Academic &amp; Schedule Summary</h3>
          <div className="flex justify-between py-1.5 border-b border-[#263D78]/60">
            <span className="text-slate-400">Degree / Specialization</span>
            <span className="text-white">{discoveryProfile?.degree || 'Not configured'}</span>
          </div>
          <div className="flex justify-between py-1.5 border-b border-[#263D78]/60">
            <span className="text-slate-400">Daily Study Budget</span>
            <span className="font-mono text-[#26C7E8] tabular-nums">
              {discoveryProfile?.dailyHours ?? 2} hrs/day
            </span>
          </div>
          <div className="flex justify-between py-1.5">
            <span className="text-slate-400">Target Skills</span>
            <span className="text-white text-right">
              {discoveryProfile?.targetSkills?.join(', ') || 'None set'}
            </span>
          </div>
        </div>
      </div>

      <div className="bg-[#10172F] border border-[#263D78] rounded-xl p-6">
        <div className="flex items-center gap-2 text-[#F2BB58] mb-4">
          <Award className="w-4 h-4" />
          <h3 className="font-display text-lg font-semibold text-white">Achievements Vault</h3>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {userProfile.achievements.map((ach) => (
            <div key={ach} className="p-3.5 rounded-lg bg-[#0B1022] border border-[#F2BB58]/40 text-xs text-[#F2BB58] font-medium">
              {ach}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
