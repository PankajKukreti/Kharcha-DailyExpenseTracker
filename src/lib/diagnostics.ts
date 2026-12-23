const REPORT_EMAIL = 'pdygsp@gmail.com';
const HEALTH_LOG_KEY = 'kharcha_health_log_v1';
const CRASH_TIMES_KEY = 'kharcha_crash_times_v1';
const REPORT_COOLDOWN_MS = 60_000;
const LOOP_WINDOW_MS = 15_000;
const MAX_BREADCRUMBS = 8;
const MAX_LOG_ITEMS = 5;

export interface CrashDiagnostic {
  id: string;
  at: string;
  version: string;
  source: 'render' | 'runtime' | 'promise';
  message: string;
  area: string;
  device: string;
  online: boolean;
  actions: string[];
  loopDetected: boolean;
}

const breadcrumbs: string[] = [];
let lastReportSentAt = 0;
let watchersInstalled = false;

export function sanitizeDiagnosticText(input: unknown, maxLen = 220): string {
  const raw =
    input instanceof Error
      ? `${input.name || 'Error'}: ${input.message || ''}`
      : typeof input === 'string'
        ? input
        : String(input ?? 'Unknown error');

  return raw
    // Redact emails
    .replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, '[email]')
    // Redact query/token fragments in URLs
    .replace(/(https?:\/\/[^\s?#]+)[?#][^\s]*/g, '$1')
    // Redact long alphanumeric tokens/UIDs (20+ chars)
    .replace(/\b[a-zA-Z0-9_-]{20,}\b/g, '[id]')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen) || 'Unexpected error';
}

function getAppVersionLabel(): string {
  try {
    return typeof __APP_VERSION__ === 'string' ? `v${__APP_VERSION__}` : 'unknown';
  } catch {
    return 'unknown';
  }
}

function getDeviceSummary(): string {
  if (typeof navigator === 'undefined') return 'unknown';
  const ua = navigator.userAgent || '';
  const os = /iPhone|iPad|iPod/i.test(ua)
    ? 'iOS'
    : /Android/i.test(ua)
      ? 'Android'
      : /Windows/i.test(ua)
        ? 'Windows'
        : /Mac OS X/i.test(ua)
          ? 'macOS'
          : /Linux/i.test(ua)
            ? 'Linux'
            : 'Device';
  const browser = /Edg\//i.test(ua)
    ? 'Edge'
    : /Chrome\//i.test(ua) && !/Edg\//i.test(ua)
      ? 'Chrome'
      : /Safari\//i.test(ua) && !/Chrome\//i.test(ua)
        ? 'Safari'
        : /Firefox\//i.test(ua)
          ? 'Firefox'
          : 'Browser';
  const isStandalone =
    typeof window !== 'undefined' &&
    (window.matchMedia?.('(display-mode: standalone)').matches ||
      Boolean((navigator as { standalone?: boolean }).standalone));
  const width = typeof window !== 'undefined' ? `${window.innerWidth}px` : '';
  return [os, browser, isStandalone ? 'Installed app' : 'Web', width].filter(Boolean).join(' · ');
}

export function recordActionBreadcrumb(action: string): void {
  const safe = action.replace(/[^a-zA-Z0-9_:-]/g, '').slice(0, 36);
  if (!safe) return;
  if (breadcrumbs[breadcrumbs.length - 1] === safe) return;
  breadcrumbs.push(safe);
  if (breadcrumbs.length > MAX_BREADCRUMBS) {
    breadcrumbs.shift();
  }
}

export function getActionBreadcrumbs(): string[] {
  return [...breadcrumbs];
}

function checkAndRecordCrashLoop(): boolean {
  try {
    const now = Date.now();
    const raw = window.sessionStorage.getItem(CRASH_TIMES_KEY);
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    const recent = Array.isArray(parsed)
      ? parsed.filter((t): t is number => typeof t === 'number' && now - t < LOOP_WINDOW_MS)
      : [];
    recent.push(now);
    window.sessionStorage.setItem(CRASH_TIMES_KEY, JSON.stringify(recent.slice(-5)));
    return recent.length >= 2;
  } catch {
    return false;
  }
}

export function clearCrashLoopFlag(): void {
  try {
    window.sessionStorage.removeItem(CRASH_TIMES_KEY);
  } catch {
    // Ignore storage issues
  }
}

export function loadHealthLog(): CrashDiagnostic[] {
  try {
    const raw = window.localStorage.getItem(HEALTH_LOG_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as CrashDiagnostic[]).slice(0, MAX_LOG_ITEMS) : [];
  } catch {
    return [];
  }
}

export function recordCrashDiagnostic(
  source: CrashDiagnostic['source'],
  error: unknown,
  area = 'app'
): CrashDiagnostic {
  const loopDetected = source === 'render' ? checkAndRecordCrashLoop() : false;
  const entry: CrashDiagnostic = {
    id: `err_${Date.now()}`,
    at: new Date().toISOString(),
    version: getAppVersionLabel(),
    source,
    message: sanitizeDiagnosticText(error),
    area: sanitizeDiagnosticText(area, 60),
    device: getDeviceSummary(),
    online: typeof navigator === 'undefined' ? true : navigator.onLine,
    actions: getActionBreadcrumbs(),
    loopDetected,
  };

  try {
    const existing = loadHealthLog();
    window.localStorage.setItem(
      HEALTH_LOG_KEY,
      JSON.stringify([entry, ...existing].slice(0, MAX_LOG_ITEMS))
    );
  } catch {
    // Ignore storage quota failures
  }
  return entry;
}

export function formatDiagnosticText(d: CrashDiagnostic): string {
  return [
    `Version: ${d.version}`,
    `Time: ${d.at}`,
    `Type: ${d.source}${d.loopDetected ? ' (repeat loop stopped)' : ''}`,
    `Area: ${d.area}`,
    `Message: ${d.message}`,
    `Device: ${d.device}`,
    `Online: ${d.online ? 'Yes' : 'No'}`,
    `Last steps: ${d.actions.length > 0 ? d.actions.join(' → ') : 'none'}`,
  ].join('\n');
}

export async function sendCrashReport(
  diagnostic: CrashDiagnostic
): Promise<{ ok: boolean; reason?: string }> {
  const now = Date.now();
  if (lastReportSentAt > 0 && now - lastReportSentAt < REPORT_COOLDOWN_MS) {
    return { ok: false, reason: 'Already sent a moment ago. Please wait a minute.' };
  }
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return { ok: false, reason: 'You are offline right now. Try again when online.' };
  }
  try {
    const res = await fetch(`https://formsubmit.co/ajax/${REPORT_EMAIL}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        _subject: `Kharcha Crash Report (${diagnostic.version}) — ${diagnostic.area}`,
        _captcha: 'false',
        type: 'Auto Crash Report (user-approved)',
        message: formatDiagnosticText(diagnostic),
      }),
    });
    if (!res.ok) {
      return { ok: false, reason: 'Could not send report right now.' };
    }
    lastReportSentAt = now;
    return { ok: true };
  } catch {
    return { ok: false, reason: 'Could not connect. Check your internet and try again.' };
  }
}

export function installGlobalErrorWatchers(): void {
  if (watchersInstalled || typeof window === 'undefined') return;
  watchersInstalled = true;

  window.addEventListener('error', (event) => {
    // Ignore benign cross-origin script noise without details
    const msg = event.message || (event.error instanceof Error ? event.error.message : '');
    if (!msg || /ResizeObserver loop|Script error\.?$/i.test(msg)) return;
    recordCrashDiagnostic('runtime', event.error ?? msg, 'window');
  });

  window.addEventListener('unhandledrejection', (event) => {
    const reason = event.reason;
    const msg = reason instanceof Error ? reason.message : String(reason ?? '');
    if (!msg || /AbortError|cancelled/i.test(msg)) return;
    recordCrashDiagnostic('promise', reason, 'async');
  });
}
