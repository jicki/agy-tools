// 输入框工作流光。
// 在 .surface-composer-card 内叠加一块 WebGL 画布，沿卡片圆角边框渲染六种动效；
// 配色跟随设置里的「输入框配色」，与侧栏运行态共用同一组三色调色板。
// 拿不到 WebGL、编译失败或上下文丢失时退化为 CSS 渐变边框动画。只在当前会话有运行或淡出收尾时启动 RAF。
const AGY_CB_STYLE = `.agy-composer-beam-fallback{--agy-cb-c1:#4285F4;--agy-cb-c2:#9B72CB;--agy-cb-c3:#D96570;position:absolute;inset:-1px;pointer-events:none;border-radius:inherit;padding:1.5px;background:conic-gradient(from 0deg,var(--agy-cb-c1),var(--agy-cb-c2),var(--agy-cb-c3),var(--agy-cb-c1));-webkit-mask:linear-gradient(#fff 0 0) content-box,linear-gradient(#fff 0 0);-webkit-mask-composite:xor;mask-composite:exclude;animation:agy-cb-pulse 2.8s ease-in-out infinite;opacity:.85;z-index:3}
@keyframes agy-cb-pulse{0%,100%{opacity:.4}50%{opacity:.95}}
@keyframes agy-cb-silk{0%,100%{opacity:.45;filter:saturate(1)}50%{opacity:.88;filter:saturate(1.25)}}
@keyframes agy-cb-comet{0%,100%{opacity:.55}50%{opacity:1}}
@keyframes agy-cb-frost{0%,100%{opacity:.42}50%{opacity:.9}}
@keyframes agy-cb-chrome{0%,100%{opacity:.48}50%{opacity:.92}}
@media (prefers-reduced-motion: reduce){.agy-composer-beam-fallback{animation:none;opacity:.55}}
.agy-composer-beam-fallback[data-agy-cb-palette="aurora"]{--agy-cb-c1:#22D3EE;--agy-cb-c2:#A78BFA;--agy-cb-c3:#F472B6}
.agy-composer-beam-fallback[data-agy-cb-palette="sunset"]{--agy-cb-c1:#FF8A65;--agy-cb-c2:#FFB74D;--agy-cb-c3:#FFD54F}
.agy-composer-beam-fallback[data-agy-cb-palette="ocean"]{--agy-cb-c1:#22D3EE;--agy-cb-c2:#3B82F6;--agy-cb-c3:#6366F1}
.agy-composer-beam-fallback[data-agy-cb-palette="sakura"]{--agy-cb-c1:#F472B6;--agy-cb-c2:#E879F9;--agy-cb-c3:#C084FC}
.agy-composer-beam-fallback[data-agy-cb-palette="emerald"]{--agy-cb-c1:#34D399;--agy-cb-c2:#10B981;--agy-cb-c3:#059669}
.agy-composer-beam-fallback[data-agy-cb-style="prism"]{animation:agy-cb-pulse 2.6s ease-in-out infinite}
.agy-composer-beam-fallback[data-agy-cb-style="silk"]{padding:2px;animation:agy-cb-silk 3.4s ease-in-out infinite}
.agy-composer-beam-fallback[data-agy-cb-style="comet"]{background:conic-gradient(from 0deg,transparent 0 42%,var(--agy-cb-c3) 62%,var(--agy-cb-c2) 82%,var(--agy-cb-c1) 94%,#fff 98%,transparent 100%);animation:agy-cb-comet 1.9s ease-in-out infinite}
.agy-composer-beam-fallback[data-agy-cb-style="orbit"]{background:conic-gradient(from 0deg,transparent 0 14%,var(--agy-cb-c1) 26%,var(--agy-cb-c2) 40%,transparent 54%),conic-gradient(from 180deg,transparent 0 14%,var(--agy-cb-c3) 26%,var(--agy-cb-c2) 40%,transparent 54%)}
.agy-composer-beam-fallback[data-agy-cb-style="frost"]{background:repeating-conic-gradient(from 0deg,var(--agy-cb-c1) 0 8deg,color-mix(in srgb,var(--agy-cb-c2) 45%,#fff) 8deg 14deg,var(--agy-cb-c3) 14deg 22deg);animation:agy-cb-frost 2.8s ease-in-out infinite}
.agy-composer-beam-fallback[data-agy-cb-style="chrome"]{background:conic-gradient(from 30deg,#334155 0 18%,#94a3b8 32%,var(--agy-cb-c1) 46%,#f8fafc 54%,#475569 72%,var(--agy-cb-c2) 88%,#334155 100%);animation:agy-cb-chrome 3.0s ease-in-out infinite}`;
const CB_VERT = 'attribute vec2 a_pos;void main(){gl_Position=vec4(a_pos,0.0,1.0);}';
// 圆角盒 SDF / 周长参数化六态着色器：0 液态棱镜、1 丝绸极光、2 非对称彗星、3 交汇脉冲、4 冰晶霜纹、5 液态水银。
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
}else{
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
}}
float finalA=clamp(alpha*u_intensity*u_fade,0.0,1.0);gl_FragColor=vec4(rgb*finalA,finalA);}`;
// 与侧栏 AGY_SB_PALETTE_COLORS 一一对应（测试会比对），按 0–255 换算成着色器用的浮点。
const CB_PALETTE_HEX = Object.freeze({
  gemini: ['#4285F4', '#9B72CB', '#D96570'],
  aurora: ['#22D3EE', '#A78BFA', '#F472B6'],
  sunset: ['#FF8A65', '#FFB74D', '#FFD54F'],
  ocean: ['#22D3EE', '#3B82F6', '#6366F1'],
  sakura: ['#F472B6', '#E879F9', '#C084FC'],
  emerald: ['#34D399', '#10B981', '#059669']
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
// 与侧栏动效同名：0 液态棱镜、1 丝绸极光、2 非对称彗星、3 交汇脉冲、4 冰晶霜纹、5 液态水银。
const CB_STYLE_MODES = Object.freeze({ prism: 0, silk: 1, comet: 2, orbit: 3, frost: 4, chrome: 5 });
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
  let canvas = null, card = null, fallback = null, glState = null, styleEl = null;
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
  function setActive(on) {
    if (glFailed) { active = false; toggleFallback(Boolean(on) && !disposed); return; }
    const next = Boolean(on) && !disposed && Boolean(canvas) && width >= 20 && height >= 20;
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
    try { item.canvas?.remove?.(); } catch {}
    try { item.fallback?.remove?.(); } catch {}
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
  function mountItem(el, styleName, paletteName) {
    const style = resolveStyle(styleName);
    const pal = resolvePalette(paletteName || palette);
    const item = { card: el, style, mode: CB_STYLE_MODES[style], palette: pal, canvas: null, ctx2d: null, glState: null, fallback: null, onLost: null };
    const canvas = doc.createElement('canvas');
    canvas.className = 'agy-composer-beam agy-composer-beam-preview';
    canvas.setAttribute?.('aria-hidden', 'true');
    canvas.style.cssText = `position:absolute;left:-${PAD}px;top:-${PAD}px;width:calc(100% + ${PAD * 2}px);height:calc(100% + ${PAD * 2}px);pointer-events:none;z-index:3;background:transparent`;
    if (typeof el.append === 'function') el.append(canvas); else el.appendChild?.(canvas);
    item.canvas = canvas;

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
      for (const item of items.values()) item.palette = palette;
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
