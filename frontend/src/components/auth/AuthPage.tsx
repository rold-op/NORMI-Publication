import { useEffect, useRef, useState } from 'react';
import {
  CheckCircle,
  Eye,
  EyeClosed,
  Lock,
  Mail,
  User,
  WarningTriangle,
  Xmark,
} from 'iconoir-react';
import { NormiSealLogo, NorminianPublicationLogo } from '../brand/BrandLogos';
import { UiButton } from '../common/UiButton';

type AuthView = 'login' | 'signup';

interface AuthPageProps {
  initialError?: string | null;
  onSignIn: (email: string, password: string) => Promise<void>;
  onSignInWithGoogle: () => Promise<void>;
  onSignUpWithOtp: (
    fullName: string,
    email: string,
    password: string
  ) => Promise<{ hasSession: boolean }>;
  onVerifySignUpOtp: (email: string, token: string) => Promise<void>;
  onResendSignUpOtp: (email: string) => Promise<void>;
}

function getTimeOfDayGreeting(): string {
  const hour = new Date().getHours();
  if (hour >= 5 && hour < 12) return 'Good morning';
  if (hour >= 12 && hour < 18) return 'Good afternoon';
  return 'Good evening';
}

function GoogleMark() {
  return (
    <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      />
    </svg>
  );
}

