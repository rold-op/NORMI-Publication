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

type AuthView = 'login' | 'signup' | 'reset-password';

const REMEMBERED_EMAIL_KEY = 'normi_pub_remembered_email';
const LEGACY_CREDENTIALS_KEY = 'normi_pub_remembered_credentials';

function readRememberedCredentials(): { remember: boolean; email: string; password: string } {
  if (typeof window === 'undefined') {
    return { remember: false, email: '', password: '' };
  }
  try {
    // Immediately migrate & purge any legacy plaintext password storage
    const legacyRaw = window.localStorage.getItem(LEGACY_CREDENTIALS_KEY);
    if (legacyRaw) {
      try {
        const parsed = JSON.parse(legacyRaw) as { email?: string };
        if (typeof parsed.email === 'string' && parsed.email.trim()) {
          window.localStorage.setItem(REMEMBERED_EMAIL_KEY, parsed.email.trim());
        }
      } catch {
        // Ignore malformed legacy payload
      }
      window.localStorage.removeItem(LEGACY_CREDENTIALS_KEY);
    }
    const savedEmail = window.localStorage.getItem(REMEMBERED_EMAIL_KEY);
    if (savedEmail) {
      return { remember: true, email: savedEmail, password: '' };
    }
  } catch {
    // Ignore storage errors
  }
  return { remember: false, email: '', password: '' };
}

function saveRememberedCredentials(email: string, _password: string): void {
  try {
    // Security: persist email identifier only — never store plaintext passwords in localStorage
    window.localStorage.setItem(REMEMBERED_EMAIL_KEY, email.trim());
    window.localStorage.removeItem(LEGACY_CREDENTIALS_KEY);
  } catch {
    // Ignore storage errors
  }
}

function clearRememberedCredentials(): void {
  try {
    window.localStorage.removeItem(LEGACY_CREDENTIALS_KEY);
    window.localStorage.removeItem(REMEMBERED_EMAIL_KEY);
  } catch {
    // Ignore storage errors
  }
}

interface AuthPageProps {
  initialError?: string | null;
  isPasswordRecovery?: boolean;
  onSignIn: (email: string, password: string) => Promise<void>;
  onSignInWithGoogle?: () => Promise<void>;
  onSignUpWithOtp: (
    fullName: string,
    email: string,
    password: string
  ) => Promise<{ hasSession: boolean }>;
  onVerifySignUpOtp?: (email: string, token: string) => Promise<void>;
  onResendSignUpOtp?: (email: string) => Promise<void>;
  onSendPasswordReset?: (email: string) => Promise<void>;
  onUpdatePassword?: (newPassword: string) => Promise<void>;
  onCancelPasswordRecovery?: () => Promise<void>;
}

function getTimeOfDayGreeting(): string {
  const hour = new Date().getHours();
  if (hour >= 5 && hour < 12) return 'Good morning';
  if (hour >= 12 && hour < 18) return 'Good afternoon';
  return 'Good evening';
}

interface UsernameValidation {
  isValid: boolean;
  message: string;
}

