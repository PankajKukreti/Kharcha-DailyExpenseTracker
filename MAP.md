# Kharcha Project Map (`v11.6.0`)

Quick single-page index so you can jump straight to the right file without scanning the whole repo.

## 1. Design Tokens & Shared UI Shell
| What | File | Notes |
|---|---|---|
| Global CSS tokens & animations | `src/index.css` | `--accent*`, `--orb-*`, `--surface-card`, `--surface-inset`, `--surface-sheet`, `--border-subtle`, `--text-title`, `--text-body`, `--text-meta`, `--radius-card`, `--radius-sheet`, `--radius-pill`, `animate-breadcrumb-pulse` |
| Reusable sheet/modal shell | `src/components/SheetShell.tsx` | Shared backdrop, drag handle, `scrollTop <= 2` swipe-down dismiss, safe-area padding |
| Version History & Future List data | `src/data/versionHistory.ts` | Single source of truth for `v11.2` → `v11.6.0` + `FUTURE_LIST` |
| Version History sheet UI | `src/components/VersionHistoryModal.tsx` | Opened from `Version …` link inside Settings |

## 2. Core Data, Parsing & Sync (`src/lib/` + `src/data/`)
| Feature | File | Key Exports |
|---|---|---|
| Categories & smart emojis | `src/data/categories.ts` | `CATEGORIES`, `CATEGORY_MAP`, `INTEREST_PRESETS`, `getSmartEmoji` (item-before-store, cooked-vs-raw) |
| Voice/text parser, dates & search | `src/lib/parser.ts` | `parseVoiceInput`, `formatReadableDate`, `formatReadableTime`, `formatReadableDateTime`, `smartSearchMatches` (multi-word, synonyms, year/month/day/time), `buildSmartSearchSuggestions` |
| Local state & backup/export | `src/lib/store.ts` | `AppState`, `Transaction`, `loadAppState`, `saveAppState`, `computeDashboardStats`, `mergeTransactions`, `mergeSafeSettings` |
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
| `src/App.tsx` | Main shell, state, cloud sync, filter tabs, entry list, search dropdown (incl. saved reminders), Back stack, lazy-loaded modals |
| `HeroDashboard.tsx` | Monthly total card, `< Month >` swipe switcher, read-only budget, Details accordion, `Est. next month` (median of last 3 months) |
| `CategoryBar.tsx` | Stacked spending bar + legend dimming; feeds temporary active pill (`tempCategoryTab`) |
| `VoiceDock.tsx` | Floating Expense Orb, live transcript, quick `+`/keyboard trigger |
| `VoiceConfirmSheet.tsx` | Multi-entry / unit-price `"each"` / typo / duplicate confirmation |
| `ManualEntryDrawer.tsx` | Add/Edit expense or reminder (`Once`/`1 mo`/`3 mo`/`6 mo`/`1 yr`), `Add again today`, top 4 frequent 1-tap chips |
| `DueReminderCard.tsx` | Home-screen due reminder card (`OK, add` / `Change` / `Tomorrow` / `Skip` + usual-amount update) |
| `RemindersSheet.tsx` | Uses `SheetShell`; lists active/paused/overdue reminders, auto-scrolls & highlights newly saved reminder |
| `SettingsModal.tsx` | Account sync, budget, export/restore, Reminders row (with `New` highlight), inline theme & currency notices, tappable Version History link |
| `ImportFromAppModal.tsx` | On-device CSV importer + sample template + AI prompt copy |
| `OpeningSplash.tsx`, `SeasonalBackdrop.tsx` | Once-per-session splash + `FestiveLogoMark` (splash & header logo) |
| `QuickGuideOverlay.tsx`, `InterestOnboarding.tsx` | Play Store–ready 3-slide welcome + category picker |
| `FeedbackModal.tsx`, `PrivacyFaqModal.tsx`, `MicHelpModal.tsx` | Secondary help/support modals (lazy-loaded) |
| `ErrorBoundary.tsx`, `PwaUpdateBanner.tsx`, `RotateNotice.tsx` | Safety & PWA UX helpers |

## 4. Config, Scripts & Rules
- `vite.config.ts` — `__APP_VERSION__` (`11.6.0`), PWA manifest & workbox cache
- `scripts/qa-check.ts` — Pre-ship QA test suite (`npm test`)
- `RULES.md` — Permanent rules, 5-point pre-feature conflict checklist & Future List
