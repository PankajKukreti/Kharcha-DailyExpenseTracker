# Kharcha Project Map (`v11.7.7`)

Quick single-page index so you can jump straight to the right file without scanning the whole repo.

## 1. Design Tokens & Shared UI Shell
| What | File | Notes |
|---|---|---|
| Global CSS tokens & animations | `src/index.css` | Tailwind v4 `@theme` dynamic `rem`/`clamp()` scale, 3-level ink, motion tokens (`--motion-fast/base/sheet`), `.tx-row-cv`, `[data-app-hidden='true']`, `[data-motion='lite']`, `prefers-reduced-motion` |
| Standardized UI blueprints | `DESIGN.md` | Sheet, picker, empty-state, control & Settings order blueprint (M3 + iOS HIG) |
| Bug & lesson diary | `LESSONS.md` | Root-cause diary linked to automated `npm test` checks |
| Reusable sheet/modal shell | `src/components/SheetShell.tsx` | Shared backdrop, `useBodyScrollLock`, touch-safe header, inline `titleMeta`, `scrollTop <= 2` swipe-down dismiss, pinned `footer` slot |
| Reusable dark picker sheet | `src/components/OptionPickerSheet.tsx` | Replaces every raw `<select>` popup (Language, searchable Currency, CSV columns) |
| Background scroll lock hook | `src/lib/useBodyScrollLock.ts` | Reference-counted scroll lock preserving exact `scrollY` for stacked sheets |
| Shared toast banner | `src/components/ToastBanner.tsx` | Single high-contrast, 2-line wrapping bottom banner reused by Delete Undo, Edit Undo & Reminder Saved |
| Version History & Future List data | `src/data/versionHistory.ts` | Single source of truth for `v11.2` → `v11.7.7` + `FUTURE_LIST` |
| Version History sheet UI | `src/components/VersionHistoryModal.tsx` | Opened from `Version …` link inside Settings |

## 2. Core Data, Parsing & Sync (`src/lib/` + `src/data/`)
| Feature | File | Key Exports |
|---|---|---|
| Categories & smart emojis | `src/data/categories.ts` | `CATEGORIES`, `CATEGORY_MAP`, `INTEREST_PRESETS`, `getSmartEmoji` (item-before-store, cooked-vs-raw) |
| Voice/text parser, dates & search | `src/lib/parser.ts` | `parseVoiceInput`, `formatReadableDate`, `formatReadableTime`, `formatReadableDateTime`, `smartSearchMatches` (multi-word, synonyms, year/month/day/time), `buildSmartSearchSuggestions` |
| Local state & backup/export | `src/lib/store.ts` | `AppState`, `Transaction`, `loadAppState`, `saveAppState`, `computeDashboardStats`, `isInCurrentWeek`, `mergeTransactions`, `mergeSafeSettings` |
| Persistent offline sync queue | `src/lib/offlineQueue.ts` | UID-scoped `localStorage` queue (`kharcha_sync_queue_v1`) surviving offline closes/reloads |
| Haptics & adaptive motion | `src/lib/haptics.ts` | `triggerHaptic` (reduced-motion safe), `initAdaptiveMotion` (low-power & background pause) |
| Recurring reminders (1m/3m/6m/1y) | `src/lib/reminders.ts` | `Reminder`, `ReminderRepeat`, `REMINDER_REPEAT_OPTIONS`, `computeNextDueDate`, `detectFutureOrRecurringCue`, `buildGoogleCalendarUrl` |
| Firebase Auth + Firestore sync | `src/lib/firebase.ts` | `subscribeToCloudExpenses`, `subscribeToCloudReminders`, `upsertReminderInCloud`, `batchUploadExpensesToCloud` |
| Firestore rules & schema blueprint | `firestore.rules`, `firebase-blueprint.json` | Owner-only RBAC; `repeat` allows `once`, `monthly`, `quarterly`, `half_yearly`, `yearly` |
| CSV import helper | `src/lib/csvImport.ts` | Bank CSV header detection, Debit/Credit parsing, income skipping |
| Currencies & formatting | `src/lib/currencies.ts` | `CURRENCIES`, `formatMoney`, `formatGroupedNumberInput` |
| Translations (`en` / `hi` / `pa`) | `src/lib/i18n.ts` | `t`, `LANGUAGE_OPTIONS` |
| Seasonal splash theme | `src/lib/seasonalTheme.ts` | 3-day fixed & 2026–2028 Indian lunar festival windows + `?season=` preview override |
| Crash diagnostics | `src/lib/diagnostics.ts` | Sanitized diagnostic log + opt-in FormSubmit report |
| Voice recognition & TTS replies | `src/lib/useVoiceRecognition.ts`, `src/lib/voiceAssistant.ts` | Speech input + spoken replies |

