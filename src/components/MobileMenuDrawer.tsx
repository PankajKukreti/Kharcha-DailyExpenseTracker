import React, { useRef, useState } from 'react';
import {
  CalendarHeart,
  Cloud,
  Copy,
  Download,
  FilePlus2,
  FileSpreadsheet,
  GitFork,
  HelpCircle,
  Inbox,
  Languages,
  Link2,
  Lock,
  LogIn,
  LogOut,
  Mail,
  MessageSquare,
  Pencil,
  RefreshCw,
  RotateCcw,
  Share2,
  Upload,
  UserCheck,
  UserPlus,
  X,
} from 'lucide-react';
import { User } from 'firebase/auth';
import { ApnaParivarLogo } from './ApnaParivarLogo';
import { AppLang, openFeedbackEmail, t } from '../utils/i18n';
import { formatGoogleAuthError, signInWithGoogleRedirect } from '../utils/googleAuth';
import { copyToClipboard } from '../utils/storage';
import { checkForAppUpdate } from './PWAUpdateBanner';

interface MobileMenuDrawerProps {
  open: boolean;
  onClose: () => void;
  /** 'owner' (main app) or 'viewer' (private view-only share link) */
  mode?: 'owner' | 'viewer';
  appVersion?: string;
  lang?: AppLang;
  onChangeLang?: (lang: AppLang) => void;
  isEditMode: boolean;
  openSuggestionsCount?: number;
  shareInboxCount?: number;
  hasUnsavedSheetChanges?: boolean;
  googleUser?: User | null;
  highlightSignIn?: boolean;
  canInstallApp?: boolean;
  hasPinnedMe?: boolean;
  pinnedMeName?: string | null;
  cardStyleCompact?: boolean;
  onChangeCardStyle?: (compact: boolean) => void;
  onGoToMe?: () => void;
  onInstallApp?: () => void;
  onGoogleSignIn?: () => Promise<void>;
  onGoogleSignOut?: () => void | Promise<void>;
  onOpenGoogleSheets?: () => void;
  onOpenShareLink?: () => void;
  onOpenDownload: () => void;
  downloadDisabled?: boolean;
  downloadLabel?: string;
  onOpenPrint?: () => void;
  onOpenSpreadsheetImport?: () => void;
  onSaveBackupCopy?: () => void;
  onOpenRelationshipFinder?: () => void;
  onOpenDates?: () => void;
  onOpenRestoreBackup?: () => void;
  onOpenSuggestions?: () => void;
  onOpenQuickStart?: () => void;
  onOpenGuide?: () => void;
  onShareApp: () => void;
  onStartBlankTree?: () => void;
  onResetSample?: () => void;
  /* Viewer-only actions */
  onOpenComment?: () => void;
  onRequestCopy?: () => void;
  copyRequestLabel?: string;
  onLockViewer?: () => void;
}

function SectionHeading({ label }: { label: string }) {
  return (
    <p className="px-2 pt-3 pb-1.5 text-[10px] font-semibold uppercase tracking-[0.09em] text-[#8C8276]">
      {label}
    </p>
  );
}

/**
 * One unified ☰ Menu used everywhere: desktop, mobile, and view-only share links.
 * Spacious, zero duplicates, visual card-style previews, offline English/Hindi switch,
 * and click-only feedback email link.
 */
