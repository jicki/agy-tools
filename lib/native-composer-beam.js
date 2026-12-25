// 输入框工作流光。
// 在 .surface-composer-card 内叠加一块 WebGL 画布，沿卡片圆角边框渲染七种动效（含圣诞雪橇麋鹿拉车）；
// 配色跟随设置里的「输入框配色」，与侧栏运行态共用同一组三色调色板。
// 拿不到 WebGL、编译失败或上下文丢失时退化为 CSS 渐变边框动画。只在当前会话有运行或淡出收尾时启动 RAF。
const AGY_CB_STYLE = `.agy-composer-beam-fallback{--agy-cb-c1:#4285F4;--agy-cb-c2:#9B72CB;--agy-cb-c3:#D96570;position:absolute;inset:-1px;pointer-events:none;border-radius:inherit;padding:1.5px;background:conic-gradient(from 0deg,var(--agy-cb-c1),var(--agy-cb-c2),var(--agy-cb-c3),var(--agy-cb-c1));-webkit-mask:linear-gradient(#fff 0 0) content-box,linear-gradient(#fff 0 0);-webkit-mask-composite:xor;mask-composite:exclude;animation:agy-cb-pulse 2.8s ease-in-out infinite;opacity:.85;z-index:3}
@keyframes agy-cb-pulse{0%,100%{opacity:.4}50%{opacity:.95}}
@keyframes agy-cb-silk{0%,100%{opacity:.45;filter:saturate(1)}50%{opacity:.88;filter:saturate(1.25)}}
@keyframes agy-cb-comet{0%,100%{opacity:.55}50%{opacity:1}}
@keyframes agy-cb-frost{0%,100%{opacity:.42}50%{opacity:.9}}
@keyframes agy-cb-chrome{0%,100%{opacity:.48}50%{opacity:.92}}
@keyframes agy-cb-sleigh-glow{0%,100%{opacity:.56}50%{opacity:1}}
@keyframes agy-cb-sleigh-ride{
  0%{transform:translate3d(-148px,0,0);opacity:0}
  7%{opacity:1}
  92%{opacity:1}
  100%{transform:translate3d(calc(100cqi + 16px),0,0);opacity:0}
}
@keyframes agy-cb-sleigh-ride-mini{
  0%{transform:translate3d(-82px,0,0);opacity:0}
  9%{opacity:1}
  90%{opacity:1}
  100%{transform:translate3d(calc(100cqi + 10px),0,0);opacity:0}
}
@keyframes agy-cb-sleigh-glide{
  0%,100%{transform:translateY(0) rotate(-.5deg)}
  50%{transform:translateY(-1.1px) rotate(.6deg)}
}
@keyframes agy-cb-deer-bound{
  0%,100%{transform:translateY(.5px) rotate(1.6deg)}
  45%{transform:translateY(-2.3px) rotate(-3.2deg)}
}
@keyframes agy-cb-leg-front{
  0%,100%{transform:rotate(-24deg)}
  50%{transform:rotate(22deg)}
}
@keyframes agy-cb-leg-back{
  0%,100%{transform:rotate(24deg)}
  50%{transform:rotate(-20deg)}
}
@keyframes agy-cb-rein-flex{
  0%,100%{transform:translateY(0)}
  50%{transform:translateY(-1.2px)}
}
@keyframes agy-cb-sleigh-nose{
  0%,100%{opacity:.82;transform:scale(1)}
  50%{opacity:1;transform:scale(1.18)}
}
@keyframes agy-cb-sleigh-twinkle{
  0%,100%{opacity:.22;transform:scale(.75)}
  50%{opacity:1;transform:scale(1.18)}
}
@media (prefers-reduced-motion: reduce){
  .agy-composer-beam-fallback{animation:none;opacity:.55}
  .agy-cb-sleigh-mover,.agy-cb-sleigh-craft,.agy-cb-sleigh-reins,.agy-cb-deer-lead,.agy-cb-deer-rear,.agy-cb-leg-f,.agy-cb-leg-b,.agy-cb-sleigh-nose,.agy-cb-sleigh-spark{animation:none!important}
  .agy-cb-sleigh-mover{left:50%!important;transform:translate3d(-50%,0,0)!important;opacity:1!important}
}
.agy-composer-beam-fallback[data-agy-cb-palette="aurora"],.agy-cb-sleigh-track[data-agy-cb-palette="aurora"]{--agy-cb-c1:#22D3EE;--agy-cb-c2:#A78BFA;--agy-cb-c3:#F472B6}
.agy-composer-beam-fallback[data-agy-cb-palette="sunset"],.agy-cb-sleigh-track[data-agy-cb-palette="sunset"]{--agy-cb-c1:#FF8A65;--agy-cb-c2:#FFB74D;--agy-cb-c3:#FFD54F}
.agy-composer-beam-fallback[data-agy-cb-palette="ocean"],.agy-cb-sleigh-track[data-agy-cb-palette="ocean"]{--agy-cb-c1:#22D3EE;--agy-cb-c2:#3B82F6;--agy-cb-c3:#6366F1}
.agy-composer-beam-fallback[data-agy-cb-palette="sakura"],.agy-cb-sleigh-track[data-agy-cb-palette="sakura"]{--agy-cb-c1:#F472B6;--agy-cb-c2:#E879F9;--agy-cb-c3:#C084FC}
.agy-composer-beam-fallback[data-agy-cb-palette="emerald"],.agy-cb-sleigh-track[data-agy-cb-palette="emerald"]{--agy-cb-c1:#34D399;--agy-cb-c2:#10B981;--agy-cb-c3:#059669}
.agy-composer-beam-fallback[data-agy-cb-palette="crimson"],.agy-cb-sleigh-track[data-agy-cb-palette="crimson"]{--agy-cb-c1:#DC2626;--agy-cb-c2:#F43F5E;--agy-cb-c3:#F59E0B}
.agy-composer-beam-fallback[data-agy-cb-style="prism"]{animation:agy-cb-pulse 2.6s ease-in-out infinite}
.agy-composer-beam-fallback[data-agy-cb-style="silk"]{padding:2px;animation:agy-cb-silk 3.4s ease-in-out infinite}
.agy-composer-beam-fallback[data-agy-cb-style="comet"]{background:conic-gradient(from 0deg,transparent 0 42%,var(--agy-cb-c3) 62%,var(--agy-cb-c2) 82%,var(--agy-cb-c1) 94%,#fff 98%,transparent 100%);animation:agy-cb-comet 1.9s ease-in-out infinite}
.agy-composer-beam-fallback[data-agy-cb-style="orbit"]{background:conic-gradient(from 0deg,transparent 0 14%,var(--agy-cb-c1) 26%,var(--agy-cb-c2) 40%,transparent 54%),conic-gradient(from 180deg,transparent 0 14%,var(--agy-cb-c3) 26%,var(--agy-cb-c2) 40%,transparent 54%)}
.agy-composer-beam-fallback[data-agy-cb-style="frost"]{background:repeating-conic-gradient(from 0deg,var(--agy-cb-c1) 0 8deg,color-mix(in srgb,var(--agy-cb-c2) 45%,#fff) 8deg 14deg,var(--agy-cb-c3) 14deg 22deg);animation:agy-cb-frost 2.8s ease-in-out infinite}
.agy-composer-beam-fallback[data-agy-cb-style="chrome"]{background:conic-gradient(from 30deg,#334155 0 18%,#94a3b8 32%,var(--agy-cb-c1) 46%,#f8fafc 54%,#475569 72%,var(--agy-cb-c2) 88%,#334155 100%);animation:agy-cb-chrome 3.0s ease-in-out infinite}
.agy-composer-beam-fallback[data-agy-cb-style="sleigh"]{padding:1.8px;background:conic-gradient(from 0deg,var(--agy-cb-c1) 0 28%,var(--agy-cb-c3) 48%,var(--agy-cb-c2) 72%,var(--agy-cb-c1) 100%);animation:agy-cb-sleigh-glow 2.4s ease-in-out infinite}
.agy-cb-sleigh-track{--agy-cb-c1:#DC2626;--agy-cb-c2:#F43F5E;--agy-cb-c3:#F59E0B;position:absolute;left:46px;right:14px;top:-34px;height:40px;pointer-events:none;overflow:hidden;z-index:5;container-type:inline-size;opacity:0;transition:opacity 320ms ease;-webkit-mask-image:linear-gradient(90deg,transparent 0%,#000 8%,#000 92%,transparent 100%);mask-image:linear-gradient(90deg,transparent 0%,#000 8%,#000 92%,transparent 100%)}
.agy-cb-sleigh-track[data-holiday-snow="true"]{left:58px;right:16px;top:-41px;height:40px;z-index:5}
.agy-cb-sleigh-track[data-active="true"]{opacity:1}
.agy-cb-sleigh-track[data-active="false"] .agy-cb-sleigh-mover,.agy-cb-sleigh-track[data-active="false"] .agy-cb-sleigh-craft,.agy-cb-sleigh-track[data-active="false"] .agy-cb-sleigh-reins,.agy-cb-sleigh-track[data-active="false"] .agy-cb-deer-lead,.agy-cb-sleigh-track[data-active="false"] .agy-cb-deer-rear,.agy-cb-sleigh-track[data-active="false"] .agy-cb-leg-f,.agy-cb-sleigh-track[data-active="false"] .agy-cb-leg-b,.agy-cb-sleigh-track[data-active="false"] .agy-cb-sleigh-nose,.agy-cb-sleigh-track[data-active="false"] .agy-cb-sleigh-spark{animation-play-state:paused}
.agy-cb-sleigh-mover{position:absolute;left:0;bottom:2px;width:136px;height:33px;animation:agy-cb-sleigh-ride 9.4s linear infinite}
.agy-cb-sleigh-bob{width:100%;height:100%;display:block;filter:drop-shadow(0 1px 1.2px rgba(69,10,10,.25))}
.agy-cb-sleigh-svg{width:100%;height:100%;display:block;overflow:visible;shape-rendering:geometricPrecision}
.agy-cb-sleigh-craft{transform-box:view-box;transform-origin:65px 34px;animation:agy-cb-sleigh-glide 1.08s ease-in-out infinite}
.agy-cb-sleigh-reins{transform-box:view-box;transform-origin:82px 24px;animation:agy-cb-rein-flex .54s ease-in-out infinite}
.agy-cb-deer-lead{transform-box:view-box;transform-origin:155px 24px;animation:agy-cb-deer-bound .54s ease-in-out infinite}
.agy-cb-deer-rear{transform-box:view-box;transform-origin:123px 25px;animation:agy-cb-deer-bound .54s ease-in-out -.18s infinite}
.agy-cb-leg-f,.agy-cb-leg-b{transform-box:view-box}
.agy-cb-leg-f{animation:agy-cb-leg-front .54s ease-in-out infinite}
.agy-cb-leg-b{animation:agy-cb-leg-back .54s ease-in-out infinite}
.agy-cb-leg-far{animation-delay:-.13s}
.agy-cb-deer-rear .agy-cb-leg-f,.agy-cb-deer-rear .agy-cb-leg-b{animation-delay:-.18s}
.agy-cb-deer-rear .agy-cb-leg-far{animation-delay:-.31s}
.agy-cb-sleigh-nose{transform-box:fill-box;transform-origin:center;animation:agy-cb-sleigh-nose .95s ease-in-out infinite}
.agy-cb-sleigh-spark{transform-box:fill-box;transform-origin:center;animation:agy-cb-sleigh-twinkle 1.15s ease-in-out infinite}
.agy-cb-sleigh-spark-b{animation-delay:.35s}
.agy-cb-sleigh-spark-c{animation-delay:.7s}
.agy-cb-sleigh-track[data-preview="true"]{left:8px;right:8px;top:-18px;height:22px;opacity:1}
.agy-cb-sleigh-track[data-preview="true"] .agy-cb-sleigh-mover{width:78px;height:19px;bottom:1px;animation:agy-cb-sleigh-ride-mini 5.4s linear infinite}`;
const AGY_CB_SLEIGH_SVG = `<svg class="agy-cb-sleigh-svg" viewBox="0 0 180 44" fill="none" aria-hidden="true">
  <defs>
    <linearGradient id="agySleighTrail" x1="2" y1="26" x2="44" y2="26" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="var(--agy-cb-c3)" stop-opacity="0"/>
      <stop offset="52%" stop-color="var(--agy-cb-c2)" stop-opacity="0.72"/>
      <stop offset="100%" stop-color="var(--agy-cb-c1)" stop-opacity="0.95"/>
    </linearGradient>
    <linearGradient id="agySleighBody" x1="42" y1="16" x2="86" y2="36" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#F83B3B"/>
      <stop offset="50%" stop-color="#DC2626"/>
      <stop offset="100%" stop-color="#991B1B"/>
    </linearGradient>
    <linearGradient id="agySleighGold" x1="42" y1="34" x2="94" y2="39" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#FEF08A"/>
      <stop offset="48%" stop-color="#F59E0B"/>
      <stop offset="100%" stop-color="#B45309"/>
    </linearGradient>
    <linearGradient id="agyDeerCoat" x1="110" y1="10" x2="172" y2="36" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#D48442"/>
      <stop offset="55%" stop-color="#B5652C"/>
      <stop offset="100%" stop-color="#83431B"/>
    </linearGradient>
    <linearGradient id="agyDeerRear" x1="108" y1="14" x2="142" y2="36" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#BA6D32"/>
      <stop offset="100%" stop-color="#7C3F19"/>
    </linearGradient>
    <radialGradient id="agyNoseGlow" cx="171.4" cy="16.1" r="4.8" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#FF1E42" stop-opacity="0.62"/>
      <stop offset="55%" stop-color="#FF2D55" stop-opacity="0.2"/>
      <stop offset="100%" stop-color="#FF2D55" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <!-- 雪橇 + 圣诞老人 + 礼物 + 尾迹（平顺滑行组） -->
  <g class="agy-cb-sleigh-craft">
    <path d="M2 29 C14 28 26 26.5 41 27" stroke="url(#agySleighTrail)" stroke-width="2.2" stroke-linecap="round"/>
    <path d="M10 34.5 C21 34 31 33 43 33.6" stroke="url(#agySleighTrail)" stroke-width="1.5" stroke-linecap="round" opacity="0.82"/>
    <path d="M16 21.5 C25 20.5 34 21 43 22.5" stroke="url(#agySleighTrail)" stroke-width="1.25" stroke-linecap="round" opacity="0.68"/>
    <path class="agy-cb-sleigh-spark" d="M14 14.5 L15.1 17.4 L18 18.5 L15.1 19.6 L14 22.5 L12.9 19.6 L10 18.5 L12.9 17.4 Z" fill="#F59E0B"/>
    <path class="agy-cb-sleigh-spark agy-cb-sleigh-spark-b" d="M30 11 L30.8 13 L32.8 13.8 L30.8 14.6 L30 16.6 L29.2 14.6 L27.2 13.8 L29.2 13 Z" fill="#FBBF24"/>
    <circle class="agy-cb-sleigh-spark agy-cb-sleigh-spark-c" cx="23" cy="31.5" r="1.45" fill="var(--agy-cb-c2)"/>
    <circle class="agy-cb-sleigh-spark" cx="35" cy="36.2" r="1.25" fill="#FDE68A"/>
    <!-- 礼物袋与彩带礼盒 -->
    <path d="M48.5 23.5 C48.2 17.6 51.8 14.2 56.6 14.8 C60.5 15.3 62.6 18.6 62.6 23.8 Z" fill="#15803D" stroke="#14532D" stroke-width="0.9" stroke-linejoin="round"/>
    <g transform="rotate(-11 55.5 19.2)">
      <rect x="52.2" y="15.8" width="6.6" height="6.6" rx="1" fill="#F59E0B" stroke="#92400E" stroke-width="0.85"/>
      <path d="M55.5 15.8 V22.4 M52.2 19.1 H58.8" stroke="#DC2626" stroke-width="1.2"/>
    </g>
    <rect x="58.4" y="18.2" width="5.2" height="5.2" rx="0.9" fill="#0EA5E9" stroke="#075985" stroke-width="0.8" transform="rotate(8 61 20.8)"/>
    <path d="M61 18.2 V23.4" stroke="#FEF08A" stroke-width="1.05" transform="rotate(8 61 20.8)"/>
    <!-- 圣诞老人（红帽白檐 + 络腮胡 + 红衣白领，自然坐入雪橇内） -->
    <path d="M65.2 28.2 C65.5 21 68.2 18.8 71.8 19 C74.8 19.2 76.6 21.4 77 28.2 Z" fill="#DC2626" stroke="#7F1D1D" stroke-width="0.9" stroke-linejoin="round"/>
    <path d="M67.2 19.4 C69.2 20.6 73 20.6 74.8 19.4" stroke="#FFFFFF" stroke-width="1.6" stroke-linecap="round"/>
    <circle cx="71.4" cy="16.2" r="3.4" fill="#FDE1C8" stroke="#B45309" stroke-width="0.6"/>
    <path d="M68.4 16.9 C68.8 19.8 70.2 21.1 71.6 21.1 C73.2 21.1 74.4 19.6 74.6 16.9 C73.2 17.7 70 17.7 68.4 16.9 Z" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="0.65" stroke-linejoin="round"/>
    <circle cx="72.6" cy="15.8" r="0.65" fill="#1E293B"/>
    <path d="M67.6 14.6 C68.8 9.6 74.2 9.4 76.6 13 C74.7 12.4 73.1 13.4 72 14.4 Z" fill="#DC2626" stroke="#7F1D1D" stroke-width="0.85" stroke-linejoin="round"/>
    <rect x="67.2" y="13.6" width="7.6" height="2.2" rx="1.1" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="0.65"/>
    <circle cx="77.1" cy="13.1" r="1.55" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="0.65"/>
    <!-- 经典红金雪橇车身与高光滑橇 -->
    <path d="M44 22.8 C46.1 20.9 49.4 21.2 50.5 23.6 L51.9 26.8 C56.2 28.2 67.6 28.4 74.2 26.2 C78.4 24.8 80.9 21.8 83.2 19.6 C84.7 18.3 87 19.2 86.1 21.6 C84.4 26.8 80.8 33.4 73.8 34.4 L51.8 34.4 C47 34.4 43.2 29.8 44 22.8 Z" fill="url(#agySleighBody)" stroke="#7F1D1D" stroke-width="1.05" stroke-linejoin="round"/>
    <path d="M46.8 23.8 C49.6 28 67.6 29.4 75.8 26.7 C79.3 25.5 81.8 23 84.1 20.5" stroke="#FEF08A" stroke-width="1.5" stroke-linecap="round"/>
    <path d="M53.5 31.2 C58 32.1 65.5 32.1 71.5 30.8" stroke="#FBBF24" stroke-width="1.1" stroke-linecap="round" opacity="0.9"/>
    <path d="M54.8 34.4 L53.4 38.8 M73.2 34.4 L74.6 38.8" stroke="#D97706" stroke-width="2.2" stroke-linecap="round"/>
    <path d="M54.8 34.4 L53.4 38.8 M73.2 34.4 L74.6 38.8" stroke="#FEF08A" stroke-width="0.9" stroke-linecap="round"/>
    <path d="M43 39.2 L81.6 39.2 C86.8 39.2 90.4 36.7 91.5 33.1 C92.1 31.2 89.8 30.2 88.6 31.9" stroke="#92400E" stroke-width="3.2" stroke-linecap="round"/>
    <path d="M43 39.2 L81.6 39.2 C86.8 39.2 90.4 36.7 91.5 33.1 C92.1 31.2 89.8 30.2 88.6 31.9" stroke="url(#agySleighGold)" stroke-width="2.1" stroke-linecap="round"/>
  </g>
  <!-- 双层金色缰绳（随驯鹿律动微弹） -->
  <g class="agy-cb-sleigh-reins">
    <path d="M81.5 23.2 C95 26 112 24.8 130 22.8 C142 21.5 152 21.6 162.2 21.1" stroke="#D97706" stroke-width="1.5" stroke-linecap="round"/>
    <path d="M81.5 23.2 C95 26 112 24.8 130 22.8 C142 21.5 152 21.6 162.2 21.1" stroke="#FEF08A" stroke-width="0.78" stroke-linecap="round"/>
    <path d="M82 25.2 C96 28.2 114 27 129.8 23.1" stroke="#FBBF24" stroke-width="1.05" stroke-linecap="round" opacity="0.9"/>
  </g>
  <!-- 后排驯鹿（错相跃动 + 四肢独立摆腿） -->
  <g class="agy-cb-deer-rear">
    <g class="agy-cb-leg-b agy-cb-leg-far" style="transform-origin:113.5px 28.2px">
      <path d="M113.5 28.2 L112.4 36.5" stroke="#6B3410" stroke-width="2.1" stroke-linecap="round"/>
      <path d="M112.4 36.5 L111.7 37.8" stroke="#3B1A06" stroke-width="2.1" stroke-linecap="round"/>
    </g>
    <g class="agy-cb-leg-f agy-cb-leg-far" style="transform-origin:125.4px 27.6px">
      <path d="M125.4 27.6 L128.4 35.8" stroke="#6B3410" stroke-width="2.1" stroke-linecap="round"/>
      <path d="M128.4 35.8 L129.5 36.8" stroke="#3B1A06" stroke-width="2.1" stroke-linecap="round"/>
    </g>
    <path d="M110.2 27.2 C113.8 24.4 120.6 23.8 125.8 24.8 C128 21.4 129.6 18.2 131.4 16.8 C133.1 15.5 135.8 16 137.2 17.5 C138.1 18.4 137.2 19.9 135.4 20.1 L132.5 20.4 C131.6 23.2 130.4 26.4 128.4 28.6 C123.6 30.1 116.5 30.3 111.5 29.2 C110 28.8 109.2 28 110.2 27.2 Z" fill="url(#agyDeerRear)" stroke="#5C2B0C" stroke-width="0.95" stroke-linejoin="round"/>
    <path d="M114 28.4 C118.2 29.2 123.6 29.1 127.6 27.8" stroke="#F6D5B0" stroke-width="1.35" stroke-linecap="round"/>
    <path d="M110.5 26.8 C108.6 26.2 108.4 24.6 109.9 24.5" stroke="#FDE6C4" stroke-width="1.6" stroke-linecap="round"/>
    <g class="agy-cb-leg-b" style="transform-origin:113.5px 28.2px">
      <path d="M113.5 28.2 L110.6 36.2" stroke="#9A5423" stroke-width="2.2" stroke-linecap="round"/>
      <path d="M110.6 36.2 L109.5 37.3" stroke="#3B1A06" stroke-width="2.1" stroke-linecap="round"/>
    </g>
    <g class="agy-cb-leg-f" style="transform-origin:125.4px 27.6px">
      <path d="M125.4 27.6 L127.2 36.4" stroke="#9A5423" stroke-width="2.2" stroke-linecap="round"/>
      <path d="M127.2 36.4 L128.2 37.6" stroke="#3B1A06" stroke-width="2.1" stroke-linecap="round"/>
    </g>
    <path d="M131.6 16.6 L129.6 10.6 M130.5 13.1 L127.6 12 M130.9 12.1 L132.8 10.1 M132.2 16.3 L134 12.4" stroke="#5C2B0C" stroke-width="1.35" stroke-linecap="round"/>
    <circle cx="134.2" cy="17.8" r="0.7" fill="#1C1917"/>
    <path d="M128.1 22.4 L132.1 23.4" stroke="#DC2626" stroke-width="2.1" stroke-linecap="round"/>
    <circle cx="130.2" cy="23.9" r="1.25" fill="#FBBF24" stroke="#92400E" stroke-width="0.5"/>
  </g>
  <!-- 领头驯鹿鲁道夫（奔腾跃动 + 四肢独立摆腿 + 发光红鼻） -->
  <g class="agy-cb-deer-lead">
    <g class="agy-cb-leg-b agy-cb-leg-far" style="transform-origin:144.2px 27px">
      <path d="M144.2 27 L142.8 36" stroke="#6B3410" stroke-width="2.2" stroke-linecap="round"/>
      <path d="M142.8 36 L142 37.4" stroke="#3B1A06" stroke-width="2.2" stroke-linecap="round"/>
    </g>
    <g class="agy-cb-leg-f agy-cb-leg-far" style="transform-origin:157.4px 26.4px">
      <path d="M157.4 26.4 L161 35" stroke="#6B3410" stroke-width="2.2" stroke-linecap="round"/>
      <path d="M161 35 L162.3 36" stroke="#3B1A06" stroke-width="2.2" stroke-linecap="round"/>
    </g>
    <path d="M140.4 25.8 C144.4 22.8 152 22.1 157.8 23.2 C160.3 19.4 162.1 15.8 164.1 14.3 C166 12.9 169 13.5 170.6 15.1 C171.6 16.1 170.6 17.8 168.6 18 L165.4 18.3 C164.4 21.5 163 25.1 160.8 27.5 C155.5 29.1 147.6 29.4 142 28.1 C140.3 27.7 139.3 26.7 140.4 25.8 Z" fill="url(#agyDeerCoat)" stroke="#5C2B0C" stroke-width="1" stroke-linejoin="round"/>
    <path d="M144.6 27.2 C149.4 28.1 155.5 28 160 26.6" stroke="#FDE6C4" stroke-width="1.5" stroke-linecap="round"/>
    <path d="M140.8 25.3 C138.6 24.7 138.4 22.9 140.2 22.8" stroke="#FFF3DF" stroke-width="1.75" stroke-linecap="round"/>
    <g class="agy-cb-leg-b" style="transform-origin:144.2px 27px">
      <path d="M144.2 27 L140.8 35.6" stroke="#A65A24" stroke-width="2.35" stroke-linecap="round"/>
      <path d="M140.8 35.6 L139.6 36.8" stroke="#3B1A06" stroke-width="2.2" stroke-linecap="round"/>
    </g>
    <g class="agy-cb-leg-f" style="transform-origin:157.4px 26.4px">
      <path d="M157.4 26.4 L159.4 35.8" stroke="#A65A24" stroke-width="2.35" stroke-linecap="round"/>
      <path d="M159.4 35.8 L160.5 37.1" stroke="#3B1A06" stroke-width="2.2" stroke-linecap="round"/>
    </g>
    <path d="M163.2 14.8 L161.2 13.4 L162.6 15.8 Z" fill="#9A5423" stroke="#5C2B0C" stroke-width="0.6"/>
    <path d="M164.4 14.1 L162.2 7.2 M163.2 10.2 L159.8 8.9 M163.6 9.1 L165.8 6.8 M165.1 13.8 L167.2 9.4 M166.3 11.2 L168.5 10.4" stroke="#5C2B0C" stroke-width="1.45" stroke-linecap="round"/>
    <circle cx="167.2" cy="15.5" r="0.8" fill="#1C1917"/>
    <circle cx="167.4" cy="15.2" r="0.28" fill="#FFFFFF"/>
    <path d="M160.4 20.5 L165 21.6" stroke="#DC2626" stroke-width="2.3" stroke-linecap="round"/>
    <circle cx="162.8" cy="22.2" r="1.5" fill="#FBBF24" stroke="#92400E" stroke-width="0.6"/>
    <circle class="agy-cb-sleigh-nose" cx="171.4" cy="16.1" r="4.8" fill="url(#agyNoseGlow)"/>
    <circle class="agy-cb-sleigh-nose" cx="171.4" cy="16.1" r="1.75" fill="#FF1E42" stroke="#991B1B" stroke-width="0.5"/>
    <circle cx="171" cy="15.6" r="0.52" fill="#FFFFFF" opacity="0.92"/>
  </g>
</svg>`;
const CB_VERT = 'attribute vec2 a_pos;void main(){gl_Position=vec4(a_pos,0.0,1.0);}';
// 圆角盒 SDF / 周长参数化七态着色器：0 液态棱镜、1 丝绸极光、2 非对称彗星、3 交汇脉冲、4 冰晶霜纹、5 液态水银、6 圣诞雪橇。
const CB_FRAG = `#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
const float PI=3.14159265359;
uniform vec2 u_res;uniform float u_dpr;uniform vec2 u_size;uniform float u_pad;uniform float u_radius;
uniform float u_time;uniform float u_intensity;uniform float u_fade;uniform float u_dark;uniform int u_mode;
uniform vec4 u_colors[3];uniform int u_count;
float sdRoundedBox(vec2 p,vec2 hs,float r){vec2 q=abs(p)-(hs-r);return length(max(q,vec2(0.0)))+min(max(q.x,q.y),0.0)-r;}
float perimeterParam(vec2 p,vec2 hs,float r){
vec2 ih=max(hs-r,vec2(0.0));float q=PI*r*0.5;float L=4.0*ih.x+4.0*ih.y+4.0*q;
float baseBL=ih.y+q+2.0*ih.x;float baseL=baseBL+q;float baseTL=baseL+2.0*ih.y;float baseTR=baseTL+q+2.0*ih.x;
vec2 ap=abs(p);float s;
if(ap.x>ih.x&&ap.y>ih.y){vec2 v=ap-ih;float ang=atan(v.y,v.x);
if(p.x>=0.0&&p.y>=0.0)s=ih.y+r*ang;else if(p.x<0.0&&p.y>=0.0)s=baseBL+r*(PI*0.5-ang);else if(p.x<0.0)s=baseTL+r*ang;else s=baseTR+r*(PI*0.5-ang);
}else if((hs.x-ap.x)<(hs.y-ap.y)){
if(p.x>=0.0)s=p.y>=0.0?p.y:L+p.y;else s=baseL+(ih.y-p.y);
}else{
if(p.y>=0.0)s=ih.y+q+(ih.x-p.x);else s=baseTL+q+(p.x+ih.x);
}
return fract(s/max(L,0.001));}
vec3 samplePalette(float t){float x=fract(t)*3.0;if(x<1.0)return mix(u_colors[0].rgb,u_colors[1].rgb,x);if(x<2.0)return mix(u_colors[1].rgb,u_colors[2].rgb,x-1.0);return mix(u_colors[2].rgb,u_colors[0].rgb,x-2.0);}
vec3 samplePaletteLinear(float t){float x=clamp(t,0.0,1.0)*2.0;if(x<1.0)return mix(u_colors[0].rgb,u_colors[1].rgb,x);return mix(u_colors[1].rgb,u_colors[2].rgb,x-1.0);}
float hash21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
vec2 hash22(vec2 p){vec3 p3=fract(vec3(p.xyx)*vec3(0.1031,0.1030,0.0973));p3+=dot(p3,p3.yzx+33.33);return fract((p3.xx+p3.yz)*p3.zy);}
vec3 voronoi(vec2 x){
vec2 n=floor(x),f=fract(x);float md=8.0,md2=8.0,cid=0.0;
for(int j=-1;j<=1;j++){for(int i=-1;i<=1;i++){
vec2 g=vec2(float(i),float(j)),o=hash22(n+g),r=g+o-f;float d=dot(r,r);
if(d<md){md2=md;md=d;cid=o.x*0.7+o.y*0.3;}else if(d<md2){md2=d;}}}
return vec3(sqrt(md),sqrt(md2)-sqrt(md),cid);}
float circDist(float a,float b){float d=abs(fract(a)-fract(b));return min(d,1.0-d);}
void main(){
if(u_fade<=0.001){gl_FragColor=vec4(0.0);return;}
vec2 pos=vec2(gl_FragCoord.x,u_res.y-gl_FragCoord.y)/u_dpr;vec2 hs=u_size*0.5;float r=min(u_radius,min(hs.x,hs.y));
vec2 p=pos-(vec2(u_pad)+hs);float sd=sdRoundedBox(p,hs,r);
if(sd>u_pad){gl_FragColor=vec4(0.0);return;}
float s=perimeterParam(p,hs,r);float inDist=max(0.0,-sd);float outDist=max(0.0,sd);
float phase=fract(u_time/2.8);float dark=u_dark;
vec2 ih=max(hs-r,vec2(0.0));vec2 ap=abs(p);
float cornerFactor=smoothstep(-6.0,2.0,min(ap.x-ih.x,ap.y-ih.y));
float compact=clamp(1.0-smoothstep(42.0,68.0,min(u_size.x,u_size.y)),0.0,1.0);
vec3 rgb=vec3(0.0);float alpha=0.0;
if(u_mode==0){
float outMask=1.0-smoothstep(0.0,mix(dark>0.5?7.5:3.2,dark>0.5?3.6:2.0,compact),outDist);
float coreLine=exp(-pow(abs(sd)/mix(dark>0.5?1.15:1.05,0.92,compact),2.0));
float innerGlow=exp(-inDist/mix(dark>0.5?12.0:8.5,dark>0.5?5.8:4.4,compact))*outMask;
float outerGlow=exp(-outDist/mix(dark>0.5?4.2:1.8,dark>0.5?2.2:1.1,compact))*step(0.0,sd);
float wave1=1.12*exp(-pow(circDist(s,phase)/mix(0.15,0.13,compact),2.0));
float wave2=0.56*exp(-pow(circDist(s,phase+0.52)/mix(0.19,0.16,compact),2.0));
float energy=clamp(mix(0.10,0.02,compact)+wave1+wave2,0.0,1.32)*(1.0+0.34*cornerFactor*(0.35+0.65*wave1));
float dispS=0.022,dispD=mix(0.55,0.42,compact);
float lineR=exp(-pow(abs(sd-dispD)/mix(1.35,1.05,compact),2.0)),lineG=exp(-pow(abs(sd)/mix(1.20,0.95,compact),2.0)),lineB=exp(-pow(abs(sd+dispD)/mix(1.35,1.05,compact),2.0));
vec3 cR=samplePalette(s*1.4-phase*1.2+dispS),cG=samplePalette(s*1.4-phase*1.2),cB=samplePalette(s*1.4-phase*1.2-dispS);
vec3 dispersed=vec3(cR.r*lineR,cG.g*lineG,cB.b*lineB);
float innerWeight=(dark>0.5?0.36:0.24)*mix(1.0,0.72,compact)*innerGlow*energy;
float edgeWeight=(0.95*coreLine+0.40*outerGlow)*energy;
float specCore=pow(coreLine,1.8)*pow(clamp(wave1+0.4*wave2,0.0,1.0),1.5);
rgb=cG*(0.65*edgeWeight+innerWeight)+dispersed*(0.75*energy)+vec3(1.0)*specCore*(dark>0.5?0.65:0.55);
alpha=clamp(edgeWeight*0.92+innerWeight*0.9+specCore*0.45,0.0,1.0);
rgb/=max(alpha,0.001);
}else if(u_mode==1){
float t=u_time*0.95;float outMask=1.0-smoothstep(0.0,mix(dark>0.5?6.0:2.6,dark>0.5?3.0:1.6,compact),outDist);
float wScale=mix(1.0,0.46,compact);
float w1=(6.5+6.0*(0.5+0.5*sin(s*PI*4.0-t*1.8)))*wScale;
float w2=(8.5+7.5*(0.5+0.5*sin(s*PI*6.0+t*1.25+1.9)))*wScale;
float w3=(5.5+5.0*(0.5+0.5*cos(s*PI*2.0-t*1.4+3.1)))*wScale;
float band1=exp(-inDist/w1)*(0.35+0.65*pow(0.5+0.5*sin(s*PI*2.0-t*1.5),1.6));
float band2=exp(-inDist/w2)*(0.25+0.75*pow(0.5+0.5*sin(s*PI*4.0+t*1.05+1.2),1.8));
float band3=exp(-inDist/w3)*(0.30+0.70*pow(0.5+0.5*cos(s*PI*2.0-t*1.15+2.4),1.5));
float hairline=exp(-pow(abs(sd)/mix(0.95,0.78,compact),2.0))*(0.35+0.65*clamp(band1+band2*0.6,0.0,1.0))*mix(1.0,0.45,compact);
float mistScale=(dark>0.5?0.44:0.32)*mix(1.0,0.88,compact);
vec3 colSum=(u_colors[0].rgb*band1+u_colors[1].rgb*band2+u_colors[2].rgb*band3)*mistScale+samplePalette(s*1.2-t*0.22)*hairline*(dark>0.5?0.72:0.68);
colSum*=outMask;
alpha=clamp((band1+band2+band3)*(dark>0.5?0.34:0.25)*mix(1.0,0.84,compact)*outMask+hairline*0.65*outMask,0.0,0.95);
rgb=colSum/max(alpha,0.001);
}else if(u_mode==2){
float outMask=1.0-smoothstep(0.0,mix(dark>0.5?7.5:3.2,dark>0.5?3.6:2.0,compact),outDist);
float d=fract(phase-s),dHead=min(d,1.0-d);
float head=exp(-pow(dHead/0.015,2.0));
float tail=exp(-d*5.8)*smoothstep(0.0,0.006,d)*smoothstep(0.52,0.16,d);
float lineW=mix(dark>0.5?1.05:1.35,dark>0.5?2.1:2.5,smoothstep(0.0,0.35,d))*mix(1.0,0.74,compact);
float beamLine=exp(-pow(abs(sd)/lineW,2.0));
float headHalo=exp(-length(vec2(abs(sd),dHead*220.0))/mix(dark>0.5?7.8:5.8,dark>0.5?4.5:3.4,compact));
float tailInner=exp(-inDist/mix(dark>0.5?10.5:8.5,dark>0.5?5.0:4.0,compact))*tail*(dark>0.5?0.38:0.44)*mix(1.0,0.72,compact);
float cellS=floor(s*96.0),cellIn=floor(inDist*mix(0.35,0.55,compact)),rnd=hash21(vec2(cellS,cellIn+11.0));
float sparkMask=step(0.83,rnd)*smoothstep(0.02,0.06,d)*smoothstep(0.45,0.12,d);
float sparkPosS=abs(fract(s*96.0)-0.5),sparkPosIn=abs(fract(inDist*mix(0.35,0.55,compact))-0.5);
float sparkDot=exp(-(sparkPosS*sparkPosS+sparkPosIn*sparkPosIn)*26.0);
float sparks=sparkMask*sparkDot*pow(0.5+0.5*sin(u_time*9.0+rnd*40.0),2.0)*exp(-inDist/mix(9.5,4.8,compact))*step(0.0,-sd);
vec3 tailCol=samplePaletteLinear(clamp(d*2.2,0.0,1.0));
vec3 headCol=dark>0.5?mix(u_colors[0].rgb,vec3(1.0),0.78):mix(u_colors[0].rgb,vec3(1.0),0.28);
float headSpec=dark>0.5?0.0:exp(-pow(abs(sd)/0.55,2.0))*head*0.55;
float bodyA=(beamLine*(head*1.2+tail*(dark>0.5?0.94:1.08))+headHalo*(dark>0.5?0.68:0.56)+tailInner)*outMask;
vec3 col=tailCol*(beamLine*tail*(dark>0.5?0.96:1.1)+tailInner)+headCol*(beamLine*head*1.22+headHalo*(dark>0.5?0.62:0.54))+vec3(1.0)*headSpec+mix(tailCol,vec3(1.0),dark>0.5?0.55:0.18)*sparks*(dark>0.5?1.4:1.25);
alpha=clamp(bodyA+sparks*0.95,0.0,1.0);
rgb=col/max(alpha,0.001);
}else if(u_mode==3){
float outMask=1.0-smoothstep(0.0,mix(dark>0.5?7.5:3.6,dark>0.5?3.6:2.0,compact),outDist);
float pA=fract(u_time/2.9),pB=fract(0.35-u_time/2.25);
float dA=circDist(s,pA),dB=circDist(s,pB);
float arcA=exp(-pow(dA/0.15,2.0)),arcB=exp(-pow(dB/0.085,2.0));
float bandA=(exp(-pow(abs(sd)/(dark>0.5?1.55:1.85)*mix(1.0,1.32,compact),2.0))*(dark>0.5?0.78:0.92)+exp(-inDist/mix(dark>0.5?11.5:9.0,dark>0.5?5.5:4.2,compact))*(dark>0.5?0.36:0.34)*mix(1.0,0.72,compact))*arcA*outMask;
float bandB=(exp(-pow(abs(sd)/(dark>0.5?1.0:1.25)*mix(1.0,1.25,compact),2.0))*1.12+exp(-inDist/mix(dark>0.5?5.0:5.5,3.0,compact))*(dark>0.5?0.24:0.28)*mix(1.0,0.7,compact))*arcB*outMask;
float flareStrength=exp(-pow(circDist(pA,pB)/0.055,2.0)),flareLocal=exp(-pow((dA+dB)/0.10,2.0));
float flareWave=flareStrength*flareLocal*exp(-inDist/mix(dark>0.5?18.0:14.0,dark>0.5?8.5:6.5,compact))*outMask;
float flareCore=flareStrength*flareLocal*exp(-pow(abs(sd)/mix(2.0,1.5,compact),2.0));
vec3 colA=mix(u_colors[0].rgb,u_colors[1].rgb,clamp(dA*5.0,0.0,1.0));
vec3 colB=mix(u_colors[2].rgb,u_colors[1].rgb,clamp(dB*7.5,0.0,1.0));
vec3 flareCol=dark>0.5?mix(u_colors[1].rgb,vec3(1.0),0.72):mix(u_colors[1].rgb,vec3(1.0),0.32);
vec3 col=colA*bandA+colB*bandB+flareCol*(flareWave*0.78+flareCore*1.0);
alpha=clamp(bandA+bandB+flareWave*0.72+flareCore*0.75,0.0,1.0);
rgb=col/max(alpha,0.001);
}else if(u_mode==4){
float outMask=1.0-smoothstep(0.0,mix(dark>0.5?4.5:2.4,dark>0.5?2.6:1.4,compact),outDist);
float inside=1.0-smoothstep(-0.6,0.8,sd);
vec3 v1=voronoi(p*mix(0.125,0.19,compact)),v2=voronoi(p*mix(0.27,0.38,compact)+7.3);
float ridge1=1.0-smoothstep(0.0,0.125,v1.y),ridge2=1.0-smoothstep(0.0,0.15,v2.y);
float crystalNet=clamp(ridge1*0.78+ridge2*0.45,0.0,1.0);
float depth=mix(mix(7.2,4.2,compact),mix(18.5,10.5,compact),cornerFactor);
float frostEnv=exp(-inDist/depth)*smoothstep(mix(28.0,13.5,compact),mix(4.0,2.0,compact),inDist)*inside;
float edgeRim=exp(-pow(abs(sd)/mix(1.15,0.85,compact),2.0))*outMask;
float sweep1=exp(-pow(circDist(s,phase)/0.20,2.0)),sweep2=0.55*exp(-pow(circDist(s,phase+0.5)/0.23,2.0));
float lightWave=mix(0.34+0.86*clamp(sweep1+sweep2,0.0,1.0),0.68+0.42*clamp(sweep1+sweep2,0.0,1.0),compact);
float facetGlint=pow(0.5+0.5*sin(u_time*4.2+v1.z*28.0),4.0)*smoothstep(0.32,0.9,lightWave);
vec3 palCol=samplePalette(s*1.1-phase*0.7);
vec3 iceBase=dark>0.5?mix(palCol,vec3(0.84,0.94,1.0),0.35):mix(palCol*0.86,vec3(0.38,0.62,0.92),0.28);
vec3 glintCol=dark>0.5?mix(palCol,vec3(1.0),0.78):mix(palCol*0.92,vec3(0.52,0.74,0.98),0.25);
float frostBody=frostEnv*(0.12+0.58*crystalNet)*lightWave;
float glintA=frostEnv*(ridge1*0.62+facetGlint*0.70)*lightWave;
float rimA=edgeRim*mix(0.30+0.74*clamp(sweep1+sweep2,0.0,1.0),0.16+0.34*clamp(sweep1+sweep2,0.0,1.0),compact);
vec3 col=iceBase*(frostBody+rimA*0.90)+glintCol*(glintA*(dark>0.5?0.95:0.85)+rimA*sweep1*mix(0.38,0.12,compact));
alpha=clamp(frostBody*(dark>0.5?0.82:0.88)+glintA*0.68+rimA*0.85,0.0,0.96);
rgb=col/max(alpha,0.001);
}else if(u_mode==5){
float outMask=1.0-smoothstep(0.0,mix(dark>0.5?5.0:2.8,dark>0.5?2.8:1.6,compact),outDist);
float bevelLine=exp(-pow(abs(sd)/mix(dark>0.5?1.15:1.65,dark>0.5?0.95:1.2,compact),2.0));
float innerSheen=exp(-inDist/mix(dark>0.5?6.5:8.5,dark>0.5?4.2:5.2,compact))*outMask;
float hi1=exp(-pow(circDist(s,phase)/0.13,2.0));
float hi2=0.62*exp(-pow(circDist(s,phase+0.46)/0.20,2.0));
float hi3=0.34*exp(-pow(circDist(s,phase+0.78)/0.07,2.0));
float spec=clamp((mix(0.22,0.05,compact)+hi1+hi2+hi3)*(1.0+0.48*cornerFactor*(0.3+0.7*(hi1+hi2))),0.0,1.45);
vec3 envTint=samplePalette(s*0.85-phase*0.5);
if(dark>0.5){
vec3 baseMetal=mix(vec3(0.76,0.80,0.88),envTint,0.22);
float blade=exp(-pow(abs(sd+0.25)/0.68,2.0))*pow(clamp(hi1+0.5*hi2,0.0,1.0),1.35);
float rimW=bevelLine*spec*0.86,sheenW=innerSheen*(hi1*0.24+hi2*0.16);
vec3 col=baseMetal*(rimW+sheenW)+vec3(1.0)*blade*0.85;
alpha=clamp(rimW+sheenW+blade*0.52,0.0,0.96);rgb=col/max(alpha,0.001);
}else{
float metallicBand=0.5+0.5*sin(s*PI*6.0-u_time*2.2);
vec3 darkSilver=mix(vec3(0.16,0.19,0.25),envTint*0.55,0.24);
vec3 midSilver=mix(vec3(0.46,0.51,0.60),envTint*0.82,0.28);
vec3 brightSpec=mix(vec3(0.88,0.92,0.98),envTint,0.22);
vec3 flowCol=mix(mix(darkSilver,midSilver,metallicBand),brightSpec,clamp(pow(hi1+0.55*hi2,1.5)*0.85,0.0,0.85));
float outerBevel=exp(-pow(abs(sd-0.55)/mix(1.15,0.95,compact),2.0))*(mix(0.42,0.08,compact)+0.74*spec);
float coreBevel=bevelLine*(mix(0.36,0.06,compact)+0.82*spec);
float sheenW=innerSheen*(mix(0.14,0.03,compact)+hi1*0.42+hi2*0.26);
float glintBlade=exp(-pow(abs(sd+0.7)/0.75,2.0))*pow(clamp(hi1+0.5*hi2,0.0,1.0),1.6);
vec3 col=darkSilver*outerBevel*0.82+flowCol*(coreBevel*0.95+sheenW*0.9)+mix(vec3(1.0),envTint,0.15)*glintBlade*0.75;
alpha=clamp(outerBevel*0.72+coreBevel*0.86+sheenW*0.75+glintBlade*0.45,0.0,0.96);rgb=col/max(alpha,0.001);
}}else{
float outMask=1.0-smoothstep(0.0,mix(dark>0.5?7.5:3.8,dark>0.5?3.6:2.0,compact),outDist);
float rideX=fract(u_time/8.2)*2.0-1.0;
float topEdge=smoothstep(-hs.y*0.1,-hs.y,p.y);
float topSweep=exp(-pow((p.x/max(hs.x,1.0)-rideX)/0.34,2.0))*topEdge;
float warmWave=0.42+0.58*exp(-pow(circDist(s,fract(u_time/3.6))/0.22,2.0));
float rimLine=exp(-pow(abs(sd)/mix(dark>0.5?1.3:1.45,0.95,compact),2.0));
float outerGlow=exp(-outDist/mix(dark>0.5?4.6:2.2,dark>0.5?2.2:1.1,compact))*step(0.0,sd);
float innerGlow=exp(-inDist/mix(dark>0.5?13.5:10.0,dark>0.5?6.0:4.5,compact))*outMask;
float beadIdx=floor(s*32.0);
float beadPhase=0.5+0.5*sin(u_time*3.2+beadIdx*1.85);
float beadDot=exp(-pow(abs(fract(s*32.0)-0.5)*7.5,2.0))*exp(-pow(abs(sd)/mix(1.9,1.25,compact),2.0))*pow(beadPhase,2.2);
float cellS=floor(s*84.0),cellIn=floor(inDist*mix(0.32,0.52,compact)),rnd=hash21(vec2(cellS,cellIn+19.0));
float sparkMask=step(0.84,rnd)*exp(-inDist/mix(11.0,5.2,compact))*step(0.0,-sd);
float sparkDot=exp(-(pow(abs(fract(s*84.0)-0.5),2.0)+pow(abs(fract(inDist*mix(0.32,0.52,compact))-0.5),2.0))*28.0);
float sparks=sparkMask*sparkDot*pow(0.5+0.5*sin(u_time*6.5+rnd*38.0),2.5)*(0.45+0.85*topSweep);
vec3 crimsonCol=samplePalette(s*0.9-u_time*0.12);
vec3 goldCol=mix(u_colors[2].rgb,vec3(1.0,0.93,0.72),dark>0.5?0.45:0.18);
float energy=clamp(mix(0.45,0.28,compact)+warmWave*0.48+topSweep*0.75,0.0,1.45);
float edgeW=(rimLine*0.92+outerGlow*0.42)*energy*outMask;
float innerW=(dark>0.5?0.34:0.25)*mix(1.0,0.72,compact)*innerGlow*(0.42+0.58*warmWave+topSweep*0.65);
vec3 col=crimsonCol*(edgeW*0.78+innerW)+goldCol*(edgeW*0.26*topSweep+beadDot*(dark>0.5?0.78:0.62)+sparks*(dark>0.5?1.25:1.05))+vec3(1.0)*rimLine*topSweep*(dark>0.5?0.36:0.22);
alpha=clamp(edgeW*0.92+innerW*0.86+beadDot*0.6+sparks*0.82,0.0,0.98);
rgb=col/max(alpha,0.001);
}
float finalA=clamp(alpha*u_intensity*u_fade,0.0,1.0);gl_FragColor=vec4(rgb*finalA,finalA);}`;
// 与侧栏 AGY_SB_PALETTE_COLORS 一一对应（测试会比对），按 0–255 换算成着色器用的浮点。
const CB_PALETTE_HEX = Object.freeze({
  gemini: ['#4285F4', '#9B72CB', '#D96570'],
  aurora: ['#22D3EE', '#A78BFA', '#F472B6'],
  sunset: ['#FF8A65', '#FFB74D', '#FFD54F'],
  ocean: ['#22D3EE', '#3B82F6', '#6366F1'],
  sakura: ['#F472B6', '#E879F9', '#C084FC'],
  emerald: ['#34D399', '#10B981', '#059669'],
  crimson: ['#DC2626', '#F43F5E', '#F59E0B']
});
const hexToRgba = hex => [
  parseInt(hex.slice(1, 3), 16) / 255,
  parseInt(hex.slice(3, 5), 16) / 255,
  parseInt(hex.slice(5, 7), 16) / 255,
  1
];
const CB_PALETTES = Object.freeze(Object.fromEntries(
  Object.entries(CB_PALETTE_HEX).map(([name, colors]) => [name, new Float32Array(colors.flatMap(hexToRgba))])
));
// 与侧栏动效同名：0 液态棱镜、1 丝绸极光、2 非对称彗星、3 交汇脉冲、4 冰晶霜纹、5 液态水银、6 圣诞雪橇。
const CB_STYLE_MODES = Object.freeze({ prism: 0, silk: 1, comet: 2, orbit: 3, frost: 4, chrome: 5, sleigh: 6 });
let sleighSvgSeq = 0;
function createSleighTrackEl(doc, { preview = false, palette = 'crimson' } = {}) {
  if (!doc || typeof doc.createElement !== 'function') return null;
  try {
    const uid = ++sleighSvgSeq;
    const svg = AGY_CB_SLEIGH_SVG
      .replaceAll('agySleighTrail', `agySleighTrail_${uid}`)
      .replaceAll('agySleighBody', `agySleighBody_${uid}`)
      .replaceAll('agySleighGold', `agySleighGold_${uid}`)
      .replaceAll('agyDeerRear', `agyDeerRear_${uid}`)
      .replaceAll('agyDeerCoat', `agyDeerCoat_${uid}`)
      .replaceAll('agyNoseGlow', `agyNoseGlow_${uid}`);
    const track = doc.createElement('div');
    track.className = 'agy-cb-sleigh-track';
    track.setAttribute?.('aria-hidden', 'true');
    track.setAttribute?.('data-testid', preview ? 'agy-cb-sleigh-preview' : 'agy-cb-sleigh-track');
    track.setAttribute?.('data-agy-cb-palette', palette);
    if (preview) track.setAttribute?.('data-preview', 'true');
    else track.setAttribute?.('data-active', 'false');
    const mover = doc.createElement('div');
    mover.className = 'agy-cb-sleigh-mover';
    const bob = doc.createElement('div');
    bob.className = 'agy-cb-sleigh-bob';
    bob.innerHTML = svg;
    if (typeof mover.append === 'function') mover.append(bob); else mover.appendChild?.(bob);
    if (typeof track.append === 'function') track.append(mover); else track.appendChild?.(mover);
    return track;
  } catch {
    return null;
  }
}
export function createComposerBeam(env = {}) {
  const doc = env.document || (typeof document !== 'undefined' ? document : null);
  const win = env.window || (typeof window !== 'undefined' ? window : globalThis);
  const adapter = env.adapter || {};
  const optionsOf = typeof env.options === 'function' ? env.options : () => env.settings || {};
  const activeIdOf = typeof env.activeId === 'function' ? env.activeId : () => '';
  const getStyle = env.getComputedStyle || (typeof getComputedStyle === 'function' ? getComputedStyle : null);
  const rafOf = env.requestAnimationFrame || globalThis.requestAnimationFrame;
  const cafOf = env.cancelAnimationFrame || globalThis.cancelAnimationFrame;
  const PAD = 10;
  const FADE_SEC = 0.32;
  let canvas = null, card = null, fallback = null, sleighEl = null, sleighHost = null, glState = null, styleEl = null;
  let glFailed = false, active = false, paused = false, disposed = false, bound = false;
  let raf = 0, lastTs = 0, simTime = 1.45, fade = 0, width = 0, height = 0, radius = 16, timer = 0;
  let styledCard = false, originalPosition = '';
  const readOptions = () => {
    try { const value = optionsOf(); return value && typeof value === 'object' ? value : {}; } catch { return {}; }
  };
  const paletteName = () => {
    const name = readOptions().composerBeamPalette;
    return Object.prototype.hasOwnProperty.call(CB_PALETTES, name) ? name : 'gemini';
  };
  const styleName = () => {
    const name = readOptions().composerBeamStyle;
    return Object.prototype.hasOwnProperty.call(CB_STYLE_MODES, name) ? name : 'prism';
  };
  const modeOf = () => CB_STYLE_MODES[styleName()];
  const look = () => ({ palette: paletteName(), style: styleName(), mode: modeOf() });
  function ensureStyle() {
    if (styleEl || !doc) return styleEl;
    try {
      const host = doc.head || doc.documentElement;
      if (!host || typeof doc.createElement !== 'function') return null;
      const el = doc.createElement('style');
      el.setAttribute?.('data-agy-cb-style', '');
      el.textContent = AGY_CB_STYLE;
      if (typeof host.append === 'function') host.append(el); else host.appendChild?.(el);
      styleEl = el;
    } catch { styleEl = null; }
    return styleEl;
  }
  function positionCard() {
    if (!card || !card.style) return;
    let position = '';
    try { position = getStyle?.(card)?.position || ''; } catch {}
    if (position && position !== 'static') return;
    try { originalPosition = card.style.position || ''; card.style.position = 'relative'; styledCard = true; } catch {}
  }
  function ensureFallback() {
    if (fallback && fallback.isConnected !== false) return;
    fallback = null;
    if (!card || typeof doc?.createElement !== 'function') return;
    ensureStyle();
    try {
      const el = doc.createElement('span');
      el.className = 'agy-composer-beam-fallback';
      el.setAttribute?.('aria-hidden', 'true');
      el.style.cssText = 'display:none';
      if (typeof card.append === 'function') card.append(el); else card.appendChild?.(el);
      fallback = el;
    } catch { fallback = null; }
  }
  function toggleFallback(on) {
    if (!fallback?.style) return;
    try { fallback.style.cssText = on ? '' : 'display:none'; } catch {}
  }
  function initGl(el) {
    const gl = el.getContext?.('webgl', { alpha: true, antialias: false, premultipliedAlpha: true, depth: false, stencil: false })
      || el.getContext?.('experimental-webgl', { alpha: true, antialias: false, premultipliedAlpha: true, depth: false, stencil: false });
    if (!gl) return null;
    const compile = (type, src) => {
      const sh = gl.createShader(type);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (gl.getShaderParameter(sh, gl.COMPILE_STATUS)) return sh;
      gl.deleteShader(sh);
      return null;
    };
    const vs = compile(gl.VERTEX_SHADER, CB_VERT), fs = compile(gl.FRAGMENT_SHADER, CB_FRAG);
    if (!vs || !fs) { if (vs) gl.deleteShader(vs); if (fs) gl.deleteShader(fs); return null; }
    const prog = gl.createProgram();
    gl.attachShader(prog, vs); gl.attachShader(prog, fs); gl.linkProgram(prog);
    gl.deleteShader(vs); gl.deleteShader(fs);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { gl.deleteProgram(prog); return null; }
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const pos = gl.getAttribLocation(prog, 'a_pos');
    gl.enableVertexAttribArray(pos); gl.vertexAttribPointer(pos, 2, gl.FLOAT, false, 0, 0);
    gl.useProgram(prog);
    const u = name => gl.getUniformLocation(prog, name);
    return { gl, prog, buf, loc: {
      res: u('u_res'), dpr: u('u_dpr'), size: u('u_size'), pad: u('u_pad'), radius: u('u_radius'),
      time: u('u_time'), intensity: u('u_intensity'),
      fade: u('u_fade'), dark: u('u_dark'), mode: u('u_mode'), colors: u('u_colors[0]'), count: u('u_count')
    } };
  }
  function disposeGl() {
    const state = glState;
    glState = null;
    if (!state) return;
    try { state.gl.deleteBuffer(state.buf); state.gl.deleteProgram(state.prog); } catch {}
  }
  function stopRaf() {
    if (raf && typeof cafOf === 'function') cafOf(raf);
    raf = 0;
    lastTs = 0;
  }
  function isPaused() {
    if (paused) return true;
    try { return Boolean(doc?.hidden); } catch { return false; }
  }
  function isDarkTheme() {
    try { return Boolean(doc?.documentElement?.classList?.contains?.('dark')); } catch { return false; }
  }
  function draw() {
    const state = glState;
    if (!state || !canvas) return;
    const { gl } = state;
    try {
      if (gl.isContextLost?.()) { onContextLost(); return; }
      const dpr = Math.min(2, Math.max(1, globalThis.devicePixelRatio || 1));
      const pxW = Math.max(1, Math.round((width + PAD * 2) * dpr)), pxH = Math.max(1, Math.round((height + PAD * 2) * dpr));
      if (canvas.width !== pxW || canvas.height !== pxH) { canvas.width = pxW; canvas.height = pxH; gl.viewport(0, 0, pxW, pxH); }
      const dark = isDarkTheme();
      const u = state.loc;
      const easedFade = fade * fade * (3 - 2 * fade);
      gl.useProgram(state.prog);
      gl.uniform2f(u.res, pxW, pxH);
      gl.uniform2f(u.size, width, height);
      const mode = modeOf();
      for (const [key, value] of Object.entries({ dpr, pad: PAD, time: simTime, intensity: 1, fade: easedFade, dark: dark ? 1 : 0 })) gl.uniform1f(u[key], value);
      gl.uniform1i(u.mode, mode);
      gl.uniform1f(u.radius, Math.max(4, Math.min(radius, width / 2, height / 2)));
      gl.uniform4fv(u.colors, CB_PALETTES[paletteName()]);
      gl.uniform1i(u.count, 3);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    } catch { fallbackFromGl(); }
  }
  function needsLoop() {
    return active || fade > 0.001;
  }
  function frame(ts) {
    raf = 0;
    if (disposed || !needsLoop() || isPaused()) return;
    const dt = lastTs ? Math.min(0.1, Math.max(0, (ts - lastTs) / 1000)) : 0.016;
    lastTs = ts;
    simTime = (simTime + dt) % 3600;
    const targetFade = active ? 1 : 0;
    const step = dt / FADE_SEC;
    if (fade < targetFade) fade = Math.min(targetFade, fade + step);
    else if (fade > targetFade) fade = Math.max(targetFade, fade - step);
    if (!active && fade <= 0.001) { hideCanvas(); return; }
    draw();
    if (needsLoop() && !isPaused()) raf = rafOf(frame);
  }
  function ensureRaf() {
    if (raf || !needsLoop() || isPaused()) return;
    if (typeof rafOf !== 'function') { fade = active ? 1 : 0; if (fade > 0.001) draw(); else hideCanvas(); return; }
    lastTs = 0;
    raf = rafOf(frame);
  }
  function fallbackFromGl() {
    const wasActive = active;
    active = false; fade = 0; glFailed = true;
    stopRaf(); disposeGl();
    try { canvas?.remove?.(); } catch {}
    canvas = null;
    ensureFallback();
    toggleFallback(wasActive);
  }
  function onContextLost(event) {
    event?.preventDefault?.();
    fallbackFromGl();
  }
  // 运行结束必须真的消失：只停 RAF 会把最后一帧定格在输入框上
  function showCanvas() {
    try { if (canvas?.style) canvas.style.display = ''; } catch {}
  }
  function hideCanvas() {
    stopRaf();
    fade = 0;
    const state = glState;
    if (state && canvas) {
      try { state.gl.clearColor(0, 0, 0, 0); state.gl.clear(state.gl.COLOR_BUFFER_BIT); } catch {}
    }
    try { if (canvas?.style) canvas.style.display = 'none'; } catch {}
  }
  function sleighMountHost() {
    const parent = card?.parentElement;
    if (!parent) return { host: card, onSnow: false };
    let hasSnow = false;
    try { hasSnow = Boolean(parent.querySelector?.('[data-testid="holiday-snow-overlay"]')); } catch {}
    return hasSnow ? { host: parent, onSnow: true } : { host: card, onSnow: false };
  }
  function syncSleigh(on) {
    const want = styleName() === 'sleigh' && !disposed && Boolean(card);
    if (!want) {
      try { sleighEl?.remove?.(); } catch {}
      sleighEl = null;
      return;
    }
    const { host, onSnow } = sleighMountHost();
    if (!host) return;
    if (!sleighEl || sleighEl.isConnected === false || sleighHost !== host) {
      try { sleighEl?.remove?.(); } catch {}
      sleighHost = null;
      ensureStyle();
      positionCard();
      sleighEl = createSleighTrackEl(doc, { preview: false, palette: paletteName() });
      if (sleighEl) {
        if (typeof host.append === 'function') host.append(sleighEl); else host.appendChild?.(sleighEl);
        sleighHost = host;
      }
    }
    if (sleighEl) {
      const pal = paletteName();
      try {
        if (sleighEl.getAttribute?.('data-agy-cb-palette') !== pal) sleighEl.setAttribute?.('data-agy-cb-palette', pal);
        if (onSnow) sleighEl.setAttribute?.('data-holiday-snow', 'true');
        else sleighEl.removeAttribute?.('data-holiday-snow');
        const flag = on ? 'true' : 'false';
        if (sleighEl.getAttribute?.('data-active') !== flag) sleighEl.setAttribute?.('data-active', flag);
      } catch {}
    }
  }
  function setActive(on) {
    const running = Boolean(on) && !disposed;
    if (glFailed) { active = false; toggleFallback(running); syncSleigh(running); return; }
    const next = running && Boolean(canvas) && width >= 20 && height >= 20;
    syncSleigh(next);
    if (next === active) {
      if (next) { showCanvas(); ensureRaf(); }
      else if (fade <= 0.001) hideCanvas();
      else ensureRaf();
      return;
    }
    active = next;
    if (active) { showCanvas(); ensureRaf(); }
    else if (fade <= 0.001 || isPaused()) hideCanvas();
    else ensureRaf();
  }
  function measure() {
    if (!card) return false;
    let rect = null;
    try { rect = card.getBoundingClientRect?.(); } catch {}
    const w = rect?.width || card.clientWidth || card.offsetWidth || 0;
    const h = rect?.height || card.clientHeight || card.offsetHeight || 0;
    if (w < 20 || h < 20) return false;
    width = w; height = h;
    try {
      const style = getStyle?.(card);
      const raw = style?.borderTopLeftRadius || style?.borderRadius || style?.getPropertyValue?.('border-radius') || '';
      const parsed = parseFloat(raw);
      if (Number.isFinite(parsed)) radius = parsed;
    } catch {}
    return true;
  }
  function ensureCanvas() {
    if (glFailed) { ensureFallback(); return; }
    if (canvas && canvas.isConnected !== false) return;
    if (canvas) { try { canvas.remove?.(); } catch {} canvas = null; disposeGl(); }
    if (!card || typeof doc?.createElement !== 'function') return;
    ensureStyle();
    const el = doc.createElement('canvas');
    el.className = 'agy-composer-beam';
    el.setAttribute?.('aria-hidden', 'true');
    el.style.cssText = `position:absolute;left:-${PAD}px;top:-${PAD}px;width:calc(100% + ${PAD * 2}px);height:calc(100% + ${PAD * 2}px);pointer-events:none;z-index:3;background:transparent;display:none`;
    positionCard();
    if (typeof card.append === 'function') card.append(el); else card.appendChild?.(el);
    el.addEventListener?.('webglcontextlost', onContextLost, false);
    canvas = el;
    glState = initGl(el);
    if (!glState) fallbackFromGl();
  }
  function runningIds() {
    try { return (adapter.runningConversations?.() || []).map(item => item?.id).filter(Boolean); } catch { return []; }
  }
  function teardown() {
    stopRaf();
    active = false; fade = 0;
    try { sleighEl?.remove?.(); } catch {}
    sleighEl = null;
    sleighHost = null;
    try { fallback?.remove?.(); } catch {}
    fallback = null;
    try { canvas?.remove?.(); } catch {}
    canvas = null;
    disposeGl();
    if (card && styledCard && card.style) { try { card.style.position = originalPosition; } catch {} }
    styledCard = false; originalPosition = ''; card = null;
  }
  function sync() {
    if (disposed || !doc) return;
    const options = readOptions();
    const enabled = options.enabled !== false && options.composerBeam !== false;
    const target = enabled ? doc.querySelector?.('.surface-composer-card') || null : null;
    if (!target) { teardown(); return; }
    if (card !== target) { teardown(); card = target; }
    ensureCanvas();
    // 退化路径没有逐帧重绘，切配色/样式时同步给 CSS 变量所在的元素
    try {
      const current = look();
      if (fallback?.getAttribute?.('data-agy-cb-palette') !== current.palette) fallback.setAttribute?.('data-agy-cb-palette', current.palette);
      if (fallback?.getAttribute?.('data-agy-cb-style') !== current.style) fallback.setAttribute?.('data-agy-cb-style', current.style);
    } catch {}
    if (!measure()) { setActive(false); return; }
    const ids = runningIds(), activeId = activeIdOf() || '';
    // 已知当前会话时只看它；拿不到会话 id 时退化为"任意会话在运行"。
    setActive(activeId ? ids.includes(activeId) : ids.length > 0);
  }
  function onVisibility() {
    paused = Boolean(doc?.hidden);
    if (paused) stopRaf(); else if (needsLoop()) ensureRaf();
  }
  function onBlur() { paused = true; stopRaf(); }
  function onFocus() { paused = false; if (needsLoop()) ensureRaf(); }
  function bindEvents() {
    if (bound) return;
    bound = true;
    doc?.addEventListener?.('visibilitychange', onVisibility);
    win?.addEventListener?.('blur', onBlur);
    win?.addEventListener?.('focus', onFocus);
    win?.addEventListener?.('resize', sync);
  }
  function unbindEvents() {
    if (!bound) return;
    bound = false;
    doc?.removeEventListener?.('visibilitychange', onVisibility);
    win?.removeEventListener?.('blur', onBlur);
    win?.removeEventListener?.('focus', onFocus);
    win?.removeEventListener?.('resize', sync);
  }
  function dispose() {
    if (disposed) return;
    disposed = true;
    active = false; fade = 0;
    stopRaf();
    if (timer) { clearInterval(timer); timer = 0; }
    unbindEvents();
    teardown();
    try { styleEl?.remove?.(); } catch {}
    styleEl = null;
  }
  ensureStyle();
  bindEvents();
  if (typeof setInterval === 'function') timer = setInterval(sync, 1000);
  sync();
  return { sync, dispose };
}