function validateUsername(raw: string): UsernameValidation {
  const value = raw.trim();
  if (!value) {
    return { isValid: false, message: 'Enter your full name or username.' };
  }
  if (value.length < 3) {
    return { isValid: false, message: 'Must be at least 3 characters long.' };
  }
  if (value.length > 60) {
    return { isValid: false, message: 'Must be 60 characters or fewer.' };
  }
  if (!/^[A-Za-z]/.test(value)) {
    return { isValid: false, message: 'Must start with a letter.' };
  }
  if (/\s{2,}/.test(value)) {
    return { isValid: false, message: 'Remove consecutive spaces.' };
  }
  if (!/^[A-Za-z][A-Za-z0-9 .'-]*$/.test(value)) {
    return { isValid: false, message: 'Only letters, numbers, spaces, dots, hyphens, or apostrophes allowed.' };
  }
  return { isValid: true, message: 'Looks good' };
}

interface PasswordStrength {
  hasMinLength: boolean;
  hasUpper: boolean;
  hasLower: boolean;
  hasNumber: boolean;
  hasSpecial: boolean;
  passedCount: number;
  isStrong: boolean;
  label: 'Weak' | 'Fair' | 'Good' | 'Strong';
  barColor: string;
  textColor: string;
  filledBars: number;
}

function evaluatePasswordStrength(pw: string): PasswordStrength {
  const hasMinLength = pw.length >= 8;
  const hasUpper = /[A-Z]/.test(pw);
  const hasLower = /[a-z]/.test(pw);
  const hasNumber = /[0-9]/.test(pw);
  const hasSpecial = /[^A-Za-z0-9]/.test(pw);

  const passedCount = [hasMinLength, hasUpper, hasLower, hasNumber, hasSpecial].filter(Boolean).length;
  const isStrong = passedCount === 5;

  if (passedCount <= 2) {
    return {
      hasMinLength,
      hasUpper,
      hasLower,
      hasNumber,
      hasSpecial,
      passedCount,
      isStrong,
      label: 'Weak',
      barColor: 'bg-[#DC2626]',
      textColor: 'text-[#DC2626]',
      filledBars: 1,
    };
  }
  if (passedCount === 3) {
    return {
      hasMinLength,
      hasUpper,
      hasLower,
      hasNumber,
      hasSpecial,
      passedCount,
      isStrong,
      label: 'Fair',
      barColor: 'bg-[#D97706]',
      textColor: 'text-[#D97706]',
      filledBars: 2,
    };
  }
  if (passedCount === 4) {
    return {
      hasMinLength,
      hasUpper,
      hasLower,
      hasNumber,
      hasSpecial,
      passedCount,
      isStrong,
      label: 'Good',
      barColor: 'bg-[#2E8B57]',
      textColor: 'text-[#2E8B57]',
      filledBars: 3,
    };
  }
  return {
    hasMinLength,
    hasUpper,
    hasLower,
    hasNumber,
    hasSpecial,
    passedCount,
    isStrong,
    label: 'Strong',
    barColor: 'bg-[#17582D]',
    textColor: 'text-[#17582D]',
    filledBars: 4,
  };
}

function GoogleGIcon({ className = 'h-[18px] w-[18px] shrink-0' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={className}>
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.45a5.52 5.52 0 0 1-2.4 3.62v3h3.88c2.27-2.09 3.56-5.17 3.56-8.65z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.88-3c-1.07.72-2.45 1.15-4.05 1.15-3.12 0-5.76-2.11-6.7-4.95H1.3v3.09A12 12 0 0 0 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.3 14.29A7.2 7.2 0 0 1 4.92 12c0-.79.14-1.56.38-2.29V6.62H1.3A12 12 0 0 0 0 12c0 1.94.46 3.77 1.3 5.38l4-3.09z"
      />
      <path
        fill="#EA4335"
        d="M12 4.77c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.3 6.62l4 3.09c.94-2.84 3.58-4.94 6.7-4.94z"
      />
    </svg>
  );
}

export function AuthPage({
  initialError = null,
  isPasswordRecovery = false,
  onSignIn,
  onSignInWithGoogle,
  onSignUpWithOtp,
  onSendPasswordReset,
  onUpdatePassword,
  onCancelPasswordRecovery,
}: AuthPageProps) {
  const initialRemembered = useRef(readRememberedCredentials());
  const [view, setView] = useState<AuthView>(isPasswordRecovery ? 'reset-password' : 'login');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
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
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [signupFieldsUnlocked, setSignupFieldsUnlocked] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(initialError);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [greeting, setGreeting] = useState<string>(() => getTimeOfDayGreeting());

  useEffect(() => {
    const interval = window.setInterval(() => {
      setGreeting(getTimeOfDayGreeting());
    }, 60_000);
    return () => window.clearInterval(interval);
  }, []);

  useEffect(() => {
    if (isPasswordRecovery) {
      setView('reset-password');
      setErrorMsg(null);
      setSuccessMsg(null);
      setNewPassword('');
      setConfirmNewPassword('');
      setShowPassword(false);
      setShowConfirmPassword(false);
    }
  }, [isPasswordRecovery]);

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

  const handleUpdatePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!newPassword || newPassword.length < 6) {
      setErrorMsg('New password must be at least 6 characters long.');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setErrorMsg('Passwords do not match.');
      return;
    }
    if (!onUpdatePassword) {
      setErrorMsg('Password update is not available right now.');
      return;
    }

    setIsLoading(true);
    try {
      await onUpdatePassword(newPassword);
      setNewPassword('');
      setConfirmNewPassword('');
      setShowPassword(false);
      setShowConfirmPassword(false);
      setView('login');
      setSuccessMsg('Your password has been updated! Please log in with your new password.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to update password. Please request a new reset link.');
    } finally {
      setIsLoading(false);
    }
  };

  const signupUsernameCheck = validateUsername(signupFullName);
  const signupPasswordStrength = evaluatePasswordStrength(signupPassword);
  const signupEmailValid = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(signupEmail.trim());
  const signupPasswordsMatch =
    signupConfirmPassword.length > 0 && signupPassword === signupConfirmPassword;

  const handleSignUpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!signupFullName.trim() || !signupEmail.trim() || !signupPassword) {
      setErrorMsg('Please fill in your full name, email address, and password.');
      return;
    }
    if (!signupUsernameCheck.isValid) {
      setErrorMsg(`Full Name / Username: ${signupUsernameCheck.message}`);
      return;
    }
    if (!signupEmailValid) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }
    if (!signupPasswordStrength.isStrong) {
      setErrorMsg(
        'Password must be at least 8 characters and include 1 uppercase letter, 1 lowercase letter, 1 number, and 1 special character.'
      );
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
      // Reset Sign Up fields to blank and return to Login with inline confirmation banner
      setSignupFullName('');
      setSignupEmail('');
      setSignupPassword('');
      setSignupConfirmPassword('');
      setSignupFieldsUnlocked(false);
      // Do NOT redirect when data.session is null — show confirmation message only
      setView('login');
      setSuccessMsg('Check your email and confirm your account before logging in.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to create account.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    if (!onSignInWithGoogle || isGoogleLoading || isLoading) return;
    setErrorMsg(null);
    setSuccessMsg(null);
    setIsGoogleLoading(true);
    try {
      await onSignInWithGoogle();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to start Google Sign-In.');
      setIsGoogleLoading(false);
    }
  };

  const renderGoogleAuthSection = () => {
    if (!onSignInWithGoogle) return null;
    const isBusy = isGoogleLoading || isLoading;

    return (
      <div className="space-y-2">
        <div className="relative flex items-center py-0.5">
          <div className="flex-1 border-t border-hairline" />
          <span className="px-3 text-[11.5px] font-medium lowercase tracking-[0.04em] text-ink-secondary/80">
            or
          </span>
          <div className="flex-1 border-t border-hairline" />
        </div>

        <button
          type="button"
          disabled={isBusy}
          onClick={() => void handleGoogleLogin()}
          className="btn-tactile flex h-[42px] w-full items-center justify-center gap-2.5 whitespace-nowrap rounded-[12px] bg-[#EDF4EF] px-4 text-[13.5px] font-semibold text-ink-primary shadow-[0_1px_2px_rgba(16,24,40,0.06)] transition-colors hover:bg-[#DFECE3] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isGoogleLoading ? (
            <span
              aria-hidden="true"
              className="h-4 w-4 animate-spin rounded-full border-2 border-brand/25 border-t-brand"
            />
          ) : (
            <GoogleGIcon />
          )}
          <span>{isGoogleLoading ? 'Connecting to Google...' : 'Continue with Google'}</span>
        </button>

        <p className="text-center text-[11.5px] font-medium text-ink-secondary">
          Supports personal and institutional Google accounts
        </p>
      </div>
    );
  };

  return (
    <div
      style={{ backgroundImage: "url('/assets/login-bg.jpg')" }}
      className="relative grid h-[100svh] max-h-[100svh] w-full grid-cols-1 overflow-hidden bg-[#0D351B] bg-cover bg-center bg-no-repeat lg:grid-cols-12"
    >
      {/* Subtle full-screen readability scrim preserving the green-and-gold wave artwork */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 bg-gradient-to-br from-[#0B2B16]/45 via-[#0D351B]/20 to-transparent"
      />

      {/* Left Institutional Visual Panel */}
      <aside className="relative z-10 hidden h-full flex-col justify-between p-8 text-white lg:col-span-5 lg:flex xl:p-10">
        {/* Top-left brand lockup */}
        <div className="relative z-10 flex items-center gap-3.5">
          <NormiSealLogo
            variant="monochrome-white"
            imageSrc="/assets/normi-seal-white.png"
            className="h-11 w-11 shrink-0"
          />
          <div className="min-w-0">
            <p className="text-[15px] font-bold tracking-[-0.02em] leading-snug text-white">
              Northern Mindanao Colleges, Inc - Publication
            </p>
            <p className="mt-0.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#F5C14A]">
              Domus Excellentia • Est. 1946
            </p>
          </div>
        </div>

        {/* Center watermark seal */}
        <div className="relative z-10 my-auto flex flex-col items-start py-6">
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#F5C14A]">
            Official Campus Press
          </p>
          <h2 className="mt-2.5 text-[28px] font-bold leading-[1.18] tracking-[-0.03em] text-white">
            Preserving every Norminian milestone.
          </h2>
          <p className="mt-2.5 max-w-xs text-[13px] leading-relaxed text-white/80">
            Manage graduating portraits, student archives, yearbooks, and school papers in one
            unified publication workspace.
          </p>
        </div>

        {/* Bottom institutional footer */}
        <div className="relative z-10 text-[12px] text-white/75">
          <p className="font-semibold text-white/95">Northern Mindanao Colleges, Inc.</p>
          <p className="mt-0.5">Cabadbaran City, Agusan del Norte</p>
        </div>
      </aside>

      {/* Right Floating White Authentication Card over Full-Screen Background */}
      <main className="relative z-10 flex h-full flex-col items-center justify-center overflow-hidden px-4 py-3 sm:px-8 lg:col-span-7">
        <div className="w-full max-w-[420px] rounded-3xl bg-[#FFFFFF]/95 px-6 py-5 shadow-[0_24px_60px_-15px_rgba(9,35,18,0.45)] backdrop-blur-md sm:px-8 sm:py-6">
          {/* Centered Emblem + Timezone Greeting + Welcome Heading */}
          <div className="flex flex-col items-center text-center">
            <NorminianPublicationLogo
              imageSrc="/assets/publication-logo.png"
              className="h-20 w-20 sm:h-24 sm:w-24"
            />
            {view === 'login' && (
              <p className="mt-2.5 text-[12.5px] font-semibold text-brand">{greeting}!</p>
            )}
            <h1
              className={`${view === 'login' ? 'mt-0.5' : 'mt-2.5'} text-[20px] font-bold tracking-[-0.025em] text-ink-primary sm:text-[21px]`}
            >
              {view === 'login'
                ? 'Welcome to Publication Department'
                : view === 'signup'
                  ? 'Create your account'
                  : 'Set your new password'}
            </h1>
            {view === 'reset-password' && (
              <p className="mt-1 text-[12.5px] text-ink-secondary">
                Enter a new password for your NORMI Publication account.
              </p>
            )}
          </div>

          {successMsg && (
            <div className="mt-3 flex items-start gap-2 rounded-[12px] bg-brand-soft px-3 py-2 text-[12px] font-medium text-brand">
              <CheckCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          {/* VIEW 1: LOG IN */}
          {view === 'login' && (
            <div key="login-view" className="mt-4 space-y-3">
              <form
                key="login-form"
                onSubmit={handleLoginSubmit}
                autoComplete={rememberMe ? 'on' : 'off'}
                className="space-y-2.5"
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

              {renderGoogleAuthSection()}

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
            <div key="signup-view" className="mt-3.5 space-y-2.5">
              <form
                key="signup-form"
                onSubmit={handleSignUpSubmit}
                autoComplete="off"
                className="space-y-2"
              >
                <div>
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
                      placeholder="Full Name / Username"
                      className="h-[44px] w-full rounded-[12px] bg-[#EDF4EF] pl-10 pr-10 text-[13.5px] font-medium text-ink-primary placeholder:font-normal placeholder:text-ink-secondary/80 focus:bg-[#E4EFE8] focus:outline-none"
                    />
                    {signupFullName.trim().length > 0 && (
                      <span className="pointer-events-none absolute right-3 flex items-center">
                        {signupUsernameCheck.isValid ? (
                          <CheckCircle className="h-4 w-4 text-brand" />
                        ) : (
                          <WarningTriangle className="h-4 w-4 text-[#DC2626]" />
                        )}
                      </span>
                    )}
                  </div>
                  {signupFullName.trim().length > 0 && (
                    <p
                      className={`mt-1 px-1 text-[11.5px] font-medium ${
                        signupUsernameCheck.isValid ? 'text-brand' : 'text-[#DC2626]'
                      }`}
                    >
                      {signupUsernameCheck.message}
                    </p>
                  )}
                </div>

                <div>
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
                      className="h-[44px] w-full rounded-[12px] bg-[#EDF4EF] pl-10 pr-10 text-[13.5px] font-medium text-ink-primary placeholder:font-normal placeholder:text-ink-secondary/80 focus:bg-[#E4EFE8] focus:outline-none"
                    />
                    {signupEmail.trim().length > 0 && (
                      <span className="pointer-events-none absolute right-3 flex items-center">
                        {signupEmailValid ? (
                          <CheckCircle className="h-4 w-4 text-brand" />
                        ) : (
                          <WarningTriangle className="h-4 w-4 text-[#DC2626]" />
                        )}
                      </span>
                    )}
                  </div>
                  {signupEmail.trim().length > 0 && !signupEmailValid && (
                    <p className="mt-1 px-1 text-[11.5px] font-medium text-[#DC2626]">
                      Enter a valid email address (e.g. name@normi.edu.ph).
                    </p>
                  )}
                </div>

                <div>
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

                  {/* Password Strength Meter & Live Rules */}
                  {signupPassword.length > 0 && (
                    <div className="mt-2 rounded-[12px] bg-[#F6F8F6] px-3 py-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="grid flex-1 grid-cols-4 gap-1.5">
                          {[1, 2, 3, 4].map((seg) => (
                            <span
                              key={seg}
                              className={`h-1.5 rounded-full transition-colors duration-200 ${
                                seg <= signupPasswordStrength.filledBars
                                  ? signupPasswordStrength.barColor
                                  : 'bg-[#DDE6DF]'
                              }`}
                            />
                          ))}
                        </div>
                        <span
                          className={`text-[11.5px] font-semibold ${signupPasswordStrength.textColor}`}
                        >
                          {signupPasswordStrength.label}
                        </span>
                      </div>

                      <div className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-[11px]">
                        {[
                          { ok: signupPasswordStrength.hasMinLength, label: '8+ characters' },
                          { ok: signupPasswordStrength.hasUpper, label: '1 uppercase (A-Z)' },
                          { ok: signupPasswordStrength.hasLower, label: '1 lowercase (a-z)' },
                          { ok: signupPasswordStrength.hasNumber, label: '1 number (0-9)' },
                          { ok: signupPasswordStrength.hasSpecial, label: '1 special (!@#$)' },
                        ].map((rule) => (
                          <span
                            key={rule.label}
                            className={`inline-flex items-center gap-1.5 font-medium ${
                              rule.ok ? 'text-brand' : 'text-ink-secondary/80'
                            }`}
                          >
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${
                                rule.ok ? 'bg-brand' : 'bg-ink-secondary/40'
                              }`}
                            />
                            {rule.label}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                <div>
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
                  {signupConfirmPassword.length > 0 && (
                    <p
                      className={`mt-1 px-1 text-[11.5px] font-medium ${
                        signupPasswordsMatch ? 'text-brand' : 'text-[#DC2626]'
                      }`}
                    >
                      {signupPasswordsMatch ? 'Passwords match' : 'Passwords do not match'}
                    </p>
                  )}
                </div>

                <div className="pt-1">
                  <UiButton
                    type="submit"
                    variant="primary"
                    size="lg"
                    fullWidth
                    disabled={isLoading || isGoogleLoading}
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

              {renderGoogleAuthSection()}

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

          {/* VIEW 3: SET NEW PASSWORD (AFTER RESET LINK CONFIRMATION) */}
          {view === 'reset-password' && (
            <div key="reset-password-view" className="mt-7 space-y-4">
              <form
                key="reset-password-form"
                onSubmit={handleUpdatePasswordSubmit}
                autoComplete="off"
                className="space-y-3"
              >
                <div className="relative flex items-center">
                  <Lock className="pointer-events-none absolute left-3.5 h-4 w-4 text-ink-secondary" />
                  <input
                    name="new_password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="New Password (min. 6 characters)"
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
                    name="confirm_new_password"
                    type={showConfirmPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={confirmNewPassword}
                    onChange={(e) => setConfirmNewPassword(e.target.value)}
                    placeholder="Confirm New Password"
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
                    {isLoading ? 'Updating Password...' : 'Update Password'}
                  </UiButton>
                </div>

                {errorMsg && (
                  <p role="alert" className="text-center text-[12.5px] font-medium text-[#991B1B]">
                    {errorMsg}
                  </p>
                )}
              </form>

              <p className="pt-2 text-center text-[13px] text-ink-secondary">
                Remembered your password?{' '}
                <button
                  type="button"
                  onClick={() => {
                    void onCancelPasswordRecovery?.();
                    switchView('login');
                  }}
                  className="font-semibold text-brand hover:underline"
                >
                  Back to Log In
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
    </div>
  );
}