export function MobileMenuDrawer({
  open,
  onClose,
  mode = 'owner',
  appVersion,
  lang = 'en',
  onChangeLang,
  isEditMode,
  openSuggestionsCount = 0,
  shareInboxCount = 0,
  hasUnsavedSheetChanges = false,
  googleUser = null,
  highlightSignIn = false,
  canInstallApp = false,
  hasPinnedMe = false,
  pinnedMeName = null,
  cardStyleCompact = false,
  onChangeCardStyle,
  onGoToMe,
  onInstallApp,
  onGoogleSignIn,
  onGoogleSignOut,
  onOpenGoogleSheets,
  onOpenShareLink,
  onOpenDownload,
  downloadDisabled = false,
  downloadLabel,
  onOpenSpreadsheetImport,
  onSaveBackupCopy,
  onOpenRelationshipFinder,
  onOpenDates,
  onOpenRestoreBackup,
  onOpenSuggestions,
  onOpenQuickStart,
  onOpenGuide,
  onShareApp,
  onStartBlankTree,
  onResetSample,
  onOpenComment,
  onRequestCopy,
  copyRequestLabel = 'Ask for a copy',
  onLockViewer,
}: MobileMenuDrawerProps) {
  const [confirmReset, setConfirmReset] = useState(false);
  const [confirmBlank, setConfirmBlank] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [authNote, setAuthNote] = useState<{
    message: string;
    suggestRedirect: boolean;
    suggestBrowserCopy: boolean;
  } | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [updateStatus, setUpdateStatus] = useState<'idle' | 'checking' | 'latest' | 'updated' | 'offline'>('idle');
  const [dragX, setDragX] = useState(0);
  const swipeStartRef = useRef<{ x: number; y: number } | null>(null);

  if (!open) return null;
  const isViewer = mode === 'viewer';
  const resolvedDownloadLabel = downloadLabel || t(lang, 'downloadPdf');

  const runAndClose = (fn?: () => void) => {
    setConfirmReset(false);
    setConfirmBlank(false);
    onClose();
    fn?.();
  };

  const handleSignInClick = async () => {
    if (!onGoogleSignIn) return;
    setAuthBusy(true);
    setAuthNote(null);
    try {
      await onGoogleSignIn();
      onClose();
    } catch (err) {
      setAuthNote(formatGoogleAuthError(err));
    } finally {
      setAuthBusy(false);
    }
  };

  const handleRedirectSignIn = async () => {
    setAuthBusy(true);
    setAuthNote(null);
    try {
      await signInWithGoogleRedirect();
    } catch (err) {
      setAuthNote(formatGoogleAuthError(err));
      setAuthBusy(false);
    }
  };

  const handleCopyBrowserLink = async () => {
    const ok = await copyToClipboard(window.location.href);
    if (ok) {
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2000);
    }
  };

  const handleSignOutClick = async () => {
    if (!onGoogleSignOut) return;
    setAuthBusy(true);
    try {
      await onGoogleSignOut();
      onClose();
    } finally {
      setAuthBusy(false);
    }
  };

  const handleCheckUpdate = async () => {
    setUpdateStatus('checking');
    const result = await checkForAppUpdate();
    setUpdateStatus(result);
    if (result !== 'updated') {
      window.setTimeout(() => setUpdateStatus('idle'), 3000);
    }
  };

  const handleDrawerTouchStart = (e: React.TouchEvent<HTMLElement>) => {
    if (e.touches.length !== 1) return;
    swipeStartRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
  };

  const handleDrawerTouchMove = (e: React.TouchEvent<HTMLElement>) => {
    const start = swipeStartRef.current;
    if (!start || e.touches.length !== 1) return;
    const dx = e.touches[0].clientX - start.x;
    const dy = e.touches[0].clientY - start.y;
    if (dx < 0 && Math.abs(dx) > Math.abs(dy) * 1.1) {
      setDragX(dx);
    }
  };

  const handleDrawerTouchEnd = () => {
    if (dragX < -72) {
      setDragX(0);
      swipeStartRef.current = null;
      onClose();
      return;
    }
    setDragX(0);
    swipeStartRef.current = null;
  };

  const rowCls =
    'w-full min-h-[44px] px-3.5 rounded-2xl text-left text-[13.5px] font-medium text-[#1C1917] bg-white hover:bg-[#F5F4EF] border border-[#EFECE6] flex items-center gap-3 cursor-pointer';

  return (
    <div
      className="fixed inset-0 z-[60] flex md:items-start md:justify-start md:pt-[68px] md:pl-4 md:pb-4 no-print"
      role="dialog"
      aria-modal="true"
      aria-label="ApnaParivar menu"
    >
      <div
        className="fixed inset-0 bg-black/35 md:bg-black/20 backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden="true"
      />

      <aside
        onTouchStart={handleDrawerTouchStart}
        onTouchMove={handleDrawerTouchMove}
        onTouchEnd={handleDrawerTouchEnd}
        style={
          dragX < 0
            ? { transform: `translateX(${dragX}px)`, transition: 'none' }
            : { transition: 'transform 260ms ease-in-out' }
        }
        className="relative z-10 w-[86vw] max-w-[332px] md:w-[340px] h-full md:h-auto md:max-h-[calc(100vh-84px)] bg-[#FAF9F7] shadow-2xl border-r md:border border-[#E5E5E0] md:rounded-2xl flex flex-col overflow-hidden"
      >
        <div className="px-4 h-14 bg-white border-b border-[#EFECE6] flex items-center justify-between shrink-0">
          <ApnaParivarLogo />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close menu"
            className="w-9 h-9 rounded-full flex items-center justify-center text-[#57544F] hover:bg-[#F4F0E8] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-3.5 space-y-2">
          {/* Language switch right at the top (first fold, always visible without scrolling!) */}
          {onChangeLang && (
            <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-2xl bg-white border border-[#EFECE6]">
              <span className="flex items-center gap-1.5 text-xs font-semibold text-[#57544F] shrink-0">
                <Languages className="w-3.5 h-3.5 text-[#14532D]" />
                {t(lang, 'language')}
              </span>
              <div className="inline-flex p-0.5 rounded-xl bg-[#F4F3EE] border border-[#E5E5E0]">
                <button
                  type="button"
                  aria-pressed={lang === 'en'}
                  onClick={() => onChangeLang('en')}
                  className={`h-7 px-3 rounded-lg text-xs font-semibold cursor-pointer ${
                    lang === 'en'
                      ? 'bg-[#14532D] text-white shadow-2xs'
                      : 'text-[#44403C] hover:text-[#1C1917]'
                  }`}
                >
                  English
                </button>
                <button
                  type="button"
                  aria-pressed={lang === 'hi'}
                  onClick={() => onChangeLang('hi')}
                  className={`h-7 px-3 rounded-lg text-xs font-semibold cursor-pointer ${
                    lang === 'hi'
                      ? 'bg-[#14532D] text-white shadow-2xs'
                      : 'text-[#44403C] hover:text-[#1C1917]'
                  }`}
                >
                  हिन्दी
                </button>
              </div>
            </div>
          )}

          {/* Account & single Google Sheets entry point (Sign out lives quietly at the bottom!) */}
          {!isViewer && onGoogleSignIn && (
            <div className="rounded-2xl bg-white border border-[#E5E5E0] p-3.5 space-y-2.5 shadow-2xs">
              {googleUser ? (
                <>
                  <div className="flex items-center gap-2.5 min-w-0">
                    {googleUser.photoURL ? (
                      <img
                        src={googleUser.photoURL}
                        alt=""
                        loading="lazy"
                        decoding="async"
                        referrerPolicy="no-referrer"
                        className="w-10 h-10 rounded-full object-cover shrink-0 ring-1 ring-black/10"
                      />
                    ) : (
                      <span className="w-10 h-10 rounded-full bg-[#14532D] text-white text-xs font-semibold flex items-center justify-center shrink-0">
                        {(googleUser.displayName || googleUser.email || 'U')[0].toUpperCase()}
                      </span>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="text-[13px] font-semibold text-[#1C1917] truncate">
                        {googleUser.displayName || 'Google Account'}
                      </p>
                      <p className="text-[11px] text-[#66635E] truncate">{googleUser.email}</p>
                    </div>
                  </div>
                  {onOpenGoogleSheets && (
                    <button
                      type="button"
                      onClick={() => runAndClose(onOpenGoogleSheets)}
                      className="relative w-full h-10 rounded-xl bg-[#14532D] hover:bg-[#166534] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Cloud className="w-4 h-4" />
                      {t(lang, 'googleSheets')}
                      {hasUnsavedSheetChanges && (
                        <span
                          title="Changes not yet saved to Google Sheets"
                          className="w-2 h-2 rounded-full bg-[#FBBF24] absolute top-1.5 right-2"
                        />
                      )}
                    </button>
                  )}
                </>
              ) : (
                <>
                  <button
                    type="button"
                    disabled={authBusy}
                    onClick={() => void handleSignInClick()}
                    className={`w-full h-11 rounded-xl bg-white border hover:bg-[#F5F4EF] text-[13px] font-semibold text-[#1C1917] inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 ${
                      highlightSignIn
                        ? 'border-[#14532D] ring-2 ring-[#14532D]/35 settings-landing-pulse'
                        : 'border-[#D4D4CE]'
                    }`}
                  >
                    <LogIn className="w-4 h-4 text-[#14532D]" />
                    {authBusy ? 'Signing in…' : t(lang, 'signIn')}
                  </button>
                  {authNote && (
                    <div className="rounded-xl bg-[#FEF2F2] border border-[#FECACA] p-2.5 space-y-2">
                      <p className="text-[11px] text-[#991B1B] leading-snug">{authNote.message}</p>
                      {(authNote.suggestRedirect || authNote.suggestBrowserCopy) && (
                        <div className="flex flex-wrap gap-1.5">
                          {authNote.suggestRedirect && (
                            <button
                              type="button"
                              onClick={() => void handleRedirectSignIn()}
                              className="h-8 px-2.5 rounded-lg bg-[#14532D] text-white text-[11px] font-semibold cursor-pointer"
                            >
                              Try full-page sign-in
                            </button>
                          )}
                          {authNote.suggestBrowserCopy && (
                            <button
                              type="button"
                              onClick={() => void handleCopyBrowserLink()}
                              className="h-8 px-2.5 rounded-lg bg-white border border-[#D4D4CE] text-[11px] font-medium text-[#1C1917] cursor-pointer"
                            >
                              {copiedLink ? 'Copied!' : 'Copy link for browser'}
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {/* Family & Sharing */}
          <SectionHeading label={t(lang, 'sectionFamily')} />
          <div className="space-y-2">
            {hasPinnedMe && onGoToMe && (
              <button
                type="button"
                onClick={() => runAndClose(onGoToMe)}
                className="w-full min-h-[44px] px-3.5 rounded-2xl text-left text-[13.5px] font-semibold text-[#14532D] bg-[#EEF5F0] hover:bg-[#E1EEE5] border border-[#14532D]/20 flex items-center gap-3 cursor-pointer"
              >
                <UserCheck className="w-4 h-4 shrink-0" />
                <span className="truncate">
                  {t(lang, 'me')}{pinnedMeName ? ` · ${pinnedMeName}` : ''}
                </span>
              </button>
            )}

            {!isViewer && onOpenShareLink && (
              <button
                type="button"
                onClick={() => {
                  if (!googleUser) {
                    onOpenShareLink();
                    return;
                  }
                  runAndClose(onOpenShareLink);
                }}
                className={`${rowCls} justify-between ${!googleUser ? 'opacity-75' : ''}`}
              >
                <span className="flex items-center gap-3 min-w-0">
                  {googleUser ? (
                    <Link2 className="w-4 h-4 text-[#14532D] shrink-0" />
                  ) : (
                    <Lock className="w-4 h-4 text-[#78746E] shrink-0" />
                  )}
                  <span className="truncate">
                    {googleUser ? t(lang, 'shareLink') : t(lang, 'signInToShare')}
                  </span>
                </span>
                {googleUser && shareInboxCount > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-[#14532D] text-white text-[10.5px] font-semibold tabular-nums shrink-0">
                    {shareInboxCount} new
                  </span>
                )}
              </button>
            )}

            <button
              type="button"
              disabled={downloadDisabled}
              onClick={() => runAndClose(onOpenDownload)}
              className={`${rowCls} disabled:opacity-45 disabled:cursor-not-allowed`}
            >
              <Download className="w-4 h-4 text-[#44403C] shrink-0" />
              {resolvedDownloadLabel}
            </button>

            {isViewer && (
              <>
                {onOpenComment && (
                  <button type="button" onClick={() => runAndClose(onOpenComment)} className={rowCls}>
                    <MessageSquare className="w-4 h-4 text-[#44403C] shrink-0" />
                    Send a comment
                  </button>
                )}
                {onRequestCopy && (
                  <button type="button" onClick={() => runAndClose(onRequestCopy)} className={rowCls}>
                    <UserPlus className="w-4 h-4 text-[#44403C] shrink-0" />
                    {copyRequestLabel}
                  </button>
                )}
                {onLockViewer && (
                  <button
                    type="button"
                    onClick={() => runAndClose(onLockViewer)}
                    className="w-full min-h-[44px] px-3.5 rounded-2xl text-left text-[13.5px] font-medium text-[#991B1B] bg-white hover:bg-[#FEF2F2] border border-[#FECACA] flex items-center gap-3 cursor-pointer"
                  >
                    <Lock className="w-4 h-4 shrink-0" />
                    Lock this tree
                  </button>
                )}
              </>
            )}
          </div>

          {/* Backup & Data (no duplicate Google Sheets row when already signed in!) */}
          {!isViewer && (onOpenSpreadsheetImport || (isEditMode && onOpenRestoreBackup) || onSaveBackupCopy) && (
            <>
              <SectionHeading label={t(lang, 'sectionData')} />
              <div className="space-y-2">
                {onOpenSpreadsheetImport && (
                  <button type="button" onClick={() => runAndClose(onOpenSpreadsheetImport)} className={rowCls}>
                    <FileSpreadsheet className="w-4 h-4 text-[#44403C] shrink-0" />
                    {t(lang, 'importCsv')}
                  </button>
                )}
                {isEditMode && onOpenRestoreBackup && (
                  <button type="button" onClick={() => runAndClose(onOpenRestoreBackup)} className={rowCls}>
                    <Upload className="w-4 h-4 text-[#44403C] shrink-0" />
                    {t(lang, 'restoreBackup')}
                  </button>
                )}
                {!googleUser && onSaveBackupCopy && (
                  <button type="button" onClick={() => runAndClose(onSaveBackupCopy)} className={rowCls}>
                    <Copy className="w-4 h-4 text-[#44403C] shrink-0" />
                    Save offline file
                  </button>
                )}
              </div>
            </>
          )}

          {/* Tools & Display */}
          <SectionHeading label={t(lang, 'sectionTools')} />
          <div className="space-y-2">
            {onOpenRelationshipFinder && (
              <button type="button" onClick={() => runAndClose(onOpenRelationshipFinder)} className={rowCls}>
                <GitFork className="w-4 h-4 text-[#44403C] shrink-0" />
                {t(lang, 'relationshipFinder')}
              </button>
            )}

            {onOpenDates && (
              <button type="button" onClick={() => runAndClose(onOpenDates)} className={rowCls}>
                <CalendarHeart className="w-4 h-4 text-[#44403C] shrink-0" />
                {t(lang, 'birthdaysDates')}
              </button>
            )}

            {isEditMode && onOpenSuggestions && (
              <button
                type="button"
                onClick={() => runAndClose(onOpenSuggestions)}
                className={`${rowCls} justify-between`}
              >
                <span className="flex items-center gap-3">
                  <Inbox className="w-4 h-4 text-[#44403C] shrink-0" />
                  {t(lang, 'familyNotes')}
                </span>
                {openSuggestionsCount > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-[#ECFDF5] text-[#14532D] text-[11px] font-semibold tabular-nums">
                    {openSuggestionsCount}
                  </span>
                )}
              </button>
            )}

            {/* Visual card-style preview cards (not cramped text!) */}
            {onChangeCardStyle && (
              <div className="rounded-2xl bg-white border border-[#EFECE6] p-3 space-y-2">
                <span className="block text-[11.5px] font-semibold text-[#57544F]">
                  {t(lang, 'cardStyle')}
                </span>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    aria-pressed={!cardStyleCompact}
                    onClick={() => onChangeCardStyle(false)}
                    className={`rounded-xl border p-2.5 text-center space-y-1.5 cursor-pointer ${
                      !cardStyleCompact
                        ? 'bg-[#EEF5F0] border-[#14532D] text-[#14532D]'
                        : 'bg-[#FAF9F7] border-[#E5E5E0] text-[#57544F]'
                    }`}
                  >
                    <div className="flex items-center justify-center gap-1.5" aria-hidden="true">
                      <span className="w-6 h-6 rounded-full bg-[#C7D8CD] border border-[#14532D]/30 shrink-0" />
                      <span className="w-8 h-2 rounded-full bg-current/35" />
                    </div>
                    <span className="block text-[11.5px] font-semibold">{t(lang, 'withPhotos')}</span>
                  </button>
                  <button
                    type="button"
                    aria-pressed={cardStyleCompact}
                    onClick={() => onChangeCardStyle(true)}
                    className={`rounded-xl border p-2.5 text-center space-y-1.5 cursor-pointer ${
                      cardStyleCompact
                        ? 'bg-[#EEF5F0] border-[#14532D] text-[#14532D]'
                        : 'bg-[#FAF9F7] border-[#E5E5E0] text-[#57544F]'
                    }`}
                  >
                    <div className="flex items-center justify-center h-6" aria-hidden="true">
                      <span className="px-2.5 py-1 rounded-md border border-current/30 bg-white/80 text-[9px] font-semibold">
                        Name
                      </span>
                    </div>
                    <span className="block text-[11.5px] font-semibold">{t(lang, 'namesOnly')}</span>
                  </button>
                </div>
              </div>
            )}

          </div>

          {/* Help & Guide */}
          <SectionHeading label={t(lang, 'sectionHelp')} />
          <div className="space-y-2">
            {onOpenQuickStart && (
              <button type="button" onClick={() => runAndClose(onOpenQuickStart)} className={rowCls}>
                <Pencil className="w-4 h-4 text-[#44403C] shrink-0" />
                {t(lang, 'quickStart')}
              </button>
            )}

            {onOpenGuide && (
              <button type="button" onClick={() => runAndClose(onOpenGuide)} className={rowCls}>
                <HelpCircle className="w-4 h-4 text-[#44403C] shrink-0" />
                {t(lang, 'faq')}
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                onClose();
                openFeedbackEmail();
              }}
              className={rowCls}
            >
              <Mail className="w-4 h-4 text-[#44403C] shrink-0" />
              {t(lang, 'sendFeedback')}
            </button>

            {canInstallApp && onInstallApp && (
              <button
                type="button"
                onClick={() => runAndClose(onInstallApp)}
                className="w-full min-h-[44px] px-3.5 rounded-2xl text-left text-[13.5px] font-semibold text-[#14532D] bg-[#EAF3EE] border border-[#CBE0D1] flex items-center gap-3 cursor-pointer"
              >
                <Download className="w-4 h-4 shrink-0" />
                {t(lang, 'installApp')}
              </button>
            )}
          </div>

          {/* Manage Tree (Edit Mode only) */}
          {!isViewer && isEditMode && (onStartBlankTree || onResetSample) && (
            <>
              <SectionHeading label={t(lang, 'sectionManage')} />
              <div className="space-y-2 pb-2">
                {onStartBlankTree && (
                  !confirmBlank ? (
                    <button
                      type="button"
                      onClick={() => {
                        setConfirmBlank(true);
                        setConfirmReset(false);
                      }}
                      className={rowCls}
                    >
                      <FilePlus2 className="w-4 h-4 text-[#14532D] shrink-0" />
                      {t(lang, 'startBlank')}
                    </button>
                  ) : (
                    <div className="p-3 rounded-2xl bg-[#F4F7F5] border border-[#DCE8E0] space-y-2">
                      <p className="text-xs text-[#1C1917]">Clear all cards? (Undo works anytime.)</p>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => runAndClose(onStartBlankTree)}
                          className="flex-1 min-h-[38px] rounded-xl bg-[#14532D] text-white text-xs font-semibold cursor-pointer"
                        >
                          Clear
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmBlank(false)}
                          className="flex-1 min-h-[38px] rounded-xl bg-white border border-[#E5E5E0] text-xs text-[#44403C] cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )
                )}

                {onResetSample && (
                  !confirmReset ? (
                    <button
                      type="button"
                      onClick={() => {
                        setConfirmReset(true);
                        setConfirmBlank(false);
                      }}
                      className="w-full min-h-[44px] px-3.5 rounded-2xl text-left text-[13.5px] font-medium text-[#991B1B] bg-white hover:bg-[#FEF2F2] border border-[#FECACA] flex items-center gap-3 cursor-pointer"
                    >
                      <RotateCcw className="w-4 h-4 shrink-0" />
                      {t(lang, 'resetExample')}
                    </button>
                  ) : (
                    <div className="p-3 rounded-2xl bg-[#FEF2F2] border border-[#FECACA] space-y-2">
                      <p className="text-xs text-[#991B1B]">Replace with the example family?</p>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => runAndClose(onResetSample)}
                          className="flex-1 min-h-[38px] rounded-xl bg-[#991B1B] text-white text-xs font-semibold cursor-pointer"
                        >
                          Yes
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmReset(false)}
                          className="flex-1 min-h-[38px] rounded-xl bg-white border border-[#E5E5E0] text-xs text-[#44403C] cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )
                )}
              </div>
            </>
          )}
        </div>

        <div className="p-3.5 border-t border-[#EFECE6] bg-white space-y-2.5 shrink-0">
          <button
            type="button"
            onClick={() => runAndClose(onShareApp)}
            className="w-full h-11 rounded-2xl bg-[#14532D] hover:bg-[#166534] text-white text-[13.5px] font-semibold inline-flex items-center justify-center gap-2 shadow-sm cursor-pointer"
          >
            <Share2 className="w-4 h-4" />
            {t(lang, 'shareApp')}
          </button>

          {!isViewer && googleUser && onGoogleSignOut && (
            <button
              type="button"
              disabled={authBusy}
              onClick={() => void handleSignOutClick()}
              className="w-full h-10 rounded-2xl bg-[#FEF2F2] hover:bg-[#FEE2E2] border border-[#FECACA] text-[#991B1B] text-[13px] font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
            >
              <LogOut className="w-4 h-4" />
              {t(lang, 'signOut')}
            </button>
          )}

          <div className="pt-1 border-t border-[#F2EFE9] flex flex-col items-center gap-1.5 text-center">
            <span className="text-[11.5px] text-[#66635E] leading-snug">
              By <strong className="text-[#1C1917] font-semibold">Pankaj Kukreti</strong>
              {appVersion ? <span className="ml-1.5 text-[#8A857C]">· {appVersion}</span> : null}
            </span>
            <button
              type="button"
              onClick={() => void handleCheckUpdate()}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#F7F6F2] hover:bg-[#ECEAE3] border border-[#E6E3DC] text-[11px] font-medium text-[#57544F] hover:text-[#14532D] transition-colors cursor-pointer"
            >
              <RefreshCw className={`w-3 h-3 ${updateStatus === 'checking' ? 'animate-spin' : ''}`} />
              {updateStatus === 'checking'
                ? 'Checking…'
                : updateStatus === 'latest'
                  ? 'Up to date'
                  : updateStatus === 'updated'
                    ? 'Updating…'
                    : updateStatus === 'offline'
                      ? 'Offline'
                      : t(lang, 'checkForUpdate')}
            </button>
          </div>
        </div>
      </aside>
    </div>
  );
}
