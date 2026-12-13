import { useCallback, useEffect, useRef, useState } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import type { EditorialBoardDTO } from '@api/contracts/editorialBoard.contract';
import { isSupabaseFrontendConfigured, supabaseClient } from '../lib/supabaseClient';

export interface GoogleConfirmationResult {
  sent: boolean;
  alreadySent: boolean;
  email: string;
  deliveryChannel?: string;
}

export interface AuthState {
  isConfigured: boolean;
  isAuthReady: boolean;
  isConnected: boolean;
  requiresLogin: boolean;
  isPasswordRecovery: boolean;
  session: Session | null;
  user: User | null;
  userEmail: string | null;
  userFullName: string | null;
  userAvatarUrl: string | null;
  authProvider: string | null;
  authError: string | null;
  activeMember: EditorialBoardDTO | null;
  googleConfirmationNotice: string | null;
  dismissGoogleConfirmationNotice: () => void;
  signIn: (email: string, password: string) => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  signUpWithOtp: (fullName: string, email: string, password: string) => Promise<{ hasSession: boolean }>;
  verifySignUpOtp: (email: string, token: string) => Promise<void>;
  resendSignUpOtp: (email: string) => Promise<void>;
  sendPasswordReset: (email: string) => Promise<void>;
  updatePassword: (newPassword: string) => Promise<void>;
  cancelPasswordRecovery: () => Promise<void>;
  signOut: () => Promise<void>;
}

function detectRecoveryUrl(): boolean {
  if (typeof window === 'undefined') return false;
  const searchParams = new URLSearchParams(window.location.search);
  const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''));
  return searchParams.get('type') === 'recovery' || hashParams.get('type') === 'recovery';
}

