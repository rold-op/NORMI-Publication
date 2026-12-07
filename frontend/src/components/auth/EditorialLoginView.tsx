import { useState, type FormEvent } from 'react';
import { Lock, Mail, ShieldCheck } from 'iconoir-react';
import { NorminianPublicationLogo } from '../brand/BrandLogos';
import { UiButton } from '../common/UiButton';

interface EditorialLoginViewProps {
  onSignIn: (email: string, password: string) => Promise<void>;
  onSignInWithGoogle: () => Promise<void>;
  initialError?: string | null;
}

function GoogleBrandMark({ className = 'h-[18px] w-[18px]' }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
    >
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96Z"
      />
    </svg>
  );
}

export function EditorialLoginView({
  onSignIn,
  onSignInWithGoogle,
  initialError = null,
}: EditorialLoginViewProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isGoogleSubmitting, setIsGoogleSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(initialError);

  const isBusy = isSubmitting || isGoogleSubmitting;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password || isBusy) return;

    setIsSubmitting(true);
    setErrorMessage(null);
    try {
      await onSignIn(email, password);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to sign in. Check your email and password.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleGoogleAuth = async () => {
    if (isBusy) return;

    setIsGoogleSubmitting(true);
    setErrorMessage(null);
    try {
      await onSignInWithGoogle();
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to connect to Google sign-in.'
      );
      setIsGoogleSubmitting(false);
    }
  };

  return (
    <div className="relative isolate flex min-h-screen min-h-[100dvh] w-full items-center justify-center overflow-x-hidden bg-preloader px-4 py-6 md:justify-end md:px-10 lg:px-16 xl:px-24 2xl:px-32">
      <img
        src="/assets/normi-campus-bg.jpg"
        alt=""
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 h-full w-full select-none object-cover object-[left_center]"
      />

      <div className="relative z-10 w-full max-w-md rounded-2xl border border-white/70 bg-surface p-6 shadow-[0_24px_56px_-12px_rgba(10,38,18,0.34),0_6px_18px_-4px_rgba(10,38,18,0.16)] sm:px-8 sm:py-7">
        <div className="flex flex-col items-center text-center">
          <NorminianPublicationLogo
            imageSrc="/assets/publication-logo.png"
            className="h-36 w-36 shrink-0 drop-shadow-[0_12px_24px_rgba(20,31,24,0.16)] sm:h-40 sm:w-40"
          />
          <p className="mt-3 text-[11px] font-semibold uppercase tracking-[0.06em] text-brand">
            Northern Mindanao Colleges, Inc. • Est. 1946
          </p>
          <h1 className="mt-1 text-[22px] font-bold tracking-[-0.025em] text-ink-primary">
            Norminian Publication
          </h1>
          <p className="mt-1 text-[13px] text-ink-secondary">
            Sign in with your Editorial Board account to access the live graduation &amp; publication archive.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-3.5">
          {errorMessage && (
            <div className="rounded-xl bg-[#FEF2F2] px-3.5 py-2.5 text-[12.5px] font-medium text-[#991B1B]">
              {errorMessage}
            </div>
          )}

          <div>
            <label
              htmlFor="editorial-email"
              className="mb-1.5 block text-[12px] font-semibold text-ink-primary"
            >
              Staff Email Address
            </label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-secondary" />
              <input
                id="editorial-email"
                type="email"
                required
                autoComplete="email"
                disabled={isBusy}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="normi.publication@gmail.com"
                className="w-full rounded-xl bg-[#EDF4EF] py-2.5 pl-10 pr-3.5 text-[13.5px] text-ink-primary placeholder:text-ink-secondary/70 focus:outline-none focus:ring-2 focus:ring-brand/30 disabled:opacity-60"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="editorial-password"
              className="mb-1.5 block text-[12px] font-semibold text-ink-primary"
            >
              Password
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-secondary" />
              <input
                id="editorial-password"
                type="password"
                required
                autoComplete="current-password"
                disabled={isBusy}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="w-full rounded-xl bg-[#EDF4EF] py-2.5 pl-10 pr-3.5 text-[13.5px] text-ink-primary placeholder:text-ink-secondary/70 focus:outline-none focus:ring-2 focus:ring-brand/30 disabled:opacity-60"
              />
            </div>
          </div>

          <UiButton
            type="submit"
            variant="primary"
            size="lg"
            fullWidth
            disabled={isBusy || !email.trim() || !password}
            className="mt-1 font-semibold"
          >
            <ShieldCheck className="h-4 w-4" />
            <span>{isSubmitting ? 'Signing in to Archive...' : 'Sign In to Editorial Workspace'}</span>
          </UiButton>
        </form>

        <div className="my-4 flex items-center gap-3">
          <div className="h-px flex-1 bg-hairline" />
          <span className="text-[11.5px] font-medium text-ink-secondary">
            or sign up / log in with
          </span>
          <div className="h-px flex-1 bg-hairline" />
        </div>

        <button
          type="button"
          onClick={() => void handleGoogleAuth()}
          disabled={isBusy}
          className="ui-btn ui-btn-lg w-full bg-[#F7FAF8] font-semibold text-ink-primary shadow-[inset_0_0_0_1px_#D6E2DA,0_1px_2px_rgba(20,31,24,0.05)] hover:enabled:bg-[#EDF4EF] focus-visible:shadow-[inset_0_0_0_1px_#16542B,0_0_0_3px_rgba(22,84,43,0.24)]"
        >
          <GoogleBrandMark />
          <span>{isGoogleSubmitting ? 'Connecting to Google...' : 'Continue with Google'}</span>
        </button>
      </div>
    </div>
  );
}
