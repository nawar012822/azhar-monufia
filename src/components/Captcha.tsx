'use client';

import { useEffect, useRef, useState } from 'react';

declare global {
  interface Window {
    turnstile?: {
      render: (target: HTMLElement, options: Record<string, unknown>) => string;
      remove: (id: string) => void;
    };
    __tsLoading?: Promise<void>;
  }
}

export const CAPTCHA_SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || '';

function loadScript(): Promise<void> {
  if (window.turnstile) return Promise.resolve();
  if (window.__tsLoading) return window.__tsLoading;

  const existing = document.querySelector<HTMLScriptElement>('script[data-azhar-turnstile]');
  const script = existing || document.createElement('script');
  const pending = new Promise<void>((resolve, reject) => {
    const timeout = window.setTimeout(() => reject(new Error('script-timeout')), 15000);
    const finish = (error?: Error) => {
      window.clearTimeout(timeout);
      if (error) reject(error);
      else if (window.turnstile) resolve();
      else reject(new Error('script-api-missing'));
    };
    script.addEventListener('load', () => finish(), { once: true });
    script.addEventListener('error', () => finish(new Error('script')), { once: true });
    if (!existing) {
      script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
      script.async = true;
      script.defer = true;
      script.dataset.azharTurnstile = 'true';
      document.head.appendChild(script);
    } else if (window.turnstile) {
      finish();
    }
  });

  window.__tsLoading = pending;
  pending.catch(() => {
    if (window.__tsLoading === pending) window.__tsLoading = undefined;
    if (!window.turnstile) script.remove();
  });
  return pending;
}

export default function Captcha({ onToken, resetKey = 0 }: { onToken: (token: string | null) => void; resetKey?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const [errCode, setErrCode] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let dead = false;
    let widgetId: string | undefined;
    onToken(null);
    setErrCode(CAPTCHA_SITE_KEY ? null : 'missing-key');
    setLoaded(false);
    if (!CAPTCHA_SITE_KEY || !ref.current) return;

    loadScript().then(() => {
      if (dead || !ref.current || !window.turnstile) return;
      try {
        widgetId = window.turnstile.render(ref.current, {
          sitekey: CAPTCHA_SITE_KEY,
          language: 'ar',
          theme: 'light',
          retry: 'auto',
          'retry-interval': 4000,
          'refresh-expired': 'auto',
          'refresh-timeout': 'auto',
          callback: (token: string) => { setErrCode(null); onToken(token); },
          'expired-callback': () => onToken(null),
          'timeout-callback': () => onToken(null),
          'unsupported-callback': () => { setErrCode('unsupported'); onToken(null); },
          'error-callback': (code?: string | number) => {
            setErrCode(String(code ?? 'unknown'));
            onToken(null);
            return true;
          },
        });
        setLoaded(true);
      } catch {
        setErrCode('render');
        onToken(null);
      }
    }).catch((error: unknown) => {
      if (!dead) {
        setErrCode(error instanceof Error && error.message.includes('timeout') ? 'script-timeout' : 'script');
        onToken(null);
      }
    });

    return () => {
      dead = true;
      try { if (widgetId && window.turnstile) window.turnstile.remove(widgetId); } catch { /* already removed */ }
    };
  }, [resetKey, retry, onToken]);

  const message = errCode === 'missing-key'
    ? 'إعداد اختبار التحقق غير موجود في هذه النسخة. لن نرسل طلب تسجيل من دون حماية.'
    : errCode === '110200'
      ? 'رابط هذه المعاينة غير مسجل في النطاقات المسموح بها لدى Cloudflare Turnstile.'
      : errCode === '110100' || errCode === '110110'
        ? 'مفتاح اختبار التحقق غير صحيح أو غير نشط.'
        : errCode === '200500' || errCode === 'script' || errCode === 'script-timeout'
          ? 'تعذّر تحميل خدمة التحقق. تأكد من الإنترنت والسماح بـ challenges.cloudflare.com ثم أعد المحاولة.'
          : errCode === 'render'
            ? 'تم تحميل الخدمة لكن تعذّر إظهار الاختبار. أعد المحاولة.'
            : errCode
              ? 'فشل اختبار التحقق الأمني. أعد المحاولة.'
              : null;

  return (
    <div className="my-2 space-y-2" aria-live="polite">
      {CAPTCHA_SITE_KEY && !loaded && !errCode && <p className="text-xs text-center text-gray-500">جارٍ تحميل اختبار التحقق الأمني...</p>}
      <div ref={ref} className="flex min-h-0 justify-center" />
      {message && (
        <div className="rounded-lg bg-amber-50 p-3 text-center text-xs leading-6 text-amber-900" dir="rtl">
          <p>{message}</p>
          {errCode !== 'missing-key' && (
            <button type="button" onClick={() => { onToken(null); setErrCode(null); setLoaded(false); setRetry(v => v + 1); }}
              className="mt-2 rounded-lg border border-amber-300 px-3 py-1.5 font-bold hover:bg-amber-100">
              إعادة تحميل اختبار التحقق
            </button>
          )}
          {errCode !== 'missing-key' && <p className="mt-1" dir="ltr">Code: {errCode}</p>}
        </div>
      )}
    </div>
  );
}
