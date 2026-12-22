import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CalendarHeart,
  Check,
  CheckCircle2,
  Cloud,
  Copy,
  Crosshair,
  Download,
  FilePlus2,
  FileSpreadsheet,
  GitFork,
  HelpCircle,
  Inbox,
  Menu,
  MonitorDown,
  Pencil,
  Pin,
  Plus,
  Printer,
  Redo2,
  RotateCcw,
  Search,
  Settings,
  Share2,
  Undo2,
  Upload,
  UserPlus,
  X,
} from 'lucide-react';
import { User } from 'firebase/auth';
import {
  FamilyTreeData,
  Gender,
  RoleMode,
  Suggestion,
  TitlePrefix,
  UnionStatus,
} from './types/family';
import { SAMPLE_FAMILY_DATA } from './data/sampleFamily';
import {
  composeTreeTitle,
  computeBranchThemes,
  computeGenerations,
  computeSelectionContext,
  computeTreeLayout,
  formatFullName,
  getParentIds,
  getSearchRelationHint,
  getUnionsForPerson,
  isUnknownName,
  normalizeSearchName,
  setCompactCards,
  BIG_FAMILY_SIZE,
} from './utils/lineage';
import { getShortRelationLabel } from './utils/relationships';
import {
  SavedFormDraft,
  clearFormDraft,
  clearPrivateStorageKeys,
  cloneTree,
  dismissEncouragement,
  exportTreeJson,
  generateId,
  getEarnedEncouragement,
  incrementEncouragementAction,
  isValidTreeData,
  loadFormDraft,
  loadLastSelectedId,
  loadRoleMode,
  loadSuggestions,
  loadTreeData,
  sanitizeText,
  saveFormDraft,
  saveLastSelectedId,
  saveRoleMode,
  saveSuggestions,
  saveTreeData,
  trackEncouragementVisit,
  loadNamesOnly,
  saveNamesOnly,
  loadPreparedFor,
  savePreparedFor,
  loadPinnedPersonId,
  savePinnedPersonId,
  computeTreeSignature,
  loadShareMeta,
  saveShareMeta,
} from './utils/storage';
import { getOwnerNewInboxCounts, isGenericTreeTitle, listMyShares } from './utils/shareStore';
import {
  GoogleAuthExpiredError,
  fetchSpreadsheetMetadata,
  findAppSpreadsheet,
  loadSavedSheetLink,
  loadTreeFromSheetTab,
  peekTabLastUpdated,
  saveSheetLink,
} from './utils/googleSheets';
import { AppLang, loadAppLang, saveAppLang, t } from './utils/i18n';
import { CanvasTool, TreeCanvas } from './components/TreeCanvas';
import { MemberDrawer } from './components/MemberDrawer';
import {
  AddChildrenModal,
  AddParentsModal,
  AddSpouseModal,
  ChildDraft,
  FeedbackModal,
  MemberFormModal,
  MemberFormPayload,
  PrintPreviewModal,
  SuggestionsModal,
} from './components/Modals';
import { GuidePage } from './components/GuidePage';
import { PWAUpdateBanner } from './components/PWAUpdateBanner';
import { ShareLinkModal } from './components/ShareLinkModal';
import { AvatarCircle } from './components/AvatarCircle';
import { SpreadsheetImportModal } from './components/SpreadsheetImportModal';
import { ApnaParivarLogo } from './components/ApnaParivarLogo';
import { GoogleSheetsModal } from './components/GoogleSheetsModal';
import { QuickAddFromSearchModal, QuickConnectionMode } from './components/QuickAddFromSearchModal';
import { FamilyToolsModal } from './components/FamilyToolsModal';
import {
  clearGoogleAccessToken,
  initGoogleAuth,
  signInWithGoogle,
  signOutGoogle,
} from './utils/googleAuth';
import { downloadFamilyTreePng } from './utils/pngExport';
import { downloadFamilyTreePdf } from './utils/pdfExport';
import { QuickStartModal } from './components/QuickStartModal';
import { MobileTreeView } from './components/MobileTreeView';
import { StarterTreeWizardModal } from './components/StarterTreeWizardModal';
import { MobileMenuDrawer } from './components/MobileMenuDrawer';

/** Bump with every release so everyone can see which version is live (shown at the bottom of the ☰ Menu) */
const APP_VERSION = 'v10.2 · 22 Dec 2026';
const DEFAULT_DOC_TITLE = 'ApnaParivar: Family Tree Maker — Free & Printable';

type ActiveModal =
  | { type: 'none' }
  | { type: 'createMember'; draft?: Record<string, unknown> }
  | { type: 'editMember'; personId: string; draft?: Record<string, unknown> }
  | { type: 'addParents'; personId: string; draft?: Record<string, unknown> }
  | { type: 'addSpouse'; personId: string; draft?: Record<string, unknown> }
  | { type: 'addChildren'; personId: string; draft?: Record<string, unknown> }
  | { type: 'printPreview'; scope: 'full' | 'direct' }
  | { type: 'googleSheets' }
  | { type: 'quickAddSearch'; initialName: string }
  | { type: 'familyTools'; tab: 'relationship' | 'dates' }
  | { type: 'suggestions' }
  | { type: 'spreadsheetImport' }
  | { type: 'starterWizard' }
  | { type: 'feedback' }
  | { type: 'shareLink' };

