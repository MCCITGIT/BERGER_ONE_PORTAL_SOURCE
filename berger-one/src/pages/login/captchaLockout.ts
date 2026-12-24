const FAIL_COUNT_KEY = 'login_captcha_fail_count';
const LOCKED_UNTIL_KEY = 'login_captcha_locked_until';

export const CAPTCHA_MAX_ATTEMPTS = 5;
export const CAPTCHA_LOCKOUT_MS = 5 * 60 * 1000;

export function getCaptchaLockedUntil(): number {
    const raw = sessionStorage.getItem(LOCKED_UNTIL_KEY);
    if (!raw) return 0;
    const until = parseInt(raw, 10);
    return Number.isFinite(until) ? until : 0;
}

export function isCaptchaLocked(now = Date.now()): boolean {
    return getCaptchaLockedUntil() > now;
}

function getFailCount(): number {
    const raw = sessionStorage.getItem(FAIL_COUNT_KEY);
    if (!raw) return 0;
    const count = parseInt(raw, 10);
    return Number.isFinite(count) ? count : 0;
}

export function recordCaptchaFailure(now = Date.now()): { locked: boolean; attemptsLeft: number } {
    if (isCaptchaLocked(now)) {
        return { locked: true, attemptsLeft: 0 };
    }

    const next = getFailCount() + 1;
    if (next >= CAPTCHA_MAX_ATTEMPTS) {
        sessionStorage.setItem(LOCKED_UNTIL_KEY, String(now + CAPTCHA_LOCKOUT_MS));
        sessionStorage.setItem(FAIL_COUNT_KEY, '0');
        return { locked: true, attemptsLeft: 0 };
    }

    sessionStorage.setItem(FAIL_COUNT_KEY, String(next));
    return { locked: false, attemptsLeft: CAPTCHA_MAX_ATTEMPTS - next };
}

export function getCaptchaAttemptsRemaining(now = Date.now()): number {
    if (isCaptchaLocked(now)) return 0;
    return Math.max(0, CAPTCHA_MAX_ATTEMPTS - getFailCount());
}

export function clearCaptchaFailCount(): void {
    sessionStorage.setItem(FAIL_COUNT_KEY, '0');
}

export function clearCaptchaLockout(now = Date.now()): void {
    const until = getCaptchaLockedUntil();
    if (until > now) return;
    sessionStorage.removeItem(LOCKED_UNTIL_KEY);
    sessionStorage.setItem(FAIL_COUNT_KEY, '0');
}

export function formatLockoutRemaining(ms: number): string {
    const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    return `${minutes}:${seconds.toString().padStart(2, '0')}`;
}