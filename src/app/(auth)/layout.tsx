import Image from "next/image";
import { getPrefs } from "@/i18n";
import { LangSwitch } from "@/components/shell/lang-switch";

export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  const { t, lang } = await getPrefs();
  return (
    <div className="grid min-h-screen lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
      <aside className="relative hidden overflow-hidden bg-[#0b1220] text-white lg:flex lg:flex-col lg:justify-between">
        <div className="grid-texture absolute inset-0" aria-hidden />
        <div className="absolute -start-40 top-1/3 size-[520px] rounded-full bg-[#2563eb]/20 blur-[120px]" aria-hidden />
        <div className="relative p-10">
          <Image src="/brand/logo-white.png" alt="SECTERIOUS" width={1002} height={290} priority className="h-9 w-auto" />
        </div>
        <div className="relative max-w-lg p-10">
          <p className="mb-4 text-xs font-semibold tracking-[0.18em] text-[#7fa6ff] uppercase ltr inline-block">CISO COMMAND CENTER</p>
          <h1 className="text-[32px] leading-[1.2] font-semibold">{t.brand.subtitle}</h1>
          <div className="mt-10 grid grid-cols-4 gap-px overflow-hidden rounded-lg border border-white/10 bg-white/10 text-[13px]">
            {t.auth.pillars.map((w, i) => (
              <div key={w} className="bg-[#0b1220]/90 px-3 py-3">
                <div className="tabular text-[11px] text-white/40">0{i + 1}</div>
                <div className="mt-1 font-medium text-white/90">{w}</div>
              </div>
            ))}
          </div>
        </div>
        <div className="relative p-10 text-xs text-white/40">
          <bdi>© {new Date().getFullYear()} SECTERIOUS Cyber Security</bdi>
        </div>
      </aside>
      <main className="relative flex items-center justify-center bg-bg px-6 py-12">
        <div className="absolute top-5 end-5">
          <LangSwitch lang={lang} />
        </div>
        <div className="w-full max-w-sm">
          <div className="mb-8 lg:hidden">
            <Image src="/brand/logo-dark.png" alt="SECTERIOUS" width={1046} height={326} className="h-8 w-auto" />
          </div>
          {children}
          <p className="mt-10 text-xs text-faint">{t.auth.footer}</p>
        </div>
      </main>
    </div>
  );
}