export function useSupabaseAuth(boardMembers: EditorialBoardDTO[]): AuthState {
  const [session, setSession] = useState<Session | null>(null);
  const [isAuthReady, setIsAuthReady] = useState<boolean>(!isSupabaseFrontendConfigured);
  const [isPasswordRecovery, setIsPasswordRecovery] = useState<boolean>(() => detectRecoveryUrl());
  const isPasswordRecoveryRef = useRef<boolean>(detectRecoveryUrl());
  const [googleConfirmationNotice, setGoogleConfirmationNotice] = useState<string | null>(null);
  const [authError] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    const params = new URLSearchParams(window.location.search);
    const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''));
    return (
      params.get('error_description') ||
      hashParams.get('error_description') ||
      params.get('error') ||
      hashParams.get('error') ||
      null
    );
  });
  const googleConfirmTriggeredRef = useRef<string | null>(null);
  const suppressOtpAutoLoginRef = useRef<boolean>(false);

  const triggerGoogleConfirmationIfNeeded = useCallback(async (signedInUser: User) => {
    if (!supabaseClient) return;
    const provider = signedInUser.app_metadata?.provider;
    if (provider !== 'google' || !signedInUser.email) return;
    if (googleConfirmTriggeredRef.current === signedInUser.id) return;

    googleConfirmTriggeredRef.current = signedInUser.id;
    try {
      const { data, error } = await supabaseClient.functions.invoke<GoogleConfirmationResult>(
        'send-google-confirmation'
      );
      if (!error && data && !data.alreadySent) {
        setGoogleConfirmationNotice(
          `A confirmation email has been sent to ${data.email} for your Google sign-in.`
        );
      }
    } catch {
      // Non-blocking: user remains authenticated even if email dispatch is unavailable
    }
  }, []);

  useEffect(() => {
    if (!supabaseClient) {
      setIsAuthReady(true);
      return;
    }

    const checkProtectedSession = async () => {
      const { data } = await supabaseClient!.auth.getSession();
      const activeSession = data.session ?? null;
      setSession(activeSession);

      if (isPasswordRecoveryRef.current || detectRecoveryUrl()) {
        isPasswordRecoveryRef.current = true;
        setIsPasswordRecovery(true);
        return;
      }

      if (!activeSession) {
        const isPendingOAuthCallback =
          window.location.pathname.startsWith('/auth/callback') &&
          (window.location.search.includes('code=') ||
            window.location.hash.includes('access_token='));
        if (!isPendingOAuthCallback && window.location.pathname !== '/login') {
          window.history.replaceState(null, '', '/login');
        }
      } else {
        if (
          window.location.pathname === '/login' ||
          window.location.pathname.startsWith('/auth/callback')
        ) {
          window.history.replaceState(null, '', '/');
        }
        void triggerGoogleConfirmationIfNeeded(activeSession.user);
      }
    };

    void checkProtectedSession().finally(() => {
      setIsAuthReady(true);
    });

    const handlePopState = () => {
      void checkProtectedSession();
    };
    window.addEventListener('popstate', handlePopState);

    const { data: sub } = supabaseClient.auth.onAuthStateChange((event, nextSession) => {
      if (suppressOtpAutoLoginRef.current && event === 'SIGNED_IN') {
        return;
      }

      const activeSession = nextSession ?? null;
      setSession(activeSession);
      setIsAuthReady(true);

      if (event === 'PASSWORD_RECOVERY') {
        isPasswordRecoveryRef.current = true;
        setIsPasswordRecovery(true);
        if (window.location.pathname !== '/login') {
          window.history.replaceState(null, '', '/login');
        }
        return;
      }

      if (isPasswordRecoveryRef.current) {
        return;
      }

      if (activeSession && (event === 'SIGNED_IN' || event === 'INITIAL_SESSION')) {
        if (
          window.location.pathname === '/login' ||
          window.location.pathname.startsWith('/auth/callback')
        ) {
          window.history.replaceState(null, '', '/');
        }
        void triggerGoogleConfirmationIfNeeded(activeSession.user);
      }

      if (!activeSession || event === 'SIGNED_OUT') {
        googleConfirmTriggeredRef.current = null;
        setGoogleConfirmationNotice(null);
        if (window.location.pathname !== '/login') {
          window.history.replaceState(null, '', '/login');
        }
      }
    });

    return () => {
      window.removeEventListener('popstate', handlePopState);
      sub.subscription.unsubscribe();
    };
  }, [triggerGoogleConfirmationIfNeeded]);

  const signIn = useCallback(async (email: string, password: string) => {
    if (!supabaseClient) {
      throw new Error('Supabase client is not configured.');
    }
    const { data, error } = await supabaseClient.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    if (error) {
      throw new Error(error.message);
    }
    if (!data.session) {
      throw new Error('Check your email and confirm your account before logging in.');
    }
    setSession(data.session);
    if (window.location.pathname !== '/') {
      window.history.replaceState(null, '', '/');
    }
  }, []);

  const signInWithGoogle = useCallback(async () => {
    if (!supabaseClient) {
      throw new Error('Supabase client is not configured.');
    }
    const { error } = await supabaseClient.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/auth/callback`,
        queryParams: {
          access_type: 'offline',
          prompt: 'select_account',
        },
      },
    });
    if (error) {
      throw new Error(error.message);
    }
  }, []);

  const signUpWithOtp = useCallback(async (fullName: string, email: string, password: string) => {
    if (!supabaseClient) {
      throw new Error('Supabase client is not configured.');
    }
    const { data, error } = await supabaseClient.auth.signUp({
      email: email.trim(),
      password,
      options: {
        data: {
          full_name: fullName.trim(),
        },
      },
    });
    if (error) {
      throw new Error(error.message);
    }
    // Supabase returns an obfuscated empty identities array if the email is already registered
    if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
      throw new Error('An account with this email is already registered. Please sign in instead.');
    }
    // Never redirect to the dashboard if data.session is null (email confirmation required)
    if (!data.session) {
      return { hasSession: false };
    }
    setSession(data.session);
    if (window.location.pathname !== '/') {
      window.history.replaceState(null, '', '/');
    }
    return { hasSession: true };
  }, []);

  const verifySignUpOtp = useCallback(async (email: string, token: string) => {
    if (!supabaseClient) {
      throw new Error('Supabase client is not configured.');
    }
    const cleanedToken = token.replace(/\D/g, '').slice(0, 6);
    if (cleanedToken.length !== 6) {
      throw new Error('Please enter the complete 6-digit verification code.');
    }

    suppressOtpAutoLoginRef.current = true;
    try {
      const { error } = await supabaseClient.auth.verifyOtp({
        email: email.trim(),
        token: cleanedToken,
        type: 'signup',
      });
      if (error) {
        throw new Error(error.message);
      }

      // Sign out temporary session so the user proceeds to log in with their registered email & password
      await supabaseClient.auth.signOut();
      setSession(null);
      if (window.location.pathname !== '/login') {
        window.history.replaceState(null, '', '/login');
      }
    } finally {
      suppressOtpAutoLoginRef.current = false;
    }
  }, []);

  const resendSignUpOtp = useCallback(async (email: string) => {
    if (!supabaseClient) {
      throw new Error('Supabase client is not configured.');
    }
    const { error } = await supabaseClient.auth.resend({
      type: 'signup',
      email: email.trim(),
    });
    if (error) {
      throw new Error(error.message);
    }
  }, []);

  const sendPasswordReset = useCallback(async (email: string) => {
    if (!supabaseClient) {
      throw new Error('Supabase client is not configured.');
    }
    const { error } = await supabaseClient.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/login?type=recovery`,
    });
    if (error) {
      throw new Error(error.message);
    }
  }, []);

  const updatePassword = useCallback(async (newPassword: string) => {
    if (!supabaseClient) {
      throw new Error('Supabase client is not configured.');
    }
    const { error } = await supabaseClient.auth.updateUser({
      password: newPassword,
    });
    if (error) {
      throw new Error(error.message);
    }
    isPasswordRecoveryRef.current = false;
    setIsPasswordRecovery(false);
    await supabaseClient.auth.signOut();
    setSession(null);
    window.history.replaceState(null, '', '/login');
  }, []);

  const cancelPasswordRecovery = useCallback(async () => {
    isPasswordRecoveryRef.current = false;
    setIsPasswordRecovery(false);
    if (supabaseClient) {
      await supabaseClient.auth.signOut();
    }
    setSession(null);
    window.history.replaceState(null, '', '/login');
  }, []);

  const signOut = useCallback(async () => {
    if (!supabaseClient) return;
    const { error } = await supabaseClient.auth.signOut();
    if (error) {
      throw new Error(error.message);
    }
    setSession(null);
    if (window.location.pathname !== '/login') {
      window.history.replaceState(null, '', '/login');
    }
  }, []);

  const user = session?.user ?? null;
  const userEmail = user?.email ?? null;
  const userFullName =
    (user?.user_metadata?.full_name as string | undefined) ||
    (user?.user_metadata?.name as string | undefined) ||
    null;
  const googleAvatarUrl =
    (user?.user_metadata?.avatar_url as string | undefined) ||
    (user?.user_metadata?.picture as string | undefined) ||
    null;
  const authProvider = (user?.app_metadata?.provider as string | undefined) ?? null;

  const matchedMember =
    (user?.id ? boardMembers.find((m) => m.auth_user_id === user.id) : null) ??
    (userEmail
      ? boardMembers.find((m) => m.email.toLowerCase() === userEmail.toLowerCase())
      : null) ??
    null;

  const userAvatarUrl = matchedMember?.avatar_url ?? googleAvatarUrl ?? null;

  // Silently sync Google OAuth avatar_url into editorial_board if not yet persisted
  useEffect(() => {
    if (!supabaseClient || !user?.id || authProvider !== 'google' || !googleAvatarUrl) return;
    if (matchedMember?.avatar_url) return;
    void supabaseClient
      .from('editorial_board')
      .update({ avatar_url: googleAvatarUrl, auth_provider: 'google' })
      .eq('auth_user_id', user.id)
      .is('avatar_url', null);
  }, [user?.id, authProvider, googleAvatarUrl, matchedMember?.avatar_url]);

  return {
    isConfigured: isSupabaseFrontendConfigured,
    isAuthReady,
    isConnected: isSupabaseFrontendConfigured && Boolean(session) && !isPasswordRecovery,
    requiresLogin: isSupabaseFrontendConfigured && isAuthReady && (!session || isPasswordRecovery),
    isPasswordRecovery,
    session,
    user,
    userEmail,
    userFullName,
    userAvatarUrl,
    authProvider,
    authError,
    activeMember: matchedMember,
    googleConfirmationNotice,
    dismissGoogleConfirmationNotice: () => setGoogleConfirmationNotice(null),
    signIn,
    signInWithGoogle,
    signUpWithOtp,
    verifySignUpOtp,
    resendSignUpOtp,
    sendPasswordReset,
    updatePassword,
    cancelPasswordRecovery,
    signOut,
  };
}
