'use client';

import { notify } from '@/lib/notify';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import Captcha, { CAPTCHA_SITE_KEY } from '@/components/Captcha';
import { Mail, Lock, Eye, EyeOff, User, Loader2 } from 'lucide-react';

function friendly(e: unknown) {
  const err = e as { message?: string; status?: number; code?: string };
  const m = String(err?.message || '').toLowerCase();
  const code = String(err?.code || '').toLowerCase();

  if (err?.status === 429 || code.includes('rate_limit') || m.includes('rate limit') || m.includes('seconds')) {
    return 'محاولات كثيرة أو رسائل تأكيد كثيرة. انتظر قليلًا ثم حاول مرة أخرى.';
  }
  if (m.includes('535') || m.includes('smtp') || m.includes('badcredentials') || m.includes('confirmation email') || m.includes('confirmation mail')) {
    return 'تعذّر إرسال رسالة تأكيد البريد من خدمة البريد بالموقع. المشكلة في إعدادات إرسال البريد، وليست في البيانات التي أدخلتها. أبلغ إدارة الموقع.';
  }
  if (code === 'unexpected_failure' || (Number(err?.status) >= 500)) {
    return 'حدث عطل داخلي أثناء إنشاء الحساب أو إرسال رسالة التأكيد. حاول لاحقًا، وإذا استمر العطل فأبلغ إدارة الموقع.';
  }
  if (m.includes('already registered') || m.includes('user already exists') || m.includes('already been registered')) {
    return 'هذا البريد مسجّل بالفعل. سجّل الدخول أو استخدم «نسيت كلمة المرور».';
  }
  if (m.includes('captcha') || m.includes('turnstile')) return 'اختبار التحقق الأمني لم يكتمل. أعد إظهاره ثم حاول مرة أخرى.';
  if (m.includes('password')) return 'كلمة المرور ضعيفة: استخدم ٨ أحرف على الأقل.';
  if (m.includes('invalid') && m.includes('email')) return 'البريد الإلكتروني غير صالح.';
  if (m.includes('fetch') || m.includes('network') || m.includes('timeout')) return 'تعذّر الاتصال بخدمة الحسابات. افحص الإنترنت وحاول مرة أخرى.';
  return 'تعذر إنشاء الحساب الآن. حاول مرة أخرى بعد قليل أو تواصل مع إدارة الموقع.';
}



