import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Minus, Plus, HelpCircle } from 'lucide-react';
import { FamilyTreeData } from '../types/family';
import {
  BIG_FAMILY_SIZE,
  BranchTheme,
  CARD_HEIGHT,
  CARD_WIDTH,
  COMPACT_CARDS,
  HORIZONTAL_PHOTO_CARDS,
  SelectionContext,
  TreeLayout,
  buildRoundedArrowPath,
  composeTreeTitle,
  extractTreePrefix,
  getDefaultRelationTag,
  getParentIds,
  getUnionsForPerson,
} from '../utils/lineage';
import { MemberCard } from './MemberCard';

export type CanvasTool = 'select' | 'hand';

interface TreeCanvasProps {
  data: FamilyTreeData;
  layout: TreeLayout;
  selection: SelectionContext;
  branchThemes: Record<string, BranchTheme>;
  collapsedUnionIds: Set<string>;
  tool: CanvasTool;
  isEditMode: boolean;
  onRenameTreeTitle: (nextTitle: string) => void;
  onSelectPerson: (personId: string | null) => void;
  onQuickAddParents: (personId: string) => void;
  onQuickAddSpouse: (personId: string) => void;
  onQuickAddSibling: (personId: string) => void;
  onQuickAddChild: (personId: string) => void;
  onToggleCollapse: (unionId: string) => void;
  onOpenGuide: () => void;
  onOffCenterChange?: (isOffCenter: boolean) => void;
  recenterNonce?: number;
  focusRequestId: { personId: string | null; nonce: number; withDrawer?: boolean } | null;
  /** Help menu: Quick Start Guide (the FAQ opens via onOpenGuide) */
  onOpenQuickStart?: () => void;
  onRenameSubtitle?: (text: string) => void;
  /** "Chart prepared for" details shown at the bottom right of the chart */
  preparedFor?: string;
  onChangePreparedFor?: (text: string) => void;
  /** View-only share page: no Help button */
  hideHelp?: boolean;
  /** Optional "This is me" pin id for smart initial zoom focus on big trees */
  pinnedMeId?: string | null;
  /** Quick With photos / Names only toggle shown next to zoom pill */
  namesOnly?: boolean;
  onToggleNamesOnly?: (namesOnly: boolean) => void;
  /** Gentle transition pulse when switching card layout */
  isRelayouting?: boolean;
  /** Increment when loading a different tree, signing out, or resetting so view always re-centers */
  treeResetKey?: number;
}

const MIN_ZOOM = 0.05;
const BASE_MAX_ZOOM = 3.2;

/**
 * Compute comfortable text-readable zoom for the current viewport and card style.
 * Guarantees crisp name readability (~16px on screen) while keeping at least 3-4+ boxes visible.
 */
function getReadableZoom(vw: number, vh: number, compact: boolean): number {
  const safeW = Math.max(vw, 360);
  const safeH = Math.max(vh, 360);
  const horizPhoto = !compact && HORIZONTAL_PHOTO_CARDS;
  const tight = compact || horizPhoto;
  const baseNamePx = tight ? 10.5 : 12;
  const cardW = compact ? 112 : horizPhoto ? 152 : 148;
  const cardH = compact ? 56 : horizPhoto ? 64 : 152;
  const targetTextPx = compact ? 16.5 : horizPhoto ? 16 : 15.5;
  const textTargetZoom = targetTextPx / baseNamePx; // ~1.57 compact, ~1.52 horiz photo, ~1.29 tall photo

  const gapFactor = tight ? 1.24 : 1.32;
  const minBoxesAcross = safeW < 900 ? 3.2 : 4.2;
  const fitBoxesX = (safeW - 80) / (minBoxesAcross * cardW * gapFactor);

  const usableH = Math.max(safeH - 188, 260);
  const minRowsTall = tight ? 3.2 : 2.3;
  const rowPitch = tight ? cardH * 1.95 : cardH * 1.45;
  const fitBoxesY = usableH / (minRowsTall * rowPitch);

  return Math.max(tight ? 0.95 : 0.85, Math.min(textTargetZoom, fitBoxesX, fitBoxesY));
}

