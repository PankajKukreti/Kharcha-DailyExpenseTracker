import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { User } from 'firebase/auth';
import {
  Copy,
  Lock,
  LogOut,
  Menu,
  MessageSquare,
  Pin,
  Search,
  UserCheck,
  X,
} from 'lucide-react';
import { FamilyTreeData } from '../types/family';
import {
  BIG_FAMILY_SIZE,
  computeBranchThemes,
  computeGenerations,
  computeSelectionContext,
  computeTreeLayout,
  formatFullName,
  getParentIds,
  getSearchRelationHint,
  getSpouseSummary,
  normalizeSearchName,
  setCompactCards,
} from '../utils/lineage';
import { getShortRelationLabel } from '../utils/relationships';
import {
  ShareDoc,
  addComment,
  checkDownloadPassword,
  forgetViewPassword,
  getMyCopyRequestStatus,
  loadShare,
  openShare,
  recallViewPassword,
  rememberViewPassword,
  submitCopyRequest,
} from '../utils/shareStore';
import {
  initGoogleAuth,
  signInViewerWithGoogle,
  signOutGoogle,
} from '../utils/googleAuth';
import { loadPinnedPersonId, savePinnedPersonId } from '../utils/storage';
import { downloadFamilyTreePng } from '../utils/pngExport';
import { TreeCanvas } from './TreeCanvas';
import { MobileTreeView } from './MobileTreeView';
import { MobileMenuDrawer } from './MobileMenuDrawer';
import { ModalFrame, PrintPreviewModal } from './Modals';

const noop = () => undefined;

/**
 * View-only page for a private share link (?family=<id>).
 * - Email-invited links require Google Sign-In matching allowedEmails AND the view password.
 * - One unified ☰ Menu everywhere (same sections & order as the main app).
 * - Mobile: search highlights name (never pops comment box), first tap highlights & opens a bottom sheet,
 *   download always asks for the download password, PDF is encrypted with that same password.
 * - Lock button forgets the saved view password on this device.
 */
