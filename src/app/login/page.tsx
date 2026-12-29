'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import Captcha, { CAPTCHA_SITE_KEY } from '@/components/Captcha';
import { Mail, Lock, Eye, EyeOff, Loader2 } from 'lucide-react';

export default function LoginPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [captcha, setCaptcha] = useState<string | null>(null);
  const [ck, setCk] = useState(0);
  const [form, setForm] = useState({ email: '', password: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!CAPTCHA_SITE_KEY) { setErrorMsg('خدمة التحقق الأمني غير مهيأة لهذه النسخة. أبلغ إدارة الموقع.'); return; }
    if (!captcha) { setErrorMsg('أكمل اختبار التحقق الأمني الظاهر أسفل النموذج أولًا.'); return; }
    setLoading(true);
    setErrorMsg('');

    let authError: any = null;
    try {
      const result = await supabase.auth.signInWithPassword({
        email: form.email,
        password: form.password,
        options: { captchaToken: captcha },
      });
      authError = result.error;
    } catch (err) {
      authError = err;
    }

    if (authError) {
      setCk(k => k + 1);
      const m = String(authError.message || '').toLowerCase();
      setErrorMsg(
        m.includes('banned') ? 'هذا الحساب موقوف. تواصل مع إدارة الموقع.' :
        m.includes('not confirmed') ? 'لم يتم تأكيد البريد بعد. استخدم «إنشاء حساب جديد» لإعادة إرسال الكود.' :
        m.includes('captcha') || m.includes('turnstile') ? 'فشل اختبار التحقق الأمني. أعد تحميل الصفحة وأكمل الاختبار ثم حاول مرة أخرى.' :
        authError.status === 429 || m.includes('rate limit') ? 'محاولات كثيرة، انتظر قليلًا ثم حاول مرة أخرى.' :
        m.includes('invalid') || m.includes('credentials') ? 'البريد أو كلمة المرور غير صحيحة.' :
        m.includes('fetch') || m.includes('network') || m.includes('timeout') ? 'تعذر الاتصال بخدمة تسجيل الدخول. تحقق من الإنترنت وحاول مرة أخرى.' :
        'تعذّر تسجيل الدخول الآن. حاول مرة أخرى بعد قليل.'
      );
      setLoading(false);
      return;
    }

    router.push('/');
    router.refresh();
  };

  return (
    <main className="flex-1 bg-slate-50/50 flex items-center justify-center p-4 relative overflow-hidden" dir="rtl">
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-[#1B4D3E]/5 via-background to-background"></div>
      
      <div className="bg-white/80 backdrop-blur-xl p-8 md:p-10 rounded-3xl shadow-xl shadow-black/5 w-full max-w-md border border-border/50 border-t-4 border-t-[#D4AF37] relative z-10">
        <div className="text-center mb-8">
          <div className="w-20 h-20 bg-[#1B4D3E]/10 rounded-full flex items-center justify-center mx-auto mb-4">
            <img src="/logo-sm.jpg" width={56} height={56} alt="الشعار" className="w-14 h-14 rounded-full object-cover" />
          </div>
          <h1 className="text-3xl font-bold text-foreground mb-2 font-serif">تسجيل الدخول</h1>
          <p className="text-muted-foreground text-sm">أدخل بياناتك للوصول إلى حسابك</p>
        </div>

        <form onSubmit={handleLogin} className="space-y-5">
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

          <div className="text-left -mt-2"><Link href="/forgot-password" className="text-sm text-[#1B4D3E] font-bold hover:underline inline-block py-2">نسيت كلمة المرور؟</Link></div>

          {errorMsg && <p className="text-sm text-red-500 bg-red-50 p-3 rounded-xl text-center font-bold">{errorMsg}</p>}

          <Captcha onToken={setCaptcha} resetKey={ck} />
          <button type="submit" disabled={loading} className="w-full bg-[#1B4D3E] text-white font-bold py-3.5 rounded-xl hover:bg-[#153d31] transition-all shadow-lg flex justify-center items-center gap-2">
            {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : 'دخول'}
          </button>
        </form>

        <p className="text-center mt-8 text-sm text-muted-foreground font-medium">
          لا تملك حساباً؟ <Link href="/register" className="text-[#1B4D3E] font-bold hover:underline inline-block py-2">إنشاء حساب جديد</Link>
        </p>
      </div>
    </main>
  );
}