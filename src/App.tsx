import { useState } from 'react';
import { Loader2, MailCheck, RefreshCw } from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { LandingPage } from './components/LandingPage';
import { WorkspaceShell } from './components/WorkspaceShell';

function AppRouter() {
  const {
    authReady,
    user,
    profile,
    signInWithGoogle,
    resendVerification,
    checkEmailVerified,
    logout,
  } = useAuth();
  const [checking, setChecking] = useState(false);
  const [resent, setResent] = useState(false);

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#0B1022] text-white flex flex-col items-center justify-center gap-3">
        <Loader2 className="w-7 h-7 text-[#26C7E8] animate-spin" />
        <p className="text-xs font-mono text-slate-400">Initializing NAKSH AI...</p>
      </div>
    );
  }

  if (!user) {
    return <LandingPage />;
  }

  if (!user.emailVerified) {
    return (
      <div className="min-h-screen bg-[#0B1022] text-white flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-[#10172F] border border-[#263D78] rounded-xl p-7 space-y-5">
          <div className="flex items-center gap-2.5 text-[#26C7E8]">
            <MailCheck className="w-5 h-5" />
            <span className="text-xs font-mono uppercase tracking-wider">Verify Email</span>
          </div>
          <h1 className="font-display text-2xl font-semibold">
            Confirm your email address
          </h1>
          <p className="text-sm text-slate-300 leading-relaxed">
            We sent a verification link to <strong className="text-white">{user.email}</strong>. Click the link in your inbox, then select &ldquo;I&apos;ve Verified My Email&rdquo; below—or sign in with Google for instant access.
          </p>

          <div className="space-y-2.5">
            <button
              type="button"
              disabled={checking}
              onClick={async () => {
                setChecking(true);
                try {
                  await checkEmailVerified();
                } finally {
                  setChecking(false);
                }
              }}
              className="w-full py-2.5 px-4 rounded-lg bg-[#26C7E8] text-[#0B1022] font-semibold text-sm flex items-center justify-center gap-2 hover:bg-[#49D3F0] transition-colors cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${checking ? 'animate-spin' : ''}`} />
              <span>I&apos;ve Verified My Email</span>
            </button>

            <button
              type="button"
              onClick={signInWithGoogle}
              className="w-full py-2.5 px-4 rounded-lg bg-white text-[#10172F] font-semibold text-sm hover:bg-slate-100 transition-colors cursor-pointer"
            >
              Continue with Google Instead
            </button>

            <div className="flex items-center justify-between pt-2 text-xs">
              <button
                type="button"
                onClick={async () => {
                  await resendVerification();
                  setResent(true);
                }}
                className="text-[#26C7E8] hover:underline cursor-pointer"
              >
                {resent ? 'Verification email resent' : 'Resend verification email'}
              </button>
              <button
                type="button"
                onClick={logout}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                Sign out
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="min-h-screen bg-[#0B1022] text-white flex flex-col items-center justify-center gap-3">
        <Loader2 className="w-7 h-7 text-[#26C7E8] animate-spin" />
        <p className="text-xs font-mono text-slate-400">Loading your profile...</p>
      </div>
    );
  }

  return <WorkspaceShell />;
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <AppRouter />
      </AuthProvider>
    </ErrorBoundary>
  );
}