export default function App() {
  const [data, setData] = useState<FamilyTreeData>(() => loadTreeData());
  const [past, setPast] = useState<FamilyTreeData[]>([]);
  const [future, setFuture] = useState<FamilyTreeData[]>([]);
  const [roleMode, setRoleMode] = useState<RoleMode>(() => loadRoleMode());
  const [suggestions, setSuggestions] = useState<Suggestion[]>(() => loadSuggestions());

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [directLineOnly, setDirectLineOnly] = useState(false);
  // The whole tree is always open (compact wrapped rows keep big families small)
  const [collapsedUnionIds, setCollapsedUnionIds] = useState<Set<string>>(() => new Set());
  // "Names only" compact chips: on by default for big families; the person's own choice is remembered
  const [namesOnlyChoice, setNamesOnlyChoice] = useState<boolean | null>(() => loadNamesOnly());
  const [preparedFor, setPreparedFor] = useState<string>(() => loadPreparedFor());
  const [showBackupReminder, setShowBackupReminder] = useState(false);
  const [tool, setTool] = useState<CanvasTool>('select');
  const [showGuide, setShowGuide] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [confirmResetInMenu, setConfirmResetInMenu] = useState(false);

  // Smooth skeleton transition overlay when switching View only <-> Edit Mode
  const [modeTransition, setModeTransition] = useState<'toEdit' | 'toView' | null>(null);

  // Unfinished draft resume banner ("Continue where you left off?")
  const [pendingResumeDraft, setPendingResumeDraft] = useState<SavedFormDraft | null>(() => loadFormDraft());
  const [pendingResumePersonId, setPendingResumePersonId] = useState<string | null>(() => {
    if (loadFormDraft()) return null;
    const lastId = loadLastSelectedId();
    return lastId && loadTreeData().people[lastId] ? lastId : null;
  });

  // Removed-person quick Undo notice
  const [removedToast, setRemovedToast] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [activeModal, setActiveModal] = useState<ActiveModal>({ type: 'none' });
  const [saveNotice, setSaveNotice] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [desktopProfileOpen, setDesktopProfileOpen] = useState(false);
  const [focusRequest, setFocusRequest] = useState<{ personId: string | null; nonce: number; withDrawer?: boolean } | null>(null);
  const [isViewOffCenter, setIsViewOffCenter] = useState(false);
  const [recenterNonce, setRecenterNonce] = useState(0);
  const [encouragementState, setEncouragementState] = useState(() => trackEncouragementVisit());
  const [googleUser, setGoogleUser] = useState<User | null>(null);
  const [googleToken, setGoogleToken] = useState<string | null>(null);
  const [confirmBackupInMenu, setConfirmBackupInMenu] = useState(false);
  const [confirmBlankInMenu, setConfirmBlankInMenu] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [highlightSignIn, setHighlightSignIn] = useState(false);
  const [showExitConfirm, setShowExitConfirm] = useState(false);
  const [installAppFn, setInstallAppFn] = useState<(() => void) | null>(null);
  const [showQuickStart, setShowQuickStart] = useState(() => {
    try {
      return !localStorage.getItem('family_tree_v1_quickstart_seen');
    } catch {
      return false;
    }
  });
  const [pulseSettingsBtn, setPulseSettingsBtn] = useState(false);
  const [showTapHint, setShowTapHint] = useState(() => {
    try {
      return !localStorage.getItem('family_tree_v1_tap_hint_seen');
    } catch {
      return true;
    }
  });
  const [isMobileViewport, setIsMobileViewport] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 768 : false
  );
  const [lang, setLang] = useState<AppLang>(() => loadAppLang());
  const [pinnedMeId, setPinnedMeId] = useState<string | null>(() => loadPinnedPersonId('main'));
  const [pendingPinPersonId, setPendingPinPersonId] = useState<string | null>(null);
  const [scrollToPersonRequest, setScrollToPersonRequest] = useState<{
    personId: string;
    nonce: number;
  } | null>(null);
  const [showLineRequest, setShowLineRequest] = useState<{
    personId: string;
    mode: 'me' | 'line';
    nonce: number;
  } | null>(null);
  const [mobileSheetMode, setMobileSheetMode] = useState<'peek' | 'full' | null>(null);
  const [mobileBarHidden, setMobileBarHidden] = useState(false);
  const [shareInboxCount, setShareInboxCount] = useState(0);
  const [shareMeta, setShareMeta] = useState(() => loadShareMeta());
  const [dismissedTreeChanged, setDismissedTreeChanged] = useState(false);
  const [initialEditShareId, setInitialEditShareId] = useState<string | null>(null);

  // Google Sheets sync status (in-memory unsaved indicator, continue prompt, background update check)
  const [lastGoogleSavedSig, setLastGoogleSavedSig] = useState<string | null>(null);
  const [lastGoogleSavedAt, setLastGoogleSavedAt] = useState<string | null>(null);
  const [remoteSheetUpdate, setRemoteSheetUpdate] = useState<{
    spreadsheetId: string;
    tabName: string;
    updatedAt: string;
  } | null>(null);
  const [loadingRemoteSheet, setLoadingRemoteSheet] = useState(false);
  const [dismissedContinueSheet, setDismissedContinueSheet] = useState(false);
  const [treeResetKey, setTreeResetKey] = useState(0);
  const [checkingDriveOnSignIn, setCheckingDriveOnSignIn] = useState(false);
  const [foundDriveSheets, setFoundDriveSheets] = useState<{
    spreadsheetId: string;
    tabs: Array<{ sheetId: number; title: string; rowCount: number }>;
  } | null>(null);

  const searchInputRef = useRef<HTMLInputElement>(null);
  const settingsRef = useRef<HTMLDivElement>(null);
  const settingsButtonRef = useRef<HTMLButtonElement>(null);
  const uploadInputRef = useRef<HTMLInputElement>(null);
  const noticeTimerRef = useRef<number | null>(null);
  const removedTimerRef = useRef<number | null>(null);
  const modeTimerRef = useRef<number | null>(null);
  const signInHintTimerRef = useRef<number | null>(null);
  const relayoutTimerRef = useRef<number | null>(null);
  const skipNextAutoSaveRef = useRef(false);
  const allowingExitRef = useRef(false);
  const [isRelayouting, setIsRelayouting] = useState(false);
  const [showSignOutConfirm, setShowSignOutConfirm] = useState(false);
  const [showStartOwnPrompt, setShowStartOwnPrompt] = useState(false);
  const [mobileSearchFocused, setMobileSearchFocused] = useState(false);
  const backGuardRef = useRef({
    showExitConfirm: false,
    pendingPinPersonId: null as string | null,
    hasModal: false,
    mobileMenuOpen: false,
    settingsOpen: false,
    showGuide: false,
    mobileSheetMode: null as 'peek' | 'full' | null,
    desktopProfileOpen: false,
    selectedId: null as string | null,
  });

  const isEditMode = roleMode === 'master';
  const peopleCount = Object.keys(data.people).length;
  const isShowingSampleTree = useMemo(
    () =>
      Boolean(
        data.people['p_harish'] &&
          data.people['p_kamla'] &&
          data.treeTitle === SAMPLE_FAMILY_DATA.treeTitle
      ),
    [data]
  );
  const showDemoBanner = !googleUser && isShowingSampleTree;
  const savedSheetLink = useMemo(() => loadSavedSheetLink(), [googleUser, lastGoogleSavedAt]);
  const currentTreeSig = useMemo(() => computeTreeSignature(data), [data]);
  const hasUnsavedSheetChanges = Boolean(
    googleUser &&
      savedSheetLink.spreadsheetId &&
      lastGoogleSavedSig &&
      currentTreeSig !== lastGoogleSavedSig
  );
  const showContinueSheetPrompt = Boolean(
    googleUser &&
      googleToken &&
      savedSheetLink.spreadsheetId &&
      savedSheetLink.tabName &&
      isShowingSampleTree &&
      !dismissedContinueSheet
  );

  const showNotice = useCallback((msg: string) => {
    setSaveNotice(msg);
    if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = window.setTimeout(() => setSaveNotice(null), 2800);
  }, []);

  const triggerHighlightSignIn = useCallback(() => {
    setHighlightSignIn(true);
    if (signInHintTimerRef.current) window.clearTimeout(signInHintTimerRef.current);
    signInHintTimerRef.current = window.setTimeout(() => setHighlightSignIn(false), 2800);
  }, []);

  // Auto-save every change safely on this device (skip right after Sign out cleanup)
  const isFirstMount = useRef(true);
  useEffect(() => {
    if (isFirstMount.current) {
      isFirstMount.current = false;
      return;
    }
    if (skipNextAutoSaveRef.current) {
      skipNextAutoSaveRef.current = false;
      return;
    }
    const res = saveTreeData(data);
    if (res.ok) {
      setSaveError(null);
      showNotice('Saved');
    } else {
      setSaveError(res.error || 'Could not save your changes right now.');
    }
  }, [data, showNotice]);

  // Warn before closing/reloading ONLY when there are unsaved Google Sheets changes
  useEffect(() => {
    if (!hasUnsavedSheetChanges) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [hasUnsavedSheetChanges]);

  useEffect(() => {
    saveRoleMode(roleMode);
  }, [roleMode]);

  useEffect(() => {
    saveSuggestions(suggestions);
  }, [suggestions]);

  useEffect(() => {
    saveLastSelectedId(selectedId);
    if (selectedId && showTapHint) {
      setShowTapHint(false);
      try {
        localStorage.setItem('family_tree_v1_tap_hint_seen', '1');
      } catch {
        // ignore
      }
    }
  }, [selectedId, showTapHint]);

  useEffect(() => {
    const unsubscribe = initGoogleAuth((session) => {
      setGoogleUser(session?.user || null);
      setGoogleToken(session?.accessToken || null);
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    const onResize = () => setIsMobileViewport(window.innerWidth < 768);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Silently check for unread comments & copy requests on the owner's shared links
  useEffect(() => {
    if (!googleUser) {
      setShareInboxCount(0);
      return;
    }
    let cancelled = false;
    void (async () => {
      try {
        const shares = await listMyShares();
        if (cancelled) return;
        const { totalNew } = await getOwnerNewInboxCounts(
          shares,
          loadShareMeta().lastSeenInboxAt ?? 0
        );
        if (!cancelled) setShareInboxCount(totalNew);
      } catch {
        // Offline or Firestore rules not updated yet — stay quiet
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [googleUser]);

  // Background check when user returns to ApnaParivar: peek Google Sheet timestamp once
  useEffect(() => {
    if (!googleToken) return;
    const checkSheet = async () => {
      const link = loadSavedSheetLink();
      if (!link.spreadsheetId || !link.tabName) return;
      try {
        const remoteUpdatedAt = await peekTabLastUpdated(
          googleToken,
          link.spreadsheetId,
          link.tabName
        );
        if (!remoteUpdatedAt) return;
        const remoteMs = Date.parse(remoteUpdatedAt);
        const localBase = lastGoogleSavedAt || dataRef.current.updatedAt || '';
        const localMs = Date.parse(localBase);
        if (!Number.isNaN(remoteMs) && (Number.isNaN(localMs) || remoteMs > localMs + 1500)) {
          setRemoteSheetUpdate({
            spreadsheetId: link.spreadsheetId,
            tabName: link.tabName,
            updatedAt: remoteUpdatedAt,
          });
        }
      } catch (err) {
        if (err instanceof GoogleAuthExpiredError) {
          clearGoogleAccessToken();
          setGoogleToken(null);
        }
      }
    };
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        void checkSheet();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [googleToken, lastGoogleSavedAt]);

  useEffect(() => {
    if (!settingsOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (settingsRef.current && !settingsRef.current.contains(e.target as Node)) {
        setSettingsOpen(false);
        setConfirmResetInMenu(false);
      }
    };
    window.addEventListener('pointerdown', onPointerDown);
    return () => window.removeEventListener('pointerdown', onPointerDown);
  }, [settingsOpen]);

  const dataRef = useRef(data);
  dataRef.current = data;

  const switchModeSmoothly = useCallback(
    (nextMode: RoleMode, afterSwitch?: () => void, customNotice?: string) => {
      if (modeTimerRef.current) window.clearTimeout(modeTimerRef.current);
      setModeTransition(nextMode === 'master' ? 'toEdit' : 'toView');
      modeTimerRef.current = window.setTimeout(() => {
        setRoleMode(nextMode);
        setModeTransition(null);
        // Always recenter neatly when switching between Edit Mode and View only
        if (!afterSwitch) {
          setRecenterNonce((n) => n + 1);
        }
        showNotice(
          customNotice || (nextMode === 'master' ? 'You are editing' : 'Switched to View only')
        );
        afterSwitch?.();
      }, 550);
    },
    [showNotice]
  );

  const handleToggleNamesOnly = useCallback((compact: boolean) => {
    setIsRelayouting(true);
    if (relayoutTimerRef.current) window.clearTimeout(relayoutTimerRef.current);
    saveNamesOnly(compact);
    setNamesOnlyChoice(compact);
    relayoutTimerRef.current = window.setTimeout(() => setIsRelayouting(false), 380);
  }, []);

  const performSignOutCleanup = useCallback(async () => {
    try {
      await signOutGoogle();
    } catch {
      // still clear local state cleanly
    }
    if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
    if (removedTimerRef.current) window.clearTimeout(removedTimerRef.current);
    clearPrivateStorageKeys();
    skipNextAutoSaveRef.current = true;
    setGoogleUser(null);
    setGoogleToken(null);
    setLastGoogleSavedSig(null);
    setLastGoogleSavedAt(null);
    setRemoteSheetUpdate(null);
    setDismissedContinueSheet(false);
    setShareInboxCount(0);
    setShareMeta({});
    setPendingResumeDraft(null);
    setPendingResumePersonId(null);
    setPinnedMeId(null);
    setSuggestions([]);
    setPreparedFor('');
    setPast([]);
    setFuture([]);
    setSelectedId(null);
    setDirectLineOnly(false);
    setCollapsedUnionIds(new Set());
    setSaveError(null);
    setRemovedToast(null);
    setRoleMode('guest');
    setShowSignOutConfirm(false);
    setFoundDriveSheets(null);
    setCheckingDriveOnSignIn(false);
    setFocusRequest(null);
    setData(cloneTree(SAMPLE_FAMILY_DATA));
    setTreeResetKey((k) => k + 1);
    setRecenterNonce((n) => n + 1);
    showNotice('Signed out · Showing example family');
  }, [showNotice]);

  const ensureEditModeThen = useCallback(
    (action: () => void) => {
      if (roleMode === 'master') {
        action();
      } else if (!googleUser && isShowingSampleTree) {
        setShowStartOwnPrompt(true);
      } else {
        switchModeSmoothly('master', action, 'You are editing');
      }
    },
    [roleMode, googleUser, isShowingSampleTree, switchModeSmoothly]
  );

  const commitChange = useCallback((updater: (draft: FamilyTreeData) => void) => {
    const prev = dataRef.current;
    const next = cloneTree(prev);
    updater(next);
    setPast((h) => [...h.slice(-24), prev]);
    setFuture([]);
    setData(next);
    setEncouragementState(incrementEncouragementAction());
  }, []);

  const handleUndo = useCallback(() => {
    if (past.length === 0) return;
    const previous = past[past.length - 1];
    setPast((h) => h.slice(0, -1));
    setFuture((f) => [data, ...f.slice(0, 24)]);
    setData(previous);
    setRemovedToast(null);
    showNotice('Undid last change');
  }, [past, data, showNotice]);

  const handleRedo = useCallback(() => {
    if (future.length === 0) return;
    const next = future[0];
    setFuture((f) => f.slice(1));
    setPast((h) => [...h.slice(-24), data]);
    setData(next);
    showNotice('Redid change');
  }, [future, data, showNotice]);

  const generations = useMemo(() => computeGenerations(data), [data]);
  const isBigFamily =
    Object.keys(data.people).length >= BIG_FAMILY_SIZE ||
    Math.max(0, ...Object.values(generations)) > 4;
  const namesOnly = namesOnlyChoice ?? isBigFamily;
  const branchThemes = useMemo(
    () => computeBranchThemes(data, generations),
    [data, generations]
  );
  const selection = useMemo(
    () => computeSelectionContext(data, selectedId, generations),
    [data, selectedId, generations]
  );
  // Set card dimensions SYNCHRONOUSLY before computeTreeLayout so render and layout NEVER disagree!
  const layout = useMemo(() => {
    setCompactCards(namesOnly, isBigFamily);
    return computeTreeLayout(
      data,
      generations,
      collapsedUnionIds,
      directLineOnly,
      selection,
      branchThemes
    );
  }, [data, generations, collapsedUnionIds, directLineOnly, selection, branchThemes, namesOnly, isBigFamily]);

  useEffect(() => {
    if (selectedId && !data.people[selectedId]) {
      setSelectedId(null);
      setDirectLineOnly(false);
    }
  }, [selectedId, data.people]);

  // Smart Search: strips Mr./Mrs./Miss/Late/Dr. and puts names STARTING with query first!
  const searchResults = useMemo(() => {
    const qRaw = searchQuery.trim().toLowerCase();
    if (!qRaw) return [];
    const q = normalizeSearchName(qRaw) || qRaw;
    const scored = Object.values(data.people)
      .map((p) => {
        const cleanName = normalizeSearchName(p.name);
        const firstWord = cleanName.split(' ')[0] || '';
        const nick = (p.nickname || '').toLowerCase();
        const city = (p.hometown || '').toLowerCase();
        const full = formatFullName(p).toLowerCase();
        let score = 0;
        if (firstWord.startsWith(q)) score = 100;
        else if (cleanName.startsWith(q)) score = 85;
        else if (cleanName.split(' ').some((w) => w.startsWith(q))) score = 70;
        else if (nick.startsWith(q)) score = 60;
        else if (qRaw === 'late' && p.isLate) score = 55;
        else if (cleanName.includes(q) || nick.includes(q) || city.includes(q) || full.includes(qRaw)) score = 35;
        return { p, score };
      })
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score || a.p.name.localeCompare(b.p.name));
    return scored.slice(0, 10).map((x) => x.p);
  }, [data.people, searchQuery]);

  const validPinnedMeId = pinnedMeId && data.people[pinnedMeId] ? pinnedMeId : null;
  const treeChangedSinceShare = Boolean(
    googleUser &&
      shareMeta.lastSharedId &&
      shareMeta.lastSharedSignature &&
      !dismissedTreeChanged &&
      computeTreeSignature(data) !== shareMeta.lastSharedSignature
  );

  // Clicking a person zooms & highlights; openDrawer=false keeps profile closed on search / "Me" jumps!
  const focusPerson = useCallback((personId: string | null, openDrawer = true) => {
    setSelectedId(personId);
    setDesktopProfileOpen(Boolean(personId) && openDrawer);
    setFocusRequest({ personId, nonce: Date.now(), withDrawer: Boolean(personId) && openDrawer });
    if (!personId) {
      setDirectLineOnly(false);
      setMobileSheetMode(null);
    }
  }, []);

  const deriveFamilyTitleFromSheet = useCallback((nextTree: FamilyTreeData, tabName: string): string => {
    if (!isGenericTreeTitle(nextTree.treeTitle)) return nextTree.treeTitle;
    const cleanTab = tabName.trim();
    if (cleanTab && !isGenericTreeTitle(cleanTab)) {
      return composeTreeTitle(cleanTab);
    }
    const eldest = Object.values(nextTree.people).sort((a, b) => a.birthOrder - b.birthOrder)[0];
    if (eldest?.name) {
      const parts = eldest.name.trim().split(/\s+/);
      const surname = parts[parts.length - 1];
      if (surname && surname.length >= 2) return composeTreeTitle(surname);
    }
    return nextTree.treeTitle || 'Family Tree';
  }, []);

  const handleLoadRemoteSheetLatest = async (spreadsheetId: string, tabName: string) => {
    if (!googleToken) {
      setActiveModal({ type: 'googleSheets' });
      return;
    }
    setLoadingRemoteSheet(true);
    try {
      const { tree: loadedTree, updatedAt, notes } = await loadTreeFromSheetTab(
        googleToken,
        spreadsheetId,
        tabName
      );
      loadedTree.treeTitle = deriveFamilyTitleFromSheet(loadedTree, tabName);
      setPast((h) => [...h.slice(-24), dataRef.current]);
      setFuture([]);
      setData(loadedTree);
      setCollapsedUnionIds(new Set());
      setTreeResetKey((k) => k + 1);
      setRecenterNonce((n) => n + 1);
      focusPerson(null);
      saveSheetLink(spreadsheetId, tabName);
      setFoundDriveSheets(null);
      setLastGoogleSavedSig(computeTreeSignature(loadedTree));
      setLastGoogleSavedAt(updatedAt || loadedTree.updatedAt || new Date().toISOString());
      setRemoteSheetUpdate(null);
      setDismissedContinueSheet(true);
      showNotice(
        notes.length > 0
          ? `Loaded “${tabName}” (${notes.length} note${notes.length === 1 ? '' : 's'} checked)`
          : `Loaded “${tabName}” from Google Sheets`
      );
    } catch (err) {
      if (err instanceof GoogleAuthExpiredError) {
        clearGoogleAccessToken();
        setGoogleToken(null);
      }
      setActiveModal({ type: 'googleSheets' });
    } finally {
      setLoadingRemoteSheet(false);
    }
  };

  const applyPinMe = useCallback(
    (personId: string | null) => {
      setPinnedMeId(personId);
      savePinnedPersonId(personId, 'main');
      setPendingPinPersonId(null);
      showNotice(personId ? 'Pinned as You — tap Me anytime' : 'Pin removed');
    },
    [showNotice]
  );

  const handleTogglePinMe = useCallback(
    (personId: string) => {
      if (pinnedMeId === personId) {
        applyPinMe(null);
        return;
      }
      // If someone else is already pinned as Me, ask gently before switching!
      if (pinnedMeId && dataRef.current.people[pinnedMeId]) {
        setPendingPinPersonId(personId);
        return;
      }
      applyPinMe(personId);
    },
    [pinnedMeId, applyPinMe]
  );

  const handleGoToMe = useCallback(() => {
    if (!validPinnedMeId) return;
    setSelectedId(validPinnedMeId);
    if (isMobileViewport) {
      setMobileSheetMode('peek');
      setScrollToPersonRequest({ personId: validPinnedMeId, nonce: Date.now() });
    } else {
      setDesktopProfileOpen(false);
      setFocusRequest({ personId: validPinnedMeId, nonce: Date.now(), withDrawer: false });
    }
  }, [validPinnedMeId, isMobileViewport]);

  const handleSelectSearch = (personId: string) => {
    setSearchOpen(false);
    setSearchQuery('');
    setShowGuide(false);
    // Open only the folded branches on this person's line so they become visible
    setCollapsedUnionIds((prev) => {
      if (prev.size === 0) return prev;
      const next = new Set(prev);
      let cur: FamilyTreeData['people'][string] | undefined = data.people[personId];
      // Married into the family: follow their spouse's line instead
      if (cur && !cur.parentUnionId) {
        const spouseUnion = Object.values(data.unions).find((u) => u.partnerIds.includes(personId));
        const spouseId = spouseUnion?.partnerIds.find((pid) => pid !== personId);
        if (spouseId && data.people[spouseId]) cur = data.people[spouseId];
      }
      let guard = 0;
      while (cur && cur.parentUnionId && guard++ < 60) {
        next.delete(cur.parentUnionId);
        const parentId: string | undefined = data.unions[cur.parentUnionId]?.partnerIds.find((pid) => data.people[pid]?.parentUnionId)
          || data.unions[cur.parentUnionId]?.partnerIds[0];
        cur = parentId ? data.people[parentId] : undefined;
      }
      return next;
    });
    if (isMobileViewport) {
      // Mobile search ONLY scrolls to & highlights the name — never opens the profile sheet!
      setSelectedId(personId);
      setMobileSheetMode(null);
      setScrollToPersonRequest({ personId, nonce: Date.now() });
    } else {
      // Desktop search ALSO only highlights & zooms cleanly centered — profile opens ONLY when clicked!
      focusPerson(personId, false);
    }
  };

  // Global keyboard shortcuts (disabled while typing in fields)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      if (e.key === 'Escape') {
        if (showExitConfirm) {
          setShowExitConfirm(false);
        } else if (activeModal.type !== 'none') {
          // ModalFrame handles its own Esc (including Discard guard!)
          return;
        } else if (mobileMenuOpen) {
          setMobileMenuOpen(false);
        } else if (settingsOpen) {
          setSettingsOpen(false);
          setConfirmResetInMenu(false);
        } else if (searchOpen) {
          setSearchOpen(false);
        } else if (showGuide) {
          setShowGuide(false);
        } else if (desktopProfileOpen && !isMobileViewport) {
          setDesktopProfileOpen(false);
        } else if (selectedId) {
          focusPerson(null);
        }
        return;
      }

      if (isTyping) return;

      const key = e.key.toLowerCase();
      if (e.key === '/') {
        e.preventDefault();
        setShowGuide(false);
        setSearchOpen(true);
        requestAnimationFrame(() => searchInputRef.current?.focus());
        return;
      }

      if (!e.ctrlKey && !e.metaKey && !e.altKey) {
        if (key === 'v') {
          setTool('select');
          return;
        }
      }

      if (isEditMode && (e.ctrlKey || e.metaKey) && key === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
      } else if (isEditMode && (e.ctrlKey || e.metaKey) && key === 'y') {
        e.preventDefault();
        handleRedo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showExitConfirm, activeModal.type, mobileMenuOpen, settingsOpen, searchOpen, showGuide, desktopProfileOpen, isMobileViewport, selectedId, isEditMode, handleUndo, handleRedo, focusPerson]);

  // Keep latest UI overlay state accessible inside our single popstate guard listener
  useEffect(() => {
    backGuardRef.current = {
      showExitConfirm,
      pendingPinPersonId,
      hasModal: activeModal.type !== 'none',
      mobileMenuOpen,
      settingsOpen,
      showGuide,
      mobileSheetMode,
      desktopProfileOpen,
      selectedId,
    };
  }, [showExitConfirm, pendingPinPersonId, activeModal.type, mobileMenuOpen, settingsOpen, showGuide, mobileSheetMode, desktopProfileOpen, selectedId]);

  // Smart phone Back button guard: close overlays step-by-step, then ask before exiting
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const state = window.history.state as { apnaParivarGuard?: boolean } | null;
    if (!state?.apnaParivarGuard) {
      window.history.pushState({ apnaParivarGuard: true }, '');
    }

    const onPopState = () => {
      if (allowingExitRef.current) return;
      const snap = backGuardRef.current;

      if (snap.showExitConfirm) {
        setShowExitConfirm(false);
      } else if (snap.pendingPinPersonId) {
        setPendingPinPersonId(null);
      } else if (snap.hasModal) {
        setActiveModal({ type: 'none' });
      } else if (snap.mobileMenuOpen) {
        setMobileMenuOpen(false);
      } else if (snap.settingsOpen) {
        setSettingsOpen(false);
        setConfirmResetInMenu(false);
      } else if (snap.showGuide) {
        setShowGuide(false);
      } else if (snap.mobileSheetMode === 'full') {
        setMobileSheetMode('peek');
      } else if (snap.mobileSheetMode === 'peek') {
        setMobileSheetMode(null);
      } else if (snap.selectedId) {
        focusPerson(null);
      } else {
        setShowExitConfirm(true);
      }

      window.history.pushState({ apnaParivarGuard: true }, '');
    };

    window.addEventListener('popstate', onPopState);
    return () => {
      window.removeEventListener('popstate', onPopState);
      if (signInHintTimerRef.current) window.clearTimeout(signInHintTimerRef.current);
    };
  }, [focusPerson]);

  const openPrintPreview = useCallback(
    (scope: 'full' | 'direct') => {
      setActiveModal({ type: 'printPreview', scope });
    },
    []
  );

  // Save unfinished form drafts safely on this device
  const handleSaveDraft = useCallback(
    (
      modalType: SavedFormDraft['modalType'],
      personId: string | undefined,
      values: Record<string, unknown>
    ) => {
      saveFormDraft({
        modalType,
        personId,
        values,
        savedAt: new Date().toISOString(),
      });
    },
    []
  );

  const handleResumeDraft = () => {
    if (pendingResumeDraft) {
      const d = pendingResumeDraft;
      setPendingResumeDraft(null);
      ensureEditModeThen(() => {
        if (d.modalType === 'createMember') {
          setActiveModal({ type: 'createMember', draft: d.values });
        } else if (d.personId && dataRef.current.people[d.personId]) {
          focusPerson(d.personId);
          setActiveModal({ type: d.modalType, personId: d.personId, draft: d.values } as ActiveModal);
        } else {
          clearFormDraft();
        }
      });
      return;
    }
    if (pendingResumePersonId && data.people[pendingResumePersonId]) {
      const id = pendingResumePersonId;
      setPendingResumePersonId(null);
      focusPerson(id);
    }
  };

  // Mutations
  const handleRenameTreeTitle = (nextTitle: string) => {
    const clean = composeTreeTitle(sanitizeText(nextTitle, 60));
    if (clean === dataRef.current.treeTitle) return;
    commitChange((draft) => {
      draft.treeTitle = clean;
    });
  };

  const handleQuickUpdatePhoto = (personId: string, dataUrl: string) => {
    ensureEditModeThen(() => {
      commitChange((draft) => {
        const p = draft.people[personId];
        if (!p) return;
        p.photoUrl = dataUrl;
      });
      showNotice('Photo updated');
    });
  };

  const handleQuickUpdateCover = (personId: string, dataUrl: string) => {
    ensureEditModeThen(() => {
      commitChange((draft) => {
        const p = draft.people[personId];
        if (!p) return;
        p.coverUrl = dataUrl;
      });
      showNotice('Cover photo updated');
    });
  };

  const handleQuickRename = (personId: string, nextName: string) => {
    ensureEditModeThen(() => {
      commitChange((draft) => {
        const p = draft.people[personId];
        if (!p) return;
        p.name = nextName;
      });
      showNotice('Name updated');
    });
  };

  const handleCreateMember = (payload: MemberFormPayload) => {
    const newId = generateId('p');
    commitChange((draft) => {
      draft.people[newId] = {
        id: newId,
        ...payload,
        nameHi: '',
        album: [],
        parentUnionId: null,
        birthOrder: Object.keys(draft.people).length,
      };
    });
    setActiveModal({ type: 'none' });
    window.setTimeout(() => focusPerson(newId), 80);
  };

  const handleEditMember = (personId: string, payload: MemberFormPayload) => {
    commitChange((draft) => {
      const existing = draft.people[personId];
      if (!existing) return;
      draft.people[personId] = {
        ...existing,
        ...payload,
      };
    });
    setActiveModal({ type: 'none' });
  };

  const handleAddParents = (
    childId: string,
    payload: { fatherName: string; fatherLate: boolean; motherName: string; motherLate: boolean }
  ) => {
    commitChange((draft) => {
      const child = draft.people[childId];
      if (!child || child.parentUnionId) return;
      const partnerIds: string[] = [];
      if (payload.fatherName) {
        const fid = generateId('p');
        draft.people[fid] = {
          id: fid,
          title: 'Mr.',
          name: payload.fatherName,
          nameHi: '',
          nickname: '',
          gender: 'male',
          isLate: payload.fatherLate,
          maritalStatus: payload.motherName ? 'married' : 'widowed',
          album: [],
          parentUnionId: null,
          birthOrder: 0,
        };
        partnerIds.push(fid);
      }
      if (payload.motherName) {
        const mid = generateId('p');
        draft.people[mid] = {
          id: mid,
          title: 'Mrs.',
          name: payload.motherName,
          nameHi: '',
          nickname: '',
          gender: 'female',
          isLate: payload.motherLate,
          maritalStatus: payload.fatherName ? 'married' : 'widowed',
          album: [],
          parentUnionId: null,
          birthOrder: 0,
        };
        partnerIds.push(mid);
      }
      const unionId = generateId('u');
      draft.unions[unionId] = {
        id: unionId,
        partnerIds,
        order: 1,
        status: payload.fatherLate || payload.motherLate ? 'widowed' : 'active',
        childrenIds: [childId],
      };
      child.parentUnionId = unionId;
    });
    setActiveModal({ type: 'none' });
    setFocusRequest({ personId: null, nonce: Date.now() });
    showNotice('Parents added');
  };

  const handleAddSpouse = (
    targetId: string,
    payload: {
      title: TitlePrefix;
      name: string;
      nickname: string;
      gender: Gender;
      isLate: boolean;
      deathYear: string;
      prevUnionStatus?: UnionStatus;
    }
  ) => {
    commitChange((draft) => {
      const target = draft.people[targetId];
      if (!target) return;
      const existingUnions = getUnionsForPerson(draft, targetId);
      if (existingUnions.length >= 2) return;

      const spouseId = generateId('p');
      const unionId = generateId('u');
      const nextOrder: 1 | 2 = existingUnions.length === 0 ? 1 : 2;

      if (existingUnions.length === 1 && payload.prevUnionStatus) {
        draft.unions[existingUnions[0].id].status = payload.prevUnionStatus;
      }

      draft.people[spouseId] = {
        id: spouseId,
        title: payload.title,
        name: payload.name,
        nameHi: '',
        nickname: payload.nickname,
        gender: payload.gender,
        isLate: payload.isLate,
        deathYear: payload.deathYear,
        maritalStatus: payload.prevUnionStatus === 'widowed' ? 'widowed' : 'married',
        album: [],
        parentUnionId: null,
        birthOrder: 0,
      };

      draft.unions[unionId] = {
        id: unionId,
        partnerIds: [targetId, spouseId],
        order: nextOrder,
        status: payload.isLate ? 'widowed' : 'active',
        childrenIds: [],
      };

      draft.people[targetId].maritalStatus = nextOrder === 2 ? 'married_twice' : 'married';
    });
    setActiveModal({ type: 'none' });
    showNotice('Spouse added');
  };

  const handleAddChildren = (parentPersonId: string, targetUnionId: string | null, children: ChildDraft[]) => {
    let resolvedUnionId = targetUnionId;
    commitChange((draft) => {
      let unionId = targetUnionId;
      if (!unionId || !draft.unions[unionId]) {
        unionId = generateId('u');
        draft.unions[unionId] = {
          id: unionId,
          partnerIds: [parentPersonId],
          order: 1,
          status: 'active',
          childrenIds: [],
        };
      }
      resolvedUnionId = unionId;
      const union = draft.unions[unionId];
      const baseIndex = union.childrenIds.length;

      children.forEach((child, idx) => {
        const cid = generateId('p');
        const fullName = [child.firstName, child.lastName].filter(Boolean).join(' ');
        draft.people[cid] = {
          id: cid,
          title: child.title,
          name: fullName,
          nameHi: '',
          nickname: child.nickname,
          gender: child.gender,
          isLate: false,
          maritalStatus: 'unmarried',
          album: [],
          parentUnionId: unionId,
          birthOrder: baseIndex + idx,
        };
        union.childrenIds.push(cid);
      });
    });
    if (resolvedUnionId) {
      const idToExpand = resolvedUnionId;
      setCollapsedUnionIds((prev) => {
        if (!prev.has(idToExpand)) return prev;
        const next = new Set(prev);
        next.delete(idToExpand);
        return next;
      });
    }
    setActiveModal({ type: 'none' });
    showNotice(`Added ${children.length} ${children.length === 1 ? 'child' : 'children'}`);
  };

  const handleDuplicateSibling = (personId: string) => {
    const source = dataRef.current.people[personId];
    if (!source) return;
    const newId = generateId('p');
    const nameParts = source.name.trim().split(/\s+/);
    const copiedName = nameParts.length >= 2 ? nameParts[nameParts.length - 1] : `Copy of ${source.name}`;

    commitChange((draft) => {
      const src = draft.people[personId];
      if (!src) return;
      draft.people[newId] = {
        id: newId,
        title: src.title,
        name: copiedName,
        nameHi: '',
        nickname: '',
        gender: src.gender,
        isLate: false,
        birthDate: '',
        deathYear: '',
        maritalStatus: 'unmarried',
        hometown: src.hometown || '',
        notes: '',
        photoUrl: undefined,
        album: [],
        parentUnionId: src.parentUnionId,
        birthOrder: src.birthOrder + 1,
      };
      if (src.parentUnionId && draft.unions[src.parentUnionId]) {
        const union = draft.unions[src.parentUnionId];
        const idx = union.childrenIds.indexOf(personId);
        if (idx >= 0) union.childrenIds.splice(idx + 1, 0, newId);
        else union.childrenIds.push(newId);
        union.childrenIds.forEach((cid, i) => {
          if (draft.people[cid]) draft.people[cid].birthOrder = i;
        });
      }
    });

    if (source.parentUnionId) {
      const unionToExpand = source.parentUnionId;
      setCollapsedUnionIds((prev) => {
        if (!prev.has(unionToExpand)) return prev;
        const next = new Set(prev);
        next.delete(unionToExpand);
        return next;
      });
    }

    setSelectedId(newId);
    setActiveModal({ type: 'editMember', personId: newId });
    showNotice('Copied — just type their first name');
  };

  const handleDeletePerson = (personId: string) => {
    const removedName = dataRef.current.people[personId]
      ? formatFullName(dataRef.current.people[personId])
      : 'Person';
    commitChange((draft) => {
      const target = draft.people[personId];
      if (!target) return;
      if (target.parentUnionId && draft.unions[target.parentUnionId]) {
        draft.unions[target.parentUnionId].childrenIds = draft.unions[
          target.parentUnionId
        ].childrenIds.filter((id) => id !== personId);
      }
      for (const u of Object.values(draft.unions)) {
        if (u.partnerIds.includes(personId)) {
          u.partnerIds = u.partnerIds.filter((id) => id !== personId);
          if (u.partnerIds.length === 0 && u.childrenIds.length === 0) {
            delete draft.unions[u.id];
          }
        }
      }
      delete draft.people[personId];
    });
    focusPerson(null);
    setRemovedToast(removedName);
    if (removedTimerRef.current) window.clearTimeout(removedTimerRef.current);
    removedTimerRef.current = window.setTimeout(() => setRemovedToast(null), 6500);
  };

  const handleAddAlbumPhoto = (personId: string, dataUrl: string, caption: string, year: string) => {
    commitChange((draft) => {
      const p = draft.people[personId];
      if (!p) return;
      p.album.push({ id: generateId('ph'), dataUrl, caption, year });
    });
  };

  const handleRemoveAlbumPhoto = (personId: string, photoId: string) => {
    commitChange((draft) => {
      const p = draft.people[personId];
      if (!p) return;
      p.album = p.album.filter((item) => item.id !== photoId);
    });
  };

  const handleSubmitSuggestion = (personId: string, author: string, message: string) => {
    const p = data.people[personId];
    if (!p) return;
    const item: Suggestion = {
      id: generateId('sug'),
      personId,
      personName: formatFullName(p),
      author,
      message,
      createdAt: new Date().toISOString(),
      status: 'open',
    };
    setSuggestions((prev) => [item, ...prev]);
  };

  const handleApproveSuggestion = (id: string) => {
    const found = suggestions.find((s) => s.id === id);
    if (!found) return;
    commitChange((draft) => {
      const p = draft.people[found.personId];
      if (p) {
        const line = `${found.message} (noted by ${found.author})`;
        p.notes = p.notes ? `${p.notes}\n${line}` : line;
      }
    });
    setSuggestions((prev) => prev.map((s) => (s.id === id ? { ...s, status: 'approved' } : s)));
  };

  const handleDismissSuggestion = (id: string) => {
    setSuggestions((prev) => prev.map((s) => (s.id === id ? { ...s, status: 'dismissed' } : s)));
  };

  const handleImportTree = async (file: File) => {
    try {
      const text = await file.text();
      const parsed: unknown = JSON.parse(text);
      if (!isValidTreeData(parsed)) {
        setSaveError('This file does not look like a saved copy from this app.');
        return;
      }
      setPast((h) => [...h.slice(-24), data]);
      setFuture([]);
      setData(parsed);
      setTreeResetKey((k) => k + 1);
      setRecenterNonce((n) => n + 1);
      focusPerson(null);
      setSaveError(null);
      showNotice('Saved copy restored');
    } catch {
      setSaveError('Could not open that file. Only use a backup file downloaded from this app.');
    }
  };

  const handleImportSpreadsheetTree = (nextTree: FamilyTreeData) => {
    setPast((h) => [...h.slice(-24), data]);
    setFuture([]);
    setData(nextTree);
    // Big family imported: remind once to keep a backup (the tree lives only in this browser)
    if (Object.keys(nextTree.people).length >= BIG_FAMILY_SIZE) setShowBackupReminder(true);
    setCollapsedUnionIds(new Set());
    setTreeResetKey((k) => k + 1);
    setRecenterNonce((n) => n + 1);
    focusPerson(null);
    setSaveError(null);
    if (roleMode !== 'master') {
      setRoleMode('master');
    }
    showNotice('Spreadsheet imported — Undo anytime');
  };

  const handleCreateStarterTree = (nextTree: FamilyTreeData) => {
    setPast((h) => [...h.slice(-24), data]);
    setFuture([]);
    setData(nextTree);
    setCollapsedUnionIds(new Set());
    setTreeResetKey((k) => k + 1);
    focusPerson(null);
    setSaveError(null);
    setRoleMode('master');
    setRecenterNonce((n) => n + 1);
    setActiveModal({ type: 'none' });
    showNotice('Starter tree created — tap + to add more!');
  };

  const handleMakeOwnCopy = () => {
    exportTreeJson({
      ...cloneTree(data),
      treeTitle: `${data.treeTitle} Copy`,
    });
    showNotice('Editable backup copy downloaded');
  };

  const handleQuickAddFromSearch = (payload: {
    name: string;
    title: TitlePrefix;
    gender: Gender;
    nickname: string;
    connection: QuickConnectionMode;
    targetId: string;
  }) => {
    const newId = generateId('p');
    commitChange((draft) => {
      draft.people[newId] = {
        id: newId,
        title: payload.title,
        name: payload.name,
        nameHi: '',
        nickname: payload.nickname,
        gender: payload.gender,
        isLate: false,
        maritalStatus: payload.connection === 'spouseOf' ? 'married' : 'unmarried',
        album: [],
        parentUnionId: null,
        birthOrder: Object.keys(draft.people).length,
      };

      if (payload.connection === 'childOfUnion' && payload.targetId && draft.unions[payload.targetId]) {
        const union = draft.unions[payload.targetId];
        union.childrenIds.push(newId);
        draft.people[newId].parentUnionId = union.id;
        draft.people[newId].birthOrder = union.childrenIds.length - 1;
      } else if (payload.connection === 'spouseOf' && payload.targetId && draft.people[payload.targetId]) {
        const uid = generateId('u');
        const existingUnions = getUnionsForPerson(draft, payload.targetId);
        draft.unions[uid] = {
          id: uid,
          partnerIds: [payload.targetId, newId],
          order: existingUnions.length >= 1 ? 2 : 1,
          status: 'active',
          childrenIds: [],
        };
        draft.people[payload.targetId].maritalStatus = existingUnions.length >= 1 ? 'married_twice' : 'married';
      } else if (payload.connection === 'parentOf' && payload.targetId && draft.people[payload.targetId]) {
        const child = draft.people[payload.targetId];
        if (!child.parentUnionId) {
          const uid = generateId('u');
          draft.unions[uid] = {
            id: uid,
            partnerIds: [newId],
            order: 1,
            status: 'active',
            childrenIds: [child.id],
          };
          child.parentUnionId = uid;
        }
      }
    });
    setActiveModal({ type: 'none' });
    setSearchQuery('');
    setSearchOpen(false);
    window.setTimeout(() => focusPerson(newId), 100);
    showNotice(`Added ${payload.name} — Undo anytime`);
  };

  const handleShareApp = async () => {
    const shareUrl = window.location.href;
    const shareData = {
      title: 'ApnaParivar: Family Tree Maker',
      text: 'Build, explore, and print your family tree easily with ApnaParivar (free & private)!',
      url: shareUrl,
    };
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share(shareData);
        return;
      } catch (err) {
        if ((err as Error)?.name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(shareUrl);
      showNotice('Link copied — paste anywhere to share!');
    } catch {
      showNotice('Copy the link from your browser address bar to share');
    }
  };

  const handleResetSample = () => {
    setPast((h) => [...h.slice(-24), data]);
    setFuture([]);
    setData(cloneTree(SAMPLE_FAMILY_DATA));
    setCollapsedUnionIds(new Set());
    setTreeResetKey((k) => k + 1);
    setRecenterNonce((n) => n + 1);
    focusPerson(null);
    showNotice('Example family restored');
  };

  const toggleCollapse = (unionId: string) => {
    setCollapsedUnionIds((prev) => {
      const next = new Set(prev);
      if (next.has(unionId)) next.delete(unionId);
      else next.add(unionId);
      return next;
    });
  };

  const openSuggestionsCount = suggestions.filter((s) => s.status === 'open').length;
  const encouragement = getEarnedEncouragement(encouragementState);

  return (
    <div className="min-h-screen bg-[#F7F7F5] text-[#1C1917]">
      {/* Hidden file input for Restore Saved Copy */}
      <input
        ref={uploadInputRef}
        type="file"
        accept="application/json,.json"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) handleImportTree(file);
          if (uploadInputRef.current) uploadInputRef.current.value = '';
        }}
      />

      {/* Smooth 550ms Skeleton Loading Overlay when switching View only <-> Edit Mode */}
      {modeTransition && (
        <div
          role="status"
          aria-live="polite"
          className="fixed inset-0 z-50 bg-[#F7F7F5]/92 backdrop-blur-[3px] flex flex-col items-center justify-center gap-6 px-6 smooth-500 no-print"
        >
          <p className="font-display text-xl font-semibold text-[#14532D]">
            {modeTransition === 'toEdit' ? 'Switching to Edit Mode...' : 'Switching to View only...'}
          </p>
          <div className="flex flex-col items-center gap-5 w-full max-w-md">
            <div className="flex gap-4">
              <div className="w-28 h-28 rounded-2xl skeleton-shimmer" />
              <div className="w-28 h-28 rounded-2xl skeleton-shimmer" />
            </div>
            <div className="w-40 h-1 rounded-full skeleton-shimmer" />
            <div className="flex gap-3">
              <div className="w-24 h-24 rounded-2xl skeleton-shimmer" />
              <div className="w-24 h-24 rounded-2xl skeleton-shimmer" />
              <div className="w-24 h-24 rounded-2xl skeleton-shimmer" />
            </div>
          </div>
        </div>
      )}

      {showGuide ? (
        <GuidePage onBack={() => setShowGuide(false)} />
      ) : (
        <>
          {/* Desktop Interactive Dot-Grid Canvas (>= 768px) */}
          <div className="hidden md:block">
            <TreeCanvas
              data={data}
              layout={layout}
              selection={selection}
              branchThemes={branchThemes}
              collapsedUnionIds={collapsedUnionIds}
              tool={tool}
              isEditMode={isEditMode}
              onRenameTreeTitle={handleRenameTreeTitle}
              onSelectPerson={(id) => focusPerson(id)}
              onQuickAddParents={(id) => ensureEditModeThen(() => setActiveModal({ type: 'addParents', personId: id }))}
              onQuickAddSpouse={(id) => ensureEditModeThen(() => setActiveModal({ type: 'addSpouse', personId: id }))}
              onQuickAddSibling={(id) => ensureEditModeThen(() => handleDuplicateSibling(id))}
              onQuickAddChild={(id) => ensureEditModeThen(() => setActiveModal({ type: 'addChildren', personId: id }))}
              onToggleCollapse={toggleCollapse}
              onOpenGuide={() => setShowGuide(true)}
              onOpenQuickStart={() => setShowQuickStart(true)}
              hideHelp
              onRenameSubtitle={(text) => {
                const clean = sanitizeText(text, 120);
                if (clean === (dataRef.current.treeSubtitle || '')) return;
                commitChange((draft) => {
                  draft.treeSubtitle = clean || undefined;
                });
              }}
              preparedFor={preparedFor}
              onChangePreparedFor={(text) => {
                setPreparedFor(text);
                savePreparedFor(text);
              }}
              onOffCenterChange={setIsViewOffCenter}
              recenterNonce={recenterNonce}
              focusRequestId={focusRequest}
              pinnedMeId={validPinnedMeId}
              namesOnly={namesOnly}
              onToggleNamesOnly={handleToggleNamesOnly}
              isRelayouting={isRelayouting}
              treeResetKey={treeResetKey}
            />

            {/* Calm Centered Empty-Tree Welcome Card on Desktop */}
            {peopleCount === 0 && (
              <div className="fixed inset-0 z-10 flex items-center justify-center p-6 pointer-events-none no-print">
                <div className="pointer-events-auto w-full max-w-sm bg-white/96 backdrop-blur-[6px] rounded-3xl border border-[#E5E5E0] shadow-xl p-6 text-center space-y-4">
                  <h2 className="font-display text-2xl font-semibold text-[#1C1917]">
                    Your family tree is empty
                  </h2>
                  <p className="text-xs text-[#66635E] leading-relaxed">
                    Start fresh by adding yourself or a grandparent, or fill our Excel template to load everyone at once.
                  </p>
                  <div className="space-y-2">
                    <button
                      type="button"
                      onClick={() => setActiveModal({ type: 'starterWizard' })}
                      className="w-full min-h-[44px] rounded-xl bg-[#14532D] hover:bg-[#166534] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      Start 3-Step Family Wizard
                    </button>
                    <button
                      type="button"
                      onClick={() => ensureEditModeThen(() => setActiveModal({ type: 'createMember' }))}
                      className="w-full min-h-[42px] rounded-xl border border-[#D4D4CE] bg-white hover:bg-[#F7F7F4] text-xs font-semibold text-[#1C1917] inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      Add First Person Manually
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveModal({ type: 'spreadsheetImport' })}
                      className="w-full min-h-[42px] rounded-xl border border-[#D4D4CE] bg-white hover:bg-[#F7F7F4] text-xs font-semibold text-[#1C1917] inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <FileSpreadsheet className="w-4 h-4 text-[#14532D]" />
                      Upload Spreadsheet (.csv)
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Razor-thin soft-yellow Demo Data strip on Desktop + Mobile when viewing sample data signed out */}
          {showDemoBanner && (
            <button
              type="button"
              onClick={() => {
                triggerHighlightSignIn();
                if (typeof window !== 'undefined' && window.innerWidth < 768) {
                  setMobileMenuOpen(true);
                } else {
                  setActiveModal({ type: 'googleSheets' });
                }
              }}
              className="no-print fixed top-0 left-0 right-0 z-40 h-6 bg-[#FEF3C7] border-b border-[#FDE68A] text-[#92400E] text-[10.5px] font-medium flex items-center justify-center px-3 truncate cursor-pointer"
              title="Tap to sign in or replace with your own family tree"
            >
              <span className="md:hidden truncate">Demo data · Tap ☰ to sign in or start yours</span>
              <span className="hidden md:inline truncate">
                Viewing demo family data · Click Edit Mode or Connect Google Sheets to add your own
              </span>
            </button>
          )}

          {/* Purpose-Built Mobile Vertical Family Thread Layout (< 768px) */}
          <MobileTreeView
            data={data}
            generations={generations}
            selection={selection}
            isEditMode={isEditMode}
            showDemoBanner={showDemoBanner}
            topOffsetPx={showDemoBanner ? 84 : 60}
            pinnedMeId={validPinnedMeId}
            lang={lang}
            preparedFor={preparedFor}
            onChangePreparedFor={(text) => {
              setPreparedFor(text);
              savePreparedFor(text);
            }}
            onRenameTreeTitle={handleRenameTreeTitle}
            onRenameSubtitle={(text) => {
              const clean = sanitizeText(text, 120);
              if (clean === (dataRef.current.treeSubtitle || '')) return;
              commitChange((draft) => {
                draft.treeSubtitle = clean || undefined;
              });
            }}
            onClearSelection={() => focusPerson(null)}
            onScrollDirectionChange={(dir) => setMobileBarHidden(dir === 'down')}
            showLineRequest={showLineRequest}
            scrollToPersonRequest={scrollToPersonRequest}
            onHighlightOnly={(id) => {
              setSelectedId(id);
              setMobileSheetMode('peek');
            }}
            onSelectPerson={(id) => {
              setSelectedId(id);
              setMobileSheetMode('peek');
            }}
            onQuickAddParents={(id) => ensureEditModeThen(() => setActiveModal({ type: 'addParents', personId: id }))}
            onQuickAddSpouse={(id) => ensureEditModeThen(() => setActiveModal({ type: 'addSpouse', personId: id }))}
            onQuickAddChild={(id) => ensureEditModeThen(() => setActiveModal({ type: 'addChildren', personId: id }))}
            onStartBlankAdd={() => ensureEditModeThen(() => setActiveModal({ type: 'createMember' }))}
            onOpenSpreadsheet={() => setActiveModal({ type: 'spreadsheetImport' })}
            onOpenMenu={() => setMobileMenuOpen(true)}
          />

          {/* Solid Opaque Single-Row Mobile Top Bar (< 768px): flush with sticky generation chips */}
          <div
            className={`no-print md:hidden fixed left-0 right-0 z-30 flex items-center gap-2 px-3 pt-2 pb-2 select-none smooth-500 ${
              isEditMode ? 'bg-[#EFECE5]' : 'bg-[#F7F7F5]'
            } ${showDemoBanner ? 'top-6' : 'top-0'}`}
          >
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open menu"
              className="relative floating-pill w-11 h-11 rounded-full flex items-center justify-center text-[#1C1917] shrink-0 cursor-pointer"
            >
              <Menu className="w-5 h-5" />
              {(shareInboxCount > 0 || hasUnsavedSheetChanges) && (
                <span
                  className={`absolute -top-0.5 -right-0.5 rounded-full flex items-center justify-center tabular-nums ${
                    shareInboxCount > 0
                      ? 'min-w-[18px] h-[18px] px-1 bg-[#14532D] text-white text-[10px] font-bold'
                      : 'w-2.5 h-2.5 bg-[#D97706] ring-2 ring-white'
                  }`}
                >
                  {shareInboxCount > 0 ? shareInboxCount : ''}
                </span>
              )}
            </button>

            <div className="relative flex-1 min-w-0">
              <div className="floating-pill rounded-full flex items-center px-3.5 h-11 gap-1.5">
                <Search className="w-4 h-4 text-[#66635E] shrink-0" />
                <input
                  type="text"
                  role="searchbox"
                  inputMode="search"
                  enterKeyHint="search"
                  autoComplete="off"
                  autoCorrect="off"
                  autoCapitalize="off"
                  spellCheck={false}
                  name="apnaparivar-q-m"
                  data-lpignore="true"
                  data-1p-ignore="true"
                  data-bwignore="true"
                  data-form-type="other"
                  value={searchQuery}
                  onFocus={() => {
                    setSearchOpen(true);
                    setMobileSearchFocused(true);
                  }}
                  onBlur={() =>
                    window.setTimeout(() => {
                      setSearchOpen(false);
                      setMobileSearchFocused(false);
                    }, 180)
                  }
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setSearchOpen(true);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      if (searchResults.length > 0) {
                        handleSelectSearch(searchResults[0].id);
                      } else if (searchQuery.trim().length > 0) {
                        const typed = searchQuery.trim();
                        setSearchOpen(false);
                        ensureEditModeThen(() => setActiveModal({ type: 'quickAddSearch', initialName: typed }));
                      }
                      (e.currentTarget as HTMLInputElement).blur();
                    }
                  }}
                  placeholder={t(lang, 'searchPlaceholder')}
                  aria-label="Filter family members"
                  className="w-full min-w-0 bg-transparent text-[13.5px] text-[#1C1917] placeholder:text-[#8C8276] focus:outline-none select-text"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                      setSearchQuery('');
                      setSearchOpen(false);
                    }}
                    aria-label="Clear search"
                    className="w-6 h-6 rounded-full flex items-center justify-center text-[#78746E] hover:bg-[#F4F0E8] shrink-0 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {searchOpen && searchQuery.trim().length > 0 && (
                <div className="floating-pill absolute left-0 right-0 top-[50px] rounded-2xl overflow-hidden shadow-xl z-40">
                  {searchResults.length === 0 ? (
                    <div className="p-3.5 space-y-2.5 text-center">
                      <p className="text-xs text-[#66635E]">
                        No one named <strong className="text-[#1C1917]">“{searchQuery.trim()}”</strong> found.
                      </p>
                      <button
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => {
                          const typed = searchQuery.trim();
                          setSearchOpen(false);
                          ensureEditModeThen(() => setActiveModal({ type: 'quickAddSearch', initialName: typed }));
                        }}
                        className="w-full min-h-[40px] px-4 rounded-xl bg-[#14532D] hover:bg-[#166534] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <UserPlus className="w-4 h-4" />
                        Add “{searchQuery.trim()}” to the tree
                      </button>
                    </div>
                  ) : (
                    <ul role="listbox" className="divide-y divide-[#F4F0E8] max-h-72 overflow-y-auto p-1.5">
                      {searchResults.map((p) => {
                        const cleanKey = normalizeSearchName(p.name);
                        const hasSameName =
                          Boolean(cleanKey) &&
                          searchResults.filter((other) => normalizeSearchName(other.name) === cleanKey).length > 1;
                        const relHint = getSearchRelationHint(data, p.id);
                        const subParts = [relHint, p.nickname ? `“${p.nickname}”` : '', p.hometown || ''].filter(Boolean);
                        return (
                          <li key={p.id}>
                            <button
                              type="button"
                              onMouseDown={(e) => e.preventDefault()}
                              onClick={() => handleSelectSearch(p.id)}
                              className="w-full min-h-[48px] px-3 py-1.5 rounded-xl text-left hover:bg-[#F2F8F4] flex items-center gap-2.5 cursor-pointer"
                            >
                              <AvatarCircle person={p} size="xs" />
                              <span className="min-w-0 flex-1">
                                <span className="text-[13px] font-medium text-[#1C1917] flex items-center gap-1.5 truncate">
                                  {p.isLate && (
                                    <span
                                      className="inline-block w-1.5 h-1.5 rounded-full bg-[#B95A5A] shrink-0"
                                      aria-hidden="true"
                                    />
                                  )}
                                  <span className="truncate">{formatFullName(p)}</span>
                                </span>
                                {subParts.length > 0 && (
                                  <span
                                    className={`block text-[11px] truncate ${
                                      hasSameName && relHint ? 'text-[#14532D] font-medium' : 'text-[#78746E]'
                                    }`}
                                  >
                                    {subParts.join(' · ')}
                                  </span>
                                )}
                              </span>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              )}
            </div>

            {validPinnedMeId && (
              <button
                type="button"
                onClick={handleGoToMe}
                aria-label="Jump to yourself"
                title="Jump to yourself"
                className="floating-pill h-11 px-3 rounded-full text-xs font-semibold text-[#14532D] inline-flex items-center gap-1 shrink-0 cursor-pointer"
              >
                <Pin className="w-3.5 h-3.5" />
                <span>Me</span>
              </button>
            )}
          </div>

          {/* Mobile Floating Bottom Bar (< 768px): auto-hides on scroll down, includes Undo/Redo in Edit Mode */}
          <div
            className={`no-print md:hidden fixed bottom-4 left-1/2 -translate-x-1/2 z-30 flex flex-col items-center gap-2 select-none transition-transform duration-300 ${
              mobileSearchFocused || (mobileBarHidden && !removedToast && !saveNotice)
                ? 'translate-y-28 pointer-events-none opacity-0'
                : 'translate-y-0 opacity-100'
            }`}
          >
            {removedToast && (
              <div className="floating-pill rounded-full pl-3.5 pr-2 py-1.5 text-xs font-medium text-[#1C1917] flex items-center gap-2 shadow-md whitespace-nowrap">
                <span>Removed {removedToast}</span>
                <button
                  type="button"
                  onClick={handleUndo}
                  className="px-2.5 py-0.5 rounded-full bg-[#14532D] text-white text-[11px] font-semibold cursor-pointer"
                >
                  {t(lang, 'undo')}
                </button>
              </div>
            )}

            {saveNotice && !removedToast && (
              <div className="floating-pill rounded-full px-3.5 py-1.5 text-xs font-medium text-[#14532D] inline-flex items-center gap-1.5 shadow-sm whitespace-nowrap">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                <span>{saveNotice}</span>
              </div>
            )}

            <div className="floating-pill rounded-full h-12 px-2 flex items-center gap-1 shadow-lg">
              {isEditMode && (
                <>
                  <button
                    type="button"
                    onClick={handleUndo}
                    disabled={past.length === 0}
                    aria-label={t(lang, 'undo')}
                    className="w-9 h-9 rounded-full flex items-center justify-center text-[#44403C] hover:bg-[#F4F0E8] disabled:opacity-30 cursor-pointer"
                  >
                    <Undo2 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={handleRedo}
                    disabled={future.length === 0}
                    aria-label={t(lang, 'redo')}
                    className="w-9 h-9 rounded-full flex items-center justify-center text-[#44403C] hover:bg-[#F4F0E8] disabled:opacity-30 cursor-pointer"
                  >
                    <Redo2 className="w-4 h-4" />
                  </button>
                  <span className="h-5 w-px bg-[#E5E5E0] mx-0.5" aria-hidden="true" />
                </>
              )}

              <button
                type="button"
                onClick={() => openPrintPreview(selectedId ? 'direct' : 'full')}
                className="h-9 px-3 rounded-full text-xs font-semibold text-[#1C1917] hover:bg-[#F4F0E8] inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <Download className="w-4 h-4 text-[#44403C]" />
                <span>{t(lang, 'download')}</span>
              </button>

              <span className="h-5 w-px bg-[#E5E5E0] mx-0.5" aria-hidden="true" />

              {peopleCount === 0 ? (
                <button
                  type="button"
                  onClick={() => ensureEditModeThen(() => setActiveModal({ type: 'createMember' }))}
                  className="h-9 px-4 rounded-full bg-[#14532D] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>{t(lang, 'addFirst')}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => switchModeSmoothly(isEditMode ? 'guest' : 'master')}
                  className={`h-9 px-4 rounded-full text-xs font-semibold whitespace-nowrap inline-flex items-center gap-1.5 cursor-pointer smooth-500 ${
                    isEditMode
                      ? 'bg-[#1C1917] text-white'
                      : 'bg-[#14532D] text-white'
                  }`}
                >
                  {isEditMode ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      <span>{t(lang, 'done')}</span>
                    </>
                  ) : (
                    <>
                      <Pencil className="w-3.5 h-3.5" />
                      <span>{t(lang, 'editMode')}</span>
                    </>
                  )}
                </button>
              )}
            </div>
          </div>

          {/* Desktop Top Bar (unchanged design, hidden on mobile!) */}
          <header
            className={`no-print hidden md:flex fixed left-4 right-4 z-30 flex-nowrap items-start justify-between gap-2.5 pointer-events-none select-none ${
              showDemoBanner ? 'top-9' : 'top-3.5'
            }`}
          >
            {/* Top-Left Pill: ☰ Menu on the left (matching mobile, view-only links & drawer slide side!) */}
            <div className="flex flex-col items-start gap-2 pointer-events-auto min-w-0">
              <div
                className={`floating-pill rounded-full pl-1.5 pr-4 h-11 flex items-center gap-2 max-w-[calc(100vw-2rem)] ${
                  isEditMode ? 'border-[#14532D]/40' : ''
                }`}
              >
                <button
                  ref={settingsButtonRef}
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(true);
                    setSettingsOpen(false);
                    setPulseSettingsBtn(false);
                  }}
                  aria-label="Open menu"
                  aria-expanded={mobileMenuOpen}
                  title="Menu"
                  className={`relative w-8 h-8 rounded-full flex items-center justify-center text-[#1C1917] hover:bg-[#F4F0E8] shrink-0 cursor-pointer ${
                    pulseSettingsBtn ? 'settings-landing-pulse' : ''
                  }`}
                >
                  <Menu className="w-4 h-4" />
                  {(shareInboxCount > 0 || (isEditMode && openSuggestionsCount > 0) || hasUnsavedSheetChanges) && (
                    <span
                      className={`absolute -top-0.5 -right-0.5 rounded-full flex items-center justify-center leading-none tabular-nums ${
                        shareInboxCount > 0 || (isEditMode && openSuggestionsCount > 0)
                          ? 'min-w-[16px] h-[16px] px-1 bg-[#14532D] text-white text-[9px] font-bold'
                          : 'w-2.5 h-2.5 bg-[#D97706] ring-2 ring-white'
                      }`}
                    >
                      {shareInboxCount > 0 ? shareInboxCount : isEditMode && openSuggestionsCount > 0 ? openSuggestionsCount : ''}
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => focusPerson(null)}
                  className="whitespace-nowrap shrink-0 cursor-pointer flex items-center"
                  title="Show whole family tree"
                >
                  <ApnaParivarLogo />
                </button>
                <span className="h-4 w-px bg-[#E5E5E0] shrink-0" aria-hidden="true" />
                {selectedId ? (
                  <div className="flex items-center gap-1 min-w-0 max-w-[160px] lg:max-w-[210px]">
                    <span className="text-xs font-medium text-[#14532D] truncate">
                      {selection.headerTitle}
                    </span>
                    <button
                      type="button"
                      onClick={() => focusPerson(null)}
                      aria-label="Clear selection"
                      className="w-6 h-6 rounded-full flex items-center justify-center text-[#66635E] hover:bg-[#F4F0E8] shrink-0 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <span className="text-xs font-medium text-[#78746E] whitespace-nowrap shrink-0 tabular-nums">
                    {data.treeTitle && data.treeTitle !== 'Family Tree' && (
                      <span className="font-semibold text-[#1C1917]">{data.treeTitle} · </span>
                    )}
                    {peopleCount} {peopleCount === 1 ? 'person' : 'people'}
                  </span>
                )}
              </div>
            </div>

            {/* Top-Center Always-Visible Search Pill (exact 44px height + photo results + Enter jump!) */}
            <div className="pointer-events-auto relative order-3 md:order-2 w-full md:w-auto md:flex-1 md:max-w-sm lg:max-w-md">
              <div className="floating-pill rounded-full flex items-center px-4 h-11">
                <Search className="w-4 h-4 text-[#66635E] shrink-0 mr-2.5" />
                <input
                  ref={searchInputRef}
                  type="text"
                  role="searchbox"
                  inputMode="search"
                  enterKeyHint="search"
                  autoComplete="off"
                  autoCorrect="off"
                  autoCapitalize="off"
                  spellCheck={false}
                  name="apnaparivar-q-d"
                  data-lpignore="true"
                  data-1p-ignore="true"
                  data-bwignore="true"
                  data-form-type="other"
                  value={searchQuery}
                  onFocus={() => setSearchOpen(true)}
                  onBlur={() => window.setTimeout(() => setSearchOpen(false), 180)}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setSearchOpen(true);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      if (searchResults.length > 0) {
                        handleSelectSearch(searchResults[0].id);
                      } else if (searchQuery.trim().length > 0) {
                        const typed = searchQuery.trim();
                        setSearchOpen(false);
                        ensureEditModeThen(() => setActiveModal({ type: 'quickAddSearch', initialName: typed }));
                      }
                      searchInputRef.current?.blur();
                    }
                  }}
                  placeholder={t(lang, 'searchPlaceholder')}
                  aria-label="Filter family members"
                  className="w-full bg-transparent text-[13.5px] text-[#1C1917] placeholder:text-[#8C8276] focus:outline-none select-text"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                      setSearchQuery('');
                      setSearchOpen(false);
                    }}
                    aria-label="Clear search"
                    className="w-6 h-6 rounded-full flex items-center justify-center text-[#78746E] hover:bg-[#F4F0E8] shrink-0 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {searchOpen && searchQuery.trim().length > 0 && (
                <div className="floating-pill absolute left-0 right-0 top-[50px] rounded-2xl overflow-hidden shadow-xl z-40">
                  {searchResults.length === 0 ? (
                    <div className="p-3.5 space-y-2.5 text-center">
                      <p className="text-xs text-[#66635E]">
                        No one named <strong className="text-[#1C1917]">“{searchQuery.trim()}”</strong> found.
                      </p>
                      <button
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => {
                          const typed = searchQuery.trim();
                          setSearchOpen(false);
                          ensureEditModeThen(() => setActiveModal({ type: 'quickAddSearch', initialName: typed }));
                        }}
                        className="w-full min-h-[40px] px-4 rounded-xl bg-[#14532D] hover:bg-[#166534] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <UserPlus className="w-4 h-4" />
                        Add “{searchQuery.trim()}” to the tree
                      </button>
                    </div>
                  ) : (
                    <ul role="listbox" className="divide-y divide-[#F4F0E8] max-h-72 overflow-y-auto p-1.5">
                      {searchResults.map((p) => {
                        const cleanKey = normalizeSearchName(p.name);
                        const hasSameName =
                          Boolean(cleanKey) &&
                          searchResults.filter((other) => normalizeSearchName(other.name) === cleanKey).length > 1;
                        const relHint = getSearchRelationHint(data, p.id);
                        const subParts = [relHint, p.nickname ? `“${p.nickname}”` : '', p.hometown || ''].filter(Boolean);
                        return (
                          <li key={p.id}>
                            <button
                              type="button"
                              onMouseDown={(e) => e.preventDefault()}
                              onClick={() => handleSelectSearch(p.id)}
                              className="w-full min-h-[48px] px-3 py-1.5 rounded-xl text-left hover:bg-[#F2F8F4] flex items-center justify-between gap-2.5 cursor-pointer"
                            >
                              <span className="flex items-center gap-2.5 min-w-0">
                                <AvatarCircle person={p} size="xs" />
                                <span className="min-w-0">
                                  <span className="text-[13px] font-medium text-[#1C1917] flex items-center gap-1.5 truncate">
                                    {p.isLate && (
                                      <span
                                        className="inline-block w-1.5 h-1.5 rounded-full bg-[#B95A5A] shrink-0"
                                        aria-hidden="true"
                                      />
                                    )}
                                    <span className="truncate">{formatFullName(p)}</span>
                                  </span>
                                  {subParts.length > 0 && (
                                    <span
                                      className={`block text-[11px] truncate ${
                                        hasSameName && relHint ? 'text-[#14532D] font-medium' : 'text-[#78746E]'
                                      }`}
                                    >
                                      {subParts.join(' · ')}
                                    </span>
                                  )}
                                </span>
                              </span>
                              <span className="text-[10.5px] text-[#8C8276] shrink-0 hidden sm:inline">
                                Enter
                              </span>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              )}
            </div>

            {/* Top-Right Pill: Exact 44px height & matching 16px icons */}
            <div ref={settingsRef} className="pointer-events-auto relative order-2 md:order-3 shrink-0">
              <div className="floating-pill rounded-full h-11 px-1.5 flex items-center gap-1">
                {installAppFn && (
                  <button
                    type="button"
                    onClick={() => installAppFn()}
                    title="Install ApnaParivar on this device"
                    aria-label="Install app"
                    className="h-9 px-3 rounded-full text-xs font-medium text-[#1C1917] hover:bg-[#F4F0E8] flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                  >
                    <MonitorDown className="w-4 h-4 text-[#14532D]" />
                    <span className="hidden lg:inline">Install app</span>
                  </button>
                )}

                {/* One button: preview first, then Download PDF, Save image or Print inside */}
                <button
                  type="button"
                  onClick={() => openPrintPreview(selectedId ? 'direct' : 'full')}
                  title="Preview, then download or print"
                  aria-label="Download or print"
                  className="h-9 px-3 rounded-full text-xs font-medium text-[#1C1917] hover:bg-[#F4F0E8] flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <Download className="w-4 h-4 text-[#44403C]" />
                  <span className="hidden lg:inline">Download / Print</span>
                </button>

                <span className="h-4 w-px bg-[#E5E5E0] mx-0.5" aria-hidden="true" />

                {peopleCount === 0 ? (
                  <button
                    type="button"
                    onClick={() => ensureEditModeThen(() => setActiveModal({ type: 'createMember' }))}
                    className="h-9 px-3.5 rounded-full bg-[#14532D] text-white text-xs font-medium hover:bg-[#166534] flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    Add First Person
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => switchModeSmoothly(isEditMode ? 'guest' : 'master')}
                    className={`h-9 px-3.5 rounded-full text-xs font-semibold whitespace-nowrap inline-flex items-center gap-1.5 cursor-pointer smooth-500 ${
                      isEditMode
                        ? 'bg-[#1C1917] text-white hover:bg-[#292524]'
                        : 'bg-[#14532D] text-white hover:bg-[#166534]'
                    }`}
                  >
                    {isEditMode ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>Done Editing</span>
                      </>
                    ) : (
                      <>
                        <Pencil className="w-3.5 h-3.5" />
                        <span>Edit Mode</span>
                      </>
                    )}
                  </button>
                )}

                {validPinnedMeId && (
                  <button
                    type="button"
                    onClick={handleGoToMe}
                    title="Jump to yourself"
                    aria-label="Jump to yourself"
                    className="h-9 px-2.5 rounded-full text-xs font-semibold text-[#14532D] hover:bg-[#EEF5F0] flex items-center gap-1 whitespace-nowrap cursor-pointer"
                  >
                    <Pin className="w-3.5 h-3.5" />
                    <span>{t(lang, 'me')}</span>
                  </button>
                )}
              </div>

            </div>
          </header>

          {/* One-tap Continue saved Google Sheet prompt when showing demo data */}
          {showContinueSheetPrompt && savedSheetLink.spreadsheetId && savedSheetLink.tabName && (
            <div className="no-print fixed top-[68px] md:top-20 left-1/2 -translate-x-1/2 z-30 w-[min(94vw,470px)] floating-pill rounded-2xl px-4 py-2.5 shadow-lg flex flex-wrap items-center gap-2.5 border border-[#14532D]/20 bg-white">
              <p className="flex-1 min-w-[180px] text-xs text-[#1C1917] leading-snug">
                Continue <strong className="font-semibold">{savedSheetLink.tabName}</strong> from Google Sheets?
              </p>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={loadingRemoteSheet}
                  onClick={() =>
                    void handleLoadRemoteSheetLatest(savedSheetLink.spreadsheetId!, savedSheetLink.tabName!)
                  }
                  className="h-8 px-3 rounded-full bg-[#14532D] hover:bg-[#166534] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                >
                  {loadingRemoteSheet ? 'Opening…' : 'Open'}
                </button>
                <button
                  type="button"
                  onClick={() => setDismissedContinueSheet(true)}
                  className="h-8 px-2.5 rounded-full text-xs font-medium text-[#57544F] hover:bg-[#F4F0E8] cursor-pointer"
                >
                  Later
                </button>
              </div>
            </div>
          )}

          {/* Calm banner when background check spots newer edits in Google Sheets */}
          {remoteSheetUpdate && !showContinueSheetPrompt && (
            <div className="no-print fixed top-[68px] md:top-20 left-1/2 -translate-x-1/2 z-30 w-[min(94vw,470px)] floating-pill rounded-2xl px-4 py-2.5 shadow-lg flex flex-wrap items-center gap-2.5 border border-[#D97706]/30 bg-white">
              <p className="flex-1 min-w-[180px] text-xs text-[#1C1917] leading-snug">
                Your Google Sheet has newer changes — Load latest?
              </p>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={loadingRemoteSheet}
                  onClick={() =>
                    void handleLoadRemoteSheetLatest(remoteSheetUpdate.spreadsheetId, remoteSheetUpdate.tabName)
                  }
                  className="h-8 px-3 rounded-full bg-[#14532D] hover:bg-[#166534] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                >
                  {loadingRemoteSheet ? 'Loading…' : 'Load'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setLastGoogleSavedAt(remoteSheetUpdate.updatedAt);
                    setRemoteSheetUpdate(null);
                  }}
                  className="h-8 px-2.5 rounded-full text-xs font-medium text-[#57544F] hover:bg-[#F4F0E8] cursor-pointer"
                >
                  Later
                </button>
              </div>
            </div>
          )}

          {/* Quiet banner when the tree changed since the owner last updated a shared link */}
          {treeChangedSinceShare && !showContinueSheetPrompt && !remoteSheetUpdate && (
            <div className="no-print fixed top-[68px] md:top-20 left-1/2 -translate-x-1/2 z-30 w-[min(94vw,470px)] floating-pill rounded-2xl px-4 py-2.5 shadow-lg flex flex-wrap items-center gap-2.5 border border-[#14532D]/20 bg-white">
              <p className="flex-1 min-w-[180px] text-xs text-[#1C1917] leading-snug">
                Your tree has changed. Update the shared link?
              </p>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setInitialEditShareId(shareMeta.lastSharedId ?? null);
                    setActiveModal({ type: 'shareLink' });
                  }}
                  className="h-8 px-3 rounded-full bg-[#14532D] hover:bg-[#166534] text-white text-xs font-semibold cursor-pointer"
                >
                  Update link
                </button>
                <button
                  type="button"
                  onClick={() => setDismissedTreeChanged(true)}
                  className="h-8 px-2.5 rounded-full text-xs font-medium text-[#57544F] hover:bg-[#F4F0E8] cursor-pointer"
                >
                  Later
                </button>
              </div>
            </div>
          )}

          {/* One-time backup reminder after a big import */}
          {showBackupReminder && (
            <div className="no-print fixed top-20 left-1/2 -translate-x-1/2 z-40 w-[min(92vw,460px)] floating-pill rounded-2xl px-4 py-3 shadow-lg flex flex-wrap items-center gap-3">
              <p className="flex-1 min-w-[200px] text-xs text-[#1C1917] leading-snug">
                This tree is saved only in this browser. Keep a backup copy so it is never lost.
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    exportTreeJson(data);
                    setShowBackupReminder(false);
                    showNotice('Backup copy saved');
                  }}
                  className="h-9 px-3.5 rounded-full bg-[#14532D] hover:bg-[#166534] text-white text-xs font-semibold cursor-pointer"
                >
                  Save backup copy
                </button>
                <button
                  type="button"
                  onClick={() => setShowBackupReminder(false)}
                  className="h-9 px-3 rounded-full text-xs font-medium text-[#57544F] hover:bg-[#F4F0E8] cursor-pointer"
                >
                  Not now
                </button>
              </div>
            </div>
          )}

          {/* Bottom-Center Contextual Notices & Floating Tool Dock — Desktop only (minimal eye travel!) */}
          <div className="no-print hidden md:flex fixed bottom-4 left-1/2 -translate-x-1/2 z-30 flex-col items-center gap-2 select-none pointer-events-none">
            {saveError && (
              <div className="pointer-events-auto rounded-2xl px-3.5 py-2 bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#991B1B] shadow-md flex items-center gap-2 max-w-md">
                <span>{saveError}</span>
                <button
                  type="button"
                  onClick={() => setSaveError(null)}
                  aria-label="Dismiss error"
                  className="p-0.5 text-[#991B1B]/70 shrink-0 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
            {(pendingResumeDraft || pendingResumePersonId) && (
              <div className="pointer-events-auto floating-pill rounded-2xl pl-3.5 pr-2 py-2 text-xs text-[#1C1917] flex items-center gap-2 shadow-md">
                <span className="font-medium">Continue where you left off?</span>
                <button
                  type="button"
                  onClick={handleResumeDraft}
                  className="px-2.5 py-1 rounded-lg bg-[#14532D] text-white text-[11px] font-semibold cursor-pointer"
                >
                  Resume
                </button>
                <button
                  type="button"
                  onClick={() => {
                    clearFormDraft();
                    setPendingResumeDraft(null);
                    setPendingResumePersonId(null);
                  }}
                  className="px-2 py-1 rounded-lg text-[#66635E] hover:bg-[#F4F0E8] text-[11px] cursor-pointer"
                >
                  Discard
                </button>
              </div>
            )}
            {removedToast && (
              <div className="pointer-events-auto floating-pill rounded-full pl-3.5 pr-2 py-1.5 text-xs font-medium text-[#1C1917] flex items-center gap-2 shadow-md smooth-500">
                <span>Removed {removedToast}</span>
                <button
                  type="button"
                  onClick={handleUndo}
                  className="px-2.5 py-0.5 rounded-full bg-[#14532D] text-white text-[11px] font-semibold cursor-pointer"
                >
                  {t(lang, 'undo')}
                </button>
              </div>
            )}
            {!removedToast && saveNotice && (
              <div className="pointer-events-auto floating-pill rounded-full px-3.5 py-1.5 text-xs font-medium text-[#14532D] inline-flex items-center gap-1.5 shadow-sm smooth-500">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                <span>{saveNotice}</span>
              </div>
            )}
            {!removedToast && !saveNotice && encouragement && (
              <div className="pointer-events-auto floating-pill rounded-full pl-3.5 pr-2 py-1.5 text-xs font-medium text-[#14532D] flex items-center gap-2 shadow-sm smooth-500">
                <span>{encouragement.text}</span>
                <button
                  type="button"
                  onClick={() => setEncouragementState(dismissEncouragement(encouragement.id))}
                  aria-label="Dismiss message"
                  className="w-6 h-6 rounded-full flex items-center justify-center text-[#14532D]/70 hover:bg-[#ECFDF5] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
            <nav
              aria-label="Canvas tools"
              className="pointer-events-auto floating-pill h-11 rounded-full px-1.5 flex items-center gap-1"
            >
              {/* Center Recenter button — automatically highlights gently when zoomed or panned away! */}
              <button
                type="button"
                onClick={() => {
                  if (selectedId) focusPerson(null);
                  setRecenterNonce((n) => n + 1);
                }}
                title="Recenter whole family tree"
                aria-label="Recenter tree"
                className={`h-9 px-3.5 rounded-full flex items-center justify-center gap-1.5 text-xs font-medium cursor-pointer smooth-500 whitespace-nowrap ${
                  isViewOffCenter
                    ? 'bg-[#EAF3EE] border border-[#14532D]/30 text-[#14532D] shadow-2xs'
                    : 'text-[#57544F] border border-transparent hover:bg-[#F4F0E8]'
                }`}
              >
                <Crosshair className="w-4 h-4" />
                <span>Recenter</span>
              </button>


              {selectedId && (
                <>
                  <span className="h-4 w-px bg-[#E5E5E0] mx-0.5" aria-hidden="true" />
                  <button
                    type="button"
                    onClick={() => setDirectLineOnly((v) => !v)}
                    title="Show only this person's family line"
                    aria-pressed={directLineOnly}
                    className={`h-9 px-3 rounded-full flex items-center gap-1.5 text-xs font-medium whitespace-nowrap cursor-pointer smooth-500 ${
                      directLineOnly
                        ? 'bg-[#14532D] text-white'
                        : 'text-[#1C1917] hover:bg-[#F4F0E8]'
                    }`}
                  >
                    <GitFork className="w-4 h-4" />
                    <span className="hidden sm:inline">Only This Line</span>
                  </button>
                </>
              )}

              {isEditMode && (
                <>
                  <span className="h-4 w-px bg-[#E5E5E0] mx-0.5" aria-hidden="true" />
                  <button
                    type="button"
                    onClick={handleUndo}
                    disabled={past.length === 0}
                    title="Undo (Ctrl+Z)"
                    aria-label="Undo last change"
                    className="w-9 h-9 rounded-full flex items-center justify-center text-[#44403C] hover:bg-[#F4F0E8] disabled:opacity-35 cursor-pointer"
                  >
                    <Undo2 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={handleRedo}
                    disabled={future.length === 0}
                    title="Redo (Ctrl+Y)"
                    aria-label="Redo change"
                    className="w-9 h-9 rounded-full flex items-center justify-center text-[#44403C] hover:bg-[#F4F0E8] disabled:opacity-35 cursor-pointer"
                  >
                    <Redo2 className="w-4 h-4" />
                  </button>
                </>
              )}
            </nav>
          </div>

          {/* Quiet Bottom-Left Love/Share & Maker Credit (hidden when drawer is open on mobile!) */}
          <div className={`no-print fixed bottom-4 left-4 z-20 hidden sm:flex items-center gap-2.5 floating-pill rounded-full pl-4 pr-1 h-11 text-xs text-[#57544F] select-none ${selectedId ? 'md:flex' : ''}`}>
            <span>Love this? Share with friends</span>
            <button
              type="button"
              onClick={handleShareApp}
              title="Share ApnaParivar with friends & family"
              aria-label="Share ApnaParivar"
              className="h-9 px-5 rounded-full bg-[#14532D] hover:bg-[#166534] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Share2 className="w-4 h-4" />
              Share
            </button>
          </div>

          {/* Gentle first-time whisper hint (disappears forever after first tap — desktop only) */}
          {showTapHint && !selectedId && (
            <div className="no-print hidden md:block fixed bottom-[68px] left-1/2 -translate-x-1/2 z-20 pointer-events-none">
              <div className="px-3.5 py-1.5 rounded-full bg-[#1C1917]/82 text-white text-[11px] font-medium shadow-sm whitespace-nowrap backdrop-blur-[4px]">
                Tap any person to see their family line
              </div>
            </div>
          )}

          {/* Single Unified Person Profile Sheet (Desktop side drawer / Mobile flush bottom sheet with peek & full snap heights) */}
          <MemberDrawer
            data={data}
            personId={(isMobileViewport ? !mobileSheetMode : !desktopProfileOpen) ? null : selectedId}
            roleMode={roleMode}
            selection={selection}
            showDemoBanner={showDemoBanner}
            pinnedMeId={validPinnedMeId}
            lang={lang}
            mobileSheetMode={isMobileViewport ? (mobileSheetMode ?? 'peek') : 'full'}
            onChangeMobileSheetMode={(m) => setMobileSheetMode(m)}
            onShowFamilyTree={(id) => {
              setSelectedId(id);
              setDirectLineOnly(true);
              setMobileSheetMode(null);
              setShowLineRequest({
                personId: id,
                mode: validPinnedMeId === id ? 'me' : 'line',
                nonce: Date.now(),
              });
            }}
            onTogglePinMe={handleTogglePinMe}
            onClose={() => {
              if (isMobileViewport) {
                setMobileSheetMode(null);
              } else {
                setDesktopProfileOpen(false);
              }
            }}
            onJumpToPerson={(id) => {
              if (isMobileViewport) {
                setSelectedId(id);
                setScrollToPersonRequest({ personId: id, nonce: Date.now() });
              } else {
                focusPerson(id, true);
              }
            }}
            onDownloadPersonTree={(id) => {
              setSelectedId(id);
              openPrintPreview('direct');
            }}
            onQuickUpdatePhoto={handleQuickUpdatePhoto}
            onQuickUpdateCover={handleQuickUpdateCover}
            onQuickRename={handleQuickRename}
            onOpenEdit={(id) => ensureEditModeThen(() => setActiveModal({ type: 'editMember', personId: id }))}
            onOpenAddParents={(id) => ensureEditModeThen(() => setActiveModal({ type: 'addParents', personId: id }))}
            onOpenAddSpouse={(id) => ensureEditModeThen(() => setActiveModal({ type: 'addSpouse', personId: id }))}
            onOpenAddChildren={(id) => ensureEditModeThen(() => setActiveModal({ type: 'addChildren', personId: id }))}
            onDuplicateSibling={(id) => ensureEditModeThen(() => handleDuplicateSibling(id))}
            onDeletePerson={handleDeletePerson}
            onAddAlbumPhoto={handleAddAlbumPhoto}
            onRemoveAlbumPhoto={handleRemoveAlbumPhoto}
            onSubmitSuggestion={handleSubmitSuggestion}
          />
        </>
      )}

      {/* Active Modals */}
      {activeModal.type === 'createMember' && (
        <MemberFormModal
          mode="create"
          data={data}
          initialDraft={activeModal.draft as Partial<MemberFormPayload>}
          onDraftChange={(vals) => handleSaveDraft('createMember', undefined, vals)}
          onClearDraft={clearFormDraft}
          onSave={handleCreateMember}
          onClose={() => setActiveModal({ type: 'none' })}
        />
      )}

      {activeModal.type === 'editMember' && data.people[activeModal.personId] && (
        <MemberFormModal
          mode="edit"
          data={data}
          initial={data.people[activeModal.personId]}
          initialDraft={activeModal.draft as Partial<MemberFormPayload>}
          onDraftChange={(vals) => handleSaveDraft('editMember', activeModal.personId, vals)}
          onClearDraft={clearFormDraft}
          onSave={(payload) => handleEditMember(activeModal.personId, payload)}
          onClose={() => setActiveModal({ type: 'none' })}
        />
      )}

      {activeModal.type === 'addParents' && data.people[activeModal.personId] && (
        <AddParentsModal
          child={data.people[activeModal.personId]}
          initialDraft={activeModal.draft}
          onDraftChange={(vals) => handleSaveDraft('addParents', activeModal.personId, vals)}
          onClearDraft={clearFormDraft}
          onSave={(payload) => handleAddParents(activeModal.personId, payload)}
          onClose={() => setActiveModal({ type: 'none' })}
        />
      )}

      {activeModal.type === 'addSpouse' && data.people[activeModal.personId] && (
        <AddSpouseModal
          data={data}
          target={data.people[activeModal.personId]}
          existingUnionCount={getUnionsForPerson(data, activeModal.personId).length}
          initialDraft={activeModal.draft}
          onDraftChange={(vals) => handleSaveDraft('addSpouse', activeModal.personId, vals)}
          onClearDraft={clearFormDraft}
          onSave={(payload) => handleAddSpouse(activeModal.personId, payload)}
          onClose={() => setActiveModal({ type: 'none' })}
        />
      )}

      {activeModal.type === 'addChildren' && data.people[activeModal.personId] && (
        <AddChildrenModal
          data={data}
          parentPersonId={activeModal.personId}
          initialDraft={activeModal.draft}
          onDraftChange={(vals) => handleSaveDraft('addChildren', activeModal.personId, vals)}
          onClearDraft={clearFormDraft}
          onSave={(unionId, kids) => handleAddChildren(activeModal.personId, unionId, kids)}
          onClose={() => setActiveModal({ type: 'none' })}
        />
      )}

      {activeModal.type === 'printPreview' && (
        <PrintPreviewModal
          data={data}
          generations={generations}
          selection={selection}
          initialScope={activeModal.scope}
          preparedFor={preparedFor}
          onChangePreparedFor={(text) => {
            setPreparedFor(text);
            savePreparedFor(text);
          }}
          onClose={() => setActiveModal({ type: 'none' })}
        />
      )}

      {activeModal.type === 'suggestions' && (
        <SuggestionsModal
          suggestions={suggestions}
          onApprove={handleApproveSuggestion}
          onDismiss={handleDismissSuggestion}
          onClose={() => setActiveModal({ type: 'none' })}
        />
      )}


      {activeModal.type === 'shareLink' && (
        <ShareLinkModal
          data={data}
          preparedFor={preparedFor}
          isSignedIn={Boolean(googleUser)}
          initialEditShareId={initialEditShareId}
          onRenameTreeTitle={handleRenameTreeTitle}
          onShareSaved={(shareId) => {
            const nextMeta = saveShareMeta({
              lastSharedId: shareId,
              lastSharedSignature: computeTreeSignature(data),
            });
            setShareMeta(nextMeta);
            setDismissedTreeChanged(false);
          }}
          onInboxSeen={() => {
            const nextMeta = saveShareMeta({ lastSeenInboxAt: Date.now() });
            setShareMeta(nextMeta);
            setShareInboxCount(0);
          }}
          onSignIn={async () => {
            const res = await signInWithGoogle();
            setGoogleUser(res.user);
            setGoogleToken(res.accessToken);
          }}
          onClose={() => {
            setInitialEditShareId(null);
            setActiveModal({ type: 'none' });
          }}
        />
      )}

      {activeModal.type === 'googleSheets' && (
        <GoogleSheetsModal
          user={googleUser}
          accessToken={googleToken}
          currentTree={data}
          highlightSignIn={highlightSignIn}
          onSignIn={async () => {
            const res = await signInWithGoogle();
            setGoogleUser(res.user);
            setGoogleToken(res.accessToken);
            return res.accessToken;
          }}
          onSignOut={() => {
            setActiveModal({ type: 'none' });
            setShowSignOutConfirm(true);
          }}
          onTokenExpired={() => {
            clearGoogleAccessToken();
            setGoogleToken(null);
          }}
          onLoadTree={(nextTree, tabName, notes) => {
            nextTree.treeTitle = deriveFamilyTitleFromSheet(nextTree, tabName);
            setPast((h) => [...h.slice(-24), data]);
            setFuture([]);
            setData(nextTree);
            setCollapsedUnionIds(new Set());
            setTreeResetKey((k) => k + 1);
            setRecenterNonce((n) => n + 1);
            focusPerson(null);
            setLastGoogleSavedSig(computeTreeSignature(nextTree));
            setLastGoogleSavedAt(nextTree.updatedAt || new Date().toISOString());
            setRemoteSheetUpdate(null);
            setDismissedContinueSheet(true);
            showNotice(
              notes.length > 0
                ? `Loaded “${tabName}” (${notes.length} note${notes.length === 1 ? '' : 's'} checked)`
                : `Loaded “${tabName}” from Google Sheets`
            );
          }}
          onSavedToSheet={(_tabName, updatedAt) => {
            setLastGoogleSavedSig(computeTreeSignature(dataRef.current));
            setLastGoogleSavedAt(updatedAt);
            setRemoteSheetUpdate(null);
          }}
          onNotify={showNotice}
          onClose={() => setActiveModal({ type: 'none' })}
        />
      )}

      {activeModal.type === 'quickAddSearch' && (
        <QuickAddFromSearchModal
          data={data}
          initialName={activeModal.initialName}
          onSave={handleQuickAddFromSearch}
          onSelectExisting={(id) => focusPerson(id)}
          onClose={() => setActiveModal({ type: 'none' })}
        />
      )}

      {activeModal.type === 'familyTools' && (
        <FamilyToolsModal
          data={data}
          initialTab={activeModal.tab}
          initialFromId={selectedId}
          onJumpToPerson={(id) => focusPerson(id)}
          onClose={() => setActiveModal({ type: 'none' })}
        />
      )}

      {activeModal.type === 'spreadsheetImport' && (
        <SpreadsheetImportModal
          currentTitle={data.treeTitle}
          onImportTree={handleImportSpreadsheetTree}
          onClose={() => setActiveModal({ type: 'none' })}
        />
      )}

      {activeModal.type === 'starterWizard' && (
        <StarterTreeWizardModal
          onCreateTree={handleCreateStarterTree}
          onCancel={() => setActiveModal({ type: 'none' })}
        />
      )}

      {activeModal.type === 'feedback' && (
        <FeedbackModal onClose={() => setActiveModal({ type: 'none' })} />
      )}

      {/* Hidden Multi-Page Vector Staircase Print Output */}
      {/* One unified ☰ Menu everywhere (desktop & mobile) */}
      <MobileMenuDrawer
        open={mobileMenuOpen}
        onClose={() => setMobileMenuOpen(false)}
        mode="owner"
        appVersion={APP_VERSION}
        lang={lang}
        onChangeLang={(next) => {
          setLang(next);
          saveAppLang(next);
        }}
        isEditMode={isEditMode}
        openSuggestionsCount={openSuggestionsCount}
        shareInboxCount={shareInboxCount}
        hasUnsavedSheetChanges={hasUnsavedSheetChanges}
        googleUser={googleUser}
        highlightSignIn={highlightSignIn}
        canInstallApp={Boolean(installAppFn)}
        hasPinnedMe={Boolean(validPinnedMeId)}
        pinnedMeName={validPinnedMeId ? data.people[validPinnedMeId]?.name : null}
        cardStyleCompact={namesOnly}
        onChangeCardStyle={handleToggleNamesOnly}
        onGoToMe={handleGoToMe}
        onInstallApp={() => installAppFn?.()}
        onGoogleSignIn={async () => {
          const res = await signInWithGoogle();
          setGoogleUser(res.user);
          setGoogleToken(res.accessToken);
          showNotice('Signed in with Google');
          // Silently check Google Drive for existing saved family trees so user never gets stuck on the demo template
          if (res.accessToken) {
            setCheckingDriveOnSignIn(true);
            try {
              const sheetId = await findAppSpreadsheet(res.accessToken);
              if (sheetId) {
                const meta = await fetchSpreadsheetMetadata(res.accessToken, sheetId);
                if (meta && meta.tabs.length > 0) {
                  setFoundDriveSheets({ spreadsheetId: sheetId, tabs: meta.tabs });
                }
              }
            } catch {
              // Stay quiet if Drive check fails — user can still open Google Sheets from the menu
            } finally {
              setCheckingDriveOnSignIn(false);
            }
          }
        }}
        onGoogleSignOut={() => {
          setMobileMenuOpen(false);
          setShowSignOutConfirm(true);
        }}
        onOpenGoogleSheets={() => setActiveModal({ type: 'googleSheets' })}
        onOpenShareLink={() => {
          if (!googleUser) {
            triggerHighlightSignIn();
            showNotice('Sign in with Google to share a view-only link');
            return;
          }
          setInitialEditShareId(null);
          setActiveModal({ type: 'shareLink' });
        }}
        onOpenDownload={() => openPrintPreview(selectedId ? 'direct' : 'full')}
        onOpenPrint={() => openPrintPreview(selectedId ? 'direct' : 'full')}
        onOpenSpreadsheetImport={() => setActiveModal({ type: 'spreadsheetImport' })}
        onSaveBackupCopy={handleMakeOwnCopy}
        onOpenRelationshipFinder={() => setActiveModal({ type: 'familyTools', tab: 'relationship' })}
        onOpenDates={() => setActiveModal({ type: 'familyTools', tab: 'dates' })}
        onOpenRestoreBackup={() => uploadInputRef.current?.click()}
        onOpenSuggestions={() => setActiveModal({ type: 'suggestions' })}
        onOpenQuickStart={() => setShowQuickStart(true)}
        onOpenGuide={() => setShowGuide(true)}
        onShareApp={() => void handleShareApp()}
        onStartBlankTree={() => {
          setPast((h) => [...h.slice(-24), data]);
          setFuture([]);
          setData({
            treeTitle: 'Family Tree',
            version: 1,
            updatedAt: new Date().toISOString(),
            people: {},
            unions: {},
          });
          setCollapsedUnionIds(new Set());
          setTreeResetKey((k) => k + 1);
          setRecenterNonce((n) => n + 1);
          focusPerson(null);
          showNotice('Blank tree ready — Undo anytime');
        }}
        onResetSample={handleResetSample}
      />

      {/* Safe Non-Intrusive PWA Update Banner */}
      <PWAUpdateBanner onInstallAvailabilityChange={(fn) => setInstallAppFn(() => fn)} />

      {/* One-time Quick Start Guide with smooth glide-to-Settings animation */}
      {showQuickStart && (
        <QuickStartModal
          targetButtonRef={settingsButtonRef}
          onExplore={() => {
            try {
              localStorage.setItem('family_tree_v1_quickstart_seen', '1');
            } catch {
              // ignore
            }
          }}
          onStartEditing={() => {
            try {
              localStorage.setItem('family_tree_v1_quickstart_seen', '1');
            } catch {
              // ignore
            }
            setActiveModal({ type: 'starterWizard' });
          }}
          onOpenSpreadsheet={() => {
            try {
              localStorage.setItem('family_tree_v1_quickstart_seen', '1');
            } catch {
              // ignore
            }
            setActiveModal({ type: 'spreadsheetImport' });
          }}
          onCloseComplete={(glided) => {
            setShowQuickStart(false);
            if (glided) {
              setPulseSettingsBtn(true);
              showNotice('Find Quick Guide anytime in Menu');
              window.setTimeout(() => setPulseSettingsBtn(false), 2100);
            }
          }}
        />
      )}

      {/* Calm in-app Exit Confirmation Dialog for accidental phone Back presses */}
      {showExitConfirm && (
        <div
          className="fixed inset-0 z-[70] bg-black/40 backdrop-blur-[2px] flex items-center justify-center p-4 no-print"
          role="dialog"
          aria-modal="true"
          aria-labelledby="exit-confirm-title"
          onClick={() => setShowExitConfirm(false)}
        >
          <div
            className="w-full max-w-xs bg-white rounded-3xl border border-[#E5E5E0] shadow-xl p-5 text-center space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="space-y-1.5">
              <h2 id="exit-confirm-title" className="font-display text-lg font-semibold text-[#1C1917]">
                Leave ApnaParivar?
              </h2>
              <p className="text-xs text-[#66635E] leading-relaxed">
                Your family tree is saved safely on this device.
              </p>
            </div>
            <div className="flex gap-2.5">
              <button
                type="button"
                onClick={() => setShowExitConfirm(false)}
                className="flex-1 h-11 rounded-2xl bg-[#14532D] hover:bg-[#166534] text-white text-sm font-semibold cursor-pointer"
              >
                Stay
              </button>
              <button
                type="button"
                onClick={() => {
                  allowingExitRef.current = true;
                  setShowExitConfirm(false);
                  window.history.go(-2);
                }}
                className="flex-1 h-11 rounded-2xl border border-[#D4D4CE] bg-white hover:bg-[#F5F5F1] text-[#1C1917] text-sm font-semibold cursor-pointer"
              >
                Exit
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Gentle confirmation before switching "This is me" pin from one person to another */}
      {pendingPinPersonId && data.people[pendingPinPersonId] && validPinnedMeId && data.people[validPinnedMeId] && (
        <div
          className="fixed inset-0 z-[70] bg-black/40 backdrop-blur-[2px] flex items-center justify-center p-4 no-print"
          role="dialog"
          aria-modal="true"
          onClick={() => setPendingPinPersonId(null)}
        >
          <div
            className="w-full max-w-xs bg-white rounded-3xl border border-[#E5E5E0] shadow-xl p-5 text-center space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="space-y-1.5">
              <h2 className="font-display text-lg font-semibold text-[#1C1917]">
                Change your pin?
              </h2>
              <p className="text-xs text-[#66635E] leading-relaxed">
                You are already pinned as <strong className="text-[#1C1917]">{data.people[validPinnedMeId].name}</strong>. Change to <strong className="text-[#1C1917]">{data.people[pendingPinPersonId].name}</strong>?
              </p>
            </div>
            <div className="flex gap-2.5">
              <button
                type="button"
                onClick={() => applyPinMe(pendingPinPersonId)}
                className="flex-1 h-11 rounded-2xl bg-[#14532D] hover:bg-[#166534] text-white text-sm font-semibold cursor-pointer"
              >
                Change
              </button>
              <button
                type="button"
                onClick={() => setPendingPinPersonId(null)}
                className="flex-1 h-11 rounded-2xl border border-[#D4D4CE] bg-white hover:bg-[#F5F5F1] text-[#1C1917] text-sm font-semibold cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Safe Sign-out Confirmation (warns if Google Sheets has unsaved edits + resets cleanly to Example family) */}
      {showSignOutConfirm && (
        <div
          className="fixed inset-0 z-[75] bg-black/40 backdrop-blur-[2px] flex items-center justify-center p-4 no-print"
          role="dialog"
          aria-modal="true"
          onClick={() => setShowSignOutConfirm(false)}
        >
          <div
            className="w-full max-w-xs bg-white rounded-3xl border border-[#E5E5E0] shadow-xl p-5 text-center space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="space-y-1.5">
              <h2 className="font-display text-lg font-semibold text-[#1C1917]">
                Sign out?
              </h2>
              <p className="text-xs text-[#66635E] leading-relaxed">
                {hasUnsavedSheetChanges
                  ? 'You have changes not saved to Google Sheets yet. Save them first, or sign out and reset this device to the example family.'
                  : 'Signing out clears your saved tree from this browser and shows the example family again.'}
              </p>
            </div>
            <div className="flex flex-col gap-2">
              {hasUnsavedSheetChanges && (
                <button
                  type="button"
                  onClick={() => {
                    setShowSignOutConfirm(false);
                    setActiveModal({ type: 'googleSheets' });
                  }}
                  className="w-full h-11 rounded-2xl bg-[#14532D] hover:bg-[#166534] text-white text-sm font-semibold cursor-pointer"
                >
                  Save to Sheets first
                </button>
              )}
              <button
                type="button"
                onClick={() => void performSignOutCleanup()}
                className="w-full h-11 rounded-2xl border border-[#FECACA] bg-[#FEF2F2] text-[#991B1B] hover:bg-[#FEE2E2] text-sm font-semibold cursor-pointer transition-colors"
              >
                Sign out &amp; reset
              </button>
              <button
                type="button"
                onClick={() => setShowSignOutConfirm(false)}
                className="w-full h-11 rounded-2xl border border-[#D4D4CE] bg-white hover:bg-[#F5F5F1] text-[#1C1917] text-sm font-medium cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Calm pause overlay while checking Google Drive right after Sign-In */}
      {checkingDriveOnSignIn && (
        <div
          className="fixed inset-0 z-[76] bg-black/35 backdrop-blur-[2px] flex items-center justify-center p-4 no-print"
          role="status"
          aria-live="polite"
        >
          <div className="w-full max-w-xs bg-white rounded-3xl border border-[#E5E5E0] shadow-xl p-6 text-center space-y-3">
            <div className="w-9 h-9 mx-auto rounded-full border-2 border-[#14532D]/20 border-t-[#14532D] animate-spin" />
            <h2 className="font-display text-lg font-semibold text-[#1C1917]">
              Checking your Google Drive…
            </h2>
            <p className="text-xs text-[#66635E] leading-relaxed">
              Looking for any saved family tree in your Google Sheets.
            </p>
          </div>
        </div>
      )}

      {/* Clean prompt when saved family tree(s) are found in Google Drive after Sign-In */}
      {foundDriveSheets && !checkingDriveOnSignIn && (
        <div
          className="fixed inset-0 z-[76] bg-black/40 backdrop-blur-[2px] flex items-center justify-center p-4 no-print"
          role="dialog"
          aria-modal="true"
          onClick={() => setFoundDriveSheets(null)}
        >
          <div
            className="w-full max-w-sm bg-white rounded-3xl border border-[#E5E5E0] shadow-xl p-6 text-center space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="space-y-1.5">
              <h2 className="font-display text-xl font-semibold text-[#1C1917]">
                {foundDriveSheets.tabs.length === 1
                  ? 'We found your family tree'
                  : `We found ${foundDriveSheets.tabs.length} saved family trees`}
              </h2>
              <p className="text-xs text-[#66635E] leading-relaxed">
                Do you want to load your saved tree from Google Drive, or stay on the example family for now?
              </p>
            </div>
            <div className="flex flex-col gap-2 max-h-56 overflow-y-auto">
              {foundDriveSheets.tabs.map((tab, idx) => (
                <button
                  key={tab.sheetId}
                  type="button"
                  disabled={loadingRemoteSheet}
                  onClick={() => void handleLoadRemoteSheetLatest(foundDriveSheets.spreadsheetId, tab.title)}
                  className={`w-full min-h-[44px] px-4 py-2.5 rounded-2xl text-sm font-semibold cursor-pointer transition-colors disabled:opacity-60 ${
                    idx === 0
                      ? 'bg-[#14532D] hover:bg-[#166534] text-white shadow-xs'
                      : 'bg-[#F2F8F4] hover:bg-[#E5F1E9] border border-[#14532D]/25 text-[#14532D]'
                  }`}
                >
                  {loadingRemoteSheet ? 'Loading…' : `Load “${tab.title}”`}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setFoundDriveSheets(null)}
              className="w-full h-10 rounded-2xl border border-[#D4D4CE] bg-white hover:bg-[#F5F5F1] text-[#44403C] text-xs font-medium cursor-pointer"
            >
              Keep example family for now
            </button>
          </div>
        </div>
      )}

      {/* Calm 1-tap prompt when editing on top of the Example family */}
      {showStartOwnPrompt && (
        <div
          className="fixed inset-0 z-[75] bg-black/40 backdrop-blur-[2px] flex items-center justify-center p-4 no-print"
          role="dialog"
          aria-modal="true"
          onClick={() => setShowStartOwnPrompt(false)}
        >
          <div
            className="w-full max-w-xs bg-white rounded-3xl border border-[#E5E5E0] shadow-xl p-5 text-center space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="space-y-1.5">
              <h2 className="font-display text-lg font-semibold text-[#1C1917]">
                Start your own tree?
              </h2>
              <p className="text-xs text-[#66635E] leading-relaxed">
                This is an example family. Clear the sample names to start fresh, or keep editing this example.
              </p>
            </div>
            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={() => {
                  setShowStartOwnPrompt(false);
                  setPast((h) => [...h.slice(-24), data]);
                  setFuture([]);
                  setData({
                    treeTitle: 'Family Tree',
                    version: 1,
                    updatedAt: new Date().toISOString(),
                    people: {},
                    unions: {},
                  });
                  setCollapsedUnionIds(new Set());
                  focusPerson(null);
                  setRoleMode('master');
                  setActiveModal({ type: 'starterWizard' });
                }}
                className="w-full h-11 rounded-2xl bg-[#14532D] hover:bg-[#166534] text-white text-sm font-semibold cursor-pointer"
              >
                Start my own family
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowStartOwnPrompt(false);
                  switchModeSmoothly('master', undefined, 'You are editing');
                }}
                className="w-full h-11 rounded-2xl border border-[#D4D4CE] bg-white hover:bg-[#F5F5F1] text-[#1C1917] text-sm font-medium cursor-pointer"
              >
                Keep editing example
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