// 共享离屏 WebGL Context 池：全页面只占 1 个离屏 WebGL 上下文，通过 2D Canvas 零上限分发到任意数量的预览卡与侧栏行。
const CB_SHARED_GL = { canvas: null, state: null, refs: 0, doc: null };
function initBeamGlProgram(el) {
  const gl = el.getContext?.('webgl', { alpha: true, antialias: false, premultipliedAlpha: true, depth: false, stencil: false })
    || el.getContext?.('experimental-webgl', { alpha: true, antialias: false, premultipliedAlpha: true, depth: false, stencil: false });
  if (!gl) return null;
  const compile = (type, src) => {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (gl.getShaderParameter(sh, gl.COMPILE_STATUS)) return sh;
    gl.deleteShader(sh);
    return null;
  };
  const vs = compile(gl.VERTEX_SHADER, CB_VERT), fs = compile(gl.FRAGMENT_SHADER, CB_FRAG);
  if (!vs || !fs) { if (vs) gl.deleteShader(vs); if (fs) gl.deleteShader(fs); return null; }
  const prog = gl.createProgram();
  gl.attachShader(prog, vs); gl.attachShader(prog, fs); gl.linkProgram(prog);
  gl.deleteShader(vs); gl.deleteShader(fs);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { gl.deleteProgram(prog); return null; }
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const pos = gl.getAttribLocation(prog, 'a_pos');
  gl.enableVertexAttribArray(pos); gl.vertexAttribPointer(pos, 2, gl.FLOAT, false, 0, 0);
  gl.useProgram(prog);
  const u = name => gl.getUniformLocation(prog, name);
  return { gl, prog, buf, loc: {
    res: u('u_res'), dpr: u('u_dpr'), size: u('u_size'), pad: u('u_pad'), radius: u('u_radius'),
    time: u('u_time'), intensity: u('u_intensity'), fade: u('u_fade'), dark: u('u_dark'),
    mode: u('u_mode'), colors: u('u_colors[0]'), count: u('u_count')
  } };
}
function acquireSharedGl(doc) {
  if (!doc || typeof doc.createElement !== 'function') return null;
  if (CB_SHARED_GL.state && CB_SHARED_GL.doc === doc && !CB_SHARED_GL.state.gl.isContextLost?.()) {
    CB_SHARED_GL.refs += 1;
    return CB_SHARED_GL;
  }
  if (CB_SHARED_GL.state) {
    try { CB_SHARED_GL.state.gl.deleteBuffer(CB_SHARED_GL.state.buf); CB_SHARED_GL.state.gl.deleteProgram(CB_SHARED_GL.state.prog); } catch {}
    CB_SHARED_GL.state = null; CB_SHARED_GL.canvas = null; CB_SHARED_GL.refs = 0; CB_SHARED_GL.doc = null;
  }
  const off = doc.createElement('canvas');
  const state = initBeamGlProgram(off);
  if (!state) return null;
  CB_SHARED_GL.canvas = off;
  CB_SHARED_GL.state = state;
  CB_SHARED_GL.doc = doc;
  CB_SHARED_GL.refs = 1;
  return CB_SHARED_GL;
}
function releaseSharedGl(shared) {
  if (!shared || shared !== CB_SHARED_GL) return;
  CB_SHARED_GL.refs = Math.max(0, CB_SHARED_GL.refs - 1);
  if (CB_SHARED_GL.refs === 0 && CB_SHARED_GL.state) {
    try { CB_SHARED_GL.state.gl.deleteBuffer(CB_SHARED_GL.state.buf); CB_SHARED_GL.state.gl.deleteProgram(CB_SHARED_GL.state.prog); } catch {}
    CB_SHARED_GL.state = null; CB_SHARED_GL.canvas = null; CB_SHARED_GL.doc = null;
  }
}