export function AuthPage({
  initialError = null,
  onSignIn,
  onSignInWithGoogle,
  onSignUpWithOtp,
  onVerifySignUpOtp,
  onResendSignUpOtp,
}: AuthPageProps) {
  const [view, setView] = useState<AuthView>('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [verifyModalOpen, setVerifyModalOpen] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);
  const [modalNotice, setModalNotice] = useState<string | null>(null);
  const [otpDigits, setOtpDigits] = useState<string[]>(['', '', '', '', '', '']);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(initialError);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [greeting, setGreeting] = useState<string>(() => getTimeOfDayGreeting());

  const otpInputRefs = useRef<Array<HTMLInputElement | null>>([]);

  useEffect(() => {
    const interval = window.setInterval(() => {
      setGreeting(getTimeOfDayGreeting());
    }, 60_000);
    return () => window.clearInterval(interval);
  }, []);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = window.setTimeout(() => setResendCooldown((prev) => prev - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [resendCooldown]);

  useEffect(() => {
    if (!verifyModalOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isLoading) {
        setVerifyModalOpen(false);
        setView('login');
        if (document.activeElement instanceof HTMLElement) {
          document.activeElement.blur();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [verifyModalOpen, isLoading]);

  const switchView = (next: AuthView) => {
    setView(next);
    setErrorMsg(null);
    setShowPassword(false);
    setShowConfirmPassword(false);
    if (next !== 'login') {
      setSuccessMsg(null);
    }
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!email.trim() || !password) {
      setErrorMsg('Please enter your email address and password.');
      return;
    }

    setIsLoading(true);
    try {
      await onSignIn(email, password);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to sign in. Check your credentials.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleGoogleClick = async () => {
    setErrorMsg(null);
    setSuccessMsg(null);
    setIsGoogleLoading(true);
    try {
      await onSignInWithGoogle();
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Google sign-in could not be started. Verify Google OAuth is enabled in Supabase.'
      );
      setIsGoogleLoading(false);
    }
  };

  const handleSignUpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!fullName.trim() || !email.trim() || !password) {
      setErrorMsg('Please fill in your full name, email address, and password.');
      return;
    }
    if (password.length < 6) {
      setErrorMsg('Password must be at least 6 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg('Passwords do not match.');
      return;
    }

    setIsLoading(true);
    try {
      const result = await onSignUpWithOtp(fullName, email, password);
      if (result.hasSession) {
        return;
      }
      setOtpDigits(['', '', '', '', '', '']);
      setModalError(null);
      setModalNotice(null);
      setResendCooldown(60);
      // Do NOT redirect when data.session is null — keep email & password populated and show confirmation message
      setView('login');
      setSuccessMsg('Check your email and confirm your account before logging in.');
      setVerifyModalOpen(true);
      window.setTimeout(() => otpInputRefs.current[0]?.focus(), 100);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to send verification email.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleOtpChange = (index: number, value: string) => {
    const digitsOnly = value.replace(/\D/g, '');
    if (!digitsOnly) {
      setOtpDigits((prev) => {
        const next = [...prev];
        next[index] = '';
        return next;
      });
      return;
    }

    if (digitsOnly.length > 1) {
      const next = ['', '', '', '', '', ''];
      for (let i = 0; i < 6; i++) {
        next[i] = digitsOnly[i] ?? '';
      }
      setOtpDigits(next);
      otpInputRefs.current[Math.min(digitsOnly.length, 5)]?.focus();
      return;
    }

    setOtpDigits((prev) => {
      const next = [...prev];
      next[index] = digitsOnly;
      return next;
    });
    if (index < 5) {
      otpInputRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !otpDigits[index] && index > 0) {
      otpInputRefs.current[index - 1]?.focus();
    }
  };

  const handleOtpPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (!pasted) return;
    const next = ['', '', '', '', '', ''];
    for (let i = 0; i < 6; i++) {
      next[i] = pasted[i] ?? '';
    }
    setOtpDigits(next);
    otpInputRefs.current[Math.min(pasted.length, 5)]?.focus();
  };

  const handleVerifySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setModalError(null);
    setModalNotice(null);
    const code = otpDigits.join('');
    if (code.length !== 6) {
      setModalError('Please enter or paste the complete 6-digit verification code from your email.');
      return;
    }

    setIsLoading(true);
    try {
      await onVerifySignUpOtp(email, code);
      // Keep email & password populated in the Login form so the user can sign in immediately
      setConfirmPassword('');
      setOtpDigits(['', '', '', '', '', '']);
      setVerifyModalOpen(false);
      setView('login');
      setSuccessMsg(
        `Email verified for ${email.trim()}! Your credentials are ready — click Log In to continue.`
      );
    } catch (err) {
      setModalError(
        err instanceof Error ? err.message : 'Invalid or expired 6-digit code. Please try again.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleResendCode = async () => {
    if (resendCooldown > 0 || isLoading) return;
    setModalError(null);
    setModalNotice(null);
    setIsLoading(true);
    try {
      await onResendSignUpOtp(email);
      setResendCooldown(60);
      setModalNotice(`A fresh confirmation email and 6-digit code were sent to ${email.trim()}.`);
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Unable to resend verification email.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleCloseVerifyModal = () => {
    if (isLoading) return;
    setVerifyModalOpen(false);
    setView('login');
  };

  return (
    <div className="grid min-h-screen w-full grid-cols-1 bg-[#FFFFFF] lg:grid-cols-12">
      {/* Left Institutional Visual Panel (inspired by split-screen reference) */}
      <aside className="relative hidden flex-col justify-between overflow-hidden bg-gradient-to-br from-[#0D351B] via-[#17582D] to-[#1F6D39] p-10 text-white lg:col-span-5 lg:flex xl:col-span-4">
        {/* Soft atmospheric archival accents */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-[#E5A00D]/15 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-28 -left-20 h-96 w-96 rounded-full bg-white/10 blur-3xl"
        />

        {/* Top-left brand lockup */}
        <div className="relative z-10 flex items-center gap-3.5">
          <NormiSealLogo
            variant="monochrome-white"
            imageSrc="/assets/normi-seal-white.png"
            className="h-12 w-12 shrink-0"
          />
          <div>
            <p className="text-[19px] font-bold tracking-[-0.025em] leading-tight text-white">
              Norminian
            </p>
            <p className="mt-0.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#F5C14A]">
              Domus Excellentia • Est. 1946
            </p>
          </div>
        </div>

        {/* Center watermark seal */}
        <div className="relative z-10 my-auto flex flex-col items-start py-12">
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#F5C14A]">
            Official Campus Press
          </p>
          <h2 className="mt-3 text-[30px] font-bold leading-[1.18] tracking-[-0.03em] text-white">
            Preserving every Norminian milestone.
          </h2>
          <p className="mt-3 max-w-xs text-[13.5px] leading-relaxed text-white/75">
            Manage graduating portraits, student archives, yearbooks, and school papers in one
            unified publication workspace.
          </p>
        </div>

        {/* Bottom institutional footer */}
        <div className="relative z-10 text-[12px] text-white/70">
          <p className="font-semibold text-white/95">Northern Mindanao Colleges, Inc.</p>
          <p className="mt-0.5">Cabadbaran City, Agusan del Norte</p>
        </div>
      </aside>

      {/* Right Clean White Authentication Workspace */}
      <main className="flex flex-col items-center justify-center bg-[#FFFFFF] px-6 py-10 sm:px-10 lg:col-span-7 xl:col-span-8">
        <div className="w-full max-w-[380px]">
          {/* Centered Emblem + Timezone Greeting + Welcome Heading */}
          <div className="flex flex-col items-center text-center">
            <NorminianPublicationLogo
              imageSrc="/assets/publication-logo.png"
              className="h-24 w-24"
            />
            {view === 'login' && (
              <p className="mt-4 text-[13px] font-semibold text-brand">{greeting}!</p>
            )}
            <h1
              className={`${view === 'login' ? 'mt-1' : 'mt-4'} text-[22px] font-bold tracking-[-0.025em] text-ink-primary`}
            >
              {view === 'login' ? 'Welcome to Publication Department' : 'Create your account'}
            </h1>
          </div>

          {successMsg && (
            <div className="mt-5 flex items-start gap-2.5 rounded-[12px] bg-brand-soft px-3.5 py-2.5 text-[12.5px] font-medium text-brand">
              <CheckCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          {/* VIEW 1: LOG IN */}
          {view === 'login' && (
            <div className="mt-7 space-y-4">
              <form onSubmit={handleLoginSubmit} className="space-y-3">
                <div className="relative flex items-center">
                  <Mail className="pointer-events-none absolute left-3.5 h-4 w-4 text-ink-secondary" />
                  <input
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Enter Email"
                    className="h-[44px] w-full rounded-[12px] bg-[#EDF4EF] pl-10 pr-4 text-[13.5px] font-medium text-ink-primary placeholder:font-normal placeholder:text-ink-secondary/80 focus:bg-[#E4EFE8] focus:outline-none"
                  />
                </div>

                <div className="relative flex items-center">
                  <Lock className="pointer-events-none absolute left-3.5 h-4 w-4 text-ink-secondary" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Password"
                    className="h-[44px] w-full rounded-[12px] bg-[#EDF4EF] pl-10 pr-11 text-[13.5px] font-medium text-ink-primary placeholder:font-normal placeholder:text-ink-secondary/80 focus:bg-[#E4EFE8] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 flex h-7 w-7 items-center justify-center rounded-lg text-ink-secondary hover:text-ink-primary"
                  >
                    {showPassword ? (
                      <EyeClosed className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>

                <div className="pt-1">
                  <UiButton
                    type="submit"
                    variant="primary"
                    size="lg"
                    fullWidth
                    disabled={isLoading || isGoogleLoading}
                  >
                    {isLoading ? 'Logging in...' : 'Log In'}
                  </UiButton>
                </div>

                {errorMsg && (
                  <p role="alert" className="text-center text-[12.5px] font-medium text-[#991B1B]">
                    {errorMsg}
                  </p>
                )}
              </form>

              <div className="py-1 text-center">
                <span className="text-[11.5px] font-medium uppercase tracking-[0.08em] text-ink-secondary/75">
                  OR
                </span>
              </div>

              <UiButton
                variant="secondary"
                size="lg"
                fullWidth
                disabled={isGoogleLoading || isLoading}
                onClick={handleGoogleClick}
                className="relative"
              >
                <span className="absolute left-4 flex items-center">
                  <GoogleMark />
                </span>
                <span>{isGoogleLoading ? 'Redirecting to Google...' : 'Continue with Google'}</span>
              </UiButton>

              <p className="pt-2 text-center text-[11.5px] leading-relaxed text-ink-secondary/80">
                By continuing, you agree to the{' '}
                <span className="font-semibold text-ink-primary">NORMI Publication</span> archival
                guidelines.
              </p>

              <p className="pt-1 text-center text-[13px] text-ink-secondary">
                Don&apos;t have an account?{' '}
                <button
                  type="button"
                  onClick={() => switchView('signup')}
                  className="font-semibold text-brand hover:underline"
                >
                  Sign Up
                </button>
              </p>
            </div>
          )}

          {/* VIEW 2: SIGN UP */}
          {view === 'signup' && (
            <div className="mt-7 space-y-4">
              <form onSubmit={handleSignUpSubmit} className="space-y-3">
                <div className="relative flex items-center">
                  <User className="pointer-events-none absolute left-3.5 h-4 w-4 text-ink-secondary" />
                  <input
                    type="text"
                    autoComplete="name"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Full Name"
                    className="h-[44px] w-full rounded-[12px] bg-[#EDF4EF] pl-10 pr-4 text-[13.5px] font-medium text-ink-primary placeholder:font-normal placeholder:text-ink-secondary/80 focus:bg-[#E4EFE8] focus:outline-none"
                  />
                </div>

                <div className="relative flex items-center">
                  <Mail className="pointer-events-none absolute left-3.5 h-4 w-4 text-ink-secondary" />
                  <input
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Enter Email"
                    className="h-[44px] w-full rounded-[12px] bg-[#EDF4EF] pl-10 pr-4 text-[13.5px] font-medium text-ink-primary placeholder:font-normal placeholder:text-ink-secondary/80 focus:bg-[#E4EFE8] focus:outline-none"
                  />
                </div>

                <div className="relative flex items-center">
                  <Lock className="pointer-events-none absolute left-3.5 h-4 w-4 text-ink-secondary" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Password (min. 6 characters)"
                    className="h-[44px] w-full rounded-[12px] bg-[#EDF4EF] pl-10 pr-11 text-[13.5px] font-medium text-ink-primary placeholder:font-normal placeholder:text-ink-secondary/80 focus:bg-[#E4EFE8] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 flex h-7 w-7 items-center justify-center rounded-lg text-ink-secondary hover:text-ink-primary"
                  >
                    {showPassword ? (
                      <EyeClosed className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>

                <div className="relative flex items-center">
                  <Lock className="pointer-events-none absolute left-3.5 h-4 w-4 text-ink-secondary" />
                  <input
                    type={showConfirmPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Confirm Password"
                    className="h-[44px] w-full rounded-[12px] bg-[#EDF4EF] pl-10 pr-11 text-[13.5px] font-medium text-ink-primary placeholder:font-normal placeholder:text-ink-secondary/80 focus:bg-[#E4EFE8] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword((prev) => !prev)}
                    aria-label={showConfirmPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 flex h-7 w-7 items-center justify-center rounded-lg text-ink-secondary hover:text-ink-primary"
                  >
                    {showConfirmPassword ? (
                      <EyeClosed className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>

                <div className="pt-1">
                  <UiButton
                    type="submit"
                    variant="primary"
                    size="lg"
                    fullWidth
                    disabled={isLoading || isGoogleLoading}
                  >
                    {isLoading ? 'Sending 6-Digit Code...' : 'Send 6-Digit Code'}
                  </UiButton>
                </div>

                {errorMsg && (
                  <p role="alert" className="text-center text-[12.5px] font-medium text-[#991B1B]">
                    {errorMsg}
                  </p>
                )}
              </form>

              <div className="py-1 text-center">
                <span className="text-[11.5px] font-medium uppercase tracking-[0.08em] text-ink-secondary/75">
                  OR
                </span>
              </div>

              <UiButton
                variant="secondary"
                size="lg"
                fullWidth
                disabled={isGoogleLoading || isLoading}
                onClick={handleGoogleClick}
                className="relative"
              >
                <span className="absolute left-4 flex items-center">
                  <GoogleMark />
                </span>
                <span>{isGoogleLoading ? 'Redirecting to Google...' : 'Sign up with Google'}</span>
              </UiButton>

              <p className="pt-2 text-center text-[13px] text-ink-secondary">
                Already have an account?{' '}
                <button
                  type="button"
                  onClick={() => switchView('login')}
                  className="font-semibold text-brand hover:underline"
                >
                  Log In
                </button>
              </p>
            </div>
          )}

        </div>
      </main>

      {/* Post-Sign-Up Email Confirmation & Verification Pop-Up Modal */}
      {verifyModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="verify-email-modal-title"
        >
          <div
            className="fixed inset-0 bg-ink-primary/45"
            onClick={handleCloseVerifyModal}
          />
          <div className="relative z-10 w-full max-w-md rounded-2xl bg-surface p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand">
                  <Mail className="h-5 w-5" />
                </span>
                <div>
                  <p className="typo-meta-header">Email Verification Required</p>
                  <h2 id="verify-email-modal-title" className="typo-card-heading mt-0.5">
                    Confirm Your Email Address
                  </h2>
                </div>
              </div>
              <UiButton
                variant="subtle"
                size="icon"
                disabled={isLoading}
                onClick={handleCloseVerifyModal}
                aria-label="Close verification modal"
              >
                <Xmark className="h-4 w-4" />
              </UiButton>
            </div>

            <div className="mt-4 rounded-xl bg-[#F6F8F6] px-4 py-3 text-[12.5px] leading-relaxed text-ink-secondary">
              <strong className="text-ink-primary">
                Check your email and confirm your account before logging in.
              </strong>{' '}
              We sent a confirmation to <strong className="text-ink-primary">{email}</strong>. You
              can click the link in your email or paste the 6-digit code below.
            </div>

            {modalError && (
              <div className="mt-3 flex items-start gap-2 rounded-[12px] bg-[#FEF2F2] px-3.5 py-2.5 text-[12px] font-medium text-[#991B1B]">
                <WarningTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{modalError}</span>
              </div>
            )}

            {modalNotice && (
              <div className="mt-3 flex items-start gap-2 rounded-[12px] bg-brand-soft px-3.5 py-2.5 text-[12px] font-medium text-brand">
                <CheckCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{modalNotice}</span>
              </div>
            )}

            <form onSubmit={handleVerifySubmit} className="mt-5 space-y-4">
              <div className="flex items-center justify-center gap-2 sm:gap-2.5">
                {otpDigits.map((digit, idx) => (
                  <input
                    key={idx}
                    ref={(el) => {
                      otpInputRefs.current[idx] = el;
                    }}
                    type="text"
                    inputMode="numeric"
                    autoComplete={idx === 0 ? 'one-time-code' : 'off'}
                    maxLength={6}
                    value={digit}
                    onChange={(e) => handleOtpChange(idx, e.target.value)}
                    onKeyDown={(e) => handleOtpKeyDown(idx, e)}
                    onPaste={handleOtpPaste}
                    aria-label={`Verification digit ${idx + 1}`}
                    className="tabular-nums h-12 w-11 rounded-[12px] bg-[#EDF4EF] text-center text-[19px] font-bold text-ink-primary focus:bg-[#DFECE3] focus:outline-none"
                  />
                ))}
              </div>

              <div className="space-y-2.5 pt-1">
                <UiButton
                  type="submit"
                  variant="primary"
                  size="lg"
                  fullWidth
                  disabled={isLoading || otpDigits.join('').length !== 6}
                >
                  {isLoading ? 'Verifying...' : 'Verify 6-Digit Code'}
                </UiButton>

                <UiButton
                  type="button"
                  variant="secondary"
                  size="md"
                  fullWidth
                  disabled={isLoading}
                  onClick={handleCloseVerifyModal}
                >
                  Back to Log In
                </UiButton>
              </div>
            </form>

            <div className="mt-4 text-center">
              <UiButton
                variant="subtle"
                size="sm"
                onClick={handleResendCode}
                disabled={resendCooldown > 0 || isLoading}
              >
                {resendCooldown > 0
                  ? `Resend verification email (${resendCooldown}s)`
                  : 'Resend verification email'}
              </UiButton>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
