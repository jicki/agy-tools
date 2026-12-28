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
@keyframes agy-cb-cat-patrol{
  0%,10%{transform:translate3d(8cqi,0,0)}
  21%,34%{transform:translate3d(48cqi,0,0)}
  48%{transform:translate3d(calc(100cqi - 64px),0,0)}
  51%,60%{transform:translate3d(calc(100cqi - 58px),0,0)}
  75%,84%{transform:translate3d(28cqi,0,0)}
  94%,100%{transform:translate3d(8cqi,0,0)}
}
@keyframes agy-cb-cat-patrol-mini{
  0%,14%{transform:translate3d(6cqi,0,0)}
  42%,58%{transform:translate3d(calc(100cqi - 36px),0,0)}
  86%,100%{transform:translate3d(6cqi,0,0)}
}
@keyframes agy-cb-cat-flip{
  0%{transform:scaleX(1)}
  51%{transform:scaleX(-1)}
  95%{transform:scaleX(1)}
}
@keyframes agy-cb-cat-flip-mini{
  0%{transform:scaleX(1)}
  42%{transform:scaleX(-1)}
  86%{transform:scaleX(1)}
}
@keyframes agy-cb-cat-walk-vis{
  0%{opacity:0}
  10%{opacity:1}
  21%{opacity:0}
  34%{opacity:1}
  51%{opacity:0}
  60%{opacity:1}
  75%{opacity:0}
  84%{opacity:1}
  95%{opacity:0}
}
@keyframes agy-cb-cat-sit-vis{
  0%{opacity:1}
  10%{opacity:0}
  21%{opacity:1}
  34%{opacity:0}
  51%{opacity:1}
  60%{opacity:0}
  75%{opacity:1}
  84%{opacity:0}
  95%{opacity:1}
}
@keyframes agy-cb-cat-walk-vis-mini{
  0%{opacity:0}
  14%{opacity:1}
  42%{opacity:0}
  58%{opacity:1}
  86%{opacity:0}
}
@keyframes agy-cb-cat-sit-vis-mini{
  0%{opacity:1}
  14%{opacity:0}
  42%{opacity:1}
  58%{opacity:0}
  86%{opacity:1}
}
@keyframes agy-cb-cat-swat{
  0%,2%,5.8%,7%,10.2%,24%,28%,31%,34.2%,57%,60.2%,77%,81%,81.8%,85%,100%{transform:translate3d(0,0,0) rotate(0deg)}
  3.2%{transform:translate3d(2.2px,-3.6px,0) rotate(-78deg)}
  4.1%{transform:translate3d(4.4px,.2px,0) rotate(-22deg)}
  8%{transform:translate3d(3px,-5px,0) rotate(-96deg)}
  9%{transform:translate3d(5.2px,.2px,0) rotate(-18deg)}
  25%{transform:translate3d(2.2px,-3.6px,0) rotate(-78deg)}
  26%{transform:translate3d(4.6px,.2px,0) rotate(-22deg)}
  32%{transform:translate3d(3px,-5px,0) rotate(-96deg)}
  33%{transform:translate3d(5.2px,.2px,0) rotate(-18deg)}
  58%{transform:translate3d(3px,-5px,0) rotate(-96deg)}
  59%{transform:translate3d(5.2px,.2px,0) rotate(-18deg)}
  78%{transform:translate3d(2.2px,-3.6px,0) rotate(-78deg)}
  79%{transform:translate3d(4.6px,.2px,0) rotate(-22deg)}
  82.6%{transform:translate3d(2.8px,-4.4px,0) rotate(-88deg)}
  83.5%{transform:translate3d(5px,.2px,0) rotate(-20deg)}
}
@keyframes agy-cb-cat-swat-mini{
  0%,7%,13%,51%,57%,100%{transform:translate3d(0,0,0) rotate(0deg)}
  8.8%{transform:translate3d(2.8px,-4.6px,0) rotate(-92deg)}
  10.2%{transform:translate3d(5px,.2px,0) rotate(-18deg)}
  52.8%{transform:translate3d(2.8px,-4.6px,0) rotate(-92deg)}
  54.2%{transform:translate3d(5px,.2px,0) rotate(-18deg)}
}
@keyframes agy-cb-cat-step-a{
  0%,100%{transform:rotate(-20deg)}
  50%{transform:rotate(22deg)}
}
@keyframes agy-cb-cat-step-b{
  0%,100%{transform:rotate(22deg)}
  50%{transform:rotate(-20deg)}
}
@keyframes agy-cb-cat-bob{
  0%,100%{transform:translateY(0)}
  50%{transform:translateY(-1.2px)}
}
@keyframes agy-cb-cat-tail{
  0%,100%{transform:rotate(-10deg)}
  50%{transform:rotate(12deg)}
}
@keyframes agy-cb-cat-sit-tail{
  0%,100%{transform:rotate(-14deg)}
  50%{transform:rotate(15deg)}
}
@keyframes agy-cb-cat-head{
  0%,35%,100%{transform:rotate(0deg)}
  52%{transform:rotate(6deg)}
  74%{transform:rotate(-5deg)}
}
@keyframes agy-cb-cat-blink{
  0%,90%,100%{transform:scaleY(1)}
  95%{transform:scaleY(.1)}
}
@keyframes agy-cb-cat-dot{
  0%,4%{transform:translate3d(calc(8cqi + 42px),0,0)}
  5.3%{transform:translate3d(calc(8cqi + 48px),-1.8px,0)}
  6.8%,8.9%{transform:translate3d(calc(8cqi + 43px),0,0)}
  13%{transform:translate3d(calc(32cqi + 22px),-2.6px,0)}
  17%{transform:translate3d(calc(45cqi + 36px),0,0)}
  20.5%,25.9%{transform:translate3d(calc(48cqi + 42px),0,0)}
  27.5%{transform:translate3d(calc(48cqi + 49px),-2px,0)}
  29.5%,32.9%{transform:translate3d(calc(48cqi + 44px),0,0)}
  38%{transform:translate3d(calc(78cqi - 10px),-2.2px,0)}
  44%{transform:translate3d(calc(100cqi - 22px),0,0)}
  47%{transform:translate3d(calc(100cqi - 48px),-1.5px,0)}
  50%,58.9%{transform:translate3d(calc(100cqi - 58px),0,0)}
  64%{transform:translate3d(calc(60cqi - 18px),-2.6px,0)}
  70%{transform:translate3d(calc(34cqi - 4px),0,0)}
  74%,78.9%{transform:translate3d(28cqi,0,0)}
  80.5%{transform:translate3d(calc(28cqi - 7px),-2px,0)}
  82%,83.4%{transform:translate3d(calc(28cqi - 2px),0,0)}
  87.5%{transform:translate3d(calc(16cqi + 22px),-1.6px,0)}
  92%,100%{transform:translate3d(calc(8cqi + 42px),0,0)}
}
@keyframes agy-cb-cat-dot-mini{
  0%,10%{transform:translate3d(calc(6cqi + 23px),0,0)}
  20%{transform:translate3d(calc(62cqi + 2px),-2px,0)}
  28%{transform:translate3d(calc(100cqi - 15px),0,0)}
  36%,54%{transform:translate3d(calc(100cqi - 36px),0,0)}
  66%{transform:translate3d(calc(44cqi + 10px),-2px,0)}
  78%,100%{transform:translate3d(calc(6cqi + 23px),0,0)}
}
@keyframes agy-cb-cat-yarn-spin{
  0%,4%{transform:rotate(0deg)}
  5.3%{transform:rotate(38deg)}
  6.8%,8.9%{transform:rotate(20deg)}
  13%{transform:rotate(360deg)}
  17%{transform:rotate(580deg)}
  20.5%,25.9%{transform:rotate(640deg)}
  27.5%{transform:rotate(685deg)}
  29.5%,32.9%{transform:rotate(670deg)}
  38%{transform:rotate(1020deg)}
  44%{transform:rotate(1260deg)}
  47%{transform:rotate(1170deg)}
  50%,58.9%{transform:rotate(1130deg)}
  64%{transform:rotate(720deg)}
  70%{transform:rotate(400deg)}
  74%,78.9%{transform:rotate(320deg)}
  80.5%{transform:rotate(275deg)}
  82%,83.4%{transform:rotate(290deg)}
  87.5%{transform:rotate(120deg)}
  92%,100%{transform:rotate(0deg)}
}
@keyframes agy-cb-cat-yarn-spin-mini{
  0%,10%{transform:rotate(0deg)}
  20%{transform:rotate(280deg)}
  28%{transform:rotate(420deg)}
  36%,54%{transform:rotate(340deg)}
  66%{transform:rotate(140deg)}
  78%,100%{transform:rotate(0deg)}
}
@keyframes agy-cb-cat-yarn-tail{
  0%,4%,6.8%,8.9%,20.5%,25.9%,29.5%,32.9%,50%,58.9%,74%,78.9%,82%,83.4%,92%,100%{transform:rotate(0deg)}
  5.3%,27.5%{transform:rotate(-14deg)}
  12%,37%{transform:rotate(-22deg)}
  17%,43%{transform:rotate(-10deg)}
  47%,64%,87.5%{transform:rotate(16deg)}
  70%,80.5%{transform:rotate(10deg)}
}
@keyframes agy-cb-cat-yarn-tail-mini{
  0%,10%,36%,54%,78%,100%{transform:rotate(0deg)}
  20%{transform:rotate(-20deg)}
  32%,66%{transform:rotate(16deg)}
}
@keyframes agy-cb-ff-path-1{
  0%,100%{transform:translate3d(11cqi,-18px,0)}
  24%{transform:translate3d(30cqi,-27px,0)}
  44%{transform:translate3d(42cqi,-2px,0)}
  60%{transform:translate3d(42cqi,-2px,0)}
  80%{transform:translate3d(24cqi,-23px,0)}
}
@keyframes agy-cb-ff-path-2{
  0%,100%{transform:translate3d(78cqi,-24px,0)}
  26%{transform:translate3d(60cqi,-10px,0)}
  42%{transform:translate3d(54cqi,-2px,0)}
  58%{transform:translate3d(54cqi,-2px,0)}
  78%{transform:translate3d(69cqi,-28px,0)}
}
@keyframes agy-cb-ff-path-3{
  0%,100%{transform:translate3d(46cqi,-26px,0)}
  30%{transform:translate3d(64cqi,-17px,0)}
  56%{transform:translate3d(34cqi,-13px,0)}
  78%{transform:translate3d(26cqi,-2px,0)}
  88%{transform:translate3d(26cqi,-2px,0)}
}
@keyframes agy-cb-ff-path-4{
  0%,100%{transform:translate3d(86cqi,-3px,0)}
  18%{transform:translate3d(86cqi,-3px,0)}
  48%{transform:translate3d(75cqi,-22px,0)}
  76%{transform:translate3d(89cqi,-18px,0)}
}
@keyframes agy-cb-ff-path-5{
  0%,100%{transform:translate3d(20cqi,-22px,0)}
  35%{transform:translate3d(8cqi,-11px,0)}
  62%{transform:translate3d(16cqi,-3px,0)}
  74%{transform:translate3d(16cqi,-3px,0)}
}
@keyframes agy-cb-ff-path-m1{
  0%,100%{transform:translate3d(12cqi,-9px,0)}
  35%{transform:translate3d(40cqi,-13px,0)}
  58%{transform:translate3d(44cqi,-2px,0)}
  74%{transform:translate3d(44cqi,-2px,0)}
}
@keyframes agy-cb-ff-path-m2{
  0%,100%{transform:translate3d(74cqi,-11px,0)}
  38%{transform:translate3d(56cqi,-2px,0)}
  56%{transform:translate3d(56cqi,-2px,0)}
  80%{transform:translate3d(80cqi,-12px,0)}
}
@keyframes agy-cb-ff-path-m3{
  0%,100%{transform:translate3d(36cqi,-12px,0)}
  50%{transform:translate3d(64cqi,-7px,0)}
}
@keyframes agy-cb-ff-glow{
  0%,100%{opacity:.54;transform:scale(.88)}
  50%{opacity:1;transform:scale(1.14)}
}
@keyframes agy-cb-ff-wing-l{
  0%,100%{transform:rotate(-16deg)}
  50%{transform:rotate(24deg)}
}
@keyframes agy-cb-ff-wing-r{
  0%,100%{transform:rotate(16deg)}
  50%{transform:rotate(-24deg)}
}
@media (prefers-reduced-motion: reduce){
  .agy-composer-beam-fallback{animation:none;opacity:.55}
  .agy-cb-sleigh-mover,.agy-cb-sleigh-craft,.agy-cb-sleigh-reins,.agy-cb-deer-lead,.agy-cb-deer-rear,.agy-cb-leg-f,.agy-cb-leg-b,.agy-cb-sleigh-nose,.agy-cb-sleigh-spark,.agy-cb-cat-mover,.agy-cb-cat-flip,.agy-cb-cat-walk,.agy-cb-cat-sit,.agy-cb-cat-paw-a,.agy-cb-cat-paw-b,.agy-cb-cat-swat,.agy-cb-cat-tail,.agy-cb-cat-sit-tail,.agy-cb-cat-head,.agy-cb-cat-eye,.agy-cb-cat-dot,.agy-cb-cat-yarn-spin,.agy-cb-cat-yarn-tail,.agy-cb-ff,.agy-cb-ff-body,.agy-cb-ff-wing-l,.agy-cb-ff-wing-r{animation:none!important}
  .agy-cb-sleigh-mover,.agy-cb-cat-mover{left:50%!important;transform:translate3d(-50%,0,0)!important;opacity:1!important}
  .agy-cb-cat-walk{opacity:0!important}
  .agy-cb-cat-sit{opacity:1!important}
  .agy-cb-cat-dot{display:none!important}
}
.agy-composer-beam-fallback[data-agy-cb-palette="aurora"],.agy-cb-sleigh-track[data-agy-cb-palette="aurora"],.agy-cb-cat-track[data-agy-cb-palette="aurora"],.agy-cb-firefly-track[data-agy-cb-palette="aurora"]{--agy-cb-c1:#22D3EE;--agy-cb-c2:#A78BFA;--agy-cb-c3:#F472B6}
.agy-composer-beam-fallback[data-agy-cb-palette="sunset"],.agy-cb-sleigh-track[data-agy-cb-palette="sunset"],.agy-cb-cat-track[data-agy-cb-palette="sunset"],.agy-cb-firefly-track[data-agy-cb-palette="sunset"]{--agy-cb-c1:#FF8A65;--agy-cb-c2:#FFB74D;--agy-cb-c3:#FFD54F}
.agy-composer-beam-fallback[data-agy-cb-palette="ocean"],.agy-cb-sleigh-track[data-agy-cb-palette="ocean"],.agy-cb-cat-track[data-agy-cb-palette="ocean"],.agy-cb-firefly-track[data-agy-cb-palette="ocean"]{--agy-cb-c1:#22D3EE;--agy-cb-c2:#3B82F6;--agy-cb-c3:#6366F1}
.agy-composer-beam-fallback[data-agy-cb-palette="sakura"],.agy-cb-sleigh-track[data-agy-cb-palette="sakura"],.agy-cb-cat-track[data-agy-cb-palette="sakura"],.agy-cb-firefly-track[data-agy-cb-palette="sakura"]{--agy-cb-c1:#F472B6;--agy-cb-c2:#E879F9;--agy-cb-c3:#C084FC}
.agy-composer-beam-fallback[data-agy-cb-palette="emerald"],.agy-cb-sleigh-track[data-agy-cb-palette="emerald"],.agy-cb-cat-track[data-agy-cb-palette="emerald"],.agy-cb-firefly-track[data-agy-cb-palette="emerald"]{--agy-cb-c1:#34D399;--agy-cb-c2:#10B981;--agy-cb-c3:#059669}
.agy-composer-beam-fallback[data-agy-cb-palette="crimson"],.agy-cb-sleigh-track[data-agy-cb-palette="crimson"],.agy-cb-cat-track[data-agy-cb-palette="crimson"],.agy-cb-firefly-track[data-agy-cb-palette="crimson"]{--agy-cb-c1:#DC2626;--agy-cb-c2:#F43F5E;--agy-cb-c3:#F59E0B}
.agy-composer-beam-fallback[data-agy-cb-style="prism"]{animation:agy-cb-pulse 2.6s ease-in-out infinite}
.agy-composer-beam-fallback[data-agy-cb-style="silk"]{padding:2px;animation:agy-cb-silk 3.4s ease-in-out infinite}
.agy-composer-beam-fallback[data-agy-cb-style="comet"]{background:conic-gradient(from 0deg,transparent 0 42%,var(--agy-cb-c3) 62%,var(--agy-cb-c2) 82%,var(--agy-cb-c1) 94%,#fff 98%,transparent 100%);animation:agy-cb-comet 1.9s ease-in-out infinite}
.agy-composer-beam-fallback[data-agy-cb-style="orbit"]{background:conic-gradient(from 0deg,transparent 0 14%,var(--agy-cb-c1) 26%,var(--agy-cb-c2) 40%,transparent 54%),conic-gradient(from 180deg,transparent 0 14%,var(--agy-cb-c3) 26%,var(--agy-cb-c2) 40%,transparent 54%)}
.agy-composer-beam-fallback[data-agy-cb-style="frost"]{background:repeating-conic-gradient(from 0deg,var(--agy-cb-c1) 0 8deg,color-mix(in srgb,var(--agy-cb-c2) 45%,#fff) 8deg 14deg,var(--agy-cb-c3) 14deg 22deg);animation:agy-cb-frost 2.8s ease-in-out infinite}
.agy-composer-beam-fallback[data-agy-cb-style="chrome"]{background:conic-gradient(from 30deg,#334155 0 18%,#94a3b8 32%,var(--agy-cb-c1) 46%,#f8fafc 54%,#475569 72%,var(--agy-cb-c2) 88%,#334155 100%);animation:agy-cb-chrome 3.0s ease-in-out infinite}
.agy-composer-beam-fallback[data-agy-cb-style="sleigh"]{padding:1.8px;background:conic-gradient(from 0deg,var(--agy-cb-c1) 0 28%,var(--agy-cb-c3) 48%,var(--agy-cb-c2) 72%,var(--agy-cb-c1) 100%);animation:agy-cb-sleigh-glow 2.4s ease-in-out infinite}
.agy-composer-beam-fallback[data-agy-cb-style="cat"]{padding:1.6px;background:conic-gradient(from 40deg,var(--agy-cb-c1) 0 32%,var(--agy-cb-c2) 64%,var(--agy-cb-c3) 86%,var(--agy-cb-c1) 100%);animation:agy-cb-pulse 2.6s ease-in-out infinite}
.agy-composer-beam-fallback[data-agy-cb-style="firefly"]{padding:1.6px;background:conic-gradient(from 120deg,var(--agy-cb-c3) 0 24%,var(--agy-cb-c1) 52%,var(--agy-cb-c2) 78%,var(--agy-cb-c3) 100%);animation:agy-cb-silk 3.6s ease-in-out infinite}
.agy-cb-sleigh-track{--agy-cb-c1:#DC2626;--agy-cb-c2:#F43F5E;--agy-cb-c3:#F59E0B;position:absolute;left:46px;right:14px;top:-34px;height:40px;pointer-events:none;overflow:hidden;z-index:5;container-type:inline-size;contain:layout style;opacity:0;transition:opacity 320ms ease;-webkit-mask-image:linear-gradient(90deg,transparent 0%,#000 8%,#000 92%,transparent 100%);mask-image:linear-gradient(90deg,transparent 0%,#000 8%,#000 92%,transparent 100%)}
.agy-cb-sleigh-track[data-holiday-snow="true"]{left:58px;right:16px;top:-41px;height:40px;z-index:5}
.agy-cb-sleigh-track[data-active="true"]{opacity:1;visibility:visible;transition:opacity 320ms ease,visibility 0s}
.agy-cb-sleigh-track[data-active="false"]{visibility:hidden;transition:opacity 320ms ease,visibility 0s linear 320ms}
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
.agy-cb-sleigh-track[data-preview="true"] .agy-cb-sleigh-mover{width:78px;height:19px;bottom:1px;animation:agy-cb-sleigh-ride-mini 5.4s linear infinite}
.agy-cb-cat-track{--agy-cb-c1:#4285F4;--agy-cb-c2:#9B72CB;--agy-cb-c3:#D96570;position:absolute;left:46px;right:14px;top:-38px;height:44px;pointer-events:none;overflow:visible;z-index:5;container-type:inline-size;contain:layout style;opacity:0;transition:opacity 320ms ease}
.agy-cb-cat-track[data-holiday-snow="true"]{left:58px;right:16px;top:-45px;height:44px;z-index:5}
.agy-cb-cat-track[data-active="true"]{opacity:1;visibility:visible;transition:opacity 320ms ease,visibility 0s}
.agy-cb-cat-track[data-active="false"]{visibility:hidden;transition:opacity 320ms ease,visibility 0s linear 320ms}
.agy-cb-cat-track[data-active="false"] .agy-cb-cat-mover,.agy-cb-cat-track[data-active="false"] .agy-cb-cat-flip,.agy-cb-cat-track[data-active="false"] .agy-cb-cat-walk,.agy-cb-cat-track[data-active="false"] .agy-cb-cat-sit,.agy-cb-cat-track[data-active="false"] .agy-cb-cat-paw-a,.agy-cb-cat-track[data-active="false"] .agy-cb-cat-paw-b,.agy-cb-cat-track[data-active="false"] .agy-cb-cat-swat,.agy-cb-cat-track[data-active="false"] .agy-cb-cat-tail,.agy-cb-cat-track[data-active="false"] .agy-cb-cat-sit-tail,.agy-cb-cat-track[data-active="false"] .agy-cb-cat-head,.agy-cb-cat-track[data-active="false"] .agy-cb-cat-eye,.agy-cb-cat-track[data-active="false"] .agy-cb-cat-dot,.agy-cb-cat-track[data-active="false"] .agy-cb-cat-yarn-spin,.agy-cb-cat-track[data-active="false"] .agy-cb-cat-yarn-tail{animation-play-state:paused}
.agy-cb-cat-mover{position:absolute;left:0;bottom:2px;width:62px;height:38px;animation:agy-cb-cat-patrol 18s linear infinite}
.agy-cb-cat-flip{width:100%;height:100%;display:block;transform-origin:50% 60%;animation:agy-cb-cat-flip 18s step-end infinite;filter:drop-shadow(0 1px 1.2px rgba(15,23,42,.26))}
.dark .agy-cb-cat-flip{filter:drop-shadow(0 0 1.5px rgba(203,213,225,.48)) drop-shadow(0 1px 1.5px rgba(0,0,0,.55))}
.agy-cb-cat-svg{width:100%;height:100%;display:block;overflow:visible;shape-rendering:geometricPrecision}
.agy-cb-cat-walk{animation:agy-cb-cat-walk-vis 18s step-end infinite,agy-cb-cat-bob .48s ease-in-out infinite}
.agy-cb-cat-sit{animation:agy-cb-cat-sit-vis 18s step-end infinite}
.agy-cb-cat-paw-a{transform-box:view-box;animation:agy-cb-cat-step-a .48s ease-in-out infinite}
.agy-cb-cat-paw-b{transform-box:view-box;animation:agy-cb-cat-step-b .48s ease-in-out infinite}
.agy-cb-cat-swat{transform-box:view-box;transform-origin:40.4px 30.2px;animation:agy-cb-cat-swat 18s linear infinite}
.agy-cb-cat-tail{transform-box:view-box;transform-origin:16px 24px;animation:agy-cb-cat-tail 1.2s ease-in-out infinite}
.agy-cb-cat-sit-tail{transform-box:view-box;transform-origin:22px 34px;animation:agy-cb-cat-sit-tail 1.6s ease-in-out infinite}
.agy-cb-cat-head{transform-box:view-box;transform-origin:38px 18px;animation:agy-cb-cat-head 3.2s ease-in-out infinite}
.agy-cb-cat-eye{transform-box:fill-box;transform-origin:center;animation:agy-cb-cat-blink 3.8s ease-in-out infinite}
.agy-cb-cat-dot{position:absolute;left:0;bottom:1px;width:21px;height:17px;filter:drop-shadow(0 1px 1.2px rgba(15,23,42,.26));animation:agy-cb-cat-dot 18s linear infinite}
.dark .agy-cb-cat-dot{filter:drop-shadow(0 0 1.5px rgba(203,213,225,.42)) drop-shadow(0 1px 1.5px rgba(0,0,0,.55))}
.agy-cb-cat-yarn-svg{width:100%;height:100%;display:block;overflow:visible;shape-rendering:geometricPrecision}
.agy-cb-cat-yarn-spin{transform-box:view-box;transform-origin:10px 10.5px;animation:agy-cb-cat-yarn-spin 18s linear infinite}
.agy-cb-cat-yarn-tail{transform-box:view-box;transform-origin:15.4px 15.6px;animation:agy-cb-cat-yarn-tail 18s linear infinite}
.agy-cb-cat-track[data-preview="true"]{left:8px;right:8px;top:-20px;height:24px;opacity:1}
.agy-cb-cat-track[data-preview="true"] .agy-cb-cat-mover{width:34px;height:21px;bottom:1px;animation:agy-cb-cat-patrol-mini 10s linear infinite}
.agy-cb-cat-track[data-preview="true"] .agy-cb-cat-flip{animation:agy-cb-cat-flip-mini 10s step-end infinite}
.agy-cb-cat-track[data-preview="true"] .agy-cb-cat-walk{animation:agy-cb-cat-walk-vis-mini 10s step-end infinite,agy-cb-cat-bob .46s ease-in-out infinite}
.agy-cb-cat-track[data-preview="true"] .agy-cb-cat-sit{animation:agy-cb-cat-sit-vis-mini 10s step-end infinite}
.agy-cb-cat-track[data-preview="true"] .agy-cb-cat-swat{animation:agy-cb-cat-swat-mini 10s linear infinite}
.agy-cb-cat-track[data-preview="true"] .agy-cb-cat-dot{width:13px;height:10.5px;bottom:.5px;animation:agy-cb-cat-dot-mini 10s linear infinite}
.agy-cb-cat-track[data-preview="true"] .agy-cb-cat-yarn-spin{animation:agy-cb-cat-yarn-spin-mini 10s linear infinite}
.agy-cb-cat-track[data-preview="true"] .agy-cb-cat-yarn-tail{animation:agy-cb-cat-yarn-tail-mini 10s linear infinite}
.agy-cb-firefly-track{--agy-cb-c1:#4285F4;--agy-cb-c2:#9B72CB;--agy-cb-c3:#D96570;position:absolute;left:44px;right:12px;top:-42px;height:48px;pointer-events:none;overflow:visible;z-index:5;container-type:inline-size;contain:layout style;opacity:0;transition:opacity 360ms ease}
.agy-cb-firefly-track[data-holiday-snow="true"]{left:56px;right:14px;top:-49px;height:48px;z-index:5}
.agy-cb-firefly-track[data-active="true"]{opacity:1;visibility:visible;transition:opacity 360ms ease,visibility 0s}
.agy-cb-firefly-track[data-active="false"]{visibility:hidden;transition:opacity 360ms ease,visibility 0s linear 360ms}
.agy-cb-firefly-track[data-active="false"] .agy-cb-ff,.agy-cb-firefly-track[data-active="false"] .agy-cb-ff-body,.agy-cb-firefly-track[data-active="false"] .agy-cb-ff-wing-l,.agy-cb-firefly-track[data-active="false"] .agy-cb-ff-wing-r{animation-play-state:paused}
.agy-cb-ff{--ff-core:var(--agy-cb-c1);--ff-glow:var(--agy-cb-c2);position:absolute;left:0;bottom:2px;width:24px;height:24px}
.agy-cb-ff-1{--ff-core:var(--agy-cb-c1);--ff-glow:var(--agy-cb-c2);animation:agy-cb-ff-path-1 11.3s ease-in-out infinite}
.agy-cb-ff-2{--ff-core:var(--agy-cb-c2);--ff-glow:var(--agy-cb-c3);animation:agy-cb-ff-path-2 13.7s ease-in-out -3.4s infinite}
.agy-cb-ff-3{--ff-core:var(--agy-cb-c3);--ff-glow:var(--agy-cb-c1);animation:agy-cb-ff-path-3 9.7s ease-in-out -1.8s infinite;width:21px;height:21px}
.agy-cb-ff-4{--ff-core:var(--agy-cb-c1);--ff-glow:var(--agy-cb-c3);animation:agy-cb-ff-path-4 8.3s ease-in-out -4.2s infinite;width:20px;height:20px}
.agy-cb-ff-5{--ff-core:var(--agy-cb-c2);--ff-glow:var(--agy-cb-c1);animation:agy-cb-ff-path-5 10.1s ease-in-out -5.5s infinite;width:19px;height:19px}
.agy-cb-ff-body{width:100%;height:100%;display:block;animation:agy-cb-ff-glow 2.6s ease-in-out infinite}
.agy-cb-ff-2 .agy-cb-ff-body{animation-duration:3.2s;animation-delay:-1.1s}
.agy-cb-ff-3 .agy-cb-ff-body{animation-duration:2.3s;animation-delay:-.7s}
.agy-cb-ff-4 .agy-cb-ff-body{animation-duration:3.5s;animation-delay:-1.9s}
.agy-cb-ff-5 .agy-cb-ff-body{animation-duration:2.9s;animation-delay:-.4s}
.agy-cb-ff-svg{width:100%;height:100%;display:block;overflow:visible;shape-rendering:geometricPrecision}
.agy-cb-ff-wing-l{transform-box:view-box;transform-origin:13px 12px;animation:agy-cb-ff-wing-l .24s ease-in-out infinite}
.agy-cb-ff-wing-r{transform-box:view-box;transform-origin:15px 12px;animation:agy-cb-ff-wing-r .24s ease-in-out infinite}
.agy-cb-firefly-track[data-preview="true"]{left:4px;right:4px;top:-18px;height:24px;opacity:1}
.agy-cb-firefly-track[data-preview="true"] .agy-cb-ff{width:15px;height:15px;bottom:1px}
.agy-cb-firefly-track[data-preview="true"] .agy-cb-ff-1{animation:agy-cb-ff-path-m1 6.4s ease-in-out infinite}
.agy-cb-firefly-track[data-preview="true"] .agy-cb-ff-2{animation:agy-cb-ff-path-m2 7.2s ease-in-out -2.2s infinite}
.agy-cb-firefly-track[data-preview="true"] .agy-cb-ff-3{animation:agy-cb-ff-path-m3 5.6s ease-in-out -1.1s infinite}
.agy-cb-firefly-track[data-preview="true"] .agy-cb-ff-4,.agy-cb-firefly-track[data-preview="true"] .agy-cb-ff-5{display:none}`;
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
const AGY_CB_CAT_SVG = `<svg class="agy-cb-cat-svg" viewBox="0 0 64 40" fill="none" aria-hidden="true">
  <defs>
    <linearGradient id="agyCatFur" x1="14" y1="8" x2="50" y2="36" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#475569"/>
      <stop offset="48%" stop-color="#273244"/>
      <stop offset="100%" stop-color="#172030"/>
    </linearGradient>
  </defs>
  <!-- 漫步姿态（走动时显示，四爪交替轻踏） -->
  <g class="agy-cb-cat-walk">
    <!-- 翘起的弧形长尾 -->
    <g class="agy-cb-cat-tail">
      <path d="M16 24.5 C9.5 23 7.2 16 10.6 11.4 C12.4 9 15.6 9.8 14.8 12.2" stroke="#1E293B" stroke-width="3.6" stroke-linecap="round"/>
      <path d="M16 24.5 C9.5 23 7.2 16 10.6 11.4 C12.4 9 15.6 9.8 14.8 12.2" stroke="#475569" stroke-width="1" stroke-linecap="round" opacity="0.6"/>
    </g>
    <!-- 远侧前后爪 -->
    <g class="agy-cb-cat-paw-b" style="transform-origin:20.5px 29px">
      <path d="M20.5 29 L19.4 36.2" stroke="#0F172A" stroke-width="3.2" stroke-linecap="round"/>
      <ellipse cx="19.6" cy="36.8" rx="2.1" ry="1.35" fill="#F8FAFC" stroke="#475569" stroke-width="0.6"/>
    </g>
    <g class="agy-cb-cat-paw-a" style="transform-origin:38.5px 29px">
      <path d="M38.5 29 L39.8 36.2" stroke="#0F172A" stroke-width="3.2" stroke-linecap="round"/>
      <ellipse cx="40.2" cy="36.8" rx="2.1" ry="1.35" fill="#F8FAFC" stroke="#475569" stroke-width="0.6"/>
    </g>
    <!-- 躯干 + 白色胸毛 -->
    <path d="M15.5 25.5 C16.4 20.6 22.6 19.2 31.2 19.8 C36.8 20.2 41.4 21.8 42.6 25.4 C43.4 28.4 40.4 30.8 35.4 31.1 L22.2 31.1 C17.6 31.1 14.8 29 15.5 25.5 Z" fill="url(#agyCatFur)" stroke="#020617" stroke-width="1.05" stroke-linejoin="round"/>
    <path d="M36.2 24.6 C39.2 25.6 41.2 27.6 40.2 29.8 C38.2 30.6 35.6 30.2 34.4 28.6 Z" fill="#F8FAFC"/>
    <!-- 近侧前后爪 -->
    <g class="agy-cb-cat-paw-a" style="transform-origin:21.5px 29px">
      <path d="M21.5 29 L22.6 36.4" stroke="#1E293B" stroke-width="3.3" stroke-linecap="round"/>
      <ellipse cx="23" cy="37" rx="2.2" ry="1.4" fill="#FFFFFF" stroke="#475569" stroke-width="0.6"/>
    </g>
    <g class="agy-cb-cat-paw-b" style="transform-origin:37.5px 29px">
      <path d="M37.5 29 L36.6 36.4" stroke="#1E293B" stroke-width="3.3" stroke-linecap="round"/>
      <ellipse cx="37" cy="37" rx="2.2" ry="1.4" fill="#FFFFFF" stroke="#475569" stroke-width="0.6"/>
    </g>
    <!-- 项圈 + 金铃 -->
    <path d="M37.6 21.8 C40.4 23.2 43.2 23 45.2 21.6" stroke="var(--agy-cb-c1)" stroke-width="2.4" stroke-linecap="round"/>
    <circle cx="42.4" cy="24.1" r="1.75" fill="#FDE047" stroke="#B45309" stroke-width="0.65"/>
    <!-- 猫头 + 尖耳 + 琥珀大眼 + 粉鼻 -->
    <g>
      <path d="M38.8 14 L37.2 7.2 L43 11 Z" fill="#1E293B" stroke="#020617" stroke-width="0.95" stroke-linejoin="round"/>
      <path d="M39.2 12.8 L38.4 9.1 L41.5 11.2 Z" fill="#FDA4AF"/>
      <path d="M46.6 11 L51.4 7.4 L50.6 14.2 Z" fill="#1E293B" stroke="#020617" stroke-width="0.95" stroke-linejoin="round"/>
      <path d="M47.8 11.2 L50.2 9.2 L49.8 12.8 Z" fill="#FDA4AF"/>
      <ellipse cx="45" cy="16.5" rx="7.2" ry="6.2" fill="url(#agyCatFur)" stroke="#020617" stroke-width="1.05"/>
      <ellipse cx="46.4" cy="18.6" rx="4.2" ry="2.7" fill="#F8FAFC"/>
      <g class="agy-cb-cat-eye">
        <ellipse cx="43.8" cy="15.8" rx="1.45" ry="1.6" fill="#FBBF24"/>
        <ellipse cx="44" cy="15.8" rx="0.62" ry="1.2" fill="#0F172A"/>
        <circle cx="43.4" cy="15.1" r="0.45" fill="#FFFFFF"/>
        <ellipse cx="49.1" cy="15.8" rx="1.45" ry="1.6" fill="#FBBF24"/>
        <ellipse cx="49.3" cy="15.8" rx="0.62" ry="1.2" fill="#0F172A"/>
        <circle cx="48.7" cy="15.1" r="0.45" fill="#FFFFFF"/>
      </g>
      <path d="M46.2 17.6 L47.7 17.6 L47 18.6 Z" fill="#F472B6"/>
      <path d="M45.8 19.2 Q47 20.1 48.2 19.2" stroke="#475569" stroke-width="0.7" stroke-linecap="round"/>
      <path d="M51 17.8 L55.4 17.2 M51 19.1 L55.2 19.6 M42 18.4 L38.2 18.2" stroke="#94A3B8" stroke-width="0.65" stroke-linecap="round"/>
    </g>
  </g>
  <!-- 驻足蹲坐姿态（停下张望、摇尾巴、眨眼） -->
  <g class="agy-cb-cat-sit">
    <g class="agy-cb-cat-sit-tail">
      <path d="M22.5 34.4 C14.5 34.4 10.6 29 12.6 22.8 C13.8 19.4 17.2 19.6 16.6 22.4" stroke="#1E293B" stroke-width="3.6" stroke-linecap="round"/>
      <path d="M22.5 34.4 C14.5 34.4 10.6 29 12.6 22.8 C13.8 19.4 17.2 19.6 16.6 22.4" stroke="#475569" stroke-width="1" stroke-linecap="round" opacity="0.6"/>
    </g>
    <!-- 蹲坐圆润身躯 + 白胸毛 + 并拢小白爪 -->
    <path d="M22 36.2 C21.2 28.4 25.4 20.6 33.4 20.2 C39.8 19.9 43.4 25.2 43.2 35.6 C43.1 37 41.2 37.6 38.6 37.6 L25.4 37.6 C23.2 37.6 22.2 37.1 22 36.2 Z" fill="url(#agyCatFur)" stroke="#020617" stroke-width="1.05" stroke-linejoin="round"/>
    <path d="M32.4 23.4 C35.6 22.8 39.2 24.4 40 28.6 C40.5 31.6 39.2 35 36.4 35.8 C33.8 35.4 32 32.4 32.4 23.4 Z" fill="#F8FAFC"/>
    <ellipse cx="33.4" cy="36.9" rx="2.6" ry="1.5" fill="#FFFFFF" stroke="#475569" stroke-width="0.65"/>
    <g class="agy-cb-cat-swat">
      <path d="M40.4 30.2 L39.8 35.8" stroke="#020617" stroke-width="3.6" stroke-linecap="round"/>
      <path d="M40.4 30.2 L39.8 35.8" stroke="#1E293B" stroke-width="2.2" stroke-linecap="round"/>
      <ellipse cx="39.2" cy="36.9" rx="2.6" ry="1.5" fill="#FFFFFF" stroke="#475569" stroke-width="0.65"/>
    </g>
    <path d="M30.8 21.8 C34.4 23.4 38.8 23.4 41.4 21.6" stroke="var(--agy-cb-c1)" stroke-width="2.4" stroke-linecap="round"/>
    <circle cx="36.8" cy="24.2" r="1.8" fill="#FDE047" stroke="#B45309" stroke-width="0.65"/>
    <!-- 好奇歪头张望 -->
    <g class="agy-cb-cat-head">
      <path d="M30.4 12.6 L29.2 5.8 L35 9.8 Z" fill="#1E293B" stroke="#020617" stroke-width="0.95" stroke-linejoin="round"/>
      <path d="M31 11.4 L30.4 7.7 L33.4 9.8 Z" fill="#FDA4AF"/>
      <path d="M38.8 9.8 L43.8 5.8 L42.8 12.8 Z" fill="#1E293B" stroke="#020617" stroke-width="0.95" stroke-linejoin="round"/>
      <path d="M39.9 10 L42.4 7.8 L41.9 11.5 Z" fill="#FDA4AF"/>
      <ellipse cx="36.8" cy="15.2" rx="7.5" ry="6.4" fill="url(#agyCatFur)" stroke="#020617" stroke-width="1.05"/>
      <ellipse cx="37.6" cy="17.6" rx="4.4" ry="2.8" fill="#F8FAFC"/>
      <g class="agy-cb-cat-eye">
        <ellipse cx="34.6" cy="14.6" rx="1.5" ry="1.65" fill="#FBBF24"/>
        <ellipse cx="35" cy="14.7" rx="0.65" ry="1.2" fill="#0F172A"/>
        <circle cx="34.2" cy="13.9" r="0.48" fill="#FFFFFF"/>
        <ellipse cx="40.3" cy="14.6" rx="1.5" ry="1.65" fill="#FBBF24"/>
        <ellipse cx="40.7" cy="14.7" rx="0.65" ry="1.2" fill="#0F172A"/>
        <circle cx="39.9" cy="13.9" r="0.48" fill="#FFFFFF"/>
      </g>
      <path d="M36.9 16.5 L38.5 16.5 L37.7 17.5 Z" fill="#F472B6"/>
      <path d="M36.3 18.2 Q37.7 19.2 39.1 18.2" stroke="#475569" stroke-width="0.7" stroke-linecap="round"/>
      <path d="M42.6 16.6 L46.8 16 M42.6 18 L46.6 18.4 M32.2 16.8 L28 16.4 M32.2 18.1 L28.2 18.7" stroke="#94A3B8" stroke-width="0.65" stroke-linecap="round"/>
    </g>
  </g>
</svg>`;
const AGY_CB_YARN_SVG = `<svg class="agy-cb-cat-yarn-svg" viewBox="0 0 24 20" fill="none" aria-hidden="true">
  <defs>
    <radialGradient id="agyYarnBase" cx="7.4" cy="7.6" r="10.2" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#FFCA7A"/>
      <stop offset="46%" stop-color="#F97316"/>
      <stop offset="82%" stop-color="#D9520B"/>
      <stop offset="100%" stop-color="#A63806"/>
    </radialGradient>
    <clipPath id="agyYarnClip">
      <circle cx="10" cy="10.5" r="7.25"/>
    </clipPath>
  </defs>
  <!-- 贴地微摆的卷曲毛线尾 -->
  <g class="agy-cb-cat-yarn-tail">
    <path d="M15.4 15.6 C17.4 17.8 19.6 18.2 21.1 16.6 C21.9 15.7 22.8 15.6 23.3 16.3" stroke="#782605" stroke-width="2.1" stroke-linecap="round"/>
    <path d="M15.4 15.6 C17.4 17.8 19.6 18.2 21.1 16.6 C21.9 15.7 22.8 15.6 23.3 16.3" stroke="#F97316" stroke-width="1.15" stroke-linecap="round"/>
  </g>
  <!-- 随轨迹顺逆滚转的毛线球本体 -->
  <g class="agy-cb-cat-yarn-spin">
    <circle cx="10" cy="10.5" r="7.4" fill="url(#agyYarnBase)"/>
    <g clip-path="url(#agyYarnClip)">
      <!-- 第一组斜缠底束（左下至右上） -->
      <path d="M3.2 13.8 C6.8 11.4 12.2 8.2 16.4 5.2" stroke="#9A3408" stroke-width="1.05" stroke-linecap="round"/>
      <path d="M4.2 16.2 C8.4 13.8 13.4 10.6 17.5 7.4" stroke="#9A3408" stroke-width="1.05" stroke-linecap="round"/>
      <path d="M5.6 17.8 C9.8 15.8 14.4 13.0 18.0 10.4" stroke="#9A3408" stroke-width="0.95" stroke-linecap="round"/>
      <path d="M3.8 14.8 C7.5 12.3 12.6 9.2 16.8 6.2" stroke="#FFE4B5" stroke-width="0.72" stroke-linecap="round" opacity="0.72"/>
      <!-- 第二组交错中束（左上至右下，实色叠压形成立体编织层次） -->
      <path d="M2.4 7.6 C6.6 7.8 11.4 10.4 15.4 15.8" stroke="url(#agyYarnBase)" stroke-width="5.2" stroke-linecap="round"/>
      <path d="M2.8 5.2 C7.4 5.6 12.4 8.4 16.6 13.6" stroke="#9A3408" stroke-width="1.05" stroke-linecap="round"/>
      <path d="M2.2 7.8 C6.6 8.2 11.4 10.8 15.2 16.2" stroke="#9A3408" stroke-width="1.0" stroke-linecap="round"/>
      <path d="M2.6 10.4 C6.4 11.0 10.4 13.4 13.4 17.8" stroke="#9A3408" stroke-width="1.0" stroke-linecap="round"/>
      <path d="M3.2 6.5 C7.5 7.0 12.2 9.6 16.0 14.7" stroke="#FFE4B5" stroke-width="0.78" stroke-linecap="round" opacity="0.78"/>
      <path d="M2.6 9.1 C6.6 9.6 10.8 12.0 14.3 17.0" stroke="#FFE4B5" stroke-width="0.7" stroke-linecap="round" opacity="0.58"/>
      <!-- 第三组顶部弧束收口 -->
      <path d="M5.4 4.2 C9.0 3.4 13.4 4.4 16.8 7.6" stroke="url(#agyYarnBase)" stroke-width="3.6" stroke-linecap="round"/>
      <path d="M5.6 3.6 C9.4 2.8 13.6 3.8 17.0 6.6" stroke="#9A3408" stroke-width="0.95" stroke-linecap="round"/>
      <path d="M4.4 5.8 C8.6 4.8 13.0 5.8 16.6 8.8" stroke="#9A3408" stroke-width="1.0" stroke-linecap="round"/>
      <path d="M5.8 4.6 C9.2 3.8 13.2 4.8 16.5 7.6" stroke="#FFE4B5" stroke-width="0.78" stroke-linecap="round" opacity="0.84"/>
    </g>
    <circle cx="10" cy="10.5" r="7.4" stroke="#782605" stroke-width="1.1"/>
  </g>
</svg>`;
const AGY_CB_FIREFLY_SVG = `<svg class="agy-cb-ff-svg" viewBox="0 0 28 28" fill="none" aria-hidden="true">
  <defs>
    <radialGradient id="agyFfHalo" cx="14" cy="15.5" r="12" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="var(--ff-core)" stop-opacity="0.92"/>
      <stop offset="42%" stop-color="var(--ff-glow)" stop-opacity="0.54"/>
      <stop offset="76%" stop-color="var(--ff-core)" stop-opacity="0.18"/>
      <stop offset="100%" stop-color="var(--ff-core)" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <circle cx="14" cy="15.5" r="12" fill="url(#agyFfHalo)"/>
  <!-- 跟随配色的四角星芒 -->
  <path d="M14 4.8 L15 13.5 L23.6 15.5 L15 17.5 L14 26.2 L13 17.5 L4.4 15.5 L13 13.5 Z" fill="var(--ff-core)" opacity="0.8"/>
  <!-- 轻颤配色半透明小翅 -->
  <ellipse class="agy-cb-ff-wing-l" cx="10.2" cy="10.8" rx="4.3" ry="2" transform="rotate(-24 10.2 10.8)" fill="color-mix(in srgb,var(--ff-core) 30%,#ffffff)" fill-opacity="0.9" stroke="color-mix(in srgb,var(--ff-core) 72%,#0f172a)" stroke-width="0.72"/>
  <ellipse class="agy-cb-ff-wing-r" cx="17.8" cy="10.8" rx="4.3" ry="2" transform="rotate(24 17.8 10.8)" fill="color-mix(in srgb,var(--ff-core) 30%,#ffffff)" fill-opacity="0.9" stroke="color-mix(in srgb,var(--ff-core) 72%,#0f172a)" stroke-width="0.72"/>
  <!-- 精致深色萤身与高饱和配色尾灯 -->
  <ellipse cx="14" cy="12" rx="1.7" ry="2.15" fill="#1E293B" stroke="#020617" stroke-width="0.55"/>
  <circle cx="14" cy="16.4" r="3.25" fill="var(--ff-core)" stroke="color-mix(in srgb,var(--ff-core) 62%,#0f172a)" stroke-width="0.85"/>
  <circle cx="14" cy="16.1" r="1.4" fill="#FFFFFF" opacity="0.95"/>
</svg>`;
const CB_VERT = 'attribute vec2 a_pos;void main(){gl_Position=vec4(a_pos,0.0,1.0);}';
// 圆角盒 SDF / 周长参数化九态着色器：0 液态棱镜、1 丝绸极光、2 非对称彗星、3 交汇脉冲、4 冰晶霜纹、5 液态水银、6 圣诞雪橇、7 巡边小猫、8 星萤漫游。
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
if(u_fade<=0.001){discard;}
vec2 pos=vec2(gl_FragCoord.x,u_res.y-gl_FragCoord.y)/u_dpr;vec2 hs=u_size*0.5;float r=min(u_radius,min(hs.x,hs.y));
vec2 p=pos-(vec2(u_pad)+hs);float sd=sdRoundedBox(p,hs,r);
float maxIn=u_mode==4?30.0:(u_mode==5?52.0:(u_mode==2?64.0:(u_mode==8?68.0:((u_mode==1||u_mode==3)?90.0:78.0))));
if(sd>u_pad||-sd>maxIn){discard;}
float s=perimeterParam(p,hs,r);float inDist=max(0.0,-sd);float outDist=max(0.0,sd);
float phase=fract(u_time/2.8);float dark=u_dark;
vec2 ih=max(hs-r,vec2(0.0));vec2 ap=abs(p);
float cornerFactor=smoothstep(-6.0,2.0,min(ap.x-ih.x,ap.y-ih.y));
float compact=clamp(1.0-smoothstep(42.0,68.0,min(u_size.x,u_size.y)),0.0,1.0);
vec3 rgb=vec3(0.0);float alpha=0.0;
if(u_mode==0){
float outMask=1.0-smoothstep(0.0,mix(dark>0.5?8.0:4.6,dark>0.5?3.8:2.4,compact),outDist);
float coreLine=exp(-pow(abs(sd)/mix(dark>0.5?1.2:1.4,dark>0.5?0.95:1.08,compact),2.0));
float innerGlow=exp(-inDist/mix(dark>0.5?13.5:11.0,dark>0.5?6.2:5.2,compact))*outMask;
float outerGlow=exp(-outDist/mix(dark>0.5?4.5:2.5,dark>0.5?2.2:1.25,compact))*step(0.0,sd);
float wave1=1.12*exp(-pow(circDist(s,phase)/mix(0.19,0.16,compact),2.0));
float wave2=0.68*exp(-pow(circDist(s,phase+0.50)/mix(0.21,0.18,compact),2.0));
float energy=clamp(mix(0.32,0.22,compact)+wave1+wave2,0.0,1.42)*(1.0+0.36*cornerFactor*(0.35+0.65*wave1));
float dispS=0.055,dispD=mix(1.2,1.0,compact);
float lineR=exp(-pow(abs(sd-dispD)/mix(1.2,0.95,compact),2.0)),lineG=exp(-pow(abs(sd)/mix(1.15,0.92,compact),2.0)),lineB=exp(-pow(abs(sd+dispD)/mix(1.2,0.95,compact),2.0));
vec3 cR=samplePalette(s*1.5-phase*1.2+dispS),cG=samplePalette(s*1.5-phase*1.2),cB=samplePalette(s*1.5-phase*1.2-dispS);
vec3 dispersed=cR*lineR*0.74+cG*lineG*0.86+cB*lineB*0.74;
float caustic=cornerFactor*exp(-inDist/mix(14.5,8.5,compact))*outMask*(0.45+0.55*sin(s*PI*10.0-u_time*3.2));
float innerWeight=(dark>0.5?0.38:0.27)*mix(1.0,0.78,compact)*innerGlow*energy;
float edgeWeight=(0.92*coreLine+(dark>0.5?0.42:0.42)*outerGlow)*energy;
float specCore=pow(coreLine,1.8)*pow(clamp(wave1+0.4*wave2,0.0,1.0),1.4);
vec3 hiCol=dark>0.5?vec3(1.0):mix(cG,vec3(1.0),0.36);
rgb=cG*(0.45*edgeWeight+innerWeight)+dispersed*(0.8*energy)+mix(cR,hiCol,0.38)*caustic*(dark>0.5?0.55:0.40)+hiCol*specCore*(dark>0.5?0.68:0.52);
alpha=clamp(edgeWeight*0.92+innerWeight*0.88+caustic*0.46+specCore*0.45,0.0,1.0);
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
}}else if(u_mode==6){
float outMask=1.0-smoothstep(0.0,mix(dark>0.5?8.0:4.6,dark>0.5?3.8:2.4,compact),outDist);
float coreLine=exp(-pow(abs(sd)/mix(dark>0.5?1.2:1.4,dark>0.5?0.95:1.08,compact),2.0));
float innerGlow=exp(-inDist/mix(dark>0.5?13.5:11.0,dark>0.5?6.2:5.2,compact))*outMask;
float outerGlow=exp(-outDist/mix(dark>0.5?4.5:2.5,dark>0.5?2.2:1.25,compact))*step(0.0,sd);
float rideX=fract(u_time/9.4)*2.0-1.0;
float topEdge=smoothstep(-hs.y*0.1,-hs.y,p.y);
float topSweep=exp(-pow((p.x/max(hs.x,1.0)-rideX)/0.38,2.0))*topEdge;
float wave1=1.12*exp(-pow(circDist(s,phase)/mix(0.19,0.16,compact),2.0));
float wave2=0.68*exp(-pow(circDist(s,phase+0.50)/mix(0.21,0.18,compact),2.0));
float energy=clamp(mix(0.32,0.22,compact)+wave1+wave2+topSweep*0.28,0.0,1.44)*(1.0+0.36*cornerFactor*(0.35+0.65*wave1));
float dispS=0.055,dispD=mix(1.2,1.0,compact);
float lineR=exp(-pow(abs(sd-dispD)/mix(1.2,0.95,compact),2.0)),lineG=exp(-pow(abs(sd)/mix(1.15,0.92,compact),2.0)),lineB=exp(-pow(abs(sd+dispD)/mix(1.2,0.95,compact),2.0));
vec3 cR=samplePalette(s*1.5-phase*1.2+dispS),cG=samplePalette(s*1.5-phase*1.2),cB=samplePalette(s*1.5-phase*1.2-dispS);
vec3 dispersed=cR*lineR*0.74+cG*lineG*0.86+cB*lineB*0.74;
float caustic=cornerFactor*exp(-inDist/mix(14.5,8.5,compact))*outMask*(0.45+0.55*sin(s*PI*10.0-u_time*3.2));
float innerWeight=(dark>0.5?0.38:0.27)*mix(1.0,0.78,compact)*innerGlow*energy;
float edgeWeight=(0.92*coreLine+(dark>0.5?0.42:0.42)*outerGlow)*energy;
float specCore=pow(coreLine,1.8)*pow(clamp(wave1+0.4*wave2+0.3*topSweep,0.0,1.0),1.4);
vec3 hiCol=dark>0.5?vec3(1.0):mix(cG,vec3(1.0),0.36);
rgb=cG*(0.45*edgeWeight+innerWeight)+dispersed*(0.8*energy)+mix(cR,hiCol,0.38)*caustic*(dark>0.5?0.55:0.40)+hiCol*specCore*(dark>0.5?0.68:0.52);
alpha=clamp(edgeWeight*0.92+innerWeight*0.88+caustic*0.46+specCore*0.45,0.0,1.0);
rgb/=max(alpha,0.001);
}else if(u_mode==7){
float outMask=1.0-smoothstep(0.0,mix(dark>0.5?8.0:4.6,dark>0.5?3.8:2.4,compact),outDist);
float coreLine=exp(-pow(abs(sd)/mix(dark>0.5?1.2:1.4,dark>0.5?0.95:1.08,compact),2.0));
float innerGlow=exp(-inDist/mix(dark>0.5?13.5:11.0,dark>0.5?6.2:5.2,compact))*outMask;
float outerGlow=exp(-outDist/mix(dark>0.5?4.5:2.5,dark>0.5?2.2:1.25,compact))*step(0.0,sd);
float swayPhase=0.5+0.38*sin(u_time*0.78);
float wave1=1.12*exp(-pow(circDist(s,swayPhase)/mix(0.19,0.16,compact),2.0));
float wave2=0.68*exp(-pow(circDist(s,swayPhase+0.50)/mix(0.21,0.18,compact),2.0));
float energy=clamp(mix(0.32,0.22,compact)+wave1+wave2,0.0,1.42)*(1.0+0.36*cornerFactor*(0.35+0.65*wave1));
float dispS=0.055,dispD=mix(1.2,1.0,compact);
float lineR=exp(-pow(abs(sd-dispD)/mix(1.2,0.95,compact),2.0)),lineG=exp(-pow(abs(sd)/mix(1.15,0.92,compact),2.0)),lineB=exp(-pow(abs(sd+dispD)/mix(1.2,0.95,compact),2.0));
vec3 cR=samplePalette(s*1.5-swayPhase*1.2+dispS),cG=samplePalette(s*1.5-swayPhase*1.2),cB=samplePalette(s*1.5-swayPhase*1.2-dispS);
vec3 dispersed=cR*lineR*0.74+cG*lineG*0.86+cB*lineB*0.74;
float caustic=cornerFactor*exp(-inDist/mix(14.5,8.5,compact))*outMask*(0.45+0.55*sin(s*PI*10.0-u_time*2.6));
float innerWeight=(dark>0.5?0.38:0.27)*mix(1.0,0.78,compact)*innerGlow*energy;
float edgeWeight=(0.92*coreLine+(dark>0.5?0.42:0.42)*outerGlow)*energy;
float specCore=pow(coreLine,1.8)*pow(clamp(wave1+0.4*wave2,0.0,1.0),1.4);
vec3 hiCol=dark>0.5?vec3(1.0):mix(cG,vec3(1.0),0.36);
rgb=cG*(0.45*edgeWeight+innerWeight)+dispersed*(0.8*energy)+mix(cR,hiCol,0.38)*caustic*(dark>0.5?0.55:0.40)+hiCol*specCore*(dark>0.5?0.68:0.52);
alpha=clamp(edgeWeight*0.92+innerWeight*0.88+caustic*0.46+specCore*0.45,0.0,1.0);
rgb/=max(alpha,0.001);
}else{
float outMask=1.0-smoothstep(0.0,mix(dark>0.5?8.0:4.8,dark>0.5?4.0:2.6,compact),outDist);
float edgeFade=exp(-inDist/mix(dark>0.5?11.5:9.0,dark>0.5?6.5:5.2,compact))*outMask;
float arcLen=4.0*ih.x+4.0*ih.y+2.0*PI*r;
vec3 bokehCol=vec3(0.0);float bokehA=0.0;float rimBoost=0.0;
for(int i=0;i<8;i++){
float fi=float(i);
float dir=mod(fi,2.0)<0.5?1.0:-1.0;
float spd=0.028+0.011*mod(fi*1.7,3.0);
float sOrb=fract(fi*0.125+dir*u_time*spd+0.03*sin(u_time*0.9+fi*2.1));
float rOff=sin(u_time*(1.35+0.25*fi)+fi*2.4)*mix(2.4,1.35,compact)-mix(1.2,0.7,compact);
float dArc=circDist(s,sOrb)*arcLen;
float dNorm=abs(sd-rOff);
float dist=length(vec2(dArc,dNorm));
float breathe=0.32+0.68*pow(0.5+0.5*sin(u_time*(1.4+0.29*fi)+fi*1.85),1.7);
float rad=mix(mix(6.8,4.4,compact),mix(10.5,6.6,compact),fract(fi*0.41));
float halo=exp(-pow(dist/rad,2.0))*breathe;
float core=exp(-pow(dist/mix(2.0,1.45,compact),2.0))*breathe;
float star=(exp(-dArc*mix(0.95,1.25,compact))*exp(-dNorm*mix(0.22,0.32,compact))+exp(-dNorm*mix(0.95,1.25,compact))*exp(-dArc*mix(0.22,0.32,compact)))*breathe*0.58;
vec3 c=mod(fi,3.0)<0.5?u_colors[0].rgb:(mod(fi,3.0)<1.5?u_colors[1].rgb:u_colors[2].rgb);
float w=(halo*(dark>0.5?0.68:0.74)+core*1.15+star*(dark>0.5?0.65:0.76))*edgeFade;
bokehCol+=c*(halo*(dark>0.5?0.74:0.84)+star*(dark>0.5?0.68:0.84))+mix(c,vec3(1.0),dark>0.5?0.72:0.24)*(core*1.15);
bokehA+=w;
rimBoost+=halo;
}
float softRim=exp(-pow(abs(sd)/mix(dark>0.5?1.1:1.25,0.92,compact),2.0))*outMask*(dark>0.5?0.36:0.42)*(0.38+0.62*clamp(rimBoost,0.0,1.2));
vec3 mistCol=samplePalette(s*0.85-u_time*0.08);
float mistA=softRim+edgeFade*(dark>0.5?0.14:0.12)*clamp(0.4+rimBoost*0.6,0.0,1.0);
vec3 col=mistCol*mistA+bokehCol*edgeFade;
alpha=clamp(mistA+bokehA*0.88,0.0,0.96);
rgb=col/max(alpha,0.001);
}
float inCut=1.0-smoothstep(maxIn-6.0,maxIn,inDist);
float finalA=clamp(alpha*u_intensity*u_fade*inCut,0.0,1.0);gl_FragColor=vec4(rgb*finalA,finalA);}`;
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
// 与侧栏动效同名：0 液态棱镜、1 丝绸极光、2 非对称彗星、3 交汇脉冲、4 冰晶霜纹、5 液态水银、6 圣诞雪橇、7 巡边小猫、8 星萤漫游。
const CB_STYLE_MODES = Object.freeze({ prism: 0, silk: 1, comet: 2, orbit: 3, frost: 4, chrome: 5, sleigh: 6, cat: 7, firefly: 8 });
const CB_ORNAMENT_STYLES = new Set(['sleigh', 'cat', 'firefly']);
let ornamentSvgSeq = 0;
function appendChildSafe(parent, child) {
  if (!parent || !child) return;
  if (typeof parent.append === 'function') parent.append(child); else parent.appendChild?.(child);
}
function isEditableEventTarget(target) {
  let cur = target?.nodeType === 1 ? target : target?.parentElement;
  while (cur && cur.nodeType === 1) {
    const tag = typeof cur.tagName === 'string' ? cur.tagName.toUpperCase() : '';
    if (tag === 'TEXTAREA' || tag === 'INPUT') return true;
    if (typeof cur.hasAttribute === 'function' && cur.hasAttribute('contenteditable')) return true;
    if (cur.isContentEditable === true) return true;
    cur = cur.parentElement;
  }
  return false;
}
function createOrnamentTrackEl(doc, style, { preview = false, palette = 'gemini' } = {}) {
  if (!doc || typeof doc.createElement !== 'function' || !CB_ORNAMENT_STYLES.has(style)) return null;
  try {
    const uid = ++ornamentSvgSeq;
    const track = doc.createElement('div');
    track.setAttribute?.('aria-hidden', 'true');
    track.setAttribute?.('data-agy-cb-palette', palette);
    if (preview) track.setAttribute?.('data-preview', 'true');
    else track.setAttribute?.('data-active', 'false');
    if (style === 'sleigh') {
      const svg = AGY_CB_SLEIGH_SVG
        .replaceAll('agySleighTrail', `agySleighTrail_${uid}`)
        .replaceAll('agySleighBody', `agySleighBody_${uid}`)
        .replaceAll('agySleighGold', `agySleighGold_${uid}`)
        .replaceAll('agyDeerRear', `agyDeerRear_${uid}`)
        .replaceAll('agyDeerCoat', `agyDeerCoat_${uid}`)
        .replaceAll('agyNoseGlow', `agyNoseGlow_${uid}`);
      track.className = 'agy-cb-sleigh-track';
      track.setAttribute?.('data-testid', preview ? 'agy-cb-sleigh-preview' : 'agy-cb-sleigh-track');
      const mover = doc.createElement('div');
      mover.className = 'agy-cb-sleigh-mover';
      const bob = doc.createElement('div');
      bob.className = 'agy-cb-sleigh-bob';
      bob.innerHTML = svg;
      appendChildSafe(mover, bob);
      appendChildSafe(track, mover);
      return track;
    }
    if (style === 'cat') {
      const svg = AGY_CB_CAT_SVG.replaceAll('agyCatFur', `agyCatFur_${uid}`);
      const yarnSvg = AGY_CB_YARN_SVG
        .replaceAll('agyYarnBase', `agyYarnBase_${uid}`)
        .replaceAll('agyYarnClip', `agyYarnClip_${uid}`);
      track.className = 'agy-cb-cat-track';
      track.setAttribute?.('data-testid', preview ? 'agy-cb-cat-preview' : 'agy-cb-cat-track');
      const dot = doc.createElement('span');
      dot.className = 'agy-cb-cat-dot';
      dot.innerHTML = yarnSvg;
      const mover = doc.createElement('div');
      mover.className = 'agy-cb-cat-mover';
      const flip = doc.createElement('div');
      flip.className = 'agy-cb-cat-flip';
      flip.innerHTML = svg;
      appendChildSafe(mover, flip);
      appendChildSafe(track, dot);
      appendChildSafe(track, mover);
      return track;
    }
    track.className = 'agy-cb-firefly-track';
    track.setAttribute?.('data-testid', preview ? 'agy-cb-firefly-preview' : 'agy-cb-firefly-track');
    const count = preview ? 3 : 5;
    for (let i = 1; i <= count; i++) {
      const ff = doc.createElement('div');
      ff.className = `agy-cb-ff agy-cb-ff-${i}`;
      const body = doc.createElement('div');
      body.className = 'agy-cb-ff-body';
      body.innerHTML = AGY_CB_FIREFLY_SVG.replaceAll('agyFfHalo', `agyFfHalo_${uid}_${i}`);
      appendChildSafe(ff, body);
      appendChildSafe(track, ff);
    }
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
  const ResizeObs = env.ResizeObserver || win?.ResizeObserver || (typeof globalThis !== 'undefined' ? globalThis.ResizeObserver : null);
  const rafOf = env.requestAnimationFrame || globalThis.requestAnimationFrame;
  const cafOf = env.cancelAnimationFrame || globalThis.cancelAnimationFrame;
  const PAD = 10;
  const FADE_SEC = 0.32;
  let canvas = null, card = null, fallback = null, ornamentEl = null, ornamentHost = null, ornamentStyle = '', glState = null, styleEl = null, resizeObs = null;
  let glFailed = false, active = false, paused = false, disposed = false, bound = false;
  let raf = 0, lastTs = 0, lastDrawTs = 0, typingUntil = 0, simTime = 1.45, fade = 0, width = 0, height = 0, radius = 16, timer = 0;
  let metricsDirty = true, radiusDirty = true;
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
    lastDrawTs = 0;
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
    if (typingUntil && Date.now() < typingUntil && lastDrawTs && ts - lastDrawTs < 45) {
      raf = rafOf(frame);
      return;
    }
    const dt = lastTs ? Math.min(0.1, Math.max(0, (ts - lastTs) / 1000)) : 0.016;
    lastTs = ts;
    lastDrawTs = ts;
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
  function ornamentMountHost() {
    const parent = card?.parentElement;
    if (!parent) return { host: card, onSnow: false };
    let hasSnow = false;
    try { hasSnow = Boolean(parent.querySelector?.('[data-testid="holiday-snow-overlay"]')); } catch {}
    return hasSnow ? { host: parent, onSnow: true } : { host: card, onSnow: false };
  }
  function syncOrnament(on) {
    const style = styleName();
    const want = CB_ORNAMENT_STYLES.has(style) && !disposed && Boolean(card);
    if (!want) {
      try { ornamentEl?.remove?.(); } catch {}
      ornamentEl = null;
      ornamentHost = null;
      ornamentStyle = '';
      return;
    }
    const { host, onSnow } = ornamentMountHost();
    if (!host) return;
    if (!ornamentEl || ornamentEl.isConnected === false || ornamentHost !== host || ornamentStyle !== style) {
      try { ornamentEl?.remove?.(); } catch {}
      ornamentEl = null;
      ornamentHost = null;
      ornamentStyle = '';
      ensureStyle();
      positionCard();
      ornamentEl = createOrnamentTrackEl(doc, style, { preview: false, palette: paletteName() });
      if (ornamentEl) {
        appendChildSafe(host, ornamentEl);
        ornamentHost = host;
        ornamentStyle = style;
      }
    }
    if (ornamentEl) {
      const pal = paletteName();
      try {
        if (ornamentEl.getAttribute?.('data-agy-cb-palette') !== pal) ornamentEl.setAttribute?.('data-agy-cb-palette', pal);
        if (onSnow) ornamentEl.setAttribute?.('data-holiday-snow', 'true');
        else ornamentEl.removeAttribute?.('data-holiday-snow');
        const flag = on ? 'true' : 'false';
        if (ornamentEl.getAttribute?.('data-active') !== flag) ornamentEl.setAttribute?.('data-active', flag);
      } catch {}
    }
  }
  function setActive(on) {
    const running = Boolean(on) && !disposed;
    if (glFailed) { active = false; toggleFallback(running); syncOrnament(running); return; }
    const next = running && Boolean(canvas) && width >= 20 && height >= 20;
    syncOrnament(next);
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
  function detachResizeObserver() {
    try { resizeObs?.disconnect?.(); } catch {}
    resizeObs = null;
  }
  function attachResizeObserver(el) {
    detachResizeObserver();
    if (!el || typeof ResizeObs !== 'function') return;
    try {
      resizeObs = new ResizeObs(entries => {
        for (const entry of entries || []) {
          if (entry?.target !== card) continue;
          const box = Array.isArray(entry.borderBoxSize) ? entry.borderBoxSize[0] : entry.borderBoxSize;
          const w = Number(box?.inlineSize) || 0;
          const h = Number(box?.blockSize) || 0;
          if (w >= 20 && h >= 20) {
            width = w;
            height = h;
            metricsDirty = false;
            radiusDirty = true;
          } else {
            metricsDirty = true;
            radiusDirty = true;
          }
        }
      });
      resizeObs.observe(el);
    } catch { resizeObs = null; }
  }
  function measure(force = false) {
    if (!card) return false;
    if (force || metricsDirty || width < 20 || height < 20) {
      let rect = null;
      try { rect = card.getBoundingClientRect?.(); } catch {}
      const w = rect?.width || card.clientWidth || card.offsetWidth || 0;
      const h = rect?.height || card.clientHeight || card.offsetHeight || 0;
      if (w < 20 || h < 20) return false;
      width = w; height = h;
      metricsDirty = false;
    }
    if (radiusDirty) {
      try {
        const style = getStyle?.(card);
        const raw = style?.borderTopLeftRadius || style?.borderRadius || style?.getPropertyValue?.('border-radius') || '';
        const parsed = parseFloat(raw);
        if (Number.isFinite(parsed)) radius = parsed;
      } catch {}
      radiusDirty = false;
    }
    return width >= 20 && height >= 20;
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
    el.style.cssText = `position:absolute;left:-${PAD}px;top:-${PAD}px;width:calc(100% + ${PAD * 2}px);height:calc(100% + ${PAD * 2}px);pointer-events:none;z-index:3;background:transparent;contain:strict;display:none`;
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
  function isTargetRunning(targetId) {
    if (!targetId) return false;
    if (typeof adapter.isConversationRunning === 'function') {
      try { return Boolean(adapter.isConversationRunning(targetId)); } catch {}
    }
    return runningIds().includes(targetId);
  }
  function resolveTargetId() {
    let id = '';
    try { id = activeIdOf() || ''; } catch { id = ''; }
    if (id) return id;
    try { return adapter.composerCascadeId?.(card) || ''; } catch { return ''; }
  }
  function teardown() {
    stopRaf();
    detachResizeObserver();
    active = false; fade = 0;
    width = 0; height = 0; metricsDirty = true; radiusDirty = true;
    try { ornamentEl?.remove?.(); } catch {}
    ornamentEl = null;
    ornamentHost = null;
    ornamentStyle = '';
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
    if (card !== target) { teardown(); card = target; attachResizeObserver(card); }
    ensureCanvas();
    // 退化路径没有逐帧重绘，切配色/样式时同步给 CSS 变量所在的元素
    try {
      const current = look();
      if (fallback?.getAttribute?.('data-agy-cb-palette') !== current.palette) fallback.setAttribute?.('data-agy-cb-palette', current.palette);
      if (fallback?.getAttribute?.('data-agy-cb-style') !== current.style) fallback.setAttribute?.('data-agy-cb-style', current.style);
    } catch {}
    const targetId = resolveTargetId();
    // 仅在当前输入框对应会话正在运行时才点亮；首页/新建会话页没有会话 id，不因后台其他会话运行而误亮。
    const wantActive = Boolean(targetId) && isTargetRunning(targetId);
    if (!wantActive && !needsLoop()) {
      setActive(false);
      return;
    }
    if (!measure(!resizeObs)) { setActive(false); return; }
    setActive(wantActive);
  }
  function onVisibility() {
    paused = Boolean(doc?.hidden);
    if (paused) stopRaf(); else if (needsLoop()) ensureRaf();
  }
  function onBlur() { paused = true; stopRaf(); }
  function onFocus() { paused = false; if (needsLoop()) ensureRaf(); }
  function onResize() {
    metricsDirty = true;
    radiusDirty = true;
    sync();
  }
  function onInputActivity(event) {
    if (!event?.target || isEditableEventTarget(event.target)) {
      typingUntil = Date.now() + 260;
    }
  }
  function bindEvents() {
    if (bound) return;
    bound = true;
    const inputOpts = { capture: true, passive: true };
    doc?.addEventListener?.('visibilitychange', onVisibility);
    doc?.addEventListener?.('beforeinput', onInputActivity, inputOpts);
    doc?.addEventListener?.('input', onInputActivity, inputOpts);
    win?.addEventListener?.('blur', onBlur);
    win?.addEventListener?.('focus', onFocus);
    win?.addEventListener?.('resize', onResize);
  }
  function unbindEvents() {
    if (!bound) return;
    bound = false;
    doc?.removeEventListener?.('visibilitychange', onVisibility);
    doc?.removeEventListener?.('beforeinput', onInputActivity, true);
    doc?.removeEventListener?.('input', onInputActivity, true);
    win?.removeEventListener?.('blur', onBlur);
    win?.removeEventListener?.('focus', onFocus);
    win?.removeEventListener?.('resize', onResize);
  }
  function dispose() {
    if (disposed) return;
    disposed = true;
    active = false; fade = 0; typingUntil = 0;
    stopRaf();
    if (timer) { clearInterval(timer); timer = 0; }
    unbindEvents();
    teardown();
    try { styleEl?.remove?.(); } catch {}
    styleEl = null;
  }
  ensureStyle();
  bindEvents();
  if (typeof setInterval === 'function') timer = setInterval(() => { if (!doc?.hidden) sync(); }, 1000);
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
  const ResizeObs = env.ResizeObserver || win?.ResizeObserver || (typeof globalThis !== 'undefined' ? globalThis.ResizeObserver : null);
  const PAD = Number.isFinite(env.pad) ? env.pad : 8;
  const markAttr = typeof env.markAttr === 'string' && env.markAttr ? env.markAttr : '';
  const useFallback = env.useFallback !== false;
  const resolvePalette = name => Object.prototype.hasOwnProperty.call(CB_PALETTES, name) ? name : 'gemini';
  const resolveStyle = name => Object.prototype.hasOwnProperty.call(CB_STYLE_MODES, name) ? name : 'prism';
  let palette = resolvePalette(env.palette);
  let ownStyleEl = null;
  let sharedGl = null;
  let sharedChecked = false;
  let raf = 0, lastTs = 0, lastDrawTs = 0, typingUntil = 0, simTime = 1.45, paused = false, disposed = false, bound = false;
  const items = new Map();
  let resizeObs = null;
  if (typeof ResizeObs === 'function') {
    try {
      resizeObs = new ResizeObs(entries => {
        for (const entry of entries || []) {
          const item = items.get(entry?.target);
          if (!item) continue;
          const box = Array.isArray(entry.borderBoxSize) ? entry.borderBoxSize[0] : entry.borderBoxSize;
          const w = Number(box?.inlineSize) || 0;
          const h = Number(box?.blockSize) || 0;
          if (w >= 20 && h >= 20) {
            item.w = w;
            item.h = h;
            item.measured = true;
            item.metricsDirty = false;
            item.lastMeasureFailTs = 0;
            item.radiusDirty = true;
          } else {
            item.metricsDirty = true;
            item.radiusDirty = true;
          }
        }
      });
    } catch { resizeObs = null; }
  }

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
    try { resizeObs?.unobserve?.(item.card); } catch {}
    setMark(item.card, false);
    if (item.onLost && item.canvas) item.canvas.removeEventListener?.('webglcontextlost', item.onLost, false);
    if (item.glState) {
      try { item.glState.gl.deleteBuffer(item.glState.buf); item.glState.gl.deleteProgram(item.glState.prog); } catch {}
      item.glState = null;
    }
    item.ctx2d = null;
    try { item.ornamentEl?.remove?.(); } catch {}
    try { item.canvas?.remove?.(); } catch {}
    try { item.fallback?.remove?.(); } catch {}
    item.ornamentEl = null;
    item.ornamentStyle = '';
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
  function syncItemOrnament(item) {
    const want = !markAttr && CB_ORNAMENT_STYLES.has(item.style);
    if (!want) {
      try { item.ornamentEl?.remove?.(); } catch {}
      item.ornamentEl = null;
      item.ornamentStyle = '';
      return;
    }
    if (!item.ornamentEl || item.ornamentEl.isConnected === false || item.ornamentStyle !== item.style) {
      try { item.ornamentEl?.remove?.(); } catch {}
      item.ornamentEl = createOrnamentTrackEl(doc, item.style, { preview: true, palette: item.palette });
      item.ornamentStyle = item.ornamentEl ? item.style : '';
      appendChildSafe(item.card, item.ornamentEl);
    }
    if (item.ornamentEl) {
      try {
        if (item.ornamentEl.getAttribute?.('data-agy-cb-palette') !== item.palette) item.ornamentEl.setAttribute?.('data-agy-cb-palette', item.palette);
      } catch {}
    }
  }
  function mountItem(el, styleName, paletteName) {
    const style = resolveStyle(styleName);
    const pal = resolvePalette(paletteName || palette);
    const item = { card: el, style, mode: CB_STYLE_MODES[style], palette: pal, canvas: null, ctx2d: null, glState: null, fallback: null, ornamentEl: null, ornamentStyle: '', onLost: null, w: 0, h: 0, r: 8, measured: false, metricsDirty: true, radiusDirty: true, lastMeasureFailTs: 0 };
    const canvas = doc.createElement('canvas');
    canvas.className = 'agy-composer-beam agy-composer-beam-preview';
    canvas.setAttribute?.('aria-hidden', 'true');
    canvas.style.cssText = `position:absolute;left:-${PAD}px;top:-${PAD}px;width:calc(100% + ${PAD * 2}px);height:calc(100% + ${PAD * 2}px);pointer-events:none;z-index:3;background:transparent;contain:strict`;
    if (typeof el.append === 'function') el.append(canvas); else el.appendChild?.(canvas);
    item.canvas = canvas;
    syncItemOrnament(item);
    try { resizeObs?.observe?.(el); } catch {}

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
  function measureItem(item, nowTs) {
    if (item.metricsDirty || !item.measured) {
      if (!item.metricsDirty && item.lastMeasureFailTs && nowTs - item.lastMeasureFailTs < 250) {
        return item.w >= 20 && item.h >= 20;
      }
      let rect = null;
      try { rect = item.card.getBoundingClientRect?.(); } catch {}
      const w = rect?.width || item.card.clientWidth || item.card.offsetWidth || 0;
      const h = rect?.height || item.card.clientHeight || item.card.offsetHeight || 0;
      if (w < 20 || h < 20) {
        item.w = 0;
        item.h = 0;
        item.measured = false;
        item.metricsDirty = false;
        item.lastMeasureFailTs = nowTs;
        return false;
      }
      item.w = w;
      item.h = h;
      item.measured = true;
      item.metricsDirty = false;
      item.lastMeasureFailTs = 0;
      item.radiusDirty = true;
    }
    if (item.radiusDirty) {
      let r = item.h <= 44 ? 8 : 12;
      try {
        const style = getStyle?.(item.card);
        const raw = style?.borderTopLeftRadius || style?.borderRadius || '';
        const parsed = parseFloat(raw);
        if (Number.isFinite(parsed)) r = parsed;
      } catch {}
      item.r = r;
      item.radiusDirty = false;
    }
    return item.w >= 20 && item.h >= 20;
  }
  function drawAll() {
    if (disposed) return;
    const dpr = Math.min(2, Math.max(1, globalThis.devicePixelRatio || 1));
    const dark = isDarkTheme() ? 1 : 0;
    const nowTs = Date.now();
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
      if (!measureItem(item, nowTs)) continue;
      const { w, h, r } = item;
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
    lastDrawTs = 0;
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
    if (typingUntil && Date.now() < typingUntil && lastDrawTs && ts - lastDrawTs < 45) {
      raf = rafOf(frame);
      return;
    }
    const dt = lastTs ? Math.min(0.1, Math.max(0, (ts - lastTs) / 1000)) : 0.016;
    lastTs = ts;
    lastDrawTs = ts;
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
        syncItemOrnament(existing);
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
  function onResize() {
    for (const item of items.values()) {
      item.metricsDirty = true;
      item.radiusDirty = true;
    }
  }
  function onInputActivity(event) {
    if (!event?.target || isEditableEventTarget(event.target)) {
      typingUntil = Date.now() + 260;
    }
  }
  function bindEvents() {
    if (bound) return;
    bound = true;
    const inputOpts = { capture: true, passive: true };
    doc?.addEventListener?.('visibilitychange', onVisibility);
    doc?.addEventListener?.('beforeinput', onInputActivity, inputOpts);
    doc?.addEventListener?.('input', onInputActivity, inputOpts);
    win?.addEventListener?.('blur', onBlur);
    win?.addEventListener?.('focus', onFocus);
    win?.addEventListener?.('resize', onResize);
  }
  function unbindEvents() {
    if (!bound) return;
    bound = false;
    doc?.removeEventListener?.('visibilitychange', onVisibility);
    doc?.removeEventListener?.('beforeinput', onInputActivity, true);
    doc?.removeEventListener?.('input', onInputActivity, true);
    win?.removeEventListener?.('blur', onBlur);
    win?.removeEventListener?.('focus', onFocus);
    win?.removeEventListener?.('resize', onResize);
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
        syncItemOrnament(item);
      }
      drawAll();
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      stopRaf();
      unbindEvents();
      try { resizeObs?.disconnect?.(); } catch {}
      resizeObs = null;
      for (const item of items.values()) teardownItem(item);
      items.clear();
      if (sharedGl) { releaseSharedGl(sharedGl); sharedGl = null; }
      try { ownStyleEl?.remove?.(); } catch {}
      ownStyleEl = null;
    }
  };
}