// 多目标 WebGL 流光渲染器：供设置页预览卡（输入框 / 侧栏）与真实侧栏运行态行共用。
// 优先通过单离屏 WebGL Context + 2D Canvas 拷贝，彻底规避浏览器 WebGL Context 数量上限。
export function createComposerBeamPreview(env = {}) {
  const doc = env.document || (typeof document !== 'undefined' ? document : null);
  const win = env.window || (typeof window !== 'undefined' ? window : globalThis);
  const rafOf = env.requestAnimationFrame || globalThis.requestAnimationFrame;
  const cafOf = env.cancelAnimationFrame || globalThis.cancelAnimationFrame;
  const getStyle = env.getComputedStyle || (typeof getComputedStyle === 'function' ? getComputedStyle : null);
  const PAD = Number.isFinite(env.pad) ? env.pad : 8;
  const markAttr = typeof env.markAttr === 'string' && env.markAttr ? env.markAttr : '';
  const useFallback = env.useFallback !== false;
  const resolvePalette = name => Object.prototype.hasOwnProperty.call(CB_PALETTES, name) ? name : 'gemini';
  const resolveStyle = name => Object.prototype.hasOwnProperty.call(CB_STYLE_MODES, name) ? name : 'prism';
  let palette = resolvePalette(env.palette);
  let ownStyleEl = null;
  let sharedGl = null;
  let sharedChecked = false;
  let raf = 0, lastTs = 0, simTime = 1.45, paused = false, disposed = false, bound = false;
  const items = new Map();

  function ensurePreviewStyle() {
    if (!useFallback || !doc || typeof doc.createElement !== 'function') return;
    try {
      if (doc.querySelector?.('style[data-agy-cb-style]')) return;
      const host = doc.head || doc.documentElement;
      if (!host) return;
      const el = doc.createElement('style');
      el.setAttribute?.('data-agy-cb-style', '');
      el.textContent = AGY_CB_STYLE;
      if (typeof host.append === 'function') host.append(el); else host.appendChild?.(el);
      ownStyleEl = el;
    } catch { ownStyleEl = null; }
  }
  function isDarkTheme() {
    try { return Boolean(doc?.documentElement?.classList?.contains?.('dark')); } catch { return false; }
  }
  function prefersReducedMotion() {
    try {
      const media = env.matchMedia || (typeof globalThis !== 'undefined' ? globalThis.matchMedia : null);
      return typeof media === 'function' ? Boolean(media('(prefers-reduced-motion: reduce)')?.matches) : false;
    } catch { return false; }
  }
  function setMark(el, on) {
    if (!markAttr || !el) return;
    try {
      if (on) el.setAttribute?.(markAttr, 'true');
      else el.removeAttribute?.(markAttr);
    } catch {}
  }
  function mountFallback(item) {
    setMark(item.card, false);
    if (!useFallback || item.fallback || !doc || typeof doc.createElement !== 'function') return;
    try {
      const el = doc.createElement('span');
      el.className = 'agy-composer-beam-fallback';
      el.setAttribute?.('aria-hidden', 'true');
      el.setAttribute?.('data-agy-cb-style', item.style);
      el.setAttribute?.('data-agy-cb-palette', item.palette);
      if (typeof item.card.append === 'function') item.card.append(el); else item.card.appendChild?.(el);
      item.fallback = el;
    } catch { item.fallback = null; }
  }
  function teardownItem(item) {
    setMark(item.card, false);
    if (item.onLost && item.canvas) item.canvas.removeEventListener?.('webglcontextlost', item.onLost, false);
    if (item.glState) {
      try { item.glState.gl.deleteBuffer(item.glState.buf); item.glState.gl.deleteProgram(item.glState.prog); } catch {}
      item.glState = null;
    }
    item.ctx2d = null;
    try { item.sleighEl?.remove?.(); } catch {}
    try { item.canvas?.remove?.(); } catch {}
    try { item.fallback?.remove?.(); } catch {}
    item.sleighEl = null;
    item.canvas = null;
    item.fallback = null;
  }
  function fallbackItem(item) {
    if (item.onLost && item.canvas) item.canvas.removeEventListener?.('webglcontextlost', item.onLost, false);
    if (item.glState) {
      try { item.glState.gl.deleteBuffer(item.glState.buf); item.glState.gl.deleteProgram(item.glState.prog); } catch {}
      item.glState = null;
    }
    item.ctx2d = null;
    try { item.canvas?.remove?.(); } catch {}
    item.canvas = null;
    mountFallback(item);
  }
  function syncItemSleigh(item) {
    const want = !markAttr && item.style === 'sleigh';
    if (!want) {
      try { item.sleighEl?.remove?.(); } catch {}
      item.sleighEl = null;
      return;
    }
    if (!item.sleighEl || item.sleighEl.isConnected === false) {
      try { item.sleighEl?.remove?.(); } catch {}
      item.sleighEl = createSleighTrackEl(doc, { preview: true, palette: item.palette });
      if (item.sleighEl) {
        if (typeof item.card.append === 'function') item.card.append(item.sleighEl); else item.card.appendChild?.(item.sleighEl);
      }
    }
    if (item.sleighEl) {
      try {
        if (item.sleighEl.getAttribute?.('data-agy-cb-palette') !== item.palette) item.sleighEl.setAttribute?.('data-agy-cb-palette', item.palette);
      } catch {}
    }
  }
  function mountItem(el, styleName, paletteName) {
    const style = resolveStyle(styleName);
    const pal = resolvePalette(paletteName || palette);
    const item = { card: el, style, mode: CB_STYLE_MODES[style], palette: pal, canvas: null, ctx2d: null, glState: null, fallback: null, sleighEl: null, onLost: null };
    const canvas = doc.createElement('canvas');
    canvas.className = 'agy-composer-beam agy-composer-beam-preview';
    canvas.setAttribute?.('aria-hidden', 'true');
    canvas.style.cssText = `position:absolute;left:-${PAD}px;top:-${PAD}px;width:calc(100% + ${PAD * 2}px);height:calc(100% + ${PAD * 2}px);pointer-events:none;z-index:3;background:transparent`;
    if (typeof el.append === 'function') el.append(canvas); else el.appendChild?.(canvas);
    item.canvas = canvas;
    syncItemSleigh(item);

    // 优先使用 2D Canvas + 共享单离屏 WebGL Context（零上限）；无 2D 上下文时退回直连 WebGL（兼容单测 mock）。
    const ctx2d = canvas.getContext?.('2d');
    if (ctx2d && typeof ctx2d.drawImage === 'function') {
      if (!sharedChecked) {
        sharedChecked = true;
        sharedGl = acquireSharedGl(doc);
      }
      if (sharedGl?.state) {
        item.ctx2d = ctx2d;
        setMark(el, true);
        return item;
      }
    }
    item.glState = initBeamGlProgram(canvas);
    if (!item.glState) {
      fallbackItem(item);
    } else {
      item.onLost = event => { event?.preventDefault?.(); fallbackItem(item); };
      canvas.addEventListener?.('webglcontextlost', item.onLost, false);
      setMark(el, true);
    }
    return item;
  }
  function renderToGl(state, targetCanvas, pxW, pxH, w, h, r, dpr, dark, item) {
    const { gl } = state;
    if (gl.isContextLost?.()) return false;
    if (targetCanvas.width !== pxW || targetCanvas.height !== pxH) {
      targetCanvas.width = pxW; targetCanvas.height = pxH; gl.viewport(0, 0, pxW, pxH);
    }
    const u = state.loc;
    gl.useProgram(state.prog);
    gl.uniform2f(u.res, pxW, pxH);
    gl.uniform2f(u.size, w, h);
    gl.uniform1f(u.dpr, dpr);
    gl.uniform1f(u.pad, PAD);
    gl.uniform1f(u.radius, Math.max(4, Math.min(r, w / 2, h / 2)));
    gl.uniform1f(u.time, simTime);
    gl.uniform1f(u.intensity, 1);
    gl.uniform1f(u.fade, 1);
    gl.uniform1f(u.dark, dark);
    gl.uniform1i(u.mode, item.mode);
    gl.uniform4fv(u.colors, CB_PALETTES[item.palette]);
    gl.uniform1i(u.count, 3);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    return true;
  }
  function drawAll() {
    if (disposed) return;
    const dpr = Math.min(2, Math.max(1, globalThis.devicePixelRatio || 1));
    const dark = isDarkTheme() ? 1 : 0;
    for (const item of items.values()) {
      if (item.fallback) {
        try {
          if (item.fallback.getAttribute?.('data-agy-cb-palette') !== item.palette) item.fallback.setAttribute?.('data-agy-cb-palette', item.palette);
          if (item.fallback.getAttribute?.('data-agy-cb-style') !== item.style) item.fallback.setAttribute?.('data-agy-cb-style', item.style);
        } catch {}
        continue;
      }
      if (!item.canvas) continue;
      if (item.canvas.isConnected === false) continue;
      let rect = null;
      try { rect = item.card.getBoundingClientRect?.(); } catch {}
      const w = rect?.width || item.card.clientWidth || item.card.offsetWidth || 0;
      const h = rect?.height || item.card.clientHeight || item.card.offsetHeight || 0;
      if (w < 20 || h < 20) continue;
      let r = h <= 44 ? 8 : 12;
      try {
        const raw = getStyle?.(item.card)?.borderTopLeftRadius || getStyle?.(item.card)?.borderRadius || '';
        const parsed = parseFloat(raw);
        if (Number.isFinite(parsed)) r = parsed;
      } catch {}
      const pxW = Math.max(1, Math.round((w + PAD * 2) * dpr)), pxH = Math.max(1, Math.round((h + PAD * 2) * dpr));
      try {
        if (item.ctx2d && sharedGl?.state && sharedGl.canvas) {
          if (!renderToGl(sharedGl.state, sharedGl.canvas, pxW, pxH, w, h, r, dpr, dark, item)) {
            fallbackItem(item);
            continue;
          }
          if (item.canvas.width !== pxW || item.canvas.height !== pxH) {
            item.canvas.width = pxW; item.canvas.height = pxH;
          }
          item.ctx2d.clearRect(0, 0, pxW, pxH);
          item.ctx2d.drawImage(sharedGl.canvas, 0, 0, pxW, pxH, 0, 0, pxW, pxH);
        } else if (item.glState) {
          if (!renderToGl(item.glState, item.canvas, pxW, pxH, w, h, r, dpr, dark, item)) fallbackItem(item);
        }
      } catch { fallbackItem(item); }
    }
  }
  function stopRaf() {
    if (raf && typeof cafOf === 'function') cafOf(raf);
    raf = 0;
    lastTs = 0;
  }
  function isPaused() {
    if (paused) return true;
    try { return Boolean(doc?.hidden); } catch { return false; }
  }
  function hasActiveItems() {
    for (const item of items.values()) {
      if ((item.ctx2d && sharedGl?.state) || item.glState) return true;
    }
    return false;
  }
  function frame(ts) {
    raf = 0;
    if (disposed || isPaused() || !hasActiveItems()) return;
    const dt = lastTs ? Math.min(0.1, Math.max(0, (ts - lastTs) / 1000)) : 0.016;
    lastTs = ts;
    simTime = (simTime + dt) % 3600;
    drawAll();
    if (!disposed && !isPaused() && hasActiveItems()) raf = rafOf(frame);
  }
  function ensureRaf() {
    if (disposed || raf || isPaused() || !hasActiveItems()) return;
    if (prefersReducedMotion() || typeof rafOf !== 'function') { drawAll(); return; }
    lastTs = 0;
    raf = rafOf(frame);
  }
  function setItems(entries) {
    if (disposed || !doc || typeof doc.createElement !== 'function') return;
    const nextList = Array.isArray(entries) ? entries.filter(e => e?.el) : [];
    const nextSet = new Set(nextList.map(e => e.el));
    for (const [el, item] of [...items]) {
      if (!nextSet.has(el) || item.canvas?.isConnected === false) {
        teardownItem(item);
        items.delete(el);
      }
    }
    for (const entry of nextList) {
      const style = resolveStyle(entry.style);
      const pal = resolvePalette(entry.palette || palette);
      const existing = items.get(entry.el);
      if (existing) {
        existing.style = style;
        existing.mode = CB_STYLE_MODES[style];
        existing.palette = pal;
        syncItemSleigh(existing);
      } else {
        items.set(entry.el, mountItem(entry.el, style, pal));
      }
    }
    if (!hasActiveItems()) stopRaf();
    else ensureRaf();
  }
  function onVisibility() { paused = Boolean(doc?.hidden); if (paused) stopRaf(); else ensureRaf(); }
  function onBlur() { paused = true; stopRaf(); }
  function onFocus() { paused = false; ensureRaf(); }
  function bindEvents() {
    if (bound) return;
    bound = true;
    doc?.addEventListener?.('visibilitychange', onVisibility);
    win?.addEventListener?.('blur', onBlur);
    win?.addEventListener?.('focus', onFocus);
  }
  function unbindEvents() {
    if (!bound) return;
    bound = false;
    doc?.removeEventListener?.('visibilitychange', onVisibility);
    win?.removeEventListener?.('blur', onBlur);
    win?.removeEventListener?.('focus', onFocus);
  }

  ensurePreviewStyle();
  bindEvents();
  if (Array.isArray(env.cards) && env.cards.length) setItems(env.cards);

  return {
    setItems,
    setPalette(next) {
      palette = resolvePalette(next);
      for (const item of items.values()) {
        item.palette = palette;
        syncItemSleigh(item);
      }
      drawAll();
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      stopRaf();
      unbindEvents();
      for (const item of items.values()) teardownItem(item);
      items.clear();
      if (sharedGl) { releaseSharedGl(sharedGl); sharedGl = null; }
      try { ownStyleEl?.remove?.(); } catch {}
      ownStyleEl = null;
    }
  };
}