export function SharedTreeViewer({ shareId }: { shareId: string }) {
  const [docData, setDocData] = useState<ShareDoc | null>(null);
  const [status, setStatus] = useState<'loading' | 'missing' | 'locked' | 'open' | 'error'>('loading');
  const [viewerUser, setViewerUser] = useState<User | null>(null);
  const [emailErr, setEmailErr] = useState<string | null>(null);
  const [signingIn, setSigningIn] = useState(false);

  const [password, setPassword] = useState('');
  const [wrongPw, setWrongPw] = useState(false);
  const [checking, setChecking] = useState(false);
  const [tree, setTree] = useState<FamilyTreeData | null>(null);
  const [preparedFor, setPreparedFor] = useState('');

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showProfileCard, setShowProfileCard] = useState(false);
  const [tapSheetPersonId, setTapSheetPersonId] = useState<string | null>(null);
  const [focusRequest, setFocusRequest] = useState<{ personId: string | null; nonce: number; withDrawer?: boolean } | null>(null);
  const [scrollToPersonRequest, setScrollToPersonRequest] = useState<{ personId: string; nonce: number } | null>(null);
  const [showLineRequest, setShowLineRequest] = useState<{ personId: string; mode: 'me' | 'line'; nonce: number } | null>(null);

  const [query, setQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(() => window.innerWidth < 768);
  const [menuOpen, setMenuOpen] = useState(false);
  const [pinnedMeId, setPinnedMeId] = useState<string | null>(() => loadPinnedPersonId(`share_${shareId}`));

  const [downloadUnlocked, setDownloadUnlocked] = useState(false);
  const [enteredDownloadPw, setEnteredDownloadPw] = useState('');
  const [askDownloadPw, setAskDownloadPw] = useState(false);
  const [downloadPw, setDownloadPw] = useState('');
  const [downloadPwWrong, setDownloadPwWrong] = useState(false);
  const [showPreview, setShowPreview] = useState(false);

  const [showComment, setShowComment] = useState(false);
  const [commentName, setCommentName] = useState('');
  const [commentAbout, setCommentAbout] = useState('');
  const [commentText, setCommentText] = useState('');
  const [commentState, setCommentState] = useState<'idle' | 'sending' | 'sent' | 'failed'>('idle');

  const [copyStatus, setCopyStatus] = useState<'none' | 'pending' | 'approved'>('none');
  const [copyNotice, setCopyNotice] = useState<string | null>(null);
  const noticeTimerRef = useRef<number | null>(null);

  const showToast = useCallback((msg: string) => {
    setCopyNotice(msg);
    if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = window.setTimeout(() => setCopyNotice(null), 2800);
  }, []);

  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    const unsub = initGoogleAuth((session) => {
      setViewerUser(session?.user ?? null);
      setEmailErr(null);
    });
    return () => unsub();
  }, []);

  const allowedEmails = useMemo(
    () => (docData?.allowedEmails || []).map((e) => e.trim().toLowerCase()).filter(Boolean),
    [docData]
  );
  const requiresEmailGate = allowedEmails.length > 0;
  const viewerEmail = viewerUser?.email?.trim().toLowerCase() || '';
  const emailAuthorized = !requiresEmailGate || (Boolean(viewerEmail) && allowedEmails.includes(viewerEmail));

  const unlock = useCallback(
    async (d: ShareDoc, pw: string, remember: boolean) => {
      const payload = await openShare(d, pw);
      if (!payload) return false;
      setTree(payload.tree);
      setPreparedFor(payload.preparedFor || '');
      if (remember) rememberViewPassword(shareId, pw);
      document.title = `${payload.tree.treeTitle || 'Family Tree'} — ApnaParivar`;
      setStatus('open');
      return true;
    },
    [shareId]
  );

  // Load share metadata
  useEffect(() => {
    (async () => {
      try {
        const d = await loadShare(shareId);
        if (!d) {
          setStatus('missing');
          return;
        }
        setDocData(d);
        const needsEmail = Boolean(d.allowedEmails && d.allowedEmails.length > 0);
        if (!needsEmail) {
          const saved = recallViewPassword(shareId);
          if (saved && (await unlock(d, saved, false))) return;
          if (saved) forgetViewPassword(shareId);
        }
        setStatus('locked');
      } catch {
        setStatus('error');
      }
    })();
  }, [shareId, unlock]);

  // If email gate is active and user signs in with an authorized email, try auto-unlocking saved password
  useEffect(() => {
    if (status !== 'locked' || !docData || !requiresEmailGate || !emailAuthorized) return;
    const saved = recallViewPassword(shareId);
    if (!saved) return;
    void (async () => {
      const ok = await unlock(docData, saved, false);
      if (!ok) forgetViewPassword(shareId);
    })();
  }, [status, docData, requiresEmailGate, emailAuthorized, shareId, unlock]);

  // Load viewer's own copy-request status (never reveals silent declines)
  useEffect(() => {
    if (status !== 'open' || !requiresEmailGate || !viewerUser || !emailAuthorized) {
      setCopyStatus('none');
      return;
    }
    void getMyCopyRequestStatus(shareId)
      .then((s) => setCopyStatus(s))
      .catch(() => setCopyStatus('none'));
  }, [status, requiresEmailGate, viewerUser, emailAuthorized, shareId]);

  // No copying: block selecting, right-click, copy / save / print shortcuts (until download is unlocked)
  useEffect(() => {
    if (status !== 'open') return;
    const onKey = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      const typing = (e.target as HTMLElement)?.closest('input, textarea');
      if ((e.ctrlKey || e.metaKey) && ['c', 'x', 's', 'p', 'a'].includes(k) && !typing) {
        if (k === 'p' && downloadUnlocked) return;
        e.preventDefault();
      }
    };
    const onCopy = (e: ClipboardEvent) => {
      const typing = (e.target as HTMLElement)?.closest?.('input, textarea');
      if (!typing) e.preventDefault();
    };
    const onMenu = (e: MouseEvent) => e.preventDefault();
    window.addEventListener('keydown', onKey, true);
    document.addEventListener('copy', onCopy, true);
    document.addEventListener('contextmenu', onMenu, true);
    return () => {
      window.removeEventListener('keydown', onKey, true);
      document.removeEventListener('copy', onCopy, true);
      document.removeEventListener('contextmenu', onMenu, true);
    };
  }, [status, downloadUnlocked]);

  // Step-by-step phone Back button inside the viewer
  const backRef = useRef({
    menuOpen: false,
    showPreview: false,
    askDownloadPw: false,
    showComment: false,
    tapSheetPersonId: null as string | null,
    showProfileCard: false,
    selectedId: null as string | null,
  });

  useEffect(() => {
    backRef.current = {
      menuOpen,
      showPreview,
      askDownloadPw,
      showComment,
      tapSheetPersonId,
      showProfileCard,
      selectedId,
    };
  }, [menuOpen, showPreview, askDownloadPw, showComment, tapSheetPersonId, showProfileCard, selectedId]);

  useEffect(() => {
    if (status !== 'open') return;
    if (!(window.history.state as { apViewerGuard?: boolean } | null)?.apViewerGuard) {
      window.history.pushState({ apViewerGuard: true }, '');
    }
    const onPop = () => {
      const s = backRef.current;
      if (s.showPreview) setShowPreview(false);
      else if (s.askDownloadPw) setAskDownloadPw(false);
      else if (s.showComment) setShowComment(false);
      else if (s.menuOpen) setMenuOpen(false);
      else if (s.showProfileCard) setShowProfileCard(false);
      else if (s.tapSheetPersonId) setTapSheetPersonId(null);
      else if (s.selectedId) {
        setSelectedId(null);
        setFocusRequest({ personId: null, nonce: Date.now() });
      } else {
        return;
      }
      window.history.pushState({ apViewerGuard: true }, '');
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, [status]);

  const data = tree;
  const generations = useMemo(() => (data ? computeGenerations(data) : {}), [data]);
  const isBig = data
    ? Object.keys(data.people).length >= BIG_FAMILY_SIZE || Math.max(0, ...Object.values(generations)) > 4
    : false;

  const branchThemes = useMemo(() => (data ? computeBranchThemes(data, generations) : {}), [data, generations]);
  const selection = useMemo(
    () => (data ? computeSelectionContext(data, selectedId, generations) : null),
    [data, selectedId, generations]
  );
  const layout = useMemo(() => {
    setCompactCards(isBig, isBig);
    return data && selection
      ? computeTreeLayout(data, generations, new Set(), false, selection, branchThemes)
      : null;
  }, [data, generations, selection, branchThemes, isBig]);

  const validPinnedMeId = pinnedMeId && data?.people[pinnedMeId] ? pinnedMeId : null;

  const focus = useCallback(
    (id: string | null, openCard = true) => {
      setSelectedId(id);
      setFocusRequest({ personId: id, nonce: Date.now(), withDrawer: Boolean(id) && openCard });
      setTapSheetPersonId(null);
      setShowProfileCard(Boolean(id) && openCard);
    },
    []
  );

  const jumpToPerson = useCallback(
    (id: string) => {
      if (isMobile) {
        setSelectedId(id);
        setTapSheetPersonId(id);
        setShowProfileCard(false);
        setScrollToPersonRequest({ personId: id, nonce: Date.now() });
      } else {
        focus(id, true);
      }
    },
    [isMobile, focus]
  );

  const handleTogglePinMe = (id: string) => {
    const next = validPinnedMeId === id ? null : id;
    setPinnedMeId(next);
    savePinnedPersonId(next, `share_${shareId}`);
    showToast(next ? 'Pinned as You — tap Me anytime' : 'Pin removed');
  };

  const handleGoToMe = () => {
    if (!validPinnedMeId) return;
    jumpToPerson(validPinnedMeId);
  };

  const selectSearchPerson = (personId: string) => {
    setSearchOpen(false);
    setQuery('');
    if (isMobile) {
      // Mobile search ONLY scrolls to & highlights the name — never pops up the comment box!
      setSelectedId(personId);
      setShowProfileCard(false);
      setTapSheetPersonId(null);
      setShowComment(false);
      setScrollToPersonRequest({ personId, nonce: Date.now() });
    } else {
      // Desktop search ALSO only highlights & zooms cleanly centered — profile opens ONLY when clicked!
      focus(personId, false);
    }
  };

  const searchHits = data && query.trim()
    ? (() => {
        const qRaw = query.trim().toLowerCase();
        const q = normalizeSearchName(qRaw) || qRaw;
        return Object.values(data.people)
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
          .sort((a, b) => b.score - a.score || a.p.name.localeCompare(b.p.name))
          .slice(0, 10)
          .map((x) => x.p);
      })()
    : [];

  const runSearch = () => {
    if (!data || !query.trim()) return;
    if (searchHits.length === 0) {
      showToast(`No one named “${query.trim()}” found.`);
      return;
    }
    selectSearchPerson(searchHits[0].id);
  };

  const handleLockViewer = () => {
    forgetViewPassword(shareId);
    setTree(null);
    setPassword('');
    setDownloadUnlocked(false);
    setEnteredDownloadPw('');
    setDownloadPw('');
    setShowPreview(false);
    setMenuOpen(false);
    setSelectedId(null);
    setTapSheetPersonId(null);
    setShowProfileCard(false);
    setStatus('locked');
  };

  const openDownload = () => {
    if (!docData?.downloadLock) return;
    // On mobile, ALWAYS ask for the download password every time
    if (isMobile || !downloadUnlocked) {
      setDownloadPw('');
      setDownloadPwWrong(false);
      setAskDownloadPw(true);
    } else {
      setShowPreview(true);
    }
  };

  const handleRequestCopy = async () => {
    if (!requiresEmailGate || !viewerUser) return;
    try {
      const next = await submitCopyRequest(shareId, viewerUser.displayName || '');
      setCopyStatus(next);
      showToast(
        next === 'approved'
          ? 'Your copy request is approved!'
          : 'Copy request sent to the tree owner.'
      );
    } catch {
      showToast('Could not send request right now.');
    }
  };

  const handleShareApp = async () => {
    const url = 'https://pankajkukreti.github.io/ApnaParivar-Family-Tree-Maker/';
    try {
      if (navigator.share) {
        await navigator.share({ title: 'ApnaParivar: Family Tree Maker', url });
      } else if (navigator.clipboard) {
        await navigator.clipboard.writeText(url);
        showToast('App link copied');
      }
    } catch {
      // cancelled
    }
  };

  // ---------- Screens before the tree ----------
  const center = (children: React.ReactNode) => (
    <div className="min-h-screen flex items-center justify-center bg-[#F4F3EF] p-4">
      <div className="w-full max-w-sm bg-white border border-[#E5E5E0] rounded-2xl shadow-xl p-6 space-y-4 text-center">
        <p className="font-display text-xl font-semibold text-[#1C1917]">ApnaParivar</p>
        {children}
      </div>
    </div>
  );

  if (status === 'loading') return center(<p className="text-sm text-[#66635E]">Opening family tree…</p>);
  if (status === 'missing')
    return center(
      <p className="text-sm text-[#57534E]">This link is not active. Please ask the person who sent it for a new link.</p>
    );
  if (status === 'error')
    return center(
      <p className="text-sm text-[#57534E]">Could not open this link right now. Please check your internet and try again.</p>
    );

  if (status === 'locked' && docData)
    return center(
      <div className="space-y-4 text-left">
        <div className="text-center space-y-1">
          <Lock className="w-6 h-6 mx-auto text-[#14532D]" />
          <p className="font-semibold text-[#1C1917]">{docData.title}</p>
          <p className="text-xs text-[#66635E]">
            {requiresEmailGate
              ? 'Private invited tree · sign in with Google and enter the password'
              : 'Private family tree · enter the password you were given'}
          </p>
        </div>

        {/* Optional Google Email Gate (extra layer alongside the view password) */}
        {requiresEmailGate && (
          <div className="rounded-xl bg-[#F7F7F5] border border-[#E5E5E0] p-3 space-y-2">
            {!viewerUser ? (
              <button
                type="button"
                disabled={signingIn}
                onClick={async () => {
                  setSigningIn(true);
                  setEmailErr(null);
                  try {
                    await signInViewerWithGoogle();
                  } catch {
                    setEmailErr('Could not sign in with Google. Please try again.');
                  } finally {
                    setSigningIn(false);
                  }
                }}
                className="w-full min-h-[42px] rounded-xl bg-white border border-[#D6D3CD] hover:bg-[#F4F0E8] text-xs font-semibold text-[#1C1917] cursor-pointer disabled:opacity-50"
              >
                {signingIn ? 'Signing in…' : 'Sign in with Google'}
              </button>
            ) : (
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="truncate text-[#1C1917] font-medium">
                  {viewerUser.email}
                </span>
                <button
                  type="button"
                  onClick={() => void signOutGoogle()}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#FEF2F2] hover:bg-[#FEE2E2] border border-[#FECACA] text-[11px] font-semibold text-[#991B1B] shrink-0 cursor-pointer transition-colors"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Switch
                </button>
              </div>
            )}
            {viewerUser && !emailAuthorized && (
              <p className="text-[11px] text-[#991B1B] leading-snug">
                This email is not on the invited list for this tree. Switch accounts or ask the owner to add your email.
              </p>
            )}
            {viewerUser && emailAuthorized && (
              <p className="text-[11px] text-[#14532D] inline-flex items-center gap-1">
                <UserCheck className="w-3.5 h-3.5" />
                Email confirmed — now enter the password below.
              </p>
            )}
            {emailErr && <p className="text-[11px] text-[#991B1B]">{emailErr}</p>}
          </div>
        )}

        <form
          className="space-y-3"
          onSubmit={async (e) => {
            e.preventDefault();
            if (!emailAuthorized) return;
            setChecking(true);
            setWrongPw(false);
            const ok = await unlock(docData, password.trim(), true);
            setChecking(false);
            if (!ok) setWrongPw(true);
          }}
        >
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoFocus={emailAuthorized}
            disabled={!emailAuthorized}
            placeholder="Password"
            aria-label="Password"
            className="w-full min-h-[44px] px-3 rounded-xl border border-[#E5E5E0] text-sm focus:outline-none focus:border-[#14532D] disabled:opacity-50"
          />
          {wrongPw && <p className="text-xs text-[#991B1B]">That password is not right. Please try again.</p>}
          <button
            type="submit"
            disabled={!password.trim() || checking || !emailAuthorized}
            className="w-full min-h-[44px] rounded-xl bg-[#14532D] hover:bg-[#166534] disabled:opacity-50 text-white text-sm font-semibold cursor-pointer"
          >
            {checking ? 'Opening…' : 'Open family tree'}
          </button>
          <p className="text-[11px] text-center text-[#8C8276]">
            {requiresEmailGate
              ? 'This device remembers the password for 15 days. Tap Lock in the menu to clear it anytime.'
              : 'This device remembers the password for 15 days.'}
          </p>
        </form>
      </div>
    );

  if (!data || !selection || !layout || !docData) return null;

  const selectedPerson = selectedId ? data.people[selectedId] : null;
  const tapSheetPerson = tapSheetPersonId ? data.people[tapSheetPersonId] : null;
  const parents = selectedPerson
    ? getParentIds(data, selectedPerson.id)
        .map((id) => data.people[id])
        .filter(Boolean)
    : [];
  const spouseLine = selectedPerson ? getSpouseSummary(data, selectedPerson.id) : '';
  const selectedRelation = selectedPerson && validPinnedMeId
    ? getShortRelationLabel(data, validPinnedMeId, selectedPerson.id)
    : null;
  const peopleCount = Object.keys(data.people).length;

  const copyRequestLabel =
    copyStatus === 'approved'
      ? 'Copy request approved'
      : copyStatus === 'pending'
        ? 'Copy request sent'
        : 'Ask for a copy';

  return (
    <div className="select-none" style={{ WebkitUserSelect: 'none', userSelect: 'none' }}>
      {/* Printing is off unless the download password was entered */}
      {!downloadUnlocked && (
        <style>{`@media print { body * { display: none !important; } body::after { content: 'Printing is turned off for this family tree.'; display: block; padding: 40px; font: 16px sans-serif; } }`}</style>
      )}

      {isMobile ? (
        <MobileTreeView
          data={data}
          generations={generations}
          selection={selection}
          isEditMode={false}
          topOffsetPx={60}
          pinnedMeId={validPinnedMeId}
          preparedFor={preparedFor}
          onClearSelection={() => {
            setSelectedId(null);
            setTapSheetPersonId(null);
            setShowProfileCard(false);
          }}
          showLineRequest={showLineRequest}
          scrollToPersonRequest={scrollToPersonRequest}
          onHighlightOnly={(id) => {
            setSelectedId(id);
            setTapSheetPersonId(id);
            setShowProfileCard(false);
          }}
          onSelectPerson={(id) => {
            setSelectedId(id);
            setTapSheetPersonId(id);
            setShowProfileCard(false);
          }}
          onQuickAddParents={noop}
          onQuickAddSpouse={noop}
          onQuickAddChild={noop}
          onStartBlankAdd={noop}
          onOpenSpreadsheet={noop}
        />
      ) : (
        <TreeCanvas
          data={data}
          layout={layout}
          selection={selection}
          branchThemes={branchThemes}
          collapsedUnionIds={new Set()}
          tool="select"
          isEditMode={false}
          onRenameTreeTitle={noop}
          onSelectPerson={(id) => focus(id, true)}
          onQuickAddParents={noop}
          onQuickAddSpouse={noop}
          onQuickAddSibling={noop}
          onQuickAddChild={noop}
          onToggleCollapse={noop}
          onOpenGuide={noop}
          hideHelp
          focusRequestId={focusRequest}
          pinnedMeId={validPinnedMeId}
          namesOnly={isBig}
          preparedFor={preparedFor}
        />
      )}

      {/* Calm Unified Top Bar (☰ + Search + optional Me + subtle desktop Lock) */}
      <div className="no-print fixed top-0 left-0 right-0 z-40 flex items-center gap-2 px-3 md:px-4 py-2 md:py-3 bg-[#F7F7F5] md:bg-transparent">
        <button
          type="button"
          onClick={() => setMenuOpen(true)}
          aria-label="Open menu"
          title="Menu"
          className="floating-pill w-11 h-11 rounded-full flex items-center justify-center text-[#1C1917] shrink-0 cursor-pointer"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div className="hidden md:flex floating-pill rounded-full h-11 px-4 items-center gap-2 min-w-0 max-w-xs">
          <span className="font-display font-semibold text-[#1C1917] truncate">
            {data.treeTitle || 'Family Tree'}
          </span>
          <span className="text-xs text-[#78746E] whitespace-nowrap shrink-0">
            · {peopleCount}
          </span>
        </div>

        <div className="relative flex-1 min-w-0 max-w-md">
          <form
            className="floating-pill rounded-full h-11 px-3 flex items-center gap-2 w-full"
            onSubmit={(e) => {
              e.preventDefault();
              runSearch();
            }}
          >
            <Search className="w-4 h-4 text-[#78746E] shrink-0" />
            <input
              type="text"
              role="searchbox"
              inputMode="search"
              enterKeyHint="search"
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="off"
              spellCheck={false}
              name="apnaparivar-q-s"
              data-lpignore="true"
              data-1p-ignore="true"
              data-bwignore="true"
              data-form-type="other"
              value={query}
              onFocus={() => setSearchOpen(true)}
              onBlur={() => window.setTimeout(() => setSearchOpen(false), 180)}
              onChange={(e) => {
                setQuery(e.target.value);
                setSearchOpen(true);
              }}
              placeholder="Search a name…"
              aria-label="Filter family members"
              className="w-full bg-transparent text-sm focus:outline-none select-text"
            />
            {query && (
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  setQuery('');
                  setSearchOpen(false);
                }}
                aria-label="Clear search"
                className="w-6 h-6 rounded-full flex items-center justify-center text-[#78746E] hover:bg-[#F4F0E8] shrink-0 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
            {query.trim() && (
              <button
                type="submit"
                className="px-2.5 h-7 rounded-full bg-[#14532D] text-white text-[11px] font-semibold shrink-0 cursor-pointer"
              >
                Find
              </button>
            )}
          </form>
          {searchOpen && query.trim().length > 0 && (
            <div className="floating-pill absolute left-0 right-0 top-[50px] rounded-2xl overflow-hidden shadow-xl z-50">
              {searchHits.length === 0 ? (
                <p className="p-3 text-xs text-[#66635E] text-center">
                  No one named <strong className="text-[#1C1917]">“{query.trim()}”</strong> found.
                </p>
              ) : (
                <ul role="listbox" className="divide-y divide-[#F4F0E8] max-h-64 overflow-y-auto p-1.5">
                  {searchHits.map((p) => {
                    const cleanKey = normalizeSearchName(p.name);
                    const hasSameName =
                      Boolean(cleanKey) &&
                      searchHits.filter((other) => normalizeSearchName(other.name) === cleanKey).length > 1;
                    const relHint = getSearchRelationHint(data, p.id);
                    const subParts = [relHint, p.nickname ? `“${p.nickname}”` : '', p.hometown || ''].filter(Boolean);
                    return (
                      <li key={p.id}>
                        <button
                          type="button"
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => selectSearchPerson(p.id)}
                          className="w-full min-h-[44px] px-3 py-1.5 rounded-xl text-left hover:bg-[#F2F8F4] cursor-pointer"
                        >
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
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          )}
        </div>

        <div className="flex items-center gap-1.5 ml-auto shrink-0">
          {validPinnedMeId && (
            <button
              type="button"
              onClick={handleGoToMe}
              title="Jump to yourself"
              className="floating-pill h-11 px-3.5 rounded-full text-xs font-semibold text-[#14532D] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Pin className="w-3.5 h-3.5" />
              <span>Me</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleLockViewer}
            title="Lock this tree on this device"
            aria-label="Lock this tree"
            className="hidden md:inline-flex floating-pill h-11 px-3.5 rounded-full text-xs font-medium text-[#44403C] hover:bg-[#F4F0E8] items-center gap-1.5 cursor-pointer"
          >
            <Lock className="w-3.5 h-3.5" />
            <span>Lock</span>
          </button>
        </div>
      </div>

      {/* Subtle status toast */}
      {copyNotice && (
        <div className="no-print fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full bg-[#1C1917] text-white text-xs font-medium shadow-lg whitespace-nowrap">
          {copyNotice}
        </div>
      )}

      {/* Mobile first-tap flush Bottom Sheet: View profile / Show family tree / This is me / Comment */}
      {isMobile && tapSheetPerson && !showProfileCard && (
        <div className="no-print fixed inset-x-0 bottom-0 z-40 pointer-events-none">
          <div className="pointer-events-auto rounded-t-3xl rounded-b-none border-t border-[#E5E5E0] px-4 pt-3 pb-6 shadow-2xl space-y-3 bg-white">
            <div className="w-10 h-1 rounded-full bg-[#DCD9D0] mx-auto" aria-hidden="true" />
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <p className="font-semibold text-[15px] text-[#1C1917] truncate">
                    {formatFullName(tapSheetPerson)}
                  </p>
                  {validPinnedMeId && getShortRelationLabel(data, validPinnedMeId, tapSheetPerson.id) && (
                    <span className="px-2 py-0.5 rounded-full bg-[#14532D] text-white text-[10px] font-semibold">
                      {getShortRelationLabel(data, validPinnedMeId, tapSheetPerson.id)}
                    </span>
                  )}
                </div>
                {getParentIds(data, tapSheetPerson.id).length > 0 && (
                  <div className="mt-0.5 flex flex-wrap items-center gap-1 text-xs text-[#14532D]">
                    <span>{tapSheetPerson.gender === 'female' ? 'Daughter of' : 'Son of'}</span>
                    {getParentIds(data, tapSheetPerson.id).map((pid, idx, arr) => (
                      <span key={pid} className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => jumpToPerson(pid)}
                          className="font-semibold underline underline-offset-2 cursor-pointer"
                        >
                          {formatFullName(data.people[pid])}
                        </button>
                        {idx < arr.length - 1 && <span>&amp;</span>}
                      </span>
                    ))}
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={() => {
                  setTapSheetPersonId(null);
                  setSelectedId(null);
                }}
                aria-label="Close"
                className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-[#F4F0E8] shrink-0 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setTapSheetPersonId(null);
                  setShowProfileCard(true);
                }}
                className="min-h-[42px] rounded-xl bg-[#14532D] text-white text-xs font-semibold cursor-pointer"
              >
                View profile
              </button>
              <button
                type="button"
                onClick={() => {
                  setSelectedId(tapSheetPerson.id);
                  setTapSheetPersonId(null);
                  setShowLineRequest({
                    personId: tapSheetPerson.id,
                    mode: validPinnedMeId === tapSheetPerson.id ? 'me' : 'line',
                    nonce: Date.now(),
                  });
                }}
                className="min-h-[42px] rounded-xl border border-[#E5E5E0] bg-white text-[#1C1917] text-xs font-semibold cursor-pointer"
              >
                {validPinnedMeId === tapSheetPerson.id ? 'Show my family tree' : 'Show family tree'}
              </button>
              <button
                type="button"
                onClick={() => handleTogglePinMe(tapSheetPerson.id)}
                className={`min-h-[40px] rounded-xl border text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                  validPinnedMeId === tapSheetPerson.id
                    ? 'bg-[#EEF5F0] border-[#14532D]/35 text-[#14532D]'
                    : 'bg-white border-[#E5E5E0] text-[#44403C]'
                }`}
              >
                <Pin className="w-3.5 h-3.5" />
                {validPinnedMeId === tapSheetPerson.id ? 'Pinned as Me' : 'This is me'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setCommentAbout(tapSheetPerson.name);
                  setCommentState('idle');
                  setShowComment(true);
                }}
                className="min-h-[40px] rounded-xl border border-[#E5E5E0] bg-white text-[#44403C] text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <MessageSquare className="w-3.5 h-3.5" />
                Comment
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Selected person card (Desktop side pill / Mobile bottom sheet when View profile tapped) */}
      {selectedPerson && showProfileCard && (
        <div
          className={`no-print fixed z-40 floating-pill p-4 space-y-2 bg-white ${
            isMobile
              ? 'inset-x-0 bottom-0 rounded-t-3xl rounded-b-none max-h-[75vh] overflow-y-auto shadow-2xl pb-6'
              : 'right-4 top-20 w-[min(92vw,320px)] rounded-2xl'
          }`}
        >
          {isMobile && <div className="w-10 h-1 rounded-full bg-[#DCD9D0] mx-auto -mt-1 mb-1" aria-hidden="true" />}
          <div className="flex items-start justify-between gap-2">
            <div className="space-y-1 min-w-0">
              <p className="font-semibold text-[#1C1917] leading-snug">
                {formatFullName(selectedPerson)}
              </p>
              {selectedRelation && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#14532D] text-white text-[10px] font-semibold">
                  <Pin className="w-2.5 h-2.5" />
                  {selectedRelation}
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={() => {
                setShowProfileCard(false);
                if (!isMobile) focus(null, false);
              }}
              aria-label="Close"
              className="w-8 h-8 -mt-1 -mr-1 rounded-full flex items-center justify-center hover:bg-[#F4F0E8] shrink-0 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {parents.length > 0 && (
            <div className="flex flex-wrap items-center gap-1 text-xs text-[#14532D]">
              <span>{selectedPerson.gender === 'female' ? 'Daughter of' : 'Son of'}</span>
              {parents.map((p, idx) => (
                <span key={p.id} className="inline-flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => jumpToPerson(p.id)}
                    className="font-semibold underline underline-offset-2 cursor-pointer"
                  >
                    {formatFullName(p)}
                  </button>
                  {idx < parents.length - 1 && <span>&amp;</span>}
                </span>
              ))}
            </div>
          )}

          {spouseLine && <p className="text-xs text-[#44403C]">{spouseLine}</p>}
          {selectedPerson.hometown && <p className="text-xs text-[#66635E]">{selectedPerson.hometown}</p>}
          {selectedPerson.notes && (
            <p className="text-xs text-[#44403C] bg-[#F7F7F4] rounded-xl p-2.5 leading-relaxed whitespace-pre-line">
              {selectedPerson.notes}
            </p>
          )}

          <div className="pt-1 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => handleTogglePinMe(selectedPerson.id)}
              className={`min-h-[36px] px-3 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer ${
                validPinnedMeId === selectedPerson.id
                  ? 'bg-[#EEF5F0] border-[#14532D]/35 text-[#14532D]'
                  : 'bg-white border-[#E5E5E0] text-[#44403C]'
              }`}
            >
              <Pin className="w-3.5 h-3.5" />
              {validPinnedMeId === selectedPerson.id ? 'Pinned as Me' : 'This is me'}
            </button>
            <button
              type="button"
              onClick={() => {
                setCommentAbout(selectedPerson.name);
                setCommentState('idle');
                setShowComment(true);
              }}
              className="min-h-[36px] px-3 rounded-xl bg-[#14532D] text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              <MessageSquare className="w-3.5 h-3.5" />
              Comment
            </button>
          </div>
        </div>
      )}

      {/* One unified ☰ Menu (viewer mode) */}
      <MobileMenuDrawer
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
        mode="viewer"
        isEditMode={false}
        hasPinnedMe={Boolean(validPinnedMeId)}
        pinnedMeName={validPinnedMeId ? data.people[validPinnedMeId]?.name : null}
        onGoToMe={handleGoToMe}
        onOpenDownload={openDownload}
        downloadDisabled={!docData.downloadLock}
        downloadLabel={docData.downloadLock ? 'Download / Print' : 'Download turned off'}
        onOpenComment={() => {
          setCommentAbout(selectedPerson ? selectedPerson.name : '');
          setCommentState('idle');
          setShowComment(true);
        }}
        onRequestCopy={requiresEmailGate && viewerUser ? () => void handleRequestCopy() : undefined}
        copyRequestLabel={copyRequestLabel}
        onLockViewer={handleLockViewer}
        onShareApp={() => void handleShareApp()}
      />

      {/* Download password */}
      {askDownloadPw && (
        <ModalFrame title="Download password" onClose={() => setAskDownloadPw(false)}>
          <form
            className="space-y-3"
            onSubmit={async (e) => {
              e.preventDefault();
              const pw = downloadPw.trim();
              const ok = await checkDownloadPassword(docData, pw);
              if (!ok) {
                setDownloadPwWrong(true);
                return;
              }
              setEnteredDownloadPw(pw);
              setDownloadUnlocked(true);
              setAskDownloadPw(false);
              setShowPreview(true);
            }}
          >
            <p className="text-sm text-[#57534E]">
              Downloading needs the download password from the person who shared this tree. The PDF will also be locked with this password.
            </p>
            <input
              type="password"
              value={downloadPw}
              onChange={(e) => {
                setDownloadPw(e.target.value);
                setDownloadPwWrong(false);
              }}
              autoFocus
              placeholder="Download password"
              className="w-full min-h-[44px] px-3 rounded-xl border border-[#E5E5E0] text-sm focus:outline-none focus:border-[#14532D]"
            />
            {downloadPwWrong && <p className="text-xs text-[#991B1B]">That password is not right.</p>}
            <button
              type="submit"
              disabled={!downloadPw.trim()}
              className="min-h-[44px] px-5 rounded-xl bg-[#14532D] hover:bg-[#166534] disabled:opacity-50 text-white text-sm font-semibold cursor-pointer"
            >
              Continue
            </button>
          </form>
        </ModalFrame>
      )}

      {showPreview && (
        <PrintPreviewModal
          data={data}
          generations={generations}
          selection={selection}
          initialScope={selectedId ? 'direct' : 'full'}
          fixedPdfPassword={enteredDownloadPw || null}
          onSaveImage={() => void downloadFamilyTreePng(data, layout)}
          onClose={() => {
            setShowPreview(false);
            // Mobile: always ask for the download password again next time
            if (isMobile) {
              setDownloadUnlocked(false);
              setEnteredDownloadPw('');
            }
          }}
        />
      )}

      {/* Comment */}
      {showComment && (
        <ModalFrame title="Send a comment" onClose={() => setShowComment(false)}>
          {commentState === 'sent' ? (
            <div className="space-y-3">
              <p className="text-sm text-[#14532D]">Thank you — your comment was sent to the person who shared this tree.</p>
              <button type="button" onClick={() => setShowComment(false)} className="min-h-[44px] px-5 rounded-xl border border-[#E5E5E0] text-sm cursor-pointer">
                Close
              </button>
            </div>
          ) : (
            <form
              className="space-y-3"
              onSubmit={async (e) => {
                e.preventDefault();
                setCommentState('sending');
                try {
                  await addComment(shareId, { name: commentName, message: commentText, personName: commentAbout });
                  setCommentText('');
                  setCommentState('sent');
                } catch {
                  setCommentState('failed');
                }
              }}
            >
              <label className="block space-y-1">
                <span className="text-xs font-medium">Your name</span>
                <input
                  value={commentName}
                  onChange={(e) => setCommentName(e.target.value)}
                  maxLength={60}
                  className="w-full min-h-[40px] px-3 rounded-xl border border-[#E5E5E0] text-sm focus:outline-none focus:border-[#14532D]"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-medium">About (optional)</span>
                <input
                  value={commentAbout}
                  onChange={(e) => setCommentAbout(e.target.value)}
                  maxLength={80}
                  placeholder="Which person is this about?"
                  className="w-full min-h-[40px] px-3 rounded-xl border border-[#E5E5E0] text-sm focus:outline-none focus:border-[#14532D]"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-medium">
                  Comment <span className="text-[#991B1B]">*</span>
                </span>
                <textarea
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  rows={4}
                  maxLength={800}
                  placeholder="For example: Rinku's son is named Narender, not Narinder."
                  className="w-full px-3 py-2 rounded-xl border border-[#E5E5E0] text-sm resize-none focus:outline-none focus:border-[#14532D]"
                />
              </label>
              {commentState === 'failed' && <p className="text-xs text-[#991B1B]">Could not send right now. Please try again.</p>}
              <button
                type="submit"
                disabled={!commentText.trim() || commentState === 'sending'}
                className="min-h-[44px] px-5 rounded-xl bg-[#14532D] hover:bg-[#166534] disabled:opacity-50 text-white text-sm font-semibold cursor-pointer"
              >
                {commentState === 'sending' ? 'Sending…' : 'Send comment'}
              </button>
              {!commentText.trim() && <span className="ml-2 text-[11px] text-[#66635E]">Write a comment to send.</span>}
            </form>
          )}
        </ModalFrame>
      )}
      {requiresEmailGate && copyStatus === 'approved' && (
        <div className="sr-only">
          <Copy />
        </div>
      )}
    </div>
  );
}
