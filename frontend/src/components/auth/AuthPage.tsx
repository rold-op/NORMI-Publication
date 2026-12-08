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

const REMEMBERED_EMAIL_KEY = 'normi_pub_remembered_email';
const REMEMBERED_CREDENTIALS_KEY = 'normi_pub_remembered_credentials';

function readRememberedCredentials(): { remember: boolean; email: string; password: string } {
  if (typeof window === 'undefined') {
    return { remember: false, email: '', password: '' };
  }
  try {
    const raw = window.localStorage.getItem(REMEMBERED_CREDENTIALS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as { email?: string; password?: string };
      return {
        remember: true,
        email: typeof parsed.email === 'string' ? parsed.email : '',
        password: typeof parsed.password === 'string' ? parsed.password : '',
      };
    }
    const legacyEmail = window.localStorage.getItem(REMEMBERED_EMAIL_KEY);
    if (legacyEmail) {
      return { remember: true, email: legacyEmail, password: '' };
    }
  } catch {
    // Ignore storage errors
  }
  return { remember: false, email: '', password: '' };
}

function saveRememberedCredentials(email: string, password: string): void {
  try {
    window.localStorage.setItem(
      REMEMBERED_CREDENTIALS_KEY,
      JSON.stringify({ email: email.trim(), password })
    );
    window.localStorage.removeItem(REMEMBERED_EMAIL_KEY);
  } catch {
    // Ignore storage errors
  }
}

function clearRememberedCredentials(): void {
  try {
    window.localStorage.removeItem(REMEMBERED_CREDENTIALS_KEY);
    window.localStorage.removeItem(REMEMBERED_EMAIL_KEY);
  } catch {
    // Ignore storage errors
  }
}

interface AuthPageProps {
  initialError?: string | null;
  onSignIn: (email: string, password: string) => Promise<void>;
  onSignInWithGoogle?: () => Promise<void>;
  onSignUpWithOtp: (
    fullName: string,
    email: string,
    password: string
  ) => Promise<{ hasSession: boolean }>;
  onVerifySignUpOtp: (email: string, token: string) => Promise<void>;
  onResendSignUpOtp: (email: string) => Promise<void>;
  onSendPasswordReset?: (email: string) => Promise<void>;
}

function getTimeOfDayGreeting(): string {
  const hour = new Date().getHours();
  if (hour >= 5 && hour < 12) return 'Good morning';
  if (hour >= 12 && hour < 18) return 'Good afternoon';
  return 'Good evening';
}

