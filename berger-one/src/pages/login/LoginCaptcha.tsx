import { useCallback, useEffect, useRef, useState } from 'react';
import { FaShieldHalved, FaCircleCheck } from 'react-icons/fa6';
import { IoReload, IoVolumeHigh } from 'react-icons/io5';
import { commonErrorToast, commonSuccessToast } from '../../services/functions/commonToast';
import { loginInputClass, loginLabelClass } from './loginFormStyles';
import {
    CAPTCHA_MAX_ATTEMPTS,
    clearCaptchaFailCount,
    clearCaptchaLockout,
    formatLockoutRemaining,
    getCaptchaAttemptsRemaining,
    getCaptchaLockedUntil,
    isCaptchaLocked,
    recordCaptchaFailure,
} from './captchaLockout';

const CHARSET = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789';

function generateCaptchaText(length = 6) {
    return Array.from({ length }, () => CHARSET[Math.floor(Math.random() * CHARSET.length)]).join('');
}

function drawCaptcha(canvas: HTMLCanvasElement, text: string) {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const { width, height } = canvas;
    ctx.clearRect(0, 0, width, height);
    const bg = ctx.createLinearGradient(0, 0, width, height);
    bg.addColorStop(0, '#fff1f5');
    bg.addColorStop(0.5, '#ffffff');
    bg.addColorStop(1, '#eef2ff');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);

    for (let i = 0; i < 5; i++) {
        ctx.strokeStyle = `rgba(67, 97, 238, ${0.06 + Math.random() * 0.12})`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(Math.random() * width, Math.random() * height);
        ctx.bezierCurveTo(
            Math.random() * width,
            Math.random() * height,
            Math.random() * width,
            Math.random() * height,
            Math.random() * width,
            Math.random() * height
        );
        ctx.stroke();
    }

    const segment = width / (text.length + 1);
    for (let i = 0; i < text.length; i++) {
        ctx.save();
        const fontSize = 18 + Math.floor(Math.random() * 6);
        ctx.font = `bold ${fontSize}px Georgia, 'Times New Roman', serif`;
        ctx.fillStyle = Math.random() > 0.5 ? '#1e293b' : '#be185d';
        const x = segment * (i + 1);
        const y = height / 2 + 5 + (Math.random() - 0.5) * 6;
        ctx.translate(x, y);
        ctx.rotate((Math.random() - 0.5) * 0.55);
        ctx.fillText(text[i], -fontSize * 0.25, 0);
        ctx.restore();
    }

    for (let i = 0; i < 35; i++) {
        ctx.fillStyle = `rgba(17, 24, 39, ${Math.random() * 0.25})`;
        ctx.fillRect(Math.random() * width, Math.random() * height, 1.5, 1.5);
    }
}

type LoginCaptchaProps = {
    onVerifiedChange: (verified: boolean) => void;
    onLockoutChange?: (locked: boolean) => void;
};

