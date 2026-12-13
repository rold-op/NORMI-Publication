import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle,
  Upload,
  UserBadgeCheck,
  WarningTriangle,
} from 'iconoir-react';
import type {
  EditorialBoardDTO,
  PublicationRoleDTO,
} from '@api/contracts/editorialBoard.contract';
import {
  claimPublicationRoleInDb,
  fetchPublicationRolesInDb,
  uploadProfileAvatarInDb,
} from '../../lib/archiveApi';
import { supabaseClient } from '../../lib/supabaseClient';
import { NorminianPublicationLogo } from '../brand/BrandLogos';
import { ProfileAvatar } from '../common/ProfileAvatar';
import { UiButton } from '../common/UiButton';

interface RoleOnboardingModalProps {
  open: boolean;
  userId: string | null;
  userName: string;
  authProvider: string | null;
  initialAvatarUrl?: string | null;
  onComplete: (
    claimedRole: PublicationRoleDTO,
    updatedMember: EditorialBoardDTO | null,
    finalAvatarUrl: string | null
  ) => void;
}

type OnboardingSlide = 1 | 2 | 3;

export function RoleOnboardingModal({
  open,
  userId,
  userName,
  authProvider,
  initialAvatarUrl = null,
  onComplete,
}: RoleOnboardingModalProps) {
  const isGoogleUser = authProvider === 'google';
  const totalSteps = isGoogleUser ? 2 : 3;

  const [slide, setSlide] = useState<OnboardingSlide>(1);
  const [roles, setRoles] = useState<PublicationRoleDTO[]>([]);
  const [isLoadingRoles, setIsLoadingRoles] = useState(true);
  const [selectedRoleId, setSelectedRoleId] = useState<string | null>(null);

  // Slide 2 (Manual Sign-Up Profile Photo Upload)
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [localPreviewUrl, setLocalPreviewUrl] = useState<string | null>(null);
  const [uploadedAvatarUrl, setUploadedAvatarUrl] = useState<string | null>(initialAvatarUrl);
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);
  const [isDraggingPhoto, setIsDraggingPhoto] = useState(false);

  // Slide 3 (Final Atomic Commit)
  const [isCommitting, setIsCommitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const selectedRole = roles.find((r) => r.id === selectedRoleId) ?? null;
  const activeAvatarPreview = localPreviewUrl ?? uploadedAvatarUrl ?? initialAvatarUrl ?? null;

  const loadRoles = useCallback(async () => {
    setIsLoadingRoles(true);
    try {
      const unclaimedList = await fetchPublicationRolesInDb();
      setRoles(unclaimedList);
      setSelectedRoleId((prev) => {
        if (!prev) return null;
        return unclaimedList.some((r) => r.id === prev) ? prev : null;
      });
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to load available publication positions.'
      );
    } finally {
      setIsLoadingRoles(false);
    }
  }, []);

  // Initialize cleanly whenever modal opens
  useEffect(() => {
    if (!open) return;
    setSlide(1);
    setErrorMsg(null);
    setSelectedFile(null);
    setLocalPreviewUrl(null);
    setUploadedAvatarUrl(initialAvatarUrl ?? null);
    void loadRoles();
  }, [open, initialAvatarUrl, loadRoles]);

  // Revoke object URL on cleanup
  useEffect(() => {
    return () => {
      if (localPreviewUrl) URL.revokeObjectURL(localPreviewUrl);
    };
  }, [localPreviewUrl]);

  // Live Realtime sync: remove any position claimed by another user immediately
  useEffect(() => {
    if (!open || !supabaseClient) return;
    const channel = supabaseClient
      .channel('onboarding-publication-roles-live')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'publication_roles' },
        () => {
          void loadRoles();
        }
      )
      .subscribe();

    return () => {
      void supabaseClient?.removeChannel(channel);
    };
  }, [open, loadRoles]);

  // Strictly lock Escape key and background scroll while onboarding is active
  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const blockEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    window.addEventListener('keydown', blockEscape, true);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', blockEscape, true);
    };
  }, [open]);

  if (!open) return null;

  const displayStepNumber = isGoogleUser ? (slide === 1 ? 1 : 2) : slide;
  const stepSubtitle =
    slide === 1
      ? 'Select Your Position'
      : slide === 2
        ? 'Add Profile Photo'
        : 'Welcome to Publication System';

  const handlePhotoFile = (file: File | undefined) => {
    if (!file) return;
    setErrorMsg(null);
    const validTypes = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);
    if (!validTypes.has(file.type)) {
      setErrorMsg('Please choose a JPG, PNG, or WebP image file.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setErrorMsg('Profile photo must be 5 MB or smaller.');
      return;
    }
    if (localPreviewUrl) URL.revokeObjectURL(localPreviewUrl);
    const preview = URL.createObjectURL(file);
    setSelectedFile(file);
    setLocalPreviewUrl(preview);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleContinueFromSlide1 = () => {
    if (!selectedRoleId) return;
    setErrorMsg(null);
    setSlide(isGoogleUser ? 3 : 2);
  };

  const handleContinueFromSlide2 = async () => {
    if (!selectedFile || !userId || isUploadingPhoto) return;
    setErrorMsg(null);
    setIsUploadingPhoto(true);
    try {
      const publicUrl = await uploadProfileAvatarInDb(userId, selectedFile);
      setUploadedAvatarUrl(publicUrl);
      setSlide(3);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to upload profile photo. Please try again.'
      );
    } finally {
      setIsUploadingPhoto(false);
    }
  };

  const handleUseDefaultAvatar = () => {
    setErrorMsg(null);
    setSelectedFile(null);
    if (localPreviewUrl) {
      URL.revokeObjectURL(localPreviewUrl);
      setLocalPreviewUrl(null);
    }
    setUploadedAvatarUrl(null);
    setSlide(3);
  };

  const handleFinalCommit = async () => {
    if (!selectedRoleId || isCommitting) return;
    setErrorMsg(null);
    setIsCommitting(true);
    try {
      const finalAvatar = uploadedAvatarUrl ?? initialAvatarUrl ?? null;
      const result = await claimPublicationRoleInDb(selectedRoleId, finalAvatar);
      onComplete(result.role, result.boardMember, finalAvatar);
    } catch (err) {
      // If another user claimed this position in the meantime, return to Slide 1 with fresh list
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'That position was just claimed by another user. Please choose another available role.'
      );
      setSlide(1);
      await loadRoles();
    } finally {
      setIsCommitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="onboarding-modal-title"
      className="fixed inset-0 z-[100] flex min-h-[100svh] items-center justify-center overflow-hidden p-4 sm:p-6"
    >
      {/* Non-dismissible frosted backdrop (clicking outside does nothing) */}
      <div
        aria-hidden="true"
        className="fixed inset-0 bg-[#0F2417]/75 backdrop-blur-md"
      />

      <div className="relative z-10 flex max-h-[92svh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-[#FFFFFF] shadow-[0_28px_70px_-16px_rgba(10,38,18,0.45)]">
        {/* Top Progress Header */}
        <div className="flex items-center justify-between gap-4 bg-[#EDF4EF]/75 px-6 py-4">
          <div className="flex items-center gap-3">
            <NorminianPublicationLogo
              imageSrc="/assets/publication-logo.png"
              className="h-10 w-10 shrink-0"
            />
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-brand">
                NORMI Publication Onboarding
              </p>
              <p className="text-[12.5px] font-medium text-ink-secondary">
                Step {displayStepNumber} of {totalSteps} • {stepSubtitle}
              </p>
            </div>
          </div>

          {/* Dynamic 2-Step or 3-Step Indicator */}
          <div className="flex items-center gap-1.5">
            {Array.from({ length: totalSteps }).map((_, idx) => (
              <span
                key={idx}
                className={`h-2 w-7 rounded-full transition-colors ${
                  displayStepNumber >= idx + 1 ? 'bg-brand' : 'bg-brand/20'
                }`}
              />
            ))}
          </div>
        </div>

        {/* SLIDE 1: Position Selection (All New Users) */}
        {slide === 1 && (
          <>
            <div className="overflow-y-auto px-6 py-5">
              <div>
                <h2
                  id="onboarding-modal-title"
                  className="text-[20px] font-bold tracking-[-0.025em] text-ink-primary"
                >
                  What is your position in the system?
                </h2>
                <p className="mt-1 text-[13px] leading-relaxed text-ink-secondary">
                  Welcome, <strong className="text-ink-primary">{userName}</strong>. Choose your
                  official position in the NORMI Publication Management System.
                </p>
              </div>

              {errorMsg && (
                <div className="mt-4 flex items-start gap-2.5 rounded-xl bg-[#FEF2F2] px-4 py-3 text-[12.5px] font-medium text-[#991B1B]">
                  <WarningTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{errorMsg}</span>
                </div>
              )}

              {isLoadingRoles ? (
                <div className="mt-5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {Array.from({ length: 8 }).map((_, idx) => (
                    <div key={idx} className="h-14 animate-pulse rounded-xl bg-[#EDF4EF]" />
                  ))}
                </div>
              ) : roles.length === 0 ? (
                <div className="mt-5 rounded-xl bg-[#FEF2F2] px-4 py-6 text-center">
                  <p className="text-[13.5px] font-semibold text-[#991B1B]">
                    All 13 official publication positions are currently claimed.
                  </p>
                  <p className="mt-1 text-[12px] text-ink-secondary">
                    Please contact the Publication Adviser or Administrator to release a position.
                  </p>
                </div>
              ) : (
                <div className="mt-5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {roles.map((role) => {
                    const isSelected = selectedRoleId === role.id;

                    return (
                      <button
                        key={role.id}
                        type="button"
                        onClick={() => {
                          setErrorMsg(null);
                          setSelectedRoleId(role.id);
                        }}
                        className={`flex items-center justify-between gap-3 rounded-xl px-4 py-3 text-left transition-all ${
                          isSelected
                            ? 'bg-brand text-white shadow-md'
                            : 'bg-[#EDF4EF] text-ink-primary hover:bg-[#DFECE3]'
                        }`}
                      >
                        <span className="min-w-0 truncate text-[13px] font-semibold">
                          {role.role_name}
                        </span>

                        {isSelected ? (
                          <CheckCircle className="h-4 w-4 shrink-0 text-white" />
                        ) : (
                          <span className="shrink-0 text-[11px] font-medium text-brand/80">
                            Select
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="flex items-center justify-between gap-3 bg-[#F8FAF8] px-6 py-4">
              <p className="truncate text-[12px] text-ink-secondary">
                {selectedRole
                  ? `Selected: ${selectedRole.role_name}`
                  : 'Select an available position to continue.'}
              </p>
              <UiButton
                variant="primary"
                size="md"
                disabled={!selectedRoleId || isLoadingRoles}
                onClick={handleContinueFromSlide1}
              >
                <span className="whitespace-nowrap">Continue</span>
                <ArrowRight className="h-4 w-4" />
              </UiButton>
            </div>
          </>
        )}

        {/* SLIDE 2: Add Profile Photo (Manual Sign-Up Users Only) */}
        {slide === 2 && !isGoogleUser && (
          <>
            <div className="overflow-y-auto px-6 py-6 text-center">
              <h2
                id="onboarding-modal-title"
                className="text-[20px] font-bold tracking-[-0.025em] text-ink-primary"
              >
                Add a profile photo for your account
              </h2>
              <p className="mx-auto mt-1.5 max-w-md text-[13px] leading-relaxed text-ink-secondary">
                Upload a clear photo so your team can recognize you in the publication system.
              </p>

              {errorMsg && (
                <div className="mx-auto mt-4 flex max-w-md items-start gap-2.5 rounded-xl bg-[#FEF2F2] px-4 py-3 text-left text-[12.5px] font-medium text-[#991B1B]">
                  <WarningTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{errorMsg}</span>
                </div>
              )}

              {/* Large Centered Squircle Avatar Preview + Drop Zone */}
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDraggingPhoto(true);
                }}
                onDragLeave={() => setIsDraggingPhoto(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDraggingPhoto(false);
                  handlePhotoFile(e.dataTransfer.files?.[0]);
                }}
                className={`mx-auto mt-6 flex max-w-sm flex-col items-center rounded-2xl px-6 py-7 transition-colors ${
                  isDraggingPhoto ? 'bg-brand-soft ring-2 ring-brand/30' : 'bg-[#EDF4EF]/80'
                }`}
              >
                <ProfileAvatar
                  src={activeAvatarPreview}
                  name={userName}
                  size="xl"
                  showOnlineDot
                />

                <p className="mt-4 text-[13px] font-semibold text-ink-primary">
                  {selectedFile
                    ? selectedFile.name
                    : 'Drag & drop your photo here, or browse'}
                </p>
                <p className="mt-0.5 text-[11.5px] text-ink-secondary">
                  JPG, PNG, or WebP • Maximum 5 MB
                </p>

                <div className="mt-4">
                  <UiButton
                    type="button"
                    variant="secondary"
                    size="sm"
                    disabled={isUploadingPhoto}
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <Upload className="h-3.5 w-3.5" />
                    <span className="whitespace-nowrap">
                      {selectedFile ? 'Change Photo' : 'Choose Photo'}
                    </span>
                  </UiButton>
                </div>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => handlePhotoFile(e.target.files?.[0])}
                  className="hidden"
                />
              </div>

              <button
                type="button"
                disabled={isUploadingPhoto}
                onClick={handleUseDefaultAvatar}
                className="mt-4 text-[12px] font-medium text-ink-secondary hover:text-brand hover:underline disabled:opacity-50"
              >
                Use default avatar
              </button>
            </div>

            <div className="flex items-center justify-between gap-3 bg-[#F8FAF8] px-6 py-4">
              <UiButton
                variant="secondary"
                size="md"
                disabled={isUploadingPhoto}
                onClick={() => {
                  setErrorMsg(null);
                  setSlide(1);
                }}
              >
                <ArrowLeft className="h-4 w-4" />
                <span className="whitespace-nowrap">Back</span>
              </UiButton>

              <UiButton
                variant="primary"
                size="md"
                disabled={!selectedFile || isUploadingPhoto}
                onClick={() => void handleContinueFromSlide2()}
              >
                <span className="whitespace-nowrap">
                  {isUploadingPhoto ? 'Uploading Photo...' : 'Continue'}
                </span>
                <ArrowRight className="h-4 w-4" />
              </UiButton>
            </div>
          </>
        )}

        {/* SLIDE 3: Personalized Welcome Greeting & Final Atomic Commit */}
        {slide === 3 && selectedRole && (
          <>
            <div className="overflow-y-auto px-6 py-8 text-center">
              <div className="flex justify-center">
                <ProfileAvatar
                  src={activeAvatarPreview}
                  name={userName}
                  size="xl"
                  showOnlineDot
                />
              </div>

              <h2
                id="onboarding-modal-title"
                className="mt-5 text-[22px] font-bold tracking-[-0.025em] text-ink-primary"
              >
                Welcome to the Publication System, {userName}!
              </h2>

              <div className="mt-3 inline-flex items-center gap-2 rounded-full bg-brand px-4 py-1.5 text-[13px] font-semibold text-white shadow-sm">
                <UserBadgeCheck className="h-4 w-4 text-[#F59E0B]" />
                <span>{selectedRole.role_name}</span>
              </div>

              <p className="mx-auto mt-3.5 max-w-md text-[13.5px] leading-relaxed text-ink-secondary">
                Your profile and exclusive role as{' '}
                <strong className="text-ink-primary">{selectedRole.role_name}</strong> are ready.
                Click below to enter the NORMI Publication workspace.
              </p>

              {errorMsg && (
                <div className="mx-auto mt-4 flex max-w-md items-start gap-2.5 rounded-xl bg-[#FEF2F2] px-4 py-3 text-left text-[12.5px] font-medium text-[#991B1B]">
                  <WarningTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{errorMsg}</span>
                </div>
              )}
            </div>

            <div className="flex items-center justify-between gap-3 bg-[#F8FAF8] px-6 py-4">
              <UiButton
                variant="secondary"
                size="md"
                disabled={isCommitting}
                onClick={() => {
                  setErrorMsg(null);
                  setSlide(isGoogleUser ? 1 : 2);
                }}
              >
                <ArrowLeft className="h-4 w-4" />
                <span className="whitespace-nowrap">Back</span>
              </UiButton>

              <UiButton
                variant="primary"
                size="md"
                disabled={isCommitting}
                onClick={() => void handleFinalCommit()}
              >
                <span className="whitespace-nowrap">
                  {isCommitting ? 'Setting Up Workspace...' : "Let's Get Started"}
                </span>
                <ArrowRight className="h-4 w-4" />
              </UiButton>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