export function AuthPage({
  initialError = null,
  onSignIn,
  onSignUpWithOtp,
  onVerifySignUpOtp,
  onResendSignUpOtp,
  onSendPasswordReset,
}: AuthPageProps) {
  const initialRemembered = useRef(readRememberedCredentials());
  const [view, setView] = useState<AuthView>('login');
  const [rememberMe, setRememberMe] = useState<boolean>(initialRemembered.current.remember);
  const [email, setEmail] = useState<string>(initialRemembered.current.email);
  const [password, setPassword] = useState<string>(initialRemembered.current.password);
  const [loginFieldsUnlocked, setLoginFieldsUnlocked] = useState<boolean>(
    initialRemembered.current.remember
  );
  const [forgotModalOpen, setForgotModalOpen] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [resetLoading, setResetLoading] = useState(false);
  const [resetError, setResetError] = useState<string | null>(null);
  const [resetSuccess, setResetSuccess] = useState<string | null>(null);
  const [signupFullName, setSignupFullName] = useState('');
  const [signupEmail, setSignupEmail] = useState('');
  const [signupPassword, setSignupPassword] = useState('');
  const [signupConfirmPassword, setSignupConfirmPassword] = useState('');
  const [signupFieldsUnlocked, setSignupFieldsUnlocked] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [verifyModalOpen, setVerifyModalOpen] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);
  const [modalNotice, setModalNotice] = useState<string | null>(null);
  const [otpDigits, setOtpDigits] = useState<string[]>(['', '', '', '', '', '']);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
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
    if (next === 'signup') {
      setSignupFullName('');
      setSignupEmail('');
      setSignupPassword('');
      setSignupConfirmPassword('');
      setSignupFieldsUnlocked(false);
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
      if (rememberMe) {
        saveRememberedCredentials(email, password);
      } else {
        clearRememberedCredentials();
      }
      await onSignIn(email, password);
      if (!rememberMe) {
        setEmail('');
        setPassword('');
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to sign in. Check your credentials.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleOpenForgotModal = () => {
    setResetEmail(email.trim());
    setResetError(null);
    setResetSuccess(null);
    setForgotModalOpen(true);
  };

  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setResetError(null);
    setResetSuccess(null);

    if (!resetEmail.trim()) {
      setResetError('Please enter your registered email address.');
      return;
    }
    if (!onSendPasswordReset) {
      setResetError('Password reset is not available right now.');
      return;
    }

    setResetLoading(true);
    try {
      await onSendPasswordReset(resetEmail);
      setResetSuccess(
        `Password reset instructions have been sent to ${resetEmail.trim()}. Please check your inbox.`
      );
    } catch (err) {
      setResetError(err instanceof Error ? err.message : 'Unable to send password reset email.');
    } finally {
      setResetLoading(false);
    }
  };

  const handleSignUpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!signupFullName.trim() || !signupEmail.trim() || !signupPassword) {
      setErrorMsg('Please fill in your full name, email address, and password.');
      return;
    }
    if (signupPassword.length < 6) {
      setErrorMsg('Password must be at least 6 characters long.');
      return;
    }
    if (signupPassword !== signupConfirmPassword) {
      setErrorMsg('Passwords do not match.');
      return;
    }

    setIsLoading(true);
    try {
      const result = await onSignUpWithOtp(signupFullName, signupEmail, signupPassword);
      if (result.hasSession) {
        return;
      }
      // Transfer newly registered credentials to Login form and reset Sign Up fields to blank
      setEmail(signupEmail.trim());
      setPassword(signupPassword);
      setSignupFullName('');
      setSignupEmail('');
      setSignupPassword('');
      setSignupConfirmPassword('');
      setOtpDigits(['', '', '', '', '', '']);
      setModalError(null);
      setModalNotice(null);
      setResendCooldown(60);
      // Do NOT redirect when data.session is null — keep email & password populated on Login and show confirmation message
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
          <div className="min-w-0">
            <p className="text-[15.5px] font-bold tracking-[-0.02em] leading-snug text-white">
              Northern Mindanao Colleges, Inc - Publication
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
            <div key="login-view" className="mt-7 space-y-4">
              <form
                key="login-form"
                onSubmit={handleLoginSubmit}
                autoComplete={rememberMe ? 'on' : 'off'}
                className="space-y-3"
              >
                <div className="relative flex items-center">
                  <Mail className="pointer-events-none absolute left-3.5 h-4 w-4 text-ink-secondary" />
                  <input
                    key={rememberMe ? 'login-email-remembered' : 'login-email-blank'}
                    name={rememberMe ? 'email' : 'login_contact_addr'}
                    type="email"
                    autoComplete={rememberMe ? 'email' : 'one-time-code'}
                    readOnly={!rememberMe && !loginFieldsUnlocked}
                    onFocus={() => setLoginFieldsUnlocked(true)}
                    onPointerDown={() => setLoginFieldsUnlocked(true)}
                    value={email}
                    onChange={(e) => {
                      const nextEmail = e.target.value;
                      setEmail(nextEmail);
                      if (rememberMe) {
                        saveRememberedCredentials(nextEmail, password);
                      }
                    }}
                    placeholder="Enter Email"
                    className="h-[44px] w-full rounded-[12px] bg-[#EDF4EF] pl-10 pr-4 text-[13.5px] font-medium text-ink-primary placeholder:font-normal placeholder:text-ink-secondary/80 focus:bg-[#E4EFE8] focus:outline-none"
                  />
                </div>

                <div className="relative flex items-center">
                  <Lock className="pointer-events-none absolute left-3.5 h-4 w-4 text-ink-secondary" />
                  <input
                    key={rememberMe ? 'login-password-remembered' : 'login-password-blank'}
                    name={rememberMe ? 'password' : 'login_secret_key'}
                    type={showPassword ? 'text' : 'password'}
                    autoComplete={rememberMe ? 'current-password' : 'new-password'}
                    readOnly={!rememberMe && !loginFieldsUnlocked}
                    onFocus={() => setLoginFieldsUnlocked(true)}
                    onPointerDown={() => setLoginFieldsUnlocked(true)}
                    value={password}
                    onChange={(e) => {
                      const nextPassword = e.target.value;
                      setPassword(nextPassword);
                      if (rememberMe) {
                        saveRememberedCredentials(email, nextPassword);
                      }
                    }}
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

                <div className="flex items-center justify-between px-0.5 pt-0.5">
                  <label className="inline-flex cursor-pointer items-center gap-2 text-[12.5px] font-medium text-ink-secondary select-none">
                    <input
                      type="checkbox"
                      checked={rememberMe}
                      onChange={(e) => {
                        const next = e.target.checked;
                        setRememberMe(next);
                        if (next) {
                          setLoginFieldsUnlocked(true);
                          saveRememberedCredentials(email, password);
                        } else {
                          clearRememberedCredentials();
                          setEmail('');
                          setPassword('');
                          setLoginFieldsUnlocked(false);
                        }
                      }}
                      className="h-4 w-4 cursor-pointer rounded accent-[#17582D]"
                    />
                    <span>Remember me</span>
                  </label>

                  <button
                    type="button"
                    onClick={handleOpenForgotModal}
                    className="text-[12.5px] font-semibold text-brand hover:underline"
                  >
                    Forgot my password
                  </button>
                </div>

                <div className="pt-1">
                  <UiButton
                    type="submit"
                    variant="primary"
                    size="lg"
                    fullWidth
                    disabled={isLoading}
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
            <div key="signup-view" className="mt-7 space-y-4">
              <form
                key="signup-form"
                onSubmit={handleSignUpSubmit}
                autoComplete="off"
                className="space-y-3"
              >
                <div className="relative flex items-center">
                  <User className="pointer-events-none absolute left-3.5 h-4 w-4 text-ink-secondary" />
                  <input
                    key="signup-full-name"
                    name="reg_full_name"
                    type="text"
                    autoComplete="off"
                    readOnly={!signupFieldsUnlocked}
                    onFocus={() => setSignupFieldsUnlocked(true)}
                    onPointerDown={() => setSignupFieldsUnlocked(true)}
                    value={signupFullName}
                    onChange={(e) => setSignupFullName(e.target.value)}
                    placeholder="Full Name"
                    className="h-[44px] w-full rounded-[12px] bg-[#EDF4EF] pl-10 pr-4 text-[13.5px] font-medium text-ink-primary placeholder:font-normal placeholder:text-ink-secondary/80 focus:bg-[#E4EFE8] focus:outline-none"
                  />
                </div>

                <div className="relative flex items-center">
                  <Mail className="pointer-events-none absolute left-3.5 h-4 w-4 text-ink-secondary" />
                  <input
                    key="signup-email"
                    name="reg_contact_addr"
                    type="email"
                    autoComplete="one-time-code"
                    readOnly={!signupFieldsUnlocked}
                    onFocus={() => setSignupFieldsUnlocked(true)}
                    onPointerDown={() => setSignupFieldsUnlocked(true)}
                    value={signupEmail}
                    onChange={(e) => setSignupEmail(e.target.value)}
                    placeholder="Enter Email"
                    className="h-[44px] w-full rounded-[12px] bg-[#EDF4EF] pl-10 pr-4 text-[13.5px] font-medium text-ink-primary placeholder:font-normal placeholder:text-ink-secondary/80 focus:bg-[#E4EFE8] focus:outline-none"
                  />
                </div>

                <div className="relative flex items-center">
                  <Lock className="pointer-events-none absolute left-3.5 h-4 w-4 text-ink-secondary" />
                  <input
                    key="signup-password"
                    name="reg_secret_key"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    readOnly={!signupFieldsUnlocked}
                    onFocus={() => setSignupFieldsUnlocked(true)}
                    onPointerDown={() => setSignupFieldsUnlocked(true)}
                    value={signupPassword}
                    onChange={(e) => setSignupPassword(e.target.value)}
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
                    key="signup-confirm-password"
                    name="reg_secret_confirm"
                    type={showConfirmPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    readOnly={!signupFieldsUnlocked}
                    onFocus={() => setSignupFieldsUnlocked(true)}
                    onPointerDown={() => setSignupFieldsUnlocked(true)}
                    value={signupConfirmPassword}
                    onChange={(e) => setSignupConfirmPassword(e.target.value)}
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
                    disabled={isLoading}
                  >
                    {isLoading ? 'Signing up...' : 'Sign up'}
                  </UiButton>
                </div>

                {errorMsg && (
                  <p role="alert" className="text-center text-[12.5px] font-medium text-[#991B1B]">
                    {errorMsg}
                  </p>
                )}
              </form>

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

      {/* Forgot Password Modal */}
      {forgotModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="forgot-password-modal-title"
        >
          <div
            className="fixed inset-0 bg-ink-primary/45"
            onClick={() => {
              if (!resetLoading) setForgotModalOpen(false);
            }}
          />
          <div className="relative z-10 w-full max-w-md rounded-2xl bg-surface p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand">
                  <Lock className="h-5 w-5" />
                </span>
                <div>
                  <p className="typo-meta-header">Account Recovery</p>
                  <h2 id="forgot-password-modal-title" className="typo-card-heading mt-0.5">
                    Reset Your Password
                  </h2>
                </div>
              </div>
              <UiButton
                variant="subtle"
                size="icon"
                disabled={resetLoading}
                onClick={() => setForgotModalOpen(false)}
                aria-label="Close password reset modal"
              >
                <Xmark className="h-4 w-4" />
              </UiButton>
            </div>

            <p className="mt-4 text-[12.5px] leading-relaxed text-ink-secondary">
              Enter the email address associated with your publication account and we&apos;ll send
              you a password reset link.
            </p>

            {resetError && (
              <div className="mt-3 flex items-start gap-2 rounded-[12px] bg-[#FEF2F2] px-3.5 py-2.5 text-[12px] font-medium text-[#991B1B]">
                <WarningTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{resetError}</span>
              </div>
            )}

            {resetSuccess && (
              <div className="mt-3 flex items-start gap-2 rounded-[12px] bg-brand-soft px-3.5 py-2.5 text-[12px] font-medium text-brand">
                <CheckCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{resetSuccess}</span>
              </div>
            )}

            <form onSubmit={handleForgotSubmit} className="mt-4 space-y-4">
              <div className="relative flex items-center">
                <Mail className="pointer-events-none absolute left-3.5 h-4 w-4 text-ink-secondary" />
                <input
                  type="email"
                  autoComplete="email"
                  value={resetEmail}
                  onChange={(e) => setResetEmail(e.target.value)}
                  placeholder="Enter your email address"
                  className="h-[44px] w-full rounded-[12px] bg-[#EDF4EF] pl-10 pr-4 text-[13.5px] font-medium text-ink-primary placeholder:font-normal placeholder:text-ink-secondary/80 focus:bg-[#E4EFE8] focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-1">
                <UiButton
                  type="button"
                  variant="secondary"
                  size="md"
                  disabled={resetLoading}
                  onClick={() => setForgotModalOpen(false)}
                >
                  Cancel
                </UiButton>
                <UiButton type="submit" variant="primary" size="md" disabled={resetLoading}>
                  {resetLoading ? 'Sending Link...' : 'Send Reset Link'}
                </UiButton>
              </div>
            </form>
          </div>
        </div>
      )}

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
