import { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { IMPROVED_WEBVIEW2_SNIPPET } from '../data/presets';

const UPGRADE_POINTS = [
  {
    title: '01. แปลงลิงก์ YouTube เป็น Embed อัตโนมัติ',
    before: 'โค้ดเดิมนำ URL มาใส่ตรงๆ ซึ่งในเบราว์เซอร์ทั่วไปจะติด X-Frame-Options และไม่แปลงลิงก์สั้น',
    after: 'รองรับทั้ง watch?v=, youtu.be/, shorts/, live/ พร้อมดึงเวลาเริ่ม (t=) มาแปลงเป็น Embed ทันที',
  },
  {
    title: '02. แก้ปัญหาขอบดำและแสงรั่วเวลาเบลอสูง',
    before: 'การใส่ filter: blur(px) ตรงๆ ทำให้ขอบวิดีโอเว้าแหว่งและเห็นพื้นหลังสีขาว/ดำทะลุเข้ามา',
    after: 'คำนวณ scale ชดเชยอัตโนมัติ (Edge Bleed Fix) ภายในกรอบ overflow-hidden ให้ภาพเต็มเฟรมเสมอ',
  },
  {
    title: '03. แถบเบลอเฉพาะจุด (Spoiler & Subtitle Mask)',
    before: 'เบลอได้แค่ทั้งกรอบ <video> หรือ <iframe> ไม่สามารถซ่อนเฉพาะซับไตเติลหรือโลโก้ได้',
    after: 'เพิ่มกล่อง backdrop-filter: blur ที่ลากย้ายและย่อขยายทับซับไตเติลหรือจุดสปอยล์ได้อย่างอิสระ',
  },
  {
    title: '04. ถนอมสายตาและดูชัดชั่วคราว (Hover & Brightness)',
    before: 'มีสไลเดอร์ปรับความเบลอเพียงอย่างเดียว ไม่มีปุ่มดูต้นฉบับหรือลดความจ้าของหน้าจอ',
    after: 'เพิ่ม Brightness, Saturation, Contrast, Hover-to-Peek, คีย์ลัด B พรางจอ และระบบบันทึกค่า',
  },
];

export function ConceptUpgradeSection() {
  const [copied, setCopied] = useState(false);

  const handleCopySnippet = async () => {
    try {
      await navigator.clipboard.writeText(IMPROVED_WEBVIEW2_SNIPPET);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <section
      id="concept-upgrade"
      aria-labelledby="concept-upgrade-heading"
      className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch"
    >
      <div className="lg:col-span-7 rounded-xl border border-white/[0.08] bg-[#13161D] p-6">
        <h2 id="concept-upgrade-heading" className="text-lg font-semibold text-zinc-100">
          สิ่งที่ปรับปรุงจากแนวคิด VB.NET WebView2 เดิม
        </h2>
        <p className="text-xs text-zinc-400 mt-1">
          ยกระดับจากสคริปต์ฉีด CSS พื้นฐานให้กลายเป็นสตูดิโอควบคุมความเป็นส่วนตัวและความสบายตาที่ใช้งานได้จริง
        </p>

        <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
          {UPGRADE_POINTS.map((point) => (
            <div
              key={point.title}
              className="rounded-lg border border-white/[0.06] bg-[#0B0D11] p-4 flex flex-col gap-2"
            >
              <h3 className="text-xs font-semibold text-zinc-100">{point.title}</h3>
              <p className="text-xs text-zinc-500 leading-relaxed">
                <span className="text-zinc-400 font-medium">เดิม:</span> {point.before}
              </p>
              <p className="text-xs text-zinc-300 leading-relaxed">
                <span className="text-blue-400 font-medium">ใหม่:</span> {point.after}
              </p>
            </div>
          ))}
        </div>
      </div>

      <div className="lg:col-span-5 rounded-xl border border-white/[0.08] bg-[#13161D] p-6 flex flex-col justify-between">
        <div>
          <div className="flex items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-zinc-100">
                โค้ด VB.NET WebView2 รุ่นอัปเกรด
              </h3>
              <p className="text-xs text-zinc-400 mt-0.5">
                นำไปวางในโปรเจกต์ WinForms เดิมได้ทันที
              </p>
            </div>
            <button
              type="button"
              onClick={handleCopySnippet}
              className="h-8 px-3 rounded-lg bg-[#1A1E28] hover:bg-[#232836] border border-white/[0.08] text-xs font-medium text-zinc-200 inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                  <span>คัดลอกแล้ว</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5 text-zinc-400" aria-hidden="true" />
                  <span>คัดลอกโค้ด</span>
                </>
              )}
            </button>
          </div>

          <pre className="mt-4 overflow-x-auto rounded-lg border border-white/[0.06] bg-[#0B0D11] p-4 text-[11px] leading-relaxed font-mono text-zinc-300">
            <code>{IMPROVED_WEBVIEW2_SNIPPET}</code>
          </pre>
        </div>

        <p className="mt-4 text-xs text-zinc-500">
          รองรับการใส่ transition 150ms, ชดเชย scale(1.06) ป้องกันขอบรั่ว และปรับความสว่างควบคู่กับความเบลอ
        </p>
      </div>
    </section>
  );
}
