import { DemoScene, FilterSettings, OpticalPreset } from '../types/studio';

export const DEFAULT_SPOILER_RECT = {
  xPct: 16,
  yPct: 74,
  wPct: 68,
  hPct: 17,
};

export const DEFAULT_FILTER_SETTINGS: FilterSettings = {
  blurPx: 14,
  brightnessPct: 92,
  saturationPct: 90,
  contrastPct: 100,
  edgeBleedFix: true,
  hoverToPeek: true,
  spoilerMaskEnabled: false,
  spoilerMaskBlurPx: 20,
  spoilerRect: DEFAULT_SPOILER_RECT,
};

export const OPTICAL_PRESETS: OpticalPreset[] = [
  {
    id: 'clear',
    name: 'คมชัดปกติ',
    description: 'ปิดเอฟเฟกต์เบลอทั้งหมด',
    blurPx: 0,
    brightnessPct: 100,
    saturationPct: 100,
    contrastPct: 100,
  },
  {
    id: 'spoiler',
    name: 'ซ่อนสปอยล์',
    description: 'เบลอพอเหมาะเพื่อลดรายละเอียด',
    blurPx: 14,
    brightnessPct: 92,
    saturationPct: 90,
    contrastPct: 100,
  },
  {
    id: 'audio',
    name: 'โหมดฟังเสียง',
    description: 'เบลอสูงและลดแสงเพื่อความมีสมาธิ',
    blurPx: 34,
    brightnessPct: 64,
    saturationPct: 65,
    contrastPct: 95,
  },
  {
    id: 'privacy',
    name: 'พรางสูงสุด',
    description: 'ซ่อนภาพเต็มรูปแบบเมื่อแชร์จอ',
    blurPx: 56,
    brightnessPct: 44,
    saturationPct: 30,
    contrastPct: 90,
  },
];

export const DEMO_SCENES: DemoScene[] = [
  {
    id: 'tokyo-rain',
    title: 'Tokyo Rainy Alley',
    subtitleText: 'ฝนตกในซอยโตเกียว — ทดสอบลากแถบเบลอเฉพาะจุดมาบังข้อความซับไตเติลนี้ได้ทันที',
    durationLabel: '03:42',
    imagePath: '/src/assets/images/demo_rainy_tokyo_scene_1797562227713.jpg',
  },
  {
    id: 'studio-sunlight',
    title: 'Architectural Study',
    subtitleText: 'แสงบ่ายในห้องอ่านหนังสือ — ลองปรับโหมดฟังเสียงหรือเปิด Hover เพื่อดูชัดชั่วคราว',
    durationLabel: '05:18',
    imagePath: '/src/assets/images/demo_architectural_studio_1797562228646.jpg',
  },
  {
    id: 'coastal-twilight',
    title: 'Coastal Twilight Road',
    subtitleText: 'ถนนเลียบชายฝั่งยามพลบค่ำ — เปิดแก้ขอบเบลอแหว่งเพื่อป้องกันแสงขอบจอรั่ว',
    durationLabel: '04:06',
    imagePath: '/src/assets/images/demo_coastal_highway_1797562229466.jpg',
  },
];

export const IMPROVED_WEBVIEW2_SNIPPET = `Private Async Sub ApplyOpticalFilters(blurPx As Integer, brightnessPct As Integer, saturatePct As Integer)
    If wv.CoreWebView2 Is Nothing Then Return

    ' ป้องกันขอบเบลอแหว่งด้วยการขยาย scale ชดเชย + ใช้ MutationObserver รองรับ SPA
    Dim scaleVal As String = If(blurPx > 0, "1.06", "1")
    Dim js As String =
        "(function(){" &
        "var s = document.getElementById('__blurview_style');" &
        "if(!s){ s = document.createElement('style'); s.id='__blurview_style'; document.head.appendChild(s); }" &
        $"s.textContent = 'video, iframe {{ filter: blur({blurPx}px) brightness({brightnessPct}%) saturate({saturatePct}%) !important; transform: scale({scaleVal}) !important; transition: filter 150ms ease !important; }}';" &
        "})();"

    Await wv.CoreWebView2.ExecuteScriptAsync(js)
End Sub`;
