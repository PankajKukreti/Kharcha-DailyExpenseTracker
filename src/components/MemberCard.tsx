import { Plus } from 'lucide-react';
import { Person } from '../types/family';
import { BranchTheme, CARD_HEIGHT, CARD_WIDTH, COMPACT_CARDS, HORIZONTAL_PHOTO_CARDS, formatFullName, isUnknownName } from '../utils/lineage';
import { getResolvedPhotoUrl } from '../assets/sampleImages';
import { isSafeImageUrl } from '../utils/storage';
import { AvatarCircle } from './AvatarCircle';

export type GhostSide = 'right' | 'left' | 'none';

interface MemberCardProps {
  person: Person;
  x: number;
  y: number;
  theme: BranchTheme;
  isSelected: boolean;
  isHighlighted: boolean;
  hasSelection: boolean;
  isPreviousSpouse?: boolean;
  roleLabel: string;
  isHandTool: boolean;
  canAddParents: boolean;
  canAddSpouse: boolean;
  ghostSide: GhostSide;
  onSelect: (personId: string) => void;
  onQuickAddParents?: (personId: string) => void;
  onQuickAddSpouse?: (personId: string) => void;
  onQuickAddSibling?: (personId: string) => void;
  onQuickAddChild?: (personId: string) => void;
  onHoverChange?: (personId: string | null) => void;
}

function shortenCardRoleLabel(label: string, compact: boolean): string {
  const match = label.match(/^((?:Great-)+)(Grandfather|Grandmother|Grandson|Granddaughter)$/i);
  if (match) {
    const count = (match[1].match(/Great-/gi) || []).length;
    const base = match[2];
    if (count === 1) {
      if (!compact) return label;
      const shortBase = base.replace(/^Grand/i, 'G-');
      return base.toLowerCase() === 'grandfather' || base.toLowerCase() === 'grandmother'
        ? `Gt. ${base}`
        : `Gt. ${shortBase}`;
    }
    const shortBase = base.replace(/^Grand/i, 'G-');
    return `${count}× Gt. ${shortBase}`;
  }
  if (compact && label === 'Great-Gd. Daughter') return 'Gt. G-Daughter';
  if (compact && label === 'Great-Gd. Son') return 'Gt. G-Son';
  return label;
}