const LoginCaptcha = ({ onVerifiedChange, onLockoutChange }: LoginCaptchaProps) => {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const captchaAnswerRef = useRef('');
    const [userInput, setUserInput] = useState('');
    const [verified, setVerified] = useState(false);
    const [lockedUntil, setLockedUntil] = useState(() => getCaptchaLockedUntil());
    const locked = lockedUntil > Date.now();
    const [lockCountdown, setLockCountdown] = useState(() =>
        locked ? formatLockoutRemaining(lockedUntil - Date.now()) : ''
    );
    const [attemptsRemaining, setAttemptsRemaining] = useState(() => getCaptchaAttemptsRemaining());

    const applyLockoutState = useCallback(
        (until: number) => {
            const now = Date.now();
            if (until > now) {
                setLockedUntil(until);
                setLockCountdown(formatLockoutRemaining(until - now));
                setAttemptsRemaining(0);
                setVerified(false);
                setUserInput('');
                onVerifiedChange(false);
                onLockoutChange?.(true);
                return;
            }
            setLockedUntil(0);
            setLockCountdown('');
            setAttemptsRemaining(getCaptchaAttemptsRemaining(now));
            onLockoutChange?.(false);
            clearCaptchaLockout(now);
        },
        [onLockoutChange, onVerifiedChange]
    );

    const refreshCaptcha = useCallback(() => {
        if (isCaptchaLocked()) return;
        const text = generateCaptchaText();
        captchaAnswerRef.current = text;
        setUserInput('');
        setVerified(false);
        onVerifiedChange(false);
        const canvas = canvasRef.current;
        if (canvas) {
            drawCaptcha(canvas, text);
        }
    }, [onVerifiedChange]);

    useEffect(() => {
        applyLockoutState(getCaptchaLockedUntil());
        if (!isCaptchaLocked()) {
            refreshCaptcha();
        }
    }, [applyLockoutState, refreshCaptcha]);

    useEffect(() => {
        if (lockedUntil <= Date.now()) return;

        const tick = () => {
            const until = lockedUntil;
            const remaining = until - Date.now();
            if (remaining <= 0) {
                applyLockoutState(0);
                refreshCaptcha();
                return;
            }
            setLockCountdown(formatLockoutRemaining(remaining));
        };

        tick();
        const id = window.setInterval(tick, 1000);
        return () => window.clearInterval(id);
    }, [applyLockoutState, lockedUntil, refreshCaptcha]);

    const handleVerify = () => {
        if (isCaptchaLocked()) {
            commonErrorToast(`Too many attempts. Try again in ${lockCountdown || 'a few minutes'}.`);
            return;
        }
        const normalizedInput = userInput.trim();
        if (!normalizedInput) {
            commonErrorToast('Please type the characters shown above');
            return;
        }
        if (normalizedInput === captchaAnswerRef.current) {
            clearCaptchaFailCount();
            setAttemptsRemaining(CAPTCHA_MAX_ATTEMPTS);
            setVerified(true);
            onVerifiedChange(true);
            commonSuccessToast('CAPTCHA verified');
            return;
        }

        const { locked: nowLocked, attemptsLeft } = recordCaptchaFailure();
        setAttemptsRemaining(attemptsLeft);
        if (nowLocked) {
            setAttemptsRemaining(0);
            applyLockoutState(getCaptchaLockedUntil());
            commonErrorToast('Too many failed attempts. CAPTCHA locked for 5 minutes.');
            return;
        }

        commonErrorToast(
            attemptsLeft > 0
                ? `CAPTCHA does not match. ${attemptsLeft} attempt${attemptsLeft === 1 ? '' : 's'} remaining.`
                : 'CAPTCHA does not match. Please try again.'
        );
        refreshCaptcha();
    };

    const handleSpeak = () => {
        if (locked) return;
        if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
            commonErrorToast('Audio CAPTCHA is not supported in this browser');
            return;
        }
        window.speechSynthesis.cancel();
        const spoken = captchaAnswerRef.current.split('').join(' ');
        const utterance = new SpeechSynthesisUtterance(spoken);
        utterance.rate = 0.85;
        window.speechSynthesis.speak(utterance);
    };

    const shellClass = locked
        ? 'overflow-hidden rounded-xl border border-red-200/90 bg-red-50/50 p-2.5 shadow-sm ring-1 ring-red-300/40'
        : verified
          ? 'overflow-hidden rounded-xl border border-emerald-200/90 bg-emerald-50/40 p-2.5 shadow-sm ring-1 ring-emerald-400/30'
          : 'overflow-hidden rounded-xl border border-white/80 bg-white/80 p-2.5 shadow-[0_4px_18px_-12px_rgba(67,97,238,0.35)] ring-1 ring-slate-200/70 backdrop-blur-sm';

    return (
        <div className={shellClass}>
            {locked ? (
                <p className="mb-2 rounded-lg bg-red-100/80 px-2 py-1.5 text-center text-xs font-semibold text-red-800">
                    Too many wrong attempts. Try again in {lockCountdown}.
                </p>
            ) : null}
            <div className="mb-1.5 flex items-start justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2">
                    <span
                        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md ${verified ? 'bg-emerald-500/15 text-emerald-600' : 'bg-gradient-to-br from-[#ef1262]/15 to-[#4361ee]/15 text-white-dark'}`}
                    >
                        {verified ? <FaCircleCheck className="h-3 w-3" /> : <FaShieldHalved className="h-3 w-3" />}
                    </span>
                    <p className={`${loginLabelClass} !mb-0 text-xs leading-tight text-gray-600 dark:text-gray-400`}>
                        Security check — type the characters shown
                    </p>
                </div>
                {!locked && !verified ? (
                    <p
                        className={`shrink-0 text-[11px] font-semibold leading-tight ${
                            attemptsRemaining <= 2 ? 'text-amber-700' : 'text-gray-500 dark:text-gray-400'
                        }`}
                        aria-live="polite"
                    >
                        {attemptsRemaining} of {CAPTCHA_MAX_ATTEMPTS} attempts left
                    </p>
                ) : null}
            </div>
            <div className="flex items-stretch gap-1.5">
                <div className="min-w-0 flex-1 overflow-hidden rounded-lg border border-slate-200/90 bg-white shadow-inner">
                    <canvas ref={canvasRef} width={280} height={48} className="block h-12 w-full max-w-full" aria-hidden />
                </div>
                <div className="flex shrink-0 flex-col justify-center gap-1">
                    <button
                        type="button"
                        aria-label="Refresh CAPTCHA"
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200/90 bg-white text-gray-700 shadow-sm transition hover:bg-gray-50 disabled:opacity-50 dark:border-gray-600 dark:bg-gray-800 dark:text-gray-200"
                        disabled={locked}
                        onClick={refreshCaptcha}
                    >
                        <IoReload className="h-3.5 w-3.5" />
                    </button>
                    <button
                        type="button"
                        aria-label="Play audio CAPTCHA"
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200/90 bg-white text-gray-700 shadow-sm transition hover:bg-gray-50 disabled:opacity-50 dark:border-gray-600 dark:bg-gray-800 dark:text-gray-200"
                        disabled={locked}
                        onClick={handleSpeak}
                    >
                        <IoVolumeHigh className="h-3.5 w-3.5" />
                    </button>
                </div>
            </div>
            <div className="mt-1.5 flex gap-2">
                <input
                    type="text"
                    autoComplete="off"
                    spellCheck={false}
                    placeholder="Enter CAPTCHA"
                    value={userInput}
                    disabled={verified || locked}
                    className={`${loginInputClass} min-w-0 flex-1 rounded-lg border border-slate-200/90 bg-white px-2.5 py-1.5 shadow-sm focus:border-[#4361ee]/50 focus:ring-2 focus:ring-[#4361ee]/15 disabled:bg-slate-50`}
                    onChange={(e) => {
                        setUserInput(e.target.value);
                        if (verified) {
                            setVerified(false);
                            onVerifiedChange(false);
                        }
                    }}
                    onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                            e.preventDefault();
                            handleVerify();
                        }
                    }}
                />
                <button
                    type="button"
                    disabled={verified || locked}
                    className={`shrink-0 rounded-lg px-4 py-1.5 text-xs font-semibold transition sm:min-w-[76px] ${
                        verified
                            ? 'bg-emerald-500 text-white shadow-sm'
                            : 'bg-gradient-to-r from-slate-800 to-slate-900 text-white shadow-md hover:from-[#ef1262] hover:to-[#4361ee]'
                    } disabled:cursor-default`}
                    onClick={handleVerify}
                >
                    {verified ? 'Verified' : 'Verify'}
                </button>
            </div>
        </div>
    );
};

export default LoginCaptcha;
