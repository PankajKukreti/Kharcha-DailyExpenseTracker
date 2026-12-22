import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Baby,
  Check,
  ChevronDown,
  ChevronRight,
  Heart,
  MapPin,
  Pencil,
  Pin,
  Plus,
  UserPlus,
  X,
} from 'lucide-react';
import { FamilyTreeData, Person } from '../types/family';
import {
  COMPACT_CARDS,
  SelectionContext,
  computeSelectionContext,
  formatFullName,
  getChildrenIdsForPerson,
  getLifespanText,
  getParentIds,
  getUnionsForPerson,
  isUnknownName,
  ordinal,
} from '../utils/lineage';
import { getShortRelationLabel } from '../utils/relationships';
import { AppLang, t } from '../utils/i18n';
import { AvatarCircle } from './AvatarCircle';

interface MobileTreeViewProps {
  data: FamilyTreeData;
  generations: Record<string, number>;
  selection: SelectionContext;
  isEditMode: boolean;
  showDemoBanner?: boolean;
  topOffsetPx?: number;
  pinnedMeId?: string | null;
  lang?: AppLang;
  preparedFor?: string;
  onChangePreparedFor?: (text: string) => void;
  onRenameTreeTitle?: (text: string) => void;
  onRenameSubtitle?: (text: string) => void;
  onClearSelection?: () => void;
  onScrollDirectionChange?: (dir: 'up' | 'down') => void;
  showLineRequest?: { personId: string; mode: 'me' | 'line'; nonce: number } | null;
  scrollToPersonRequest?: { personId: string; nonce: number } | null;
  onSelectPerson: (personId: string) => void;
  onHighlightOnly?: (personId: string) => void;
  onQuickAddParents: (personId: string) => void;
  onQuickAddSpouse: (personId: string) => void;
  onQuickAddChild: (personId: string) => void;
  onStartBlankAdd: () => void;
  onOpenSpreadsheet: () => void;
  onOpenMenu?: () => void;
}

const THREAD_LINE_COLORS = [
  { border: '#93C5FD', dot: '#3B82F6', label: '2nd Gen branch' },
  { border: '#6EE7B7', dot: '#10B981', label: '3rd Gen branch' },
  { border: '#FDBA74', dot: '#F97316', label: '4th Gen branch' },
  { border: '#C4B5FD', dot: '#8B5CF6', label: '5th+ Gen branch' },
];

const INITIAL_BATCH = 32;

/**
 * Purpose-built mobile vertical thread layout (< 768px):
 * - My line / Everyone switch (defaults to My line once pinned)
 * - Sticky generation header stays visible while scrolling
 * - Horizontal left/right swipe across tabs
 * - Progressive batch loading while scrolling for speed & battery
 * - Relative labels ("You", "Father", "Your grandfather")
 * - Tappable "Son of ..." parent links
 */