## 3. Screens & Components (`src/components/`)
| Component | Purpose |
|---|---|
| `src/App.tsx` | Main shell, state, cloud sync, month-matched tabs, inline first-date summary count, dashed `More in <Category>` card w/ count & match highlight, 2–3 click zero-jump pagination + `↑ Top` pill, full-height swipe zone |
| `HeroDashboard.tsx` | Monthly total card, tappable mobile `"Spent this month"` label + compact Details toggle (single-line Today/Budget left), steady amount size, desktop Row-1 `< Month >`, read-only budget w/ `% used · % left`, `"Same as last month"` tie, `Est. next month` |
| `DesktopInsightsPanel.tsx` | Desktop-only (`lg:`) panel showing ONLY upcoming reminders when active (Month pace removed) |
| `CategoryBar.tsx` | Compact `Top spending` stacked bar + legend dimming; feeds temporary active pill (`tempCategoryTab`) appended at end of fixed tabs |
| `VoiceDock.tsx` | Floating Expense Orb, collapsible idle spacer, live transcript, quick `+`/keyboard trigger, `ResizeObserver` height reporter (`--dock-clearance`) |
| `VoiceConfirmSheet.tsx` | Multi-entry / unit-price `"each"` / typo / duplicate confirmation with direct `OptionPickerSheet` Category & Payment mode pickers |
| `ManualEntryDrawer.tsx` | Uses `SheetShell` with native numeric keyboard, below-input hints/quick prices, fixed-order zero-jump `3×3` category grid (`Bills`, `Other` top-right), inline `Repeat`, built-in dark `DatePickerSheet`, pinned footer |
| `DueReminderCard.tsx` | Compact home-screen due reminder card (inline `Add` on row 1 / `Change` / `Tomorrow` / `Skip`, decimal-safe, `autoComplete="off"`) |
| `RemindersSheet.tsx` | Uses `SheetShell` with inline `titleMeta` count, honest empty state + centered `+ Add reminder`, pinned bottom button when non-empty |
| `SettingsModal.tsx` | M3/iOS HIG order (Account → Money w/ Budget On/Off, Currency, Reminders → Preferences → Voice → Data → Install → Help → neutral Sign out → Danger zone), word-start `matchSettingsSearch`, `OptionPickerSheet`, smooth Check for update overlay |
| `ImportFromAppModal.tsx` | Uses `SheetShell`; on-device CSV importer + sample template + AI prompt copy |
| `OpeningSplash.tsx`, `SeasonalBackdrop.tsx` | Once-per-session splash + `FestiveLogoMark` (splash & header logo) |
| `QuickGuideOverlay.tsx`, `InterestOnboarding.tsx` | Play Store–ready 3-slide welcome + single fixed-order zero-jump `2/3/5`-col picker incl. **Investments** & **Kids & Family** |
| `FeedbackModal.tsx`, `PrivacyFaqModal.tsx`, `MicHelpModal.tsx` | All use `SheetShell`; secondary help/support modals (lazy-loaded) |
| `ErrorBoundary.tsx`, `PwaUpdateBanner.tsx`, `RotateNotice.tsx` | Safety & PWA UX helpers |

## 4. Config, Scripts & Rules
- `vite.config.ts` — `__APP_VERSION__` (`11.7.7`), PWA manifest & workbox cache
- `scripts/qa-check.ts` — Pre-ship QA test suite (`npm test`)
- `RULES.md`, `DESIGN.md`, `LESSONS.md` — Permanent rules, UI blueprints & bug diary
