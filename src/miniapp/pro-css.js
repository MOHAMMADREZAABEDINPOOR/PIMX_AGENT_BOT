// ─────────────────────────────────────────────
// ✨ PIMXAGENT Pro Design System — Neo-Glass Obsidian Aurora
// طراحی فوق‌مدرن، سبک، GPU-accelerated با پشتیبانی کامل RTL و تم روشن/تاریک
// ─────────────────────────────────────────────
export const PRO_CSS = `
/* ══ AURORA AMBIENT & SURFACE DEPTH ══ */
:root{
  --pro-glow-1: rgba(99, 102, 241, 0.22);
  --pro-glow-2: rgba(168, 85, 247, 0.16);
  --pro-glow-3: rgba(14, 165, 233, 0.14);
  --pro-card-bg: linear-gradient(155deg, rgba(22, 29, 50, 0.86) 0%, rgba(12, 17, 31, 0.92) 100%);
  --pro-card-border: rgba(148, 163, 255, 0.16);
  --pro-card-border-hi: rgba(167, 139, 250, 0.42);
  --pro-hero-bg: radial-gradient(120% 120% at 100% 0%, rgba(99, 102, 241, 0.28) 0%, rgba(168, 85, 247, 0.14) 42%, rgba(11, 15, 28, 0.94) 100%);
  --pro-pill-bg: rgba(255, 255, 255, 0.055);
  --pro-shadow: 0 14px 36px -14px rgba(0, 0, 0, 0.72), inset 0 1px 0 rgba(255, 255, 255, 0.07);
}
[data-theme="light"]{
  --pro-glow-1: rgba(99, 102, 241, 0.12);
  --pro-glow-2: rgba(168, 85, 247, 0.09);
  --pro-glow-3: rgba(14, 165, 233, 0.09);
  --pro-card-bg: linear-gradient(155deg, rgba(255, 255, 255, 0.96) 0%, rgba(246, 248, 255, 0.94) 100%);
  --pro-card-border: rgba(99, 102, 241, 0.15);
  --pro-card-border-hi: rgba(99, 102, 241, 0.38);
  --pro-hero-bg: radial-gradient(120% 120% at 100% 0%, rgba(99, 102, 241, 0.16) 0%, rgba(168, 85, 247, 0.09) 45%, rgba(255, 255, 255, 0.96) 100%);
  --pro-pill-bg: rgba(15, 23, 42, 0.045);
  --pro-shadow: 0 14px 30px -16px rgba(15, 23, 42, 0.16), inset 0 1px 0 rgba(255, 255, 255, 0.9);
}

body::before{
  background:
    radial-gradient(900px 520px at 88% -8%, var(--pro-glow-1), transparent 68%),
    radial-gradient(760px 480px at 8% 12%, var(--pro-glow-2), transparent 62%),
    radial-gradient(640px 420px at 50% 105%, var(--pro-glow-3), transparent 65%) !important;
}

/* ══ POLISHED SHELL, HEAD & FLOATING TABS ══ */
.head{
  backdrop-filter: blur(28px) saturate(160%);
  -webkit-backdrop-filter: blur(28px) saturate(160%);
  box-shadow: 0 1px 0 var(--pro-card-border), 0 8px 24px -16px rgba(0, 0, 0, 0.5);
}
.navi.on{
  background: linear-gradient(135deg, rgba(99, 102, 241, 0.22), rgba(168, 85, 247, 0.16)) !important;
  border: 1px solid var(--pro-card-border-hi) !important;
  box-shadow: 0 6px 20px -10px rgba(99, 102, 241, 0.65);
}
.tabs{
  backdrop-filter: blur(26px) saturate(170%);
  -webkit-backdrop-filter: blur(26px) saturate(170%);
  border-top: 1px solid var(--pro-card-border) !important;
}
.tab.on{
  position: relative;
}
.tab.on::after{
  content: "";
  position: absolute;
  top: 2px;
  left: 50%;
  transform: translateX(-50%);
  width: 24px;
  height: 3px;
  border-radius: 99px;
  background: var(--grad);
  box-shadow: 0 0 10px rgba(124, 140, 255, 0.8);
}

/* ══ PRO HOME COMMAND CENTER ══ */
.pro-home{
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding-bottom: 24px;
  animation: proFadeUp .32s cubic-bezier(.2, .8, .2, 1) both;
}
@keyframes proFadeUp{
  from{ opacity: 0; transform: translateY(10px); }
  to{ opacity: 1; transform: translateY(0); }
}

.pro-hero{
  position: relative;
  overflow: hidden;
  border-radius: 24px;
  padding: 20px;
  background: var(--pro-hero-bg);
  border: 1px solid var(--pro-card-border);
  box-shadow: var(--pro-shadow);
}
.pro-hero::after{
  content: "";
  position: absolute;
  inset: -1px;
  border-radius: 24px;
  padding: 1px;
  background: linear-gradient(135deg, rgba(124, 140, 255, 0.45), transparent 45%, rgba(217, 70, 239, 0.35));
  -webkit-mask: linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0);
  -webkit-mask-composite: xor;
  mask-composite: exclude;
  pointer-events: none;
}
.pro-hero-top{
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 14px;
}
.pro-badge{
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 5px 11px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.4px;
  background: var(--pro-pill-bg);
  border: 1px solid var(--pro-card-border);
  color: var(--acc);
}
.pro-pulse{
  width: 7px;
  height: 7px;
  border-radius: 99px;
  background: var(--ok);
  box-shadow: 0 0 0 0 rgba(16, 185, 129, 0.65);
  animation: proPulse 2.2s infinite;
}
@keyframes proPulse{
  0%{ box-shadow: 0 0 0 0 rgba(16, 185, 129, 0.65); }
  70%{ box-shadow: 0 0 0 8px rgba(16, 185, 129, 0); }
  100%{ box-shadow: 0 0 0 0 rgba(16, 185, 129, 0); }
}
.pro-hero h1{
  font-size: clamp(22px, 4.2vw, 30px);
  font-weight: 900;
  line-height: 1.25;
  letter-spacing: -0.4px;
  margin-bottom: 6px;
}
.pro-hero h1 em{
  font-style: normal;
  background: var(--grad);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
}
.pro-hero-sub{
  font-size: 13px;
  color: var(--text2);
  max-width: 540px;
}

/* KPI Strip */
.pro-kpis{
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 10px;
  margin-top: 16px;
}
@media(max-width: 680px){
  .pro-kpis{ grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
.pro-kpi{
  padding: 12px 13px;
  border-radius: 16px;
  background: rgba(255, 255, 255, 0.035);
  border: 1px solid var(--line);
  transition: transform var(--t), border-color var(--t), background var(--t);
  text-align: start;
}
[data-theme="light"] .pro-kpi{ background: rgba(255, 255, 255, 0.72); }
.pro-kpi:hover{
  transform: translateY(-2px);
  border-color: var(--pro-card-border-hi);
}
.pro-kpi-v{
  font-size: 19px;
  font-weight: 850;
  line-height: 1.15;
  display: flex;
  align-items: baseline;
  gap: 5px;
}
.pro-kpi-l{
  font-size: 11px;
  color: var(--muted);
  margin-top: 3px;
}

/* Quick Prompt Command Box */
.pro-cmdbox{
  border-radius: 20px;
  padding: 14px;
  background: var(--pro-card-bg);
  border: 1px solid var(--pro-card-border);
  box-shadow: var(--pro-shadow);
  transition: border-color var(--t), box-shadow var(--t);
}
.pro-cmdbox:focus-within{
  border-color: var(--pro-card-border-hi);
  box-shadow: 0 0 0 3px rgba(124, 140, 255, 0.14), var(--pro-shadow);
}
.pro-cmdbox textarea{
  width: 100%;
  resize: none;
  border: 0;
  outline: 0;
  background: transparent;
  font-size: 14.5px;
  line-height: 1.65;
  min-height: 52px;
}
.pro-cmdbox-foot{
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 10px;
  padding-top: 10px;
  border-top: 1px solid var(--line);
}
.pro-mode-pills{
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}
.pro-pill{
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 6px 12px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 650;
  background: var(--pro-pill-bg);
  border: 1px solid var(--line);
  color: var(--text2);
  transition: var(--t);
}
.pro-pill:hover{ border-color: var(--pro-card-border-hi); color: var(--text); }
.pro-pill.on{
  background: linear-gradient(135deg, rgba(99, 102, 241, 0.28), rgba(168, 85, 247, 0.22));
  border-color: var(--pro-card-border-hi);
  color: #fff;
}
[data-theme="light"] .pro-pill.on{ color: #312e81; }
.pro-send{
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 8px 18px;
  border-radius: 999px;
  background: var(--grad);
  color: #fff;
  font-size: 13px;
  font-weight: 750;
  box-shadow: 0 8px 20px -8px rgba(99, 102, 241, 0.85);
  transition: transform var(--t), filter var(--t);
}
.pro-send:hover{ transform: translateY(-1px); filter: brightness(1.08); }
.pro-send:active{ transform: scale(0.97); }

/* ══ 6-TILE PRO STUDIO HUB ══ */
.pro-sec-h{
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 2px 2px 0;
}
.pro-sec-h h3{
  font-size: 15px;
  font-weight: 800;
  letter-spacing: -0.2px;
}
.pro-sec-h small{
  font-size: 11.5px;
  color: var(--muted);
}
.pro-grid{
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 11px;
}
@media(max-width: 740px){
  .pro-grid{ grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
.pro-tile{
  position: relative;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 8px;
  padding: 15px;
  border-radius: 18px;
  background: var(--pro-card-bg);
  border: 1px solid var(--pro-card-border);
  box-shadow: var(--pro-shadow);
  text-align: start;
  transition: transform var(--t-spring), border-color var(--t), box-shadow var(--t);
}
.pro-tile::before{
  content: "";
  position: absolute;
  inset-block-start: -30px;
  inset-inline-end: -30px;
  width: 96px;
  height: 96px;
  border-radius: 999px;
  opacity: 0.22;
  filter: blur(24px);
  pointer-events: none;
  transition: opacity var(--t);
}
.pro-tile.t-violet::before{ background: #8b5cf6; }
.pro-tile.t-cyan::before{ background: #06b6d4; }
.pro-tile.t-emerald::before{ background: #10b981; }
.pro-tile.t-amber::before{ background: #f59e0b; }
.pro-tile.t-rose::before{ background: #f43f5e; }
.pro-tile.t-indigo::before{ background: #6366f1; }
.pro-tile:hover{
  transform: translateY(-3px);
  border-color: var(--pro-card-border-hi);
}
.pro-tile:hover::before{ opacity: 0.38; }
.pro-tile-ico{
  width: 38px;
  height: 38px;
  border-radius: 12px;
  display: grid;
  place-items: center;
  font-size: 18px;
  background: var(--pro-pill-bg);
  border: 1px solid var(--line);
}
.pro-tile-tag{
  position: absolute;
  top: 12px;
  inset-inline-end: 12px;
  font-size: 10px;
  font-weight: 750;
  padding: 2px 8px;
  border-radius: 99px;
  background: var(--acc-soft);
  color: var(--acc);
}
.pro-tile strong{
  font-size: 14px;
  font-weight: 800;
  line-height: 1.3;
}
.pro-tile span{
  font-size: 11.5px;
  color: var(--muted);
  line-height: 1.45;
}

/* ══ PRO VIEWS SHARED COMPONENTS ══ */
.pro-view{
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding-bottom: 24px;
  animation: proFadeUp .26s ease both;
}
.pro-panel{
  border-radius: 18px;
  padding: 16px;
  background: var(--pro-card-bg);
  border: 1px solid var(--pro-card-border);
  box-shadow: var(--pro-shadow);
}
.pro-panel-h{
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 12px;
}
.pro-panel-h h3{ font-size: 15px; font-weight: 800; }

.pro-textarea{
  width: 100%;
  min-height: 92px;
  padding: 12px 14px;
  border-radius: 14px;
  background: rgba(0, 0, 0, 0.22);
  border: 1px solid var(--line2);
  font-size: 13.5px;
  line-height: 1.65;
  resize: vertical;
  transition: border-color var(--t);
}
[data-theme="light"] .pro-textarea{ background: rgba(15, 23, 42, 0.03); }
.pro-textarea:focus{ outline: none; border-color: var(--acc); }

.pro-input{
  width: 100%;
  padding: 10px 13px;
  border-radius: 12px;
  background: rgba(0, 0, 0, 0.22);
  border: 1px solid var(--line2);
  font-size: 13.5px;
}
[data-theme="light"] .pro-input{ background: rgba(15, 23, 42, 0.03); }
.pro-input:focus{ outline: none; border-color: var(--acc); }

.pro-select{
  padding: 9px 12px;
  border-radius: 12px;
  background: var(--surface2);
  border: 1px solid var(--line2);
  font-size: 13px;
  max-width: 100%;
}

/* Arena Comparison Cards */
.pro-arena-grid{
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
  gap: 12px;
}
.pro-arena-card{
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 15px;
  border-radius: 18px;
  background: var(--pro-card-bg);
  border: 1px solid var(--pro-card-border);
  box-shadow: var(--pro-shadow);
}
.pro-arena-card.is-winner{
  border-color: rgba(16, 185, 129, 0.45);
  box-shadow: 0 12px 32px -12px rgba(16, 185, 129, 0.28);
}
.pro-arena-head{
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding-bottom: 10px;
  border-bottom: 1px solid var(--line);
}
.pro-arena-body{
  font-size: 13px;
  line-height: 1.7;
  max-height: 340px;
  overflow-y: auto;
  word-break: break-word;
}

/* SpeedTest Visual Latency Bars */
.pro-speed-row{
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 11px 12px;
  border-radius: 14px;
  background: rgba(255, 255, 255, 0.025);
  border: 1px solid var(--line);
  margin-bottom: 8px;
}
[data-theme="light"] .pro-speed-row{ background: rgba(15, 23, 42, 0.025); }
.pro-speed-bar-bg{
  height: 7px;
  border-radius: 99px;
  background: rgba(255, 255, 255, 0.07);
  overflow: hidden;
}
[data-theme="light"] .pro-speed-bar-bg{ background: rgba(15, 23, 42, 0.08); }
.pro-speed-bar{
  height: 100%;
  border-radius: 99px;
  transition: width 0.55s cubic-bezier(.2, .8, .2, 1);
}
.pro-speed-bar.fast{ background: linear-gradient(90deg, #10b981, #34d399); }
.pro-speed-bar.mid{ background: linear-gradient(90deg, #f59e0b, #fbbf24); }
.pro-speed-bar.slow{ background: linear-gradient(90deg, #f43f5e, #fb7185); }

/* Source Chips & Result Box */
.pro-sources{
  display: flex;
  flex-wrap: wrap;
  gap: 7px;
  margin-top: 10px;
}
.pro-source-chip{
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 5px 11px;
  border-radius: 999px;
  font-size: 11.5px;
  background: var(--acc-soft);
  border: 1px solid var(--acc-line);
  color: var(--text);
  max-width: 100%;
}
.pro-source-chip:hover{ filter: brightness(1.12); }

.pro-result-box{
  padding: 15px;
  border-radius: 16px;
  background: rgba(0, 0, 0, 0.22);
  border: 1px solid var(--line);
  font-size: 13.5px;
  line-height: 1.75;
  overflow-x: auto;
}
[data-theme="light"] .pro-result-box{ background: rgba(15, 23, 42, 0.025); }

/* Glowing Agentic Toggle in Chat Bar */
.ibtn.on{
  background: linear-gradient(135deg, rgba(99, 102, 241, 0.3), rgba(168, 85, 247, 0.26)) !important;
  border-color: var(--pro-card-border-hi) !important;
  color: #fff !important;
  box-shadow: 0 0 14px -2px rgba(124, 140, 255, 0.7);
}
@media (prefers-reduced-motion: reduce){
  .pro-home,.pro-view,.pro-pulse,.pro-speed-bar{ animation: none !important; transition: none !important; }
}
`;