export function MobileTreeView({
  data,
  generations,
  selection,
  isEditMode,
  showDemoBanner = false,
  topOffsetPx,
  pinnedMeId = null,
  lang = 'en',
  preparedFor = '',
  onChangePreparedFor,
  onRenameTreeTitle,
  onRenameSubtitle,
  onClearSelection,
  onScrollDirectionChange,
  showLineRequest = null,
  scrollToPersonRequest = null,
  onSelectPerson,
  onHighlightOnly,
  onQuickAddParents,
  onQuickAddSpouse,
  onQuickAddChild,
  onStartBlankAdd,
  onOpenSpreadsheet,
  onOpenMenu,
}: MobileTreeViewProps) {
  const hasValidMe = Boolean(pinnedMeId && data.people[pinnedMeId]);
  const [activeGenFilter, setActiveGenFilter] = useState<number | 'all' | 'line' | 'me'>(() =>
    hasValidMe ? 'me' : 'all'
  );
  const [collapsedIds, setCollapsedIds] = useState<Set<string>>(() => new Set());
  const [visibleCount, setVisibleCount] = useState(INITIAL_BATCH);
  const [stickyGenLabel, setStickyGenLabel] = useState<string>('');
  const [editingHeader, setEditingHeader] = useState(false);
  const [titleDraft, setTitleDraft] = useState('');
  const [subtitleDraft, setSubtitleDraft] = useState('');

  const scrollRef = useRef<HTMLDivElement>(null);
  const lastScrollTopRef = useRef(0);
  const chipStripRef = useRef<HTMLDivElement>(null);
  const chipRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const cardRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const sentinelRef = useRef<HTMLDivElement>(null);
  const touchStartRef = useRef<{ x: number; y: number; skip: boolean } | null>(null);
  const prevPinnedRef = useRef<string | null>(pinnedMeId);
  const preserveVisibleCountRef = useRef(false);
  const pendingScrollIdRef = useRef<string | null>(null);

  const peopleList = useMemo(() => Object.values(data.people), [data.people]);

  const distinctGens = useMemo(() => {
    const set = new Set<number>();
    for (const p of peopleList) {
      set.add(generations[p.id] ?? 1);
    }
    return Array.from(set).sort((a, b) => a - b);
  }, [peopleList, generations]);

  // When user newly pins "This is me", switch smoothly to My line by default
  useEffect(() => {
    if (pinnedMeId && data.people[pinnedMeId] && prevPinnedRef.current !== pinnedMeId) {
      setActiveGenFilter('me');
    } else if (!hasValidMe && activeGenFilter === 'me') {
      setActiveGenFilter('all');
    }
    prevPinnedRef.current = pinnedMeId;
  }, [pinnedMeId, hasValidMe, data.people, activeGenFilter]);

  const myLineIds = useMemo(() => {
    if (!hasValidMe || !pinnedMeId) return new Set<string>();
    return computeSelectionContext(data, pinnedMeId, generations).highlightedPersonIds;
  }, [hasValidMe, pinnedMeId, data, generations]);

  const filterOrder = useMemo<Array<number | 'all' | 'line' | 'me'>>(
    () => [
      ...(hasValidMe ? (['me'] as const) : []),
      'all',
      ...(selection.selectedId ? (['line'] as const) : []),
      ...distinctGens,
    ],
    [hasValidMe, selection.selectedId, distinctGens]
  );

  // Fall back gracefully if the selected person is cleared while viewing "Selected Line"
  useEffect(() => {
    if (activeGenFilter === 'line' && !selection.selectedId) {
      setActiveGenFilter(hasValidMe ? 'me' : 'all');
    }
  }, [activeGenFilter, selection.selectedId, hasValidMe]);

  // Smoothly scroll active chip into center view when swiping or tapping
  // Keep expanded visibleCount when switching tabs for a search jump!
  useEffect(() => {
    const activeChip = chipRefs.current[String(activeGenFilter)];
    if (activeChip) {
      activeChip.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    }
    if (preserveVisibleCountRef.current) {
      preserveVisibleCountRef.current = false;
    } else {
      setVisibleCount(INITIAL_BATCH);
    }
  }, [activeGenFilter]);

  // Progressive batch loading while scrolling (faster first paint + less battery)
  useEffect(() => {
    const el = sentinelRef.current;
    const root = scrollRef.current;
    if (!el || !root) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisibleCount((prev) => prev + INITIAL_BATCH);
        }
      },
      { root, rootMargin: '260px' }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [activeGenFilter, peopleList.length]);

  // Scroll to and highlight person (used by search & tappable parent links)
  useEffect(() => {
    if (!scrollToPersonRequest) return;
    const pid = scrollToPersonRequest.personId;
    if (!data.people[pid]) return;

    // Make sure person is rendered on the current tab (My line only renders direct family + roots)
    const needsTabSwitch =
      (activeGenFilter === 'me' && !myLineIds.has(pid)) ||
      (activeGenFilter === 'line' && !selection.highlightedPersonIds.has(pid)) ||
      (typeof activeGenFilter === 'number' && (generations[pid] ?? 1) !== activeGenFilter);

    // Ensure every card is expanded so search never stops at "Show more family members"
    setVisibleCount(peopleList.length + 10);
    if (needsTabSwitch) {
      preserveVisibleCountRef.current = true;
      setActiveGenFilter('all');
    } else if (activeGenFilter === 'me') {
      // Even if person is in myLineIds (e.g., sibling/spouse of ancestor), switch to Everyone if card isn't mounted
      const mountedOnMe = Boolean(cardRefs.current[pid]);
      if (!mountedOnMe) {
        preserveVisibleCountRef.current = true;
        setActiveGenFilter('all');
      }
    }

    // Uncollapse ancestors if needed
    setCollapsedIds((prev) => {
      if (prev.size === 0) return prev;
      return new Set();
    });

    pendingScrollIdRef.current = pid;
    let attempts = 0;
    let timerId: number | null = null;
    const tryScroll = () => {
      const targetId = pendingScrollIdRef.current;
      if (!targetId) return;
      const node = cardRefs.current[targetId];
      if (node) {
        pendingScrollIdRef.current = null;
        node.scrollIntoView({ behavior: 'smooth', block: 'center' });
        return;
      }
      if (attempts++ < 10) {
        timerId = window.setTimeout(tryScroll, 60);
      } else {
        pendingScrollIdRef.current = null;
      }
    };
    timerId = window.setTimeout(tryScroll, 60);
    return () => {
      if (timerId !== null) window.clearTimeout(timerId);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scrollToPersonRequest?.nonce]);

  // Honor explicit "Show my family tree" / "Show family tree" requests from bottom sheet
  useEffect(() => {
    if (!showLineRequest) return;
    if (showLineRequest.mode === 'me' && hasValidMe) {
      setActiveGenFilter('me');
    } else {
      setActiveGenFilter('line');
    }
    scrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showLineRequest?.nonce]);

  const handleScroll = () => {
    const scroller = scrollRef.current;
    if (!scroller) return;

    // Auto-hide mobile floating bottom bar on scroll down, reveal on scroll up
    const curY = scroller.scrollTop;
    const dy = curY - lastScrollTopRef.current;
    if (onScrollDirectionChange) {
      if (curY < 24) {
        onScrollDirectionChange('up');
      } else if (dy > 14) {
        onScrollDirectionChange('down');
      } else if (dy < -10) {
        onScrollDirectionChange('up');
      }
    }
    if (Math.abs(dy) > 8) lastScrollTopRef.current = curY;

    const topThreshold = (topOffsetPx ?? (showDemoBanner ? 84 : 60)) + 74;
    const cards = scroller.querySelectorAll<HTMLElement>('[data-gen-num]');
    let found = '';
    for (let i = 0; i < cards.length; i++) {
      const rect = cards[i].getBoundingClientRect();
      if (rect.top <= topThreshold + 32) {
        const g = Number(cards[i].dataset.genNum || '0');
        if (g > 0) found = `${ordinal(g)} Generation`;
      } else {
        break;
      }
    }
    setStickyGenLabel(found);
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length !== 1) return;
    const touch = e.touches[0];
    const target = e.target as Node | null;
    const insideChipStrip = Boolean(target && chipStripRef.current?.contains(target));
    touchStartRef.current = { x: touch.clientX, y: touch.clientY, skip: insideChipStrip };
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    const start = touchStartRef.current;
    touchStartRef.current = null;
    if (!start || start.skip || e.changedTouches.length !== 1) return;
    const touch = e.changedTouches[0];
    const dx = touch.clientX - start.x;
    const dy = touch.clientY - start.y;
    if (Math.abs(dx) <= 55 || Math.abs(dx) <= Math.abs(dy) * 1.4) return;
    // Edge swipe-right opens the ☰ Menu naturally
    if (dx > 60 && start.x <= 28 && onOpenMenu) {
      onOpenMenu();
      return;
    }
    const idx = filterOrder.indexOf(activeGenFilter);
    if (idx === -1) return;
    if (dx < 0 && idx < filterOrder.length - 1) {
      setActiveGenFilter(filterOrder[idx + 1]);
    } else if (dx > 0 && idx > 0) {
      setActiveGenFilter(filterOrder[idx - 1]);
    }
  };

  const toggleBranch = (personId: string) => {
    setCollapsedIds((prev) => {
      const next = new Set(prev);
      if (next.has(personId)) next.delete(personId);
      else next.add(personId);
      return next;
    });
  };

  const groupedRoots = useMemo(() => {
    const roots = peopleList
      .filter((p) => getParentIds(data, p.id).length === 0)
      .sort((a, b) => (generations[a.id] ?? 1) - (generations[b.id] ?? 1) || a.birthOrder - b.birthOrder);

    const seen = new Set<string>();
    const uniqueRoots: Person[] = [];
    for (const r of roots) {
      if (seen.has(r.id)) continue;
      seen.add(r.id);
      for (const u of getUnionsForPerson(data, r.id)) {
        for (const pid of u.partnerIds) seen.add(pid);
      }
      uniqueRoots.push(r);
    }
    return uniqueRoots;
  }, [data, peopleList, generations]);

  // Build "My line" with YOU right at the top, spouse & children right under, and "Your roots" going back below
  const myLineSections = useMemo(() => {
    if (!hasValidMe || !pinnedMeId || !data.people[pinnedMeId]) return null;
    const me = data.people[pinnedMeId];
    const meUnions = getUnionsForPerson(data, pinnedMeId);
    const meSpouseIds = Array.from(
      new Set(meUnions.flatMap((u) => u.partnerIds.filter((id) => id !== pinnedMeId)))
    );
    const children = Array.from(new Set(getChildrenIdsForPerson(data, pinnedMeId)))
      .map((cid) => data.people[cid])
      .filter((c): c is Person => Boolean(c));

    // Walk backwards generation-by-generation (Father/Mother -> Grandparents -> Great-grandparents -> ...)
    const roots: Person[] = [];
    const seen = new Set<string>([pinnedMeId, ...meSpouseIds, ...children.map((c) => c.id)]);
    let frontier = getParentIds(data, pinnedMeId);
    let guard = 0;
    while (frontier.length > 0 && guard++ < 12) {
      const nextFrontier: string[] = [];
      for (const aid of frontier) {
        if (seen.has(aid) || !data.people[aid]) continue;
        seen.add(aid);
        roots.push(data.people[aid]);
        for (const pid of getParentIds(data, aid)) {
          if (!seen.has(pid)) nextFrontier.push(pid);
        }
      }
      frontier = nextFrontier;
    }

    return { me, meSpouseIds, children, roots };
  }, [hasValidMe, pinnedMeId, data]);

  const filteredFlatList = useMemo(() => {
    if (activeGenFilter === 'all' || activeGenFilter === 'me') return [];
    if (activeGenFilter === 'line') {
      return peopleList
        .filter((p) => selection.highlightedPersonIds.has(p.id))
        .sort((a, b) => (generations[a.id] ?? 1) - (generations[b.id] ?? 1) || a.birthOrder - b.birthOrder);
    }
    return peopleList
      .filter((p) => (generations[p.id] ?? 1) === activeGenFilter)
      .sort((a, b) => a.birthOrder - b.birthOrder || a.name.localeCompare(b.name));
  }, [activeGenFilter, peopleList, generations, selection.highlightedPersonIds]);

  const renderPersonCard = (
    person: Person,
    opts?: {
      compact?: boolean;
      spouseIds?: string[];
      hasChildren?: boolean;
      childCount?: number;
      isCollapsed?: boolean;
      showParentsLine?: boolean;
      onToggleCollapse?: () => void;
    }
  ) => {
    const isSelected = selection.selectedId === person.id;
    const isMe = Boolean(pinnedMeId && person.id === pinnedMeId);
    const isHighlighted = selection.highlightedPersonIds.has(person.id);
    const hasSelection = Boolean(selection.selectedId);
    const dimmed = hasSelection && !isHighlighted && activeGenFilter === 'all';
    const lifespan = getLifespanText(person);
    const kidsCount = opts?.childCount ?? getChildrenIdsForPerson(data, person.id).length;
    const gen = generations[person.id] ?? 1;
    const spouses = (opts?.spouseIds || [])
      .map((id) => data.people[id])
      .filter(Boolean);
    const parentObjects = getParentIds(data, person.id)
      .map((pid) => data.people[pid])
      .filter((pr): pr is Person => Boolean(pr));
    const unknown = isUnknownName(person.name);
    const relFromMe = getShortRelationLabel(data, pinnedMeId, person.id);

    const genBadgeColor =
      gen === 1
        ? { bg: '#FEF3C7', text: '#92400E' }
        : gen === 2
          ? { bg: '#DBEAFE', text: '#1E40AF' }
          : gen === 3
            ? { bg: '#D1FAE5', text: '#065F46' }
            : gen === 4
              ? { bg: '#FFEDD5', text: '#9A3412' }
              : { bg: '#EDE9FE', text: '#5B21B6' };

    const handleJumpParent = (e: React.MouseEvent, parentId: string) => {
      e.stopPropagation();
      if (onHighlightOnly) onHighlightOnly(parentId);
      else onSelectPerson(parentId);
      const node = cardRefs.current[parentId];
      if (node) node.scrollIntoView({ behavior: 'smooth', block: 'center' });
    };

    const scrollOffsetPx = (topOffsetPx ?? (showDemoBanner ? 84 : 60)) + 84;

    return (
      <div
        ref={(el) => {
          cardRefs.current[person.id] = el;
        }}
        data-gen-num={gen}
        style={{ scrollMarginTop: `${scrollOffsetPx}px` }}
        className={`rounded-2xl border bg-white smooth-500 overflow-hidden ${
          isSelected
            ? 'border-[#14532D] bg-[#F4F8F5] shadow-sm ring-2 ring-[#14532D]/18'
            : dimmed
              ? 'border-[#EFECE6] opacity-40 grayscale'
              : 'border-[#E5E5E0] shadow-2xs'
        }`}
      >
        <div className="flex items-stretch">
          <button
            type="button"
            onClick={() => onSelectPerson(person.id)}
            className="flex-1 min-w-0 p-3 flex items-center gap-2.5 text-left cursor-pointer"
          >
            {COMPACT_CARDS ? (
              !unknown && person.isLate && (
                <span className="w-2 h-2 rounded-full bg-[#B95A5A] shrink-0" title="Late" aria-hidden="true" />
              )
            ) : (
              <div className="relative shrink-0">
                <AvatarCircle person={person} size={opts?.compact ? 'sm' : 'md'} />
                {!unknown && person.isLate && (
                  <span
                    className="w-2.5 h-2.5 rounded-full bg-[#B95A5A] border-2 border-white absolute -top-0.5 -right-0.5"
                    title="Late"
                    aria-hidden="true"
                  />
                )}
              </div>
            )}

            <div className="min-w-0 flex-1">
              <p className="text-[14px] font-semibold text-[#1C1917] leading-snug break-words flex flex-wrap items-center gap-1.5">
                <span>
                  {formatFullName(person)}
                  {!unknown && (
                    <span
                      style={{ color: person.gender === 'female' ? '#9A5D72' : '#4A6B8A' }}
                      className="ml-1 text-[12px] font-semibold opacity-80"
                      aria-hidden="true"
                    >
                      {person.gender === 'female' ? '♀' : '♂'}
                    </span>
                  )}
                </span>
                {!unknown && person.nickname && (
                  <span className="font-normal text-[11.5px] text-[#78746E]">
                    ({person.nickname})
                  </span>
                )}
                {isMe && (
                  <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-[#14532D] text-white text-[9.5px] font-semibold">
                    <Pin className="w-2.5 h-2.5" />
                    You
                  </span>
                )}
              </p>

              {/* Tappable "Son of ..." parent line */}
              {parentObjects.length > 0 && (opts?.showParentsLine || activeGenFilter !== 'all') && (
                <p className="text-[11.5px] font-medium text-[#14532D] mt-0.5 leading-snug flex flex-wrap items-center gap-x-1">
                  <span>{person.gender === 'male' ? 'Son of' : person.gender === 'female' ? 'Daughter of' : 'Child of'}</span>
                  {parentObjects.map((pr, idx) => (
                    <React.Fragment key={pr.id}>
                      {idx > 0 && <span>&amp;</span>}
                      <span
                        role="link"
                        tabIndex={0}
                        onClick={(e) => handleJumpParent(e, pr.id)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') handleJumpParent(e as unknown as React.MouseEvent, pr.id);
                        }}
                        className="underline decoration-[#14532D]/40 underline-offset-2 hover:decoration-[#14532D]"
                      >
                        {isUnknownName(pr.name) ? 'Not Known' : pr.name}
                      </span>
                    </React.Fragment>
                  ))}
                </p>
              )}

              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 mt-1 text-[11px] text-[#66635E]">
                <span
                  className="px-1.5 py-0.5 rounded-md font-semibold text-[10px]"
                  style={{ backgroundColor: genBadgeColor.bg, color: genBadgeColor.text }}
                >
                  {ordinal(gen)} Gen
                </span>
                {relFromMe && !isMe && (
                  <span className="px-1.5 py-0.5 rounded-md bg-[#EEF5F0] text-[#14532D] font-semibold text-[10px]">
                    {relFromMe}
                  </span>
                )}
                {lifespan && !unknown && <span>{lifespan}</span>}
                {person.hometown && !unknown && (
                  <span className="inline-flex items-center gap-0.5">
                    <MapPin className="w-2.5 h-2.5 text-[#8C8276]" />
                    {person.hometown}
                  </span>
                )}
                {kidsCount > 0 && (
                  <span>
                    {kidsCount} {kidsCount === 1 ? 'child' : 'children'}
                  </span>
                )}
              </div>
            </div>
          </button>

          {opts?.hasChildren && opts.onToggleCollapse && (
            <button
              type="button"
              onClick={opts.onToggleCollapse}
              aria-label={opts.isCollapsed ? 'Expand branch' : 'Collapse branch'}
              aria-expanded={!opts.isCollapsed}
              className="w-10 shrink-0 flex items-center justify-center text-[#78746E] hover:bg-[#F7F7F4] border-l border-[#F2F0EA] cursor-pointer"
            >
              {opts.isCollapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </button>
          )}
        </div>

        {spouses.length > 0 && (
          <div className="px-3 pb-2.5 space-y-1.5">
            {spouses.map((sp) => {
              const spUnknown = isUnknownName(sp.name);
              const spRel = getShortRelationLabel(data, pinnedMeId, sp.id);
              return (
                <button
                  key={sp.id}
                  type="button"
                  onClick={() => onSelectPerson(sp.id)}
                  className="w-full px-2.5 py-2 rounded-xl bg-[#F7F7F4] border border-[#EAE8E1] flex items-center gap-2 text-left cursor-pointer"
                >
                  <Heart className="w-3.5 h-3.5 text-[#8C8276] shrink-0" />
                  {!COMPACT_CARDS && <AvatarCircle person={sp} size="xs" />}
                  <span className="min-w-0 flex-1 text-[12.5px] font-medium text-[#1C1917] truncate">
                    {formatFullName(sp)}
                    {!spUnknown && (
                      <span
                        style={{ color: sp.gender === 'female' ? '#9A5D72' : '#4A6B8A' }}
                        className="ml-1 text-[11px] font-semibold opacity-80"
                        aria-hidden="true"
                      >
                        {sp.gender === 'female' ? '♀' : '♂'}
                      </span>
                    )}
                    {!spUnknown && sp.nickname && (
                      <span className="font-normal text-[11px] text-[#78746E] ml-1">({sp.nickname})</span>
                    )}
                  </span>
                  {spRel && (
                    <span className="text-[10px] font-semibold text-[#14532D] shrink-0">{spRel}</span>
                  )}
                  {!spUnknown && sp.isLate && (
                    <span className="w-2 h-2 rounded-full bg-[#B95A5A] shrink-0" aria-hidden="true" />
                  )}
                </button>
              );
            })}
          </div>
        )}

        {isEditMode && (
          <div className="px-3 py-2 border-t border-[#F0EEE8] bg-[#FAF9F6] flex flex-wrap gap-1.5">
            {getParentIds(data, person.id).length === 0 && (
              <button
                type="button"
                onClick={() => onQuickAddParents(person.id)}
                className="h-8 px-2.5 rounded-full bg-white border border-[#D4D4CE] text-[11.5px] font-medium text-[#1C1917] inline-flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3 h-3 text-[#14532D]" />
                Parents
              </button>
            )}
            <button
              type="button"
              onClick={() => onQuickAddSpouse(person.id)}
              className="h-8 px-2.5 rounded-full bg-white border border-[#D4D4CE] text-[11.5px] font-medium text-[#1C1917] inline-flex items-center gap-1 cursor-pointer"
            >
              <UserPlus className="w-3 h-3 text-[#14532D]" />
              Spouse
            </button>
            <button
              type="button"
              onClick={() => onQuickAddChild(person.id)}
              className="h-8 px-2.5 rounded-full bg-[#EAF3EE] border border-[#14532D]/25 text-[11.5px] font-semibold text-[#14532D] inline-flex items-center gap-1 cursor-pointer"
            >
              <Baby className="w-3 h-3" />
              Add Child
            </button>
          </div>
        )}
      </div>
    );
  };

  let renderedCount = 0;
  const renderBranchThread = (person: Person, depth = 0, visited = new Set<string>()): React.ReactNode => {
    if (visited.has(person.id) || depth > 8 || renderedCount >= visibleCount) return null;
    renderedCount += 1;
    const nextVisited = new Set(visited);
    nextVisited.add(person.id);

    const unions = getUnionsForPerson(data, person.id);
    const spouseIds = Array.from(
      new Set(unions.flatMap((u) => u.partnerIds.filter((id) => id !== person.id)))
    );
    spouseIds.forEach((id) => nextVisited.add(id));

    const children = unions
      .flatMap((u) => u.childrenIds)
      .map((cid) => data.people[cid])
      .filter((c): c is Person => Boolean(c) && !nextVisited.has(c.id));

    const isCollapsed = collapsedIds.has(person.id);
    const hasSelection = Boolean(selection.selectedId);
    const parentInLine = !hasSelection || selection.highlightedPersonIds.has(person.id);
    const anyChildInLine =
      !hasSelection || children.some((c) => selection.highlightedPersonIds.has(c.id));
    const lineHighlighted = !hasSelection || (parentInLine && anyChildInLine) || anyChildInLine;
    const lineTheme = THREAD_LINE_COLORS[Math.min(depth, THREAD_LINE_COLORS.length - 1)];
    const borderColor = lineHighlighted ? lineTheme.border : '#DCDCD6';
    const dotColor = lineHighlighted ? lineTheme.dot : '#DCDCD6';
    const indentClass = depth === 0 ? 'ml-3 pl-3' : depth === 1 ? 'ml-2 pl-2.5' : 'ml-1.5 pl-2';

    return (
      <div key={person.id} className="relative">
        {renderPersonCard(person, {
          compact: depth >= 2,
          spouseIds,
          hasChildren: children.length > 0,
          childCount: children.length,
          isCollapsed,
          onToggleCollapse: () => toggleBranch(person.id),
        })}

        {children.length > 0 && !isCollapsed && (
          <div
            className={`mt-2.5 ${indentClass} border-l-[2.5px] rounded-bl-md space-y-2.5 relative smooth-500`}
            style={{ borderColor }}
          >
            <span
              className="w-2 h-2 rounded-full absolute -left-[5.25px] -top-0.5 ring-2 ring-[#F7F7F5] smooth-500"
              style={{ backgroundColor: dotColor }}
              aria-hidden="true"
            />
            {children.map((child) => renderBranchThread(child, depth + 1, nextVisited))}
          </div>
        )}
      </div>
    );
  };

  const resolvedTopPx = topOffsetPx ?? (showDemoBanner ? 84 : 60);
  const feedBgClass = isEditMode ? 'bg-[#EFECE5]' : 'bg-[#F7F7F5]';
  const flatSlice = filteredFlatList.slice(0, visibleCount);
  const hasMore =
    activeGenFilter === 'all' ? peopleList.length > visibleCount : filteredFlatList.length > visibleCount;

  if (peopleList.length === 0) {
    return (
      <div
        style={{ paddingTop: `${resolvedTopPx}px` }}
        className={`md:hidden fixed inset-0 pb-28 px-5 overflow-y-auto ${feedBgClass} flex items-center justify-center`}
      >
        <div className="w-full max-w-sm bg-white rounded-3xl border border-[#E5E5E0] shadow-sm p-6 text-center space-y-4">
          <h2 className="font-display text-xl font-semibold text-[#1C1917]">Your family tree is empty</h2>
          <p className="text-xs text-[#66635E] leading-relaxed">
            Start by adding yourself or a grandparent, or load everyone at once from an Excel spreadsheet.
          </p>
          <div className="space-y-2">
            <button
              type="button"
              onClick={onStartBlankAdd}
              className="w-full min-h-[44px] rounded-xl bg-[#14532D] text-white text-xs font-semibold cursor-pointer"
            >
              Add First Person
            </button>
            <button
              type="button"
              onClick={onOpenSpreadsheet}
              className="w-full min-h-[44px] rounded-xl border border-[#D4D4CE] bg-white text-xs font-semibold text-[#1C1917] cursor-pointer"
            >
              Import spreadsheet
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={scrollRef}
      onScroll={handleScroll}
      className={`md:hidden fixed inset-0 overflow-y-auto overscroll-contain smooth-500 ${feedBgClass}`}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      <div style={{ paddingTop: `${resolvedTopPx}px` }} className="pb-28 px-3.5 max-w-lg mx-auto space-y-3">
        {/* Clean feed title & origin/subtitle (editable in Edit Mode — parity with desktop!) */}
        <div className="px-0.5 pt-2">
          {isEditMode && editingHeader ? (
            <div className="p-3 rounded-2xl bg-white border border-[#14532D]/35 space-y-2 shadow-xs">
              <input
                type="text"
                value={titleDraft}
                maxLength={60}
                onChange={(e) => setTitleDraft(e.target.value)}
                placeholder="Family name"
                className="w-full min-h-[38px] px-3 rounded-xl border border-[#E5E5E0] text-sm font-semibold text-[#1C1917]"
              />
              <input
                type="text"
                value={subtitleDraft}
                maxLength={120}
                onChange={(e) => setSubtitleDraft(e.target.value)}
                placeholder="Family origin / subtitle (optional)"
                className="w-full min-h-[36px] px-3 rounded-xl border border-[#E5E5E0] text-xs text-[#44403C]"
              />
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onRenameTreeTitle?.(titleDraft);
                    onRenameSubtitle?.(subtitleDraft);
                    setEditingHeader(false);
                  }}
                  className="h-9 px-3.5 rounded-xl bg-[#14532D] text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                  Save
                </button>
                <button
                  type="button"
                  onClick={() => setEditingHeader(false)}
                  className="h-9 px-3 rounded-xl border border-[#E5E5E0] text-xs text-[#57544F] cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[10.5px] font-semibold uppercase tracking-[0.09em] text-[#14532D] leading-none mb-0.5">
                  ApnaParivar
                </p>
                <h1 className="font-display text-[22px] font-semibold text-[#1C1917] leading-tight truncate">
                  {data.treeTitle || 'Family Tree'}
                </h1>
                {data.treeSubtitle && (
                  <p className="text-xs text-[#57544F] mt-0.5 truncate">{data.treeSubtitle}</p>
                )}
                <p className="text-xs text-[#66635E] mt-0.5 tabular-nums">
                  {peopleList.length} {peopleList.length === 1 ? 'person' : 'people'}
                </p>
              </div>
              {isEditMode && (onRenameTreeTitle || onRenameSubtitle) && (
                <button
                  type="button"
                  onClick={() => {
                    setTitleDraft(data.treeTitle || '');
                    setSubtitleDraft(data.treeSubtitle || '');
                    setEditingHeader(true);
                  }}
                  aria-label="Edit family name"
                  className="h-8 px-2.5 rounded-full bg-white border border-[#DCDCD6] text-[11px] font-medium text-[#44403C] inline-flex items-center gap-1 shrink-0 mt-1 cursor-pointer"
                >
                  <Pencil className="w-3 h-3" />
                  Edit title
                </button>
              )}
            </div>
          )}
        </div>

        {/* Solid opaque sticky filter bar + sticky generation label + Clear highlight pill */}
        <div
          style={{ top: `${resolvedTopPx}px` }}
          className={`sticky z-20 -mx-3.5 px-3.5 pt-2 pb-2 border-b border-[#E5E5E0] space-y-1.5 ${feedBgClass}`}
        >
          <div ref={chipStripRef} className="flex gap-1.5 overflow-x-auto no-scrollbar">
            {hasValidMe && (
              <button
                ref={(el) => {
                  chipRefs.current['me'] = el;
                }}
                type="button"
                onClick={() => setActiveGenFilter('me')}
                className={`h-8 px-3.5 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 border inline-flex items-center gap-1 cursor-pointer ${
                  activeGenFilter === 'me'
                    ? 'bg-[#14532D] border-[#14532D] text-white'
                    : 'bg-[#EEF5F0] border-[#14532D]/30 text-[#14532D]'
                }`}
              >
                <Pin className="w-3 h-3" />
                {t(lang, 'myLine')}
              </button>
            )}

            <button
              ref={(el) => {
                chipRefs.current['all'] = el;
              }}
              type="button"
              onClick={() => setActiveGenFilter('all')}
              className={`h-8 px-3.5 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 border cursor-pointer ${
                activeGenFilter === 'all'
                  ? 'bg-[#1C1917] border-[#1C1917] text-white'
                  : 'bg-white border-[#E5E5E0] text-[#57544F]'
              }`}
            >
              {t(lang, 'everyone')}
            </button>

            {selection.selectedId && (
              <button
                ref={(el) => {
                  chipRefs.current['line'] = el;
                }}
                type="button"
                onClick={() => setActiveGenFilter('line')}
                className={`h-8 px-3.5 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 border cursor-pointer ${
                  activeGenFilter === 'line'
                    ? 'bg-[#14532D] border-[#14532D] text-white'
                    : 'bg-[#EAF3EE] border-[#14532D]/30 text-[#14532D]'
                }`}
              >
                Selected Line
              </button>
            )}

            {distinctGens.map((gen) => (
              <button
                key={gen}
                ref={(el) => {
                  chipRefs.current[String(gen)] = el;
                }}
                type="button"
                onClick={() => setActiveGenFilter(gen)}
                className={`h-8 px-3.5 rounded-full text-xs font-medium whitespace-nowrap shrink-0 border cursor-pointer ${
                  activeGenFilter === gen
                    ? 'bg-[#1C1917] border-[#1C1917] text-white'
                    : 'bg-white border-[#E5E5E0] text-[#57544F]'
                }`}
              >
                {ordinal(gen)} Gen
              </button>
            ))}
          </div>

          {/* Sticky generation indicator + quick × Clear pill whenever someone is highlighted */}
          {(selection.selectedId || (stickyGenLabel && (activeGenFilter === 'all' || activeGenFilter === 'line'))) && (
            <div className="flex items-center justify-between gap-2 px-0.5 min-h-[24px]">
              <p className="text-[11px] font-semibold text-[#57534E] truncate">
                {activeGenFilter === 'me'
                  ? t(lang, 'myLine')
                  : stickyGenLabel && (activeGenFilter === 'all' || activeGenFilter === 'line')
                    ? stickyGenLabel
                    : ''}
              </p>
              {selection.selectedId && onClearSelection && (
                <button
                  type="button"
                  onClick={onClearSelection}
                  className="h-6 px-2.5 rounded-full bg-white border border-[#D6D3CB] text-[11px] font-medium text-[#44403C] inline-flex items-center gap-1 shrink-0 cursor-pointer"
                >
                  <X className="w-3 h-3" />
                  {t(lang, 'clear')}
                </button>
              )}
            </div>
          )}
        </div>

        {/* Vertical Family Thread Cards */}
        <div className="space-y-2.5">
          {activeGenFilter === 'all' ? (
            groupedRoots.map((root) => renderBranchThread(root, 0, new Set<string>()))
          ) : activeGenFilter === 'me' && myLineSections ? (
            <div className="space-y-3">
              {/* YOU right at the top with spouse */}
              {renderPersonCard(myLineSections.me, {
                spouseIds: myLineSections.meSpouseIds,
                showParentsLine: true,
              })}

              {/* Your children directly underneath */}
              {myLineSections.children.length > 0 && (
                <div className="space-y-2 pt-1">
                  <p className="px-1 text-[11px] font-semibold uppercase tracking-[0.06em] text-[#14532D]">
                    {t(lang, 'yourFamily')}
                  </p>
                  <div className="ml-2 pl-2.5 border-l-[2.5px] border-[#6EE7B7] space-y-2">
                    {myLineSections.children.map((child) => (
                      <div key={child.id}>
                        {renderPersonCard(child, { compact: true, showParentsLine: false })}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Your roots going backwards below (Father -> Grandfather -> Great-grandfather -> ...) */}
              {myLineSections.roots.length > 0 && (
                <div className="space-y-2 pt-2">
                  <p className="px-1 text-[11px] font-semibold uppercase tracking-[0.06em] text-[#78746E]">
                    {t(lang, 'yourRoots')}
                  </p>
                  <div className="space-y-2">
                    {myLineSections.roots.map((anc) => (
                      <div key={anc.id}>
                        {renderPersonCard(anc, { showParentsLine: true })}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            flatSlice.map((p) => (
              <div key={p.id}>
                {renderPersonCard(p, { showParentsLine: true })}
              </div>
            ))
          )}
        </div>

        {/* Sentinel triggers next batch load on scroll */}
        {activeGenFilter !== 'me' && hasMore && (
          <div ref={sentinelRef} className="py-3 text-center">
            <button
              type="button"
              onClick={() => setVisibleCount((prev) => prev + INITIAL_BATCH)}
              className="h-9 px-4 rounded-full bg-white border border-[#E5E5E0] text-xs font-medium text-[#57544F] cursor-pointer"
            >
              Show more family members
            </button>
          </div>
        )}

        {/* Chart prepared for — Desktop = Mobile parity */}
        {(isEditMode || preparedFor.trim()) && onChangePreparedFor && (
          <div className="mt-4 p-3.5 rounded-2xl bg-white border border-[#E5E5E0] space-y-1.5">
            <label className="block text-[11px] font-semibold text-[#57544F]">
              {t(lang, 'preparedFor')}
            </label>
            {isEditMode ? (
              <textarea
                value={preparedFor}
                onChange={(e) => onChangePreparedFor(e.target.value)}
                rows={2}
                maxLength={220}
                placeholder="Name, phone, or email (shown in PDF footer)"
                className="w-full px-3 py-2 rounded-xl border border-[#E5E5E0] text-xs text-[#1C1917] bg-[#FAFAF8] resize-none"
              />
            ) : (
              <p className="text-xs text-[#44403C] whitespace-pre-line">{preparedFor}</p>
            )}
          </div>
        )}

        {/* Quiet maker footer */}
        <div className="pt-4 pb-2 text-center">
          <p className="text-[11px] text-[#78746E]">
            Love this? Made by <strong className="text-[#1C1917] font-semibold">Pankaj Kukreti</strong>
          </p>
        </div>
      </div>
    </div>
  );
}