export function MemberCard({
  person,
  x,
  y,
  theme,
  isSelected,
  isHighlighted,
  hasSelection,
  isPreviousSpouse = false,
  roleLabel,
  isHandTool,
  canAddParents,
  canAddSpouse,
  ghostSide,
  onSelect,
  onQuickAddParents,
  onQuickAddSpouse,
  onQuickAddSibling,
  onQuickAddChild,
  onHoverChange,
}: MemberCardProps) {
  const fullName = formatFullName(person);
  const unknownName = isUnknownName(person.name);
  const genderSymbol = unknownName ? '' : person.gender === 'female' ? '♀' : '♂';
  const genderColor = person.gender === 'female' ? '#9A5D72' : '#4A6B8A';
  const dimmed = hasSelection && !isHighlighted;
  const shouldFadePrev = isPreviousSpouse && !isSelected && !isHighlighted && !dimmed;
  const isTight = COMPACT_CARDS || HORIZONTAL_PHOTO_CARDS;
  const resolvedPhoto = getResolvedPhotoUrl(person);
  const hasRealPhoto = Boolean(
    resolvedPhoto &&
      (resolvedPhoto.startsWith('/') || resolvedPhoto.startsWith('data:') || isSafeImageUrl(resolvedPhoto))
  );

  const handleSideQuickAdd = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (canAddSpouse) {
      onQuickAddSpouse?.(person.id);
    } else {
      onQuickAddSibling?.(person.id);
    }
  };

  return (
    <div
      data-selected={isSelected ? 'true' : 'false'}
      className={`member-card-wrapper absolute smooth-500 ${shouldFadePrev ? 'prev-spouse-card' : ''}`}
      style={{
        left: `${x}px`,
        top: `${y}px`,
        width: `${CARD_WIDTH}px`,
        height: `${CARD_HEIGHT}px`,
        opacity: dimmed ? 0.36 : shouldFadePrev ? undefined : 1,
        filter: dimmed ? 'grayscale(100%)' : 'none',
        zIndex: isSelected ? 26 : isHighlighted ? 14 : 6,
      }}
      onMouseEnter={() => onHoverChange?.(person.id)}
      onMouseLeave={() => onHoverChange?.(null)}
    >
      <button
        type="button"
        onClick={(e) => {
          if (isHandTool) return;
          e.stopPropagation();
          onSelect(person.id);
        }}
        aria-pressed={isSelected}
        aria-label={`${fullName}${roleLabel ? `, ${roleLabel}` : ''}`}
        style={{
          backgroundColor: isSelected ? '#F2F8F4' : theme.cardBg,
          borderColor: isSelected
            ? '#14532D'
            : isHighlighted
              ? '#3D6B50'
              : theme.cardBorder,
          borderStyle: isPreviousSpouse && !isSelected && !isHighlighted ? 'dashed' : 'solid',
        }}
        className={`w-full h-full ${
          HORIZONTAL_PHOTO_CARDS
            ? `rounded-xl px-2 py-1.5 flex items-center ${hasRealPhoto ? 'gap-2 text-left' : 'flex-col justify-center text-center'}`
            : COMPACT_CARDS
              ? 'rounded-xl px-1.5 py-1 flex flex-col items-center justify-center text-center'
              : 'rounded-[20px] px-2.5 py-2.5 flex flex-col items-center justify-center text-center'
        } overflow-hidden border-[1.5px] smooth-500 ${
          isHandTool ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer'
        } ${
          isSelected
            ? 'shadow-[0_12px_28px_-8px_rgba(20,83,45,0.22)] -translate-y-0.5 ring-2 ring-[#14532D]/18'
            : isHighlighted
              ? 'shadow-sm'
              : 'shadow-[0_2px_8px_-2px_rgba(28,25,23,0.06)] hover:shadow-[0_10px_22px_-6px_rgba(28,25,23,0.12)] hover:-translate-y-0.5'
        }`}
      >
        {HORIZONTAL_PHOTO_CARDS ? (
          hasRealPhoto ? (
            <>
              <AvatarCircle person={person} size="sm" />
              <div className="min-w-0 flex-1 flex flex-col items-start justify-center">
                <span className="text-[10.5px] leading-tight font-bold text-[#1C1917] line-clamp-2 break-words">
                  {person.isLate && (
                    <span
                      className="inline-block w-1.5 h-1.5 rounded-full bg-[#B95A5A] mr-1 align-middle -mt-0.5"
                      title="Late"
                      aria-hidden="true"
                    />
                  )}
                  {fullName}
                  {genderSymbol && (
                    <span
                      style={{ color: genderColor }}
                      className="ml-0.5 text-[9.5px] font-semibold opacity-80 align-middle"
                      aria-hidden="true"
                    >
                      {genderSymbol}
                    </span>
                  )}
                </span>
                {roleLabel && (
                  <span
                    title={roleLabel}
                    className={`mt-0.5 px-1.5 text-[8.5px] py-0.5 rounded-full font-medium tracking-tight leading-tight max-w-full truncate border ${
                      isSelected
                        ? 'bg-[#E5F1E9] border-[#14532D]/25 text-[#14532D]'
                        : 'bg-[#F1F1ED] border-[#E2E1DC] text-[#57544F]'
                    }`}
                  >
                    {shortenCardRoleLabel(roleLabel, true)}
                  </span>
                )}
              </div>
            </>
          ) : (
            <>
              <span className="text-[11px] leading-tight font-bold text-[#1C1917] line-clamp-2 break-words px-0.5">
                {person.isLate && (
                  <span
                    className="inline-block w-1.5 h-1.5 rounded-full bg-[#B95A5A] mr-1 align-middle -mt-0.5"
                    title="Late"
                    aria-hidden="true"
                  />
                )}
                {fullName}
                {genderSymbol && (
                  <span
                    style={{ color: genderColor }}
                    className="ml-0.5 text-[9.5px] font-semibold opacity-80 align-middle"
                    aria-hidden="true"
                  >
                    {genderSymbol}
                  </span>
                )}
              </span>
              {roleLabel && (
                <span
                  title={roleLabel}
                  className={`mt-0.5 px-1.5 text-[8.5px] py-0.5 rounded-full font-medium tracking-tight leading-tight max-w-full truncate border ${
                    isSelected
                      ? 'bg-[#E5F1E9] border-[#14532D]/25 text-[#14532D]'
                      : 'bg-[#F1F1ED] border-[#E2E1DC] text-[#57544F]'
                  }`}
                >
                  {shortenCardRoleLabel(roleLabel, true)}
                </span>
              )}
            </>
          )
        ) : (
          <>
            {!COMPACT_CARDS && (
              <div className="mb-1.5">
                <AvatarCircle person={person} size="md" />
              </div>
            )}

            <span className={`${COMPACT_CARDS ? 'text-[10.5px]' : 'text-[12px]'} leading-tight font-bold text-[#1C1917] line-clamp-2 break-words px-0.5`}>
              {person.isLate && (
                <span
                  className="inline-block w-1.5 h-1.5 rounded-full bg-[#B95A5A] mr-1 align-middle -mt-0.5"
                  title="Late"
                  aria-hidden="true"
                />
              )}
              {fullName}
              {genderSymbol && (
                <span
                  style={{ color: genderColor }}
                  className={`ml-1 font-semibold opacity-80 align-middle ${COMPACT_CARDS ? 'text-[9.5px]' : 'text-[11px]'}`}
                  aria-hidden="true"
                >
                  {genderSymbol}
                </span>
              )}
            </span>

            {person.nickname && !COMPACT_CARDS && (
              <span className="text-[10px] text-[#5C5852] truncate max-w-full mt-0.5">
                &ldquo;{person.nickname}&rdquo;
              </span>
            )}

            {/* Calm muted light-grey capsule (only Selected keeps a gentle sage highlight) */}
            {roleLabel && (
              <span
                title={roleLabel}
                className={`${COMPACT_CARDS ? 'mt-0.5 px-1.5 text-[8.5px]' : 'mt-1.5 px-2.5 text-[9.5px]'} py-0.5 rounded-full font-medium tracking-tight leading-tight max-w-full truncate border ${
                  isSelected
                    ? 'bg-[#E5F1E9] border-[#14532D]/25 text-[#14532D]'
                    : 'bg-[#F1F1ED] border-[#E2E1DC] text-[#57544F]'
                }`}
              >
                {shortenCardRoleLabel(roleLabel, COMPACT_CARDS)}
              </span>
            )}

            {person.birthDate && (
              <span className="text-[9.5px] text-[#66635E] truncate max-w-full mt-0.5 tabular-nums">
                {person.birthDate}
              </span>
            )}
          </>
        )}
      </button>

      {/* Inline Quick-Add Ghost Connectors — placed ONLY on open outer sides (zero overlap with marriage bridge!) */}
      {!isHandTool && !dimmed && (
        <>
          {canAddParents && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onQuickAddParents?.(person.id);
              }}
              title="Add parents"
              aria-label={`Add parents for ${fullName}`}
              className={`quick-add-ghost absolute left-1/2 -translate-x-1/2 rounded-full bg-white/95 border border-dashed border-[#A8A69F] hover:border-[#14532D] hover:bg-[#F2F8F4] text-[#57544F] hover:text-[#14532D] shadow-xs flex items-center justify-center cursor-pointer z-30 ${
                isTight ? '-top-3 w-6 h-6' : '-top-3.5 w-7 h-7'
              }`}
            >
              <Plus className={isTight ? 'w-3 h-3' : 'w-3.5 h-3.5'} />
            </button>
          )}

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onQuickAddChild?.(person.id);
            }}
            title="Add child"
            aria-label={`Add child for ${fullName}`}
            className={`quick-add-ghost absolute left-1/2 -translate-x-1/2 rounded-full bg-white/95 border border-dashed border-[#A8A69F] hover:border-[#14532D] hover:bg-[#F2F8F4] text-[#57544F] hover:text-[#14532D] shadow-xs flex items-center justify-center cursor-pointer z-30 ${
              isTight ? '-bottom-3 w-6 h-6' : '-bottom-3.5 w-7 h-7'
            }`}
          >
            <Plus className={isTight ? 'w-3 h-3' : 'w-3.5 h-3.5'} />
          </button>

          {ghostSide !== 'none' && (
            <>
              {/* Invisible bridge spanning the gap so moving toward Add spouse/sibling never drops hover */}
              <div
                aria-hidden="true"
                style={{
                  left: ghostSide === 'right' ? `${CARD_WIDTH - 2}px` : undefined,
                  right: ghostSide === 'left' ? `${CARD_WIDTH - 2}px` : undefined,
                  top: '0px',
                  width: `${isTight ? 14 : 24}px`,
                  height: `${CARD_HEIGHT}px`,
                }}
                className="quick-add-bridge absolute z-20"
              />
              <button
                type="button"
                onClick={handleSideQuickAdd}
                title={canAddSpouse ? 'Add spouse' : 'Add sibling'}
                aria-label={canAddSpouse ? `Add spouse for ${fullName}` : `Add sibling for ${fullName}`}
                style={{
                  left: ghostSide === 'right' ? `${CARD_WIDTH + (isTight ? 8 : 18)}px` : undefined,
                  right: ghostSide === 'left' ? `${CARD_WIDTH + (isTight ? 8 : 18)}px` : undefined,
                  top: isTight ? '6px' : '14px',
                  width: isTight ? '84px' : '108px',
                  height: `${CARD_HEIGHT - (isTight ? 12 : 28)}px`,
                }}
                className="quick-add-ghost absolute rounded-[18px] bg-white/85 backdrop-blur-[2px] border-[1.5px] border-dashed border-[#CFCFC8] hover:border-[#14532D]/60 hover:bg-[#F4F9F5]/95 text-[#66635E] hover:text-[#14532D] flex flex-col items-center justify-center gap-1 cursor-pointer z-25"
              >
                <span className="w-8 h-8 rounded-full bg-[#F3F3EE] flex items-center justify-center">
                  <Plus className="w-4 h-4" />
                </span>
                <span className="text-[10.5px] font-medium">
                  {canAddSpouse ? 'Add spouse' : 'Add sibling'}
                </span>
              </button>
            </>
          )}
        </>
      )}
    </div>
  );
}