export function TreeCanvas({
  data,
  layout,
  selection,
  branchThemes,
  collapsedUnionIds,
  tool,
  isEditMode,
  onRenameTreeTitle,
  onSelectPerson,
  onQuickAddParents,
  onQuickAddSpouse,
  onQuickAddSibling,
  onQuickAddChild,
  onToggleCollapse,
  onOpenGuide,
  onOffCenterChange,
  recenterNonce = 0,
  focusRequestId,
  onOpenQuickStart,
  onRenameSubtitle,
  preparedFor,
  onChangePreparedFor,
  hideHelp,
  pinnedMeId,
  namesOnly,
  onToggleNamesOnly,
  isRelayouting,
  treeResetKey = 0,
}: TreeCanvasProps) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(1.2);
  const [baselineZoom, setBaselineZoom] = useState(1.2);
  const [pan, setPan] = useState({ x: 40, y: 20 });
  const [isDragging, setIsDragging] = useState(false);
  const [spaceHeld, setSpaceHeld] = useState(false);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState(false);
  const [prefixDraft, setPrefixDraft] = useState(() => extractTreePrefix(data.treeTitle));

  const zoomRef = useRef(zoom);
  const baselineZoomRef = useRef(baselineZoom);
  const panRef = useRef(pan);
  zoomRef.current = zoom;
  baselineZoomRef.current = baselineZoom;
  panRef.current = pan;
  const maxZoom = Math.max(BASE_MAX_ZOOM, baselineZoom * 2.4);

  const homeViewRef = useRef<{ x: number; y: number; zoom: number } | null>(null);
  const dragStartRef = useRef<{ x: number; y: number; px: number; py: number } | null>(null);
  const didDragMoveRef = useRef(false);
  const [isWheeling, setIsWheeling] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const wheelTimerRef = useRef<number | null>(null);
  const hasAutoFittedRef = useRef(false);
  const lastCompactRef = useRef<boolean>(Boolean(namesOnly ?? COMPACT_CARDS));
  const lastFocusNonceRef = useRef<number | null>(null);
  const pinchRef = useRef<{ dist: number; zoom: number; cx: number; cy: number } | null>(null);
  const selectedIdRef = useRef<string | null>(selection.selectedId);
  selectedIdRef.current = selection.selectedId;

  useEffect(() => {
    setPrefixDraft(extractTreePrefix(data.treeTitle));
  }, [data.treeTitle]);

  const lastTreeResetKeyRef = useRef(treeResetKey);
  const lastPersonCountRef = useRef(Object.keys(layout.positions).length);

  /** Compute bounding box of actual visible cards (never empty canvas padding) */
  const getCardsBounds = useCallback(() => {
    const list = Object.values(layout.positions);
    if (list.length === 0) {
      return {
        minX: layout.rootCenterX - CARD_WIDTH / 2,
        maxX: layout.rootCenterX + CARD_WIDTH / 2,
        minY: layout.rootTopY,
        maxY: layout.rootTopY + CARD_HEIGHT,
        width: CARD_WIDTH,
        height: CARD_HEIGHT,
        centerX: layout.rootCenterX,
        centerY: layout.rootTopY + CARD_HEIGHT / 2,
        count: 0,
      };
    }
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const p of list) {
      if (p.x < minX) minX = p.x;
      if (p.x + CARD_WIDTH > maxX) maxX = p.x + CARD_WIDTH;
      if (p.y < minY) minY = p.y;
      if (p.y + CARD_HEIGHT > maxY) maxY = p.y + CARD_HEIGHT;
    }
    return {
      minX,
      maxX,
      minY,
      maxY,
      width: Math.max(CARD_WIDTH, maxX - minX),
      height: Math.max(CARD_HEIGHT, maxY - minY),
      centerX: (minX + maxX) / 2,
      centerY: (minY + maxY) / 2,
      count: list.length,
    };
  }, [layout.positions, layout.rootCenterX, layout.rootTopY]);

  const clampPan = useCallback(
    (nextX: number, nextY: number, z: number) => {
      const vp = viewportRef.current;
      if (!vp) return { x: nextX, y: nextY };
      const vw = vp.clientWidth;
      const vh = vp.clientHeight;
      const bounds = getCardsBounds();
      // Keep at least one real card edge clearly visible inside the viewport so the screen can never go empty
      const padX = Math.min(200, Math.max(72, vw * 0.16));
      const padY = Math.min(180, Math.max(96, vh * 0.18));
      const rawMinX = padX - bounds.maxX * z;
      const rawMaxX = vw - padX - bounds.minX * z;
      const rawMinY = padY - bounds.maxY * z;
      const rawMaxY = vh - padY - bounds.minY * z;
      const minX = Math.min(rawMinX, rawMaxX);
      const maxX = Math.max(rawMinX, rawMaxX);
      const minY = Math.min(rawMinY, rawMaxY);
      const maxY = Math.max(rawMinY, rawMaxY);
      return {
        x: Math.max(minX, Math.min(maxX, nextX)),
        y: Math.max(minY, Math.min(maxY, nextY)),
      };
    },
    [getCardsBounds]
  );

  /** Zoom smoothly anchored around the given viewport point (cursor-centered like Figma!) */
  const zoomAtPoint = useCallback(
    (nextZoomRaw: number, clientX: number, clientY: number) => {
      const vp = viewportRef.current;
      if (!vp) return;
      const rect = vp.getBoundingClientRect();
      const vx = clientX - rect.left;
      const vy = clientY - rect.top;
      const curZoom = zoomRef.current;
      const curPan = panRef.current;
      const zCap = Math.max(BASE_MAX_ZOOM, baselineZoomRef.current * 2.4);
      const nextZoom = Math.max(MIN_ZOOM, Math.min(zCap, nextZoomRaw));
      const ratio = nextZoom / curZoom;
      const nextX = vx - (vx - curPan.x) * ratio;
      const nextY = vy - (vy - curPan.y) * ratio;
      setZoom(nextZoom);
      setPan(clampPan(nextX, nextY, nextZoom));
    },
    [clampPan]
  );

  const fitAllTree = useCallback(() => {
    const vp = viewportRef.current;
    if (!vp) return;
    const vw = vp.clientWidth;
    const vh = vp.clientHeight;
    if (vw === 0 || vh === 0) return;

    const compact = Boolean(namesOnly ?? COMPACT_CARDS);
    const readable = getReadableZoom(vw, vh, compact);
    setBaselineZoom(readable);
    baselineZoomRef.current = readable;

    const bounds = getCardsBounds();
    const usableH = Math.max(vh - 188, 220);
    const scaleX = (vw - 96) / Math.max(bounds.width + 64, 1);
    const scaleY = usableH / Math.max(bounds.height + 72, 1);
    const nextZoom = Math.max(MIN_ZOOM, Math.min(readable, Math.min(scaleX, scaleY)));
    const nextX = vw / 2 - bounds.centerX * nextZoom;
    const titleTopY = Math.max(16, bounds.minY - (data.treeSubtitle || isEditMode ? 88 : 56));
    const centeredY = vh / 2 - bounds.centerY * nextZoom;
    const nextY = Math.max(88 - titleTopY * nextZoom, Math.min(centeredY, vh * 0.25));
    const clamped = clampPan(nextX, nextY, nextZoom);
    homeViewRef.current = { x: clamped.x, y: clamped.y, zoom: readable };
    setZoom(nextZoom);
    setPan(clamped);
    onOffCenterChange?.(Math.abs(nextZoom - readable) > 0.05);
  }, [getCardsBounds, data.treeSubtitle, isEditMode, namesOnly, clampPan, onOffCenterChange]);

  const fitTree = useCallback(() => {
    const vp = viewportRef.current;
    if (!vp) return;
    const vw = vp.clientWidth;
    const vh = vp.clientHeight;
    if (vw === 0 || vh === 0) return;

    const compact = Boolean(namesOnly ?? COMPACT_CARDS);
    const readable = getReadableZoom(vw, vh, compact);
    setBaselineZoom(readable);
    baselineZoomRef.current = readable;

    const bounds = getCardsBounds();
    const usableH = Math.max(vh - 188, 220);
    const scaleX = (vw - 96) / Math.max(bounds.width + 64, 1);
    const scaleY = usableH / Math.max(bounds.height + 72, 1);
    const fullFitZoom = Math.min(scaleX, scaleY);

    // If the whole tree fits comfortably at the readable baseline (100%), center directly on actual cards
    if (fullFitZoom >= readable && bounds.count > 0) {
      const nextX = vw / 2 - bounds.centerX * readable;
      const titleTopY = Math.max(16, bounds.minY - (data.treeSubtitle || isEditMode ? 88 : 56));
      const centeredY = vh / 2 - bounds.centerY * readable;
      const nextY = Math.max(88 - titleTopY * readable, centeredY);
      const clamped = clampPan(nextX, nextY, readable);
      homeViewRef.current = { x: clamped.x, y: clamped.y, zoom: readable };
      setZoom(readable);
      setPan(clamped);
      onOffCenterChange?.(false);
      return;
    }

    // Larger tree: open at the crisp text-readable baseline (100%) anchored on pinned Me or root/visible center
    const targetPos = (pinnedMeId && layout.positions[pinnedMeId]) || null;
    const z = readable;
    const hasGen1 = Object.values(layout.positions).some((p) => p.gen === 1);
    const focusX = targetPos
      ? targetPos.x + CARD_WIDTH / 2
      : hasGen1
        ? layout.rootCenterX
        : bounds.centerX;
    const focusY = targetPos ? targetPos.y + CARD_HEIGHT / 2 : hasGen1 ? layout.rootTopY : bounds.minY;
    const titleTopY = Math.max(16, focusY - (data.treeSubtitle || isEditMode ? 88 : 56));
    const nextX = vw / 2 - focusX * z;
    // Keep the Family Tree title & optional subtitle cleanly below the top search pill
    const nextY = targetPos ? vh / 2 - focusY * z : 88 - titleTopY * z;
    const clamped = clampPan(nextX, nextY, z);
    homeViewRef.current = { x: clamped.x, y: clamped.y, zoom: z };
    setZoom(z);
    setPan(clamped);
    onOffCenterChange?.(false);
  }, [getCardsBounds, layout.positions, layout.rootCenterX, layout.rootTopY, data.treeSubtitle, isEditMode, namesOnly, pinnedMeId, clampPan, onOffCenterChange]);

  // Let parent know whenever user zooms or pans noticeably away from the centered home view
  useEffect(() => {
    const home = homeViewRef.current;
    if (!home) return;
    const offZoom = Math.abs(zoom - home.zoom) > 0.08;
    const offPan = Math.hypot(pan.x - home.x, pan.y - home.y) > 48;
    onOffCenterChange?.(offZoom || offPan || Boolean(selection.selectedId));
  }, [zoom, pan, selection.selectedId, onOffCenterChange]);

  // External Recenter trigger from bottom-center dock
  const lastRecenterNonceRef = useRef(recenterNonce);
  useEffect(() => {
    if (recenterNonce !== lastRecenterNonceRef.current) {
      lastRecenterNonceRef.current = recenterNonce;
      setIsDragging(false);
      dragStartRef.current = null;
      fitTree();
    }
  }, [recenterNonce, fitTree]);

  // Always re-center cleanly after sign-out/reset, sign-in Drive load, import, blank tree, or big tree-size jumps
  useEffect(() => {
    const count = Object.keys(layout.positions).length;
    const prevCount = lastPersonCountRef.current;
    const keyChanged = treeResetKey !== lastTreeResetKeyRef.current;
    const drasticSizeChange =
      (prevCount === 0 && count > 0) || (prevCount > 0 && count > 0 && Math.abs(count - prevCount) >= 10);
    lastPersonCountRef.current = count;
    if (keyChanged) {
      lastTreeResetKeyRef.current = treeResetKey;
    }
    if (keyChanged || drasticSizeChange) {
      setIsDragging(false);
      dragStartRef.current = null;
      const raf = requestAnimationFrame(() => fitTree());
      const settle = window.setTimeout(() => fitTree(), 180);
      return () => {
        cancelAnimationFrame(raf);
        window.clearTimeout(settle);
      };
    }
  }, [treeResetKey, layout.positions, fitTree]);

  const centerOnPerson = useCallback(
    (personId: string, withDrawer = false, targetZoom?: number) => {
      const vp = viewportRef.current;
      const pos = layout.positions[personId];
      if (!vp || !pos) return;
      const compact = Boolean(namesOnly ?? COMPACT_CARDS);
      const readable = getReadableZoom(vp.clientWidth, vp.clientHeight, compact);
      setBaselineZoom(readable);
      baselineZoomRef.current = readable;
      const zCap = Math.max(BASE_MAX_ZOOM, readable * 2.4);
      const z = Math.min(zCap, targetZoom ?? Math.max(readable, zoomRef.current));
      // Shift center left ONLY when the right-hand profile drawer is open (search keeps card dead-center!)
      const drawerOffset = withDrawer && vp.clientWidth >= 900 ? 190 : 0;
      const nextX = (vp.clientWidth - drawerOffset) / 2 - (pos.x + CARD_WIDTH / 2) * z;
      const nextY = vp.clientHeight / 2 - (pos.y + CARD_HEIGHT / 2) * z;
      setZoom(z);
      setPan(clampPan(nextX, nextY, z));
    },
    [layout.positions, namesOnly, clampPan]
  );

  useEffect(() => {
    if (!hasAutoFittedRef.current && Object.keys(layout.positions).length > 0) {
      hasAutoFittedRef.current = true;
      requestAnimationFrame(() => fitTree());
      const settleTimer = window.setTimeout(() => {
        if (!selectedIdRef.current) fitTree();
      }, 280);
      return () => window.clearTimeout(settleTimer);
    }
  }, [fitTree, layout.positions]);

  // Smoothly update baseline zoom & re-settle view when switching With photos <-> Names only
  useEffect(() => {
    const compact = Boolean(namesOnly ?? COMPACT_CARDS);
    if (compact !== lastCompactRef.current) {
      lastCompactRef.current = compact;
      if (hasAutoFittedRef.current) {
        requestAnimationFrame(() => {
          if (selectedIdRef.current) {
            centerOnPerson(selectedIdRef.current, false);
          } else {
            fitTree();
          }
        });
      }
    }
  }, [namesOnly, fitTree, centerOnPerson]);

  // Smoothly recenter when resizing / rotating window (only when no person is selected)
  useEffect(() => {
    let timer: number | null = null;
    const onResize = () => {
      if (timer) window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        if (!selectedIdRef.current) fitTree();
      }, 220);
    };
    window.addEventListener('resize', onResize);
    return () => {
      if (timer) window.clearTimeout(timer);
      window.removeEventListener('resize', onResize);
    };
  }, [fitTree]);

  // Trigger focus/recenter strictly ONCE per nonce so later layout edits never hijack user pan/zoom
  useEffect(() => {
    if (!focusRequestId || focusRequestId.nonce === lastFocusNonceRef.current) return;
    lastFocusNonceRef.current = focusRequestId.nonce;
    if (focusRequestId.personId) {
      centerOnPerson(focusRequestId.personId, Boolean(focusRequestId.withDrawer));
    } else {
      fitTree();
    }
  }, [focusRequestId, centerOnPerson, fitTree]);

  // Hold Space to pan temporarily — ignore typing fields AND focused buttons/links!
  useEffect(() => {
    const onDown = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (
        t &&
        (t.tagName === 'INPUT' ||
          t.tagName === 'TEXTAREA' ||
          t.tagName === 'SELECT' ||
          t.tagName === 'BUTTON' ||
          t.tagName === 'A' ||
          t.getAttribute('role') === 'button' ||
          t.isContentEditable)
      ) {
        return;
      }
      if (e.code === 'Space' && !e.repeat) {
        e.preventDefault();
        setSpaceHeld(true);
      }
    };
    const onUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') setSpaceHeld(false);
    };
    const onBlur = () => {
      setSpaceHeld(false);
      setIsDragging(false);
      dragStartRef.current = null;
    };
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
      window.removeEventListener('blur', onBlur);
    };
  }, []);

  // Strict non-passive wheel & Safari gesture lock so Ctrl+scroll / pinch NEVER zooms browser!
  useEffect(() => {
    const vp = viewportRef.current;
    if (!vp) return;

    const handleWheel = (e: WheelEvent) => {
      // No animation while the hand is moving — the canvas follows instantly (Figma-style)
      setIsWheeling(true);
      if (wheelTimerRef.current) window.clearTimeout(wheelTimerRef.current);
      wheelTimerRef.current = window.setTimeout(() => setIsWheeling(false), 180);
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        // Zoom speed follows the gesture: gentle pinch = small step, fast scroll = big step
        const dy = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
        const factor = Math.min(1.5, Math.max(0.67, Math.exp(-dy * 0.0022)));
        zoomAtPoint(zoomRef.current * factor, e.clientX, e.clientY);
      } else {
        e.preventDefault();
        const cur = panRef.current;
        setPan(clampPan(cur.x - e.deltaX, cur.y - e.deltaY, zoomRef.current));
      }
    };

    const blockGesture = (e: Event) => {
      e.preventDefault();
    };

    const handleTouchStart = (e: TouchEvent) => {
      if (e.touches.length === 2) {
        const dx = e.touches[0].clientX - e.touches[1].clientX;
        const dy = e.touches[0].clientY - e.touches[1].clientY;
        pinchRef.current = {
          dist: Math.hypot(dx, dy),
          zoom: zoomRef.current,
          cx: (e.touches[0].clientX + e.touches[1].clientX) / 2,
          cy: (e.touches[0].clientY + e.touches[1].clientY) / 2,
        };
      }
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (e.touches.length === 2 && pinchRef.current) {
        e.preventDefault();
        const dx = e.touches[0].clientX - e.touches[1].clientX;
        const dy = e.touches[0].clientY - e.touches[1].clientY;
        const dist = Math.hypot(dx, dy);
        const cx = (e.touches[0].clientX + e.touches[1].clientX) / 2;
        const cy = (e.touches[0].clientY + e.touches[1].clientY) / 2;
        const scale = dist / Math.max(pinchRef.current.dist, 1);
        zoomAtPoint(pinchRef.current.zoom * scale, cx, cy);
      }
    };

    const handleTouchEnd = (e: TouchEvent) => {
      if (e.touches.length < 2) pinchRef.current = null;
    };

    vp.addEventListener('wheel', handleWheel, { passive: false });
    vp.addEventListener('gesturestart', blockGesture, { passive: false });
    vp.addEventListener('gesturechange', blockGesture, { passive: false });
    vp.addEventListener('gestureend', blockGesture, { passive: false });
    vp.addEventListener('touchstart', handleTouchStart, { passive: true });
    vp.addEventListener('touchmove', handleTouchMove, { passive: false });
    vp.addEventListener('touchend', handleTouchEnd, { passive: true });

    return () => {
      vp.removeEventListener('wheel', handleWheel);
      vp.removeEventListener('gesturestart', blockGesture);
      vp.removeEventListener('gesturechange', blockGesture);
      vp.removeEventListener('gestureend', blockGesture);
      vp.removeEventListener('touchstart', handleTouchStart);
      vp.removeEventListener('touchmove', handleTouchMove);
      vp.removeEventListener('touchend', handleTouchEnd);
    };
  }, [clampPan, zoomAtPoint]);

  const effectiveHand = tool === 'hand' || spaceHeld;

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const isMiddle = e.button === 1;
    const target = e.target as HTMLElement;
    const hitButton = Boolean(target.closest('button'));
    const onNameChip = Boolean(target.closest('.member-card-wrapper'));
    if (!effectiveHand && !isMiddle && hitButton && !onNameChip) return;
    didDragMoveRef.current = false;
    setIsDragging(true);
    dragStartRef.current = { x: e.clientX, y: e.clientY, px: panRef.current.x, py: panRef.current.y };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging || !dragStartRef.current) return;
    const dx = e.clientX - dragStartRef.current.x;
    const dy = e.clientY - dragStartRef.current.y;
    if (Math.abs(dx) > 4 || Math.abs(dy) > 4) {
      didDragMoveRef.current = true;
    }
    setPan(clampPan(dragStartRef.current.px + dx, dragStartRef.current.py + dy, zoomRef.current));
  };

  const handlePointerUp = () => {
    setIsDragging(false);
    dragStartRef.current = null;
  };

  const handleCanvasClick = () => {
    if (didDragMoveRef.current || effectiveHand) return;
    onSelectPerson(null);
  };

  const handleDoubleClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button') || (e.target as HTMLElement).closest('input')) {
      return;
    }
    fitTree();
  };

  const hasSelection = Boolean(selection.selectedId);
  const hoveredPerson = hoveredId ? data.people[hoveredId] : null;
  const hoveredPos = hoveredId ? layout.positions[hoveredId] : null;

  return (
    <div
      ref={viewportRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onPointerLeave={handlePointerUp}
      onClickCapture={(e) => {
        // A drag that started on a name chip must not also select it
        if (didDragMoveRef.current) {
          e.stopPropagation();
          e.preventDefault();
          didDragMoveRef.current = false;
        }
      }}
      onClick={handleCanvasClick}
      onDoubleClick={handleDoubleClick}
      className={`dot-canvas fixed inset-0 w-screen h-screen overflow-hidden touch-none select-none smooth-500 ${
        isEditMode ? 'dot-canvas-edit' : ''
      } ${
        isDragging
          ? 'cursor-grabbing'
          : effectiveHand
            ? 'cursor-grab'
            : 'cursor-default'
      }`}
    >
      <div
        style={{
          width: `${layout.width}px`,
          height: `${layout.height}px`,
          transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
          transformOrigin: '0 0',
          opacity: isRelayouting ? 0.35 : 1,
          transition: isDragging || isWheeling ? 'opacity 220ms ease-in-out' : 'transform 320ms ease-out, opacity 260ms ease-in-out',
        }}
        className="relative"
      >
        {/* Compact Family Name anchor directly above the root generation */}
        <div
          style={{
            left: `${layout.rootCenterX - 240}px`,
            top: `${Math.max(16, layout.rootTopY - (data.treeSubtitle || isEditMode ? 88 : 56))}px`,
            width: '480px',
          }}
          className="absolute z-10 flex flex-col items-center"
          onClick={(e) => e.stopPropagation()}
        >
          {editingTitle && isEditMode ? (
            <div className="flex items-center gap-1.5 bg-white border border-[#14532D] rounded-xl px-3 py-1 shadow-sm">
              <input
                type="text"
                value={prefixDraft}
                autoFocus
                maxLength={32}
                placeholder="Family surname"
                aria-label="Family name prefix"
                enterKeyHint="done"
                onChange={(e) => setPrefixDraft(e.target.value)}
                onBlur={() => {
                  setEditingTitle(false);
                  onRenameTreeTitle(composeTreeTitle(prefixDraft));
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    setEditingTitle(false);
                    onRenameTreeTitle(composeTreeTitle(prefixDraft));
                  }
                  if (e.key === 'Escape') {
                    setEditingTitle(false);
                    setPrefixDraft(extractTreePrefix(data.treeTitle));
                  }
                }}
                className="w-36 font-display text-lg font-semibold text-right bg-transparent text-[#1C1917] focus:outline-none"
              />
              <span className="font-display text-lg font-semibold text-[#66635E] whitespace-nowrap select-none">
                Family Tree
              </span>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => {
                if (isEditMode) setEditingTitle(true);
              }}
              title={isEditMode ? 'Click to add your surname before Family Tree' : undefined}
              className={`font-display text-xl font-semibold text-[#1C1917] px-4 py-1 rounded-xl whitespace-nowrap transition-colors ${
                isEditMode
                  ? 'bg-white/95 border border-dashed border-[#14532D]/50 hover:border-[#14532D] cursor-text shadow-xs'
                  : 'bg-transparent border border-transparent cursor-default'
              }`}
            >
              {data.treeTitle || 'Family Tree'}
            </button>
          )}
          {/* Optional line under the title (e.g. family origin) — editable in Edit Mode */}
          {isEditMode && onRenameSubtitle ? (
            <input
              type="text"
              defaultValue={data.treeSubtitle || ''}
              key={data.treeSubtitle || ''}
              maxLength={120}
              enterKeyHint="done"
              placeholder="Add a line under the title (optional)"
              aria-label="Line under the title"
              onBlur={(e) => onRenameSubtitle(e.target.value.trim())}
              onKeyDown={(e) => {
                if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
              }}
              className="mt-1 w-[280px] text-center text-[11px] text-[#57534E] bg-white/85 border border-dashed border-[#14532D]/40 rounded-lg px-2 py-1 focus:outline-none focus:border-[#14532D]"
            />
          ) : data.treeSubtitle ? (
            <p className="mt-0.5 text-center text-[12px] font-medium text-[#66635E]">{data.treeSubtitle}</p>
          ) : null}
        </div>

        {/* Dynamic Relative Row Labels on left margin (padded comfortably so never clipped) */}
        {Object.keys(data.people).length < BIG_FAMILY_SIZE && layout.rowYs.map(({ gen, y }) => {
          const label = selection.rowLabelByGen[gen]?.title || `Gen ${gen}`;
          const isSelectedRow = selection.selectedGen === gen;
          return (
            <div
              key={gen}
              style={{
                top: `${y}px`,
                height: `${CARD_HEIGHT}px`,
                left: '44px',
                width: '166px',
              }}
              className="absolute pointer-events-none flex items-center"
            >
              <span
                className={`text-xs font-semibold tracking-tight px-3 py-1.5 rounded-full smooth-500 whitespace-nowrap ${
                  isSelectedRow
                    ? 'bg-[#14532D] text-white shadow-xs'
                    : 'bg-white/90 text-[#57534E] border border-[#E5E5E0]'
                }`}
              >
                {label}
              </span>
            </div>
          );
        })}

        {/* Subtle borderless Couple Grouping tint (zero double-nested box clutter!) */}
        {layout.capsules.map((cap) => {
          const anyHighlighted = cap.memberIds.some((id) =>
            selection.highlightedPersonIds.has(id)
          );
          return (
            <div
              key={cap.id}
              style={{
                left: `${cap.x}px`,
                top: `${cap.y}px`,
                width: `${cap.width}px`,
                height: `${cap.height}px`,
                backgroundColor: cap.bgColor,
                opacity: hasSelection && !anyHighlighted ? 0.14 : 0.48,
              }}
              className="absolute rounded-[22px] pointer-events-none smooth-500 z-[2]"
            />
          );
        })}

        {/* SVG Rounded-Corner Connectors — strictly 2-pass so active green lines ALWAYS sit above grey lines */}
        <svg
          width={layout.width}
          height={layout.height}
          className="absolute inset-0 pointer-events-none overflow-visible z-[3]"
          aria-hidden="true"
        >
          {(() => {
            const inactiveConnectors: typeof layout.connectors = [];
            const activeConnectors: typeof layout.connectors = [];
            for (const c of layout.connectors) {
              const active =
                hasSelection &&
                selection.highlightedUnionIds.has(c.unionId) &&
                selection.highlightedPersonIds.has(c.childId);
              if (active) activeConnectors.push(c);
              else inactiveConnectors.push(c);
            }
            const renderConnector = (c: (typeof layout.connectors)[number], active: boolean) => {
              const pathD = c.points
                ? c.points.map(([px, py], i) => `${i === 0 ? 'M' : 'L'} ${px} ${py}`).join(' ')
                : buildRoundedArrowPath(c.fromX, c.fromY, c.toX, c.toY);
              const faded = hasSelection && !active;
              const arrowColor = active ? '#14532D' : faded ? '#E2DFD9' : '#78716C';
              const arrowY = c.toY;
              const arrowD = c.points
                ? `M ${c.toX - 6} ${arrowY - 5} L ${c.toX} ${arrowY} L ${c.toX - 6} ${arrowY + 5}`
                : `M ${c.toX - 5} ${arrowY - 6} L ${c.toX} ${arrowY} L ${c.toX + 5} ${arrowY - 6}`;
              return (
                <g
                  key={`${c.unionId}_${c.childId}`}
                  style={{ opacity: active ? 1 : hasSelection ? 0.65 : 0.78 }}
                  className="smooth-500"
                >
                  {active && (
                    <path
                      d={pathD}
                      fill="none"
                      stroke="#F7F7F5"
                      strokeWidth={5.2}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  )}
                  <path
                    d={pathD}
                    fill="none"
                    stroke={arrowColor}
                    strokeWidth={active ? 2.5 : 1.55}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className={active ? 'connector-active smooth-500' : 'smooth-500'}
                  />
                  <path
                    d={arrowD}
                    fill="none"
                    stroke={arrowColor}
                    strokeWidth={active ? 2.3 : 1.55}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="smooth-500"
                  />
                </g>
              );
            };
            return (
              <>
                {inactiveConnectors.map((c) => renderConnector(c, false))}
                {activeConnectors.map((c) => renderConnector(c, true))}
              </>
            );
          })()}

          {/* Marriage bridges — also 2-pass so active green bridges sit above inactive ones */}
          {(() => {
            const isTight = COMPACT_CARDS || HORIZONTAL_PHOTO_CARDS;
            const unionIdsWithChildren = new Set(layout.connectors.map((c) => c.unionId));
            const inactiveBridges: typeof layout.bridges = [];
            const activeBridges: typeof layout.bridges = [];
            for (const b of layout.bridges) {
              if (Math.abs(b.x2 - b.x1) <= 4) continue;
              const active = hasSelection && selection.highlightedUnionIds.has(b.unionId);
              if (active) activeBridges.push(b);
              else inactiveBridges.push(b);
            }
            const renderBridge = (b: (typeof layout.bridges)[number], active: boolean) => {
              const isPrev = Boolean(b.isPrevious);
              const circleR = isTight ? 6.5 : isPrev ? 8.5 : 10;
              const hasKids = unionIdsWithChildren.has(b.unionId);
              const showStem = hasKids && b.anchorBottomY > b.midY + circleR;
              const stemColor = active ? '#14532D' : isPrev ? '#9CA3AF' : '#78716C';
              return (
                <g
                  key={`bridge_${b.unionId}`}
                  style={{ opacity: hasSelection ? (active ? 1 : 0.24) : isPrev ? 0.65 : 0.9 }}
                  className="smooth-500"
                >
                  {showStem && active && (
                    <line
                      x1={b.midX}
                      y1={b.midY + circleR}
                      x2={b.midX}
                      y2={b.anchorBottomY + 1}
                      stroke="#F7F7F5"
                      strokeWidth={5.2}
                      strokeLinecap="round"
                    />
                  )}
                  {showStem && (
                    <line
                      x1={b.midX}
                      y1={b.midY + circleR}
                      x2={b.midX}
                      y2={b.anchorBottomY + 1}
                      stroke={stemColor}
                      strokeWidth={active ? 2.5 : isPrev ? 1.2 : 1.55}
                      strokeLinecap="round"
                      className={active ? 'connector-active smooth-500' : 'smooth-500'}
                    />
                  )}
                  <line
                    x1={b.x1}
                    y1={b.y1}
                    x2={b.x2}
                    y2={b.y2}
                    stroke={active ? '#14532D' : isPrev ? '#9CA3AF' : '#78716C'}
                    strokeWidth={active ? 2.2 : isPrev ? 1.2 : 1.45}
                    strokeDasharray={isPrev ? '4 4' : undefined}
                  />
                  <circle
                    cx={b.midX}
                    cy={b.midY}
                    r={circleR}
                    fill="#FFFFFF"
                    stroke={active ? '#14532D' : isPrev ? '#9CA3AF' : '#A8A29E'}
                    strokeWidth={active ? '1.6' : '1.2'}
                    strokeDasharray={isPrev ? '2.5 2' : undefined}
                  />
                  <text
                    x={b.midX}
                    y={b.midY + (isTight ? 3 : 3.5)}
                    textAnchor="middle"
                    fontSize={isTight ? '9' : isPrev ? '10.5' : '12'}
                    fontWeight="600"
                    fill={active ? '#14532D' : isPrev ? '#78716C' : '#57534E'}
                  >
                    +
                  </text>
                  {b.showOrderLabel && (
                    <text
                      x={b.midX}
                      y={isTight ? b.midY - CARD_HEIGHT * 0.42 - 4 : b.midY - (isPrev ? 13 : 15)}
                      textAnchor="middle"
                      fontSize="9.5"
                      fontWeight="600"
                      fill={isPrev ? '#78716C' : '#44403C'}
                    >
                      {isPrev ? 'Prev' : b.order === 1 ? '1st' : '2nd'}
                    </text>
                  )}
                </g>
              );
            };
            return (
              <>
                {inactiveBridges.map((b) => renderBridge(b, false))}
                {activeBridges.map((b) => renderBridge(b, true))}
              </>
            );
          })()}
        </svg>

        {/* Member Cards */}
        {Object.values(layout.positions).map((pos) => {
          const person = data.people[pos.personId];
          if (!person) return null;
          const theme = branchThemes[person.id];
          const label =
            (hasSelection && selection.roleByPersonId[person.id]) ||
            getDefaultRelationTag(data, person.id, pos.gen);
          const canAddParents = getParentIds(data, person.id).length === 0;
          const canAddSpouse = getUnionsForPerson(data, person.id).length < 2;
          // Place wide ghost box strictly on an unoccupied outer side — never between married partners!
          const hasRightNeighbor = Object.values(layout.positions).some(
            (other) =>
              other.personId !== person.id &&
              Math.abs(other.y - pos.y) < 30 &&
              other.x > pos.x &&
              other.x - (pos.x + CARD_WIDTH) < 142
          );
          const hasLeftNeighbor = Object.values(layout.positions).some(
            (other) =>
              other.personId !== person.id &&
              Math.abs(other.y - pos.y) < 30 &&
              other.x < pos.x &&
              pos.x - (other.x + CARD_WIDTH) < 142
          );
          const ghostSide = !hasRightNeighbor ? 'right' : !hasLeftNeighbor ? 'left' : 'none';
          return (
            <MemberCard
              key={person.id}
              person={person}
              x={pos.x}
              y={pos.y}
              theme={theme}
              isSelected={selection.selectedId === person.id}
              isHighlighted={selection.highlightedPersonIds.has(person.id)}
              hasSelection={hasSelection}
              isPreviousSpouse={layout.previousSpouseIds.has(person.id)}
              roleLabel={label}
              isHandTool={effectiveHand}
              canAddParents={canAddParents}
              canAddSpouse={canAddSpouse}
              ghostSide={ghostSide}
              onSelect={(id) => onSelectPerson(id)}
              onQuickAddParents={onQuickAddParents}
              onQuickAddSpouse={onQuickAddSpouse}
              onQuickAddSibling={onQuickAddSibling}
              onQuickAddChild={onQuickAddChild}
              onHoverChange={setHoveredId}
            />
          );
        })}

        {/* Calm muted hover preview capsule (replaces heavy pitch-black tag!) */}
        {hoveredPerson && hoveredPos && hoveredPerson.id !== selection.selectedId && !effectiveHand && (
          <div
            role="tooltip"
            style={{
              left: `${hoveredPos.x + CARD_WIDTH / 2}px`,
              top: `${Math.max(8, hoveredPos.y - (COMPACT_CARDS || HORIZONTAL_PHOTO_CARDS ? 20 : 36))}px`,
              transform: 'translateX(-50%)',
            }}
            className={`absolute z-30 pointer-events-none rounded-full bg-[#F5F5F1]/95 border border-[#DDDBD4] text-[#4B4944] font-medium whitespace-nowrap shadow-xs smooth-500 ${
              COMPACT_CARDS || HORIZONTAL_PHOTO_CARDS ? 'px-1.5 py-0 text-[8px]' : 'px-2.5 py-1 text-[10.5px]'
            }`}
          >
            {hoveredPerson.hometown
              ? `From ${hoveredPerson.hometown}`
              : hoveredPerson.notes
                ? hoveredPerson.notes.slice(0, 42)
                : 'Click to see family line'}
          </div>
        )}
      </div>

      {/* "Chart prepared for" — compact editable box in Edit Mode only (never overlaps cards while browsing!) */}
      {(isEditMode && onChangePreparedFor) ? (
        <div
          className="fixed bottom-[68px] right-4 z-30 w-[260px] no-print"
          onClick={(e) => e.stopPropagation()}
          onPointerDown={(e) => e.stopPropagation()}
        >
          <textarea
            rows={2}
            defaultValue={preparedFor || ''}
            key={preparedFor || ''}
            maxLength={400}
            aria-label="Chart prepared for"
            placeholder="Chart prepared for (prints in PDF footer)"
            onBlur={(e) => onChangePreparedFor(e.target.value)}
            className="w-full rounded-xl border border-dashed border-[#14532D]/45 bg-white/95 px-3 py-2 text-[11px] leading-snug text-right text-[#44403C] resize-none shadow-xs focus:outline-none focus:border-[#14532D]"
          />
        </div>
      ) : null}

      <div
        className="fixed bottom-4 right-4 z-30 flex items-center gap-2 no-print"
        onClick={(e) => e.stopPropagation()}
      >
        {onToggleNamesOnly && (
          <div className="floating-pill h-11 rounded-full p-1 hidden sm:flex items-center gap-0.5" role="group" aria-label="Card display style">
            <button
              type="button"
              onClick={() => onToggleNamesOnly(false)}
              className={`h-9 px-3 rounded-full text-xs font-medium cursor-pointer transition-colors ${
                !namesOnly ? 'bg-[#1C1917] text-white' : 'text-[#57534E] hover:bg-[#F4F0E8]'
              }`}
            >
              With photos
            </button>
            <button
              type="button"
              onClick={() => onToggleNamesOnly(true)}
              className={`h-9 px-3 rounded-full text-xs font-medium cursor-pointer transition-colors ${
                namesOnly ? 'bg-[#1C1917] text-white' : 'text-[#57534E] hover:bg-[#F4F0E8]'
              }`}
            >
              Names only
            </button>
          </div>
        )}

        <div className="floating-pill h-11 rounded-full px-1 flex items-center">
          <button
            type="button"
            onClick={() => {
              const vp = viewportRef.current;
              const cx = vp ? vp.clientWidth / 2 : window.innerWidth / 2;
              const cy = vp ? vp.clientHeight / 2 : window.innerHeight / 2;
              zoomAtPoint(zoom / 1.2, cx, cy);
            }}
            aria-label="Zoom out"
            title="Zoom out"
            className="w-9 h-9 rounded-full flex items-center justify-center text-[#44403C] hover:bg-[#F4F0E8] hover:text-[#1C1917] cursor-pointer"
          >
            <Minus className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              const displayPct = Math.round((zoom / Math.max(baselineZoom, 0.01)) * 100);
              if (Math.abs(displayPct - 100) <= 5) {
                fitAllTree();
              } else {
                fitTree();
              }
            }}
            title={
              Math.abs(Math.round((zoom / Math.max(baselineZoom, 0.01)) * 100) - 100) <= 5
                ? 'Fit whole tree on screen'
                : 'Reset to comfortable reading size (100%)'
            }
            className="px-2 h-9 rounded-full text-xs font-medium text-[#44403C] hover:bg-[#F4F0E8] tabular-nums cursor-pointer"
          >
            {Math.round((zoom / Math.max(baselineZoom, 0.01)) * 100)}%
          </button>
          <button
            type="button"
            onClick={() => {
              const vp = viewportRef.current;
              const cx = vp ? vp.clientWidth / 2 : window.innerWidth / 2;
              const cy = vp ? vp.clientHeight / 2 : window.innerHeight / 2;
              zoomAtPoint(Math.min(maxZoom, zoom * 1.2), cx, cy);
            }}
            aria-label="Zoom in"
            title="Zoom in"
            className="w-9 h-9 rounded-full flex items-center justify-center text-[#44403C] hover:bg-[#F4F0E8] hover:text-[#1C1917] cursor-pointer"
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>

        {!hideHelp && <div className="relative">
          {helpOpen && (
            <div
              role="menu"
              className="absolute bottom-[52px] right-0 w-[210px] floating-pill rounded-2xl p-1.5 flex flex-col"
            >
              {onOpenQuickStart && (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setHelpOpen(false);
                    onOpenQuickStart();
                  }}
                  className="min-h-[40px] px-3 rounded-xl text-left text-xs font-medium text-[#1C1917] hover:bg-[#F4F0E8] cursor-pointer"
                >
                  Quick Start Guide
                </button>
              )}
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setHelpOpen(false);
                  onOpenGuide();
                }}
                className="min-h-[40px] px-3 rounded-xl text-left text-xs font-medium text-[#1C1917] hover:bg-[#F4F0E8] cursor-pointer"
              >
                How It Works &amp; FAQ
              </button>
            </div>
          )}
          <button
            type="button"
            onClick={() => setHelpOpen((v) => !v)}
            aria-label="Help"
            aria-expanded={helpOpen}
            title="Help"
            className="floating-pill w-11 h-11 rounded-full flex items-center justify-center text-[#1C1917] hover:bg-[#F4F0E8] cursor-pointer"
          >
            <HelpCircle className="w-4 h-4" />
          </button>
        </div>}
      </div>
    </div>
  );
}