export default function RegisterPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({ fullName: '', email: '', password: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [step, setStep] = useState<'form' | 'code'>('form');
  const [code, setCode] = useState('');
  const [cool, setCool] = useState(0);
  const [captcha, setCaptcha] = useState<string | null>(null);
  const [ck, setCk] = useState(0);
  useEffect(() => { if (cool <= 0) return; const t = setTimeout(() => setCool(cool - 1), 1000); return () => clearTimeout(t); }, [cool]);

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!CAPTCHA_SITE_KEY) { setErrorMsg('خدمة التحقق الأمني غير مهيأة لهذه النسخة. أبلغ إدارة الموقع.'); return; }
    if (!captcha) { setErrorMsg('أكمل اختبار التحقق الأمني الظاهر أعلى النموذج أولًا.'); return; }
    if (form.password.length < 8) { setErrorMsg('كلمة المرور لازم تكون ٨ أحرف على الأقل.'); return; }
    setLoading(true);
    setErrorMsg('');
    try {
      const { data, error } = await supabase.auth.signUp({
        email: form.email.trim(),
        password: form.password,
        options: { data: { full_name: form.fullName.trim() }, captchaToken: captcha }
      });
      setCk(k => k + 1);
      if (error) { setErrorMsg(friendly(error)); return; }
      if (data.session) {
        notify('تم إنشاء الحساب بنجاح');
        router.push('/');
        return;
      }
      if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
        setErrorMsg('هذا البريد مسجّل بالفعل. سجّل الدخول أو استخدم «نسيت كلمة المرور».');
        return;
      }
      if (data.user?.email_confirmed_at) {
        notify('تم إنشاء الحساب بنجاح! يرجى تسجيل الدخول.');
        router.push('/login');
        return;
      }
      setStep('code');
      setCool(60);
    } catch (error) {
      setErrorMsg(friendly(error));
    } finally {
      setLoading(false);
    }
  };
  const verify = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg('');
    try {
      const { error } = await supabase.auth.verifyOtp({ email: form.email.trim(), token: code.trim(), type: 'signup' });
      if (error) { setErrorMsg(friendly(error)); return; }
      notify('تم تأكيد بريدك وإنشاء الحساب بنجاح');
      router.push('/');
    } catch (error) {
      setErrorMsg(friendly(error));
    } finally {
      setLoading(false);
    }
  };
  const resend = async () => {
    if (cool > 0 || loading) return;
    setErrorMsg('');
    if (!CAPTCHA_SITE_KEY) { setErrorMsg('خدمة التحقق الأمني غير مهيأة لهذه النسخة. أبلغ إدارة الموقع.'); return; }
    if (!captcha) { setErrorMsg('أكمل اختبار التحقق الأمني أولًا لإعادة إرسال الكود.'); return; }
    setLoading(true);
    try {
      const { error } = await supabase.auth.resend({
        type: 'signup', email: form.email.trim(), options: { captchaToken: captcha }
      });
      setCk(k => k + 1);
      if (error) { setErrorMsg(friendly(error)); return; }
      setCool(60);
      notify('أرسلنا كودًا جديدًا إلى بريدك');
    } catch (error) {
      setErrorMsg(friendly(error));
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="flex-1 bg-slate-50/50 flex items-center justify-center p-4 relative overflow-hidden" dir="rtl">
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-[#1B4D3E]/5 via-background to-background"></div>
      
      <div className="bg-white/80 backdrop-blur-xl p-8 md:p-10 rounded-3xl shadow-xl shadow-black/5 w-full max-w-md border border-border/50 border-t-4 border-t-[#D4AF37] relative z-10">
        <div className="text-center mb-8">
          <div className="w-20 h-20 bg-[#1B4D3E]/10 rounded-full flex items-center justify-center mx-auto mb-4">
            <img src="/logo-sm.jpg" width={56} height={56} alt="الشعار" className="w-14 h-14 rounded-full object-cover" />
          </div>
          <h1 className="text-3xl font-bold text-foreground mb-2 font-serif">حساب جديد</h1>
          <p className="text-muted-foreground text-sm">انضم إلى المستودع الرقمي للكلية</p>
        </div>

        <Captcha onToken={setCaptcha} resetKey={ck} />
        {step === 'code' ? (
          <form onSubmit={verify} className="space-y-5">
            <p className="text-sm text-center text-gray-600">أرسلنا كودًا إلى <b dir="ltr">{form.email}</b>. اكتبه هنا لتأكيد أن البريد بريدك.</p>
            <input required inputMode="numeric" autoComplete="one-time-code" maxLength={10} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} dir="ltr" className="w-full bg-gray-50 border border-border p-4 rounded-xl text-center text-2xl tracking-[0.4em] focus:ring-2 focus:ring-[#1B4D3E] outline-none" placeholder="••••••" />
            {errorMsg && <p className="text-sm text-red-500 bg-red-50 p-3 rounded-xl text-center font-bold">{errorMsg}</p>}
            <button type="submit" disabled={loading || code.length < 6} className="w-full bg-[#1B4D3E] text-white font-bold py-3.5 rounded-xl hover:bg-[#153d31] disabled:opacity-50 flex justify-center items-center gap-2">
              {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : 'تأكيد'}
            </button>
            <button type="button" onClick={resend} disabled={cool > 0} className="w-full text-sm text-[#1B4D3E] font-bold disabled:text-gray-400">{cool > 0 ? `إعادة إرسال الكود بعد ${cool} ثانية` : 'إعادة إرسال الكود'}</button>
          </form>
        ) : (
        <form onSubmit={handleRegister} className="space-y-4">
          <div>
            <label className="block text-sm font-bold mb-2 text-foreground">الاسم الكامل</label>
            <div className="relative">
              <User className="absolute right-4 top-1/2 -translate-y-1/2 text-muted-foreground w-5 h-5" />
              <input required type="text" value={form.fullName} onChange={(e) => setForm({...form, fullName: e.target.value})} className="w-full bg-gray-50 border border-border p-3 pr-12 rounded-xl focus:ring-2 focus:ring-[#1B4D3E] outline-none transition-all" placeholder="أحمد محمود..." />
            </div>
          </div>
          <div>
            <label className="block text-sm font-bold mb-2 text-foreground">البريد الإلكتروني</label>
            <div className="relative">
              <Mail className="absolute right-4 top-1/2 -translate-y-1/2 text-muted-foreground w-5 h-5" />
              <input required type="email" value={form.email} onChange={(e) => setForm({...form, email: e.target.value})} className="w-full bg-gray-50 border border-border p-3 pr-12 rounded-xl focus:ring-2 focus:ring-[#1B4D3E] outline-none transition-all" placeholder="name@example.com" />
            </div>
          </div>
          <div>
            <label className="block text-sm font-bold mb-2 text-foreground">كلمة المرور</label>
            <div className="relative">
              <Lock className="absolute right-4 top-1/2 -translate-y-1/2 text-muted-foreground w-5 h-5" />
              <input required type={showPassword ? "text" : "password"} value={form.password} onChange={(e) => setForm({...form, password: e.target.value})} className="w-full bg-gray-50 border border-border p-3 pr-12 pl-12 rounded-xl focus:ring-2 focus:ring-[#1B4D3E] outline-none transition-all" placeholder="••••••••" />
              <button type="button" aria-label="إظهار أو إخفاء كلمة المرور" onClick={() => setShowPassword(!showPassword)} className="absolute left-1 top-1/2 -translate-y-1/2 p-3 text-muted-foreground hover:text-[#1B4D3E]">
                {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
              </button>
            </div>
          </div>

          {errorMsg && <p className="text-sm text-red-500 bg-red-50 p-3 rounded-xl text-center font-bold">{errorMsg}</p>}

          <button type="submit" disabled={loading} className="w-full bg-[#1B4D3E] text-white font-bold py-3.5 rounded-xl hover:bg-[#153d31] transition-all shadow-lg flex justify-center items-center gap-2 mt-2">
            {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : 'تسجيل حساب'}
          </button>
          <button type="button" onClick={() => { if (form.email.includes('@')) { setErrorMsg(''); setStep('code'); } else setErrorMsg('اكتب بريدك أولًا.'); }} className="w-full py-3 text-sm text-[#1B4D3E] font-bold">عندي كود تأكيد بالفعل</button>
        </form>
        )}

        <p className="text-center mt-6 text-sm text-muted-foreground font-medium">
          لديك حساب بالفعل؟ <Link href="/login" className="text-[#1B4D3E] font-bold hover:underline inline-block py-2">تسجيل الدخول</Link>
        </p>
      </div>
    </main>
  );
}