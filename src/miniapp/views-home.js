export const VIEW_HOME = String.raw`
S.homeMode = S.homeMode || 'chat';

window.setHomeMode = function (mode) {
  S.homeMode = mode === 'agentic' ? 'agentic' : 'chat';
  render();
};

window.homeAskPro = function () {
  const el = document.getElementById('homePrompt');
  const txt = (el ? el.value : '').trim();
  if (!txt) { toast(pxText('پیام یا هدفت را بنویس'), 'warn'); return; }
  if (S.homeMode === 'agentic') {
    S.pro = S.pro || {};
    S.pro.agentic = Object.assign({ agentId: 'auto', modelId: S.chat.modelId || '', running: false, last: null }, S.pro.agentic || {}, { goal: txt });
    go('agentic');
    setTimeout(function () { if (window.proRunAgentic) window.proRunAgentic(); }, 120);
    return;
  }
  if (typeof homeAsk === 'function') return homeAsk();
  if (typeof launchPrompt === 'function') return launchPrompt(txt);
};

async function viewHomeV2() {
  const results = await Promise.allSettled([
    api('/dashboard'),
    convList(),
    cached('preferences', function () { return api('/preferences', { timeout: 1500 }); })
  ]);
  if (results[0].status === 'rejected') throw results[0].reason;
  const d = results[0].value, snap = d.snapshot || {};
  const convs = results[1].status === 'fulfilled' ? results[1].value : [];
  S.preferences = results[2].status === 'fulfilled' ? results[2].value : { responseMode: 'speed' };

  const hour = new Date().getHours();
  const greeting = hour < 12 ? pxText('صبح بخیر') : hour < 18 ? pxText('عصر بخیر') : pxText('شب بخیر');
  const dateStr = new Date().toLocaleDateString(pxLocale(), { weekday: 'long', day: 'numeric', month: 'long' });

  const proTiles = [
    ['agentic', '⚡', pxText('مرکز ایجنتیک'), pxText('برنامه‌ریزی خودکار + اجرای موازی ابزارها'), 't-violet', 'AUTO'],
    ['arena', '⚔️', pxText('آرنای زنده'), pxText('مقایسه همزمان ۲ تا ۳ مدل کنار هم'), 't-pink', 'LIVE'],
    ['research', '🔬', pxText('تحقیق عمیق'), pxText('جستجوی موازی وب با لینک منابع معتبر'), 't-cyan', 'WEB'],
    ['speedtest', '🚀', pxText('تست سرعت زنده'), pxText('سنجش واقعی پینگ و انتخاب سریع‌ترین مدل'), 't-mint', 'PING'],
    ['enhancer', '✨', pxText('تقویت پرامپت'), pxText('تبدیل ایده ساده به پرامپت حرفه‌ای'), 't-amber', 'PRO'],
    ['codelab', '💻', pxText('استودیو کد و API'), pxText('بازبینی کد، امنیت، JSON و بازرس URL'), 't-blue', 'DEV']
  ];

  const classicTools = [
    ['council', pxText('شورای مدل‌ها'), pxText('هم‌فکری و داوری چند مدل'), 'violet'],
    ['knowledge', pxText('پایگاه دانش'), pxText('پاسخ از روی فایل‌ها و اسناد'), 'mint'],
    ['prompts', pxText('کتابخانه پرامپت'), pxText('پرامپت‌های آماده و شخصی'), 'amber'],
    ['agents', pxText('عامل‌های هوشمند'), pxText('مدیریت و ساخت ایجنت‌ها'), 'coral']
  ];

  const recent = convs.slice(0, 4);
  const reqToday = (snap.today && snap.today.requests) || snap.requestsToday || 0;

  return '<div class="pro-home">' +
    '<div class="studio-greeting">' +
      '<div class="row gap12">' + avatarHtml(42) +
        '<div><div class="studio-eyebrow">' + pxText('PIMXAGENT ULTRA STUDIO') + '</div>' +
        '<h2>' + greeting + pxText('، ') + h(userLabel()) + ' <span class="hello-dot">✦</span></h2></div>' +
      '</div>' +
      '<span class="studio-date">' + h(dateStr) + '</span>' +
    '</div>' +

    '<section class="pro-hero">' +
      '<div class="pro-hero-top">' +
        '<span class="pro-badge"><i class="dot"></i> PIMXAGENT · CLOUDFLARE EDGE</span>' +
        '<button type="button" class="pro-pill on" onclick="go(\'models\')">◉ ' + n(snap.modelsHealthy || 0) + ' ' + pxText('مدل آماده') + '</button>' +
      '</div>' +
      '<h1>' + pxText('دستیار فوق‌سریع و') + ' <em>' + pxText('ایجنتیکِ واقعی') + '</em></h1>' +
      '<p>' + pxText('چت دقیق با قفل مدل انتخابی، اجرای موازی ابزارها، مقایسه زنده مدل‌ها و تحقیق عمیق — همه‌چیز در یک فضای یکپارچه.') + '</p>' +
      '<div class="pro-kpis">' +
        '<div class="pro-kpi" onclick="go(\'models\')" style="cursor:pointer"><span class="pro-kpi-v">' + n(snap.modelsHealthy || 0) + '</span><span class="pro-kpi-l">' + pxText('مدل سالم') + '</span></div>' +
        '<div class="pro-kpi" onclick="go(\'providers\')" style="cursor:pointer"><span class="pro-kpi-v">' + n(snap.providersHealthy || snap.providers || 0) + '</span><span class="pro-kpi-l">' + pxText('پروایدر فعال') + '</span></div>' +
        '<div class="pro-kpi" onclick="go(\'chat\')" style="cursor:pointer"><span class="pro-kpi-v">' + n(convs.length) + '</span><span class="pro-kpi-l">' + pxText('گفتگوها') + '</span></div>' +
        '<div class="pro-kpi" onclick="go(\'monitor\')" style="cursor:pointer"><span class="pro-kpi-v">' + n(reqToday) + '</span><span class="pro-kpi-l">' + pxText('درخواست امروز') + '</span></div>' +
      '</div>' +
      '<form class="pro-cmdbox" onsubmit="event.preventDefault();homeAskPro()">' +
        '<label class="sr-only" for="homePrompt">' + pxText('پیام به دستیار') + '</label>' +
        '<textarea id="homePrompt" rows="2" placeholder="' + (S.homeMode === 'agentic' ? pxText('هدفت را بنویس تا ایجنت با ابزارهای موازی انجامش دهد…') : pxText('امروز چه چیزی توی ذهنته؟ مستقیم بپرس یا دستور بده…')) + '"></textarea>' +
        '<div class="pro-cmdbox-foot">' +
          '<div class="pro-mode-pills">' +
            '<button type="button" class="pro-pill' + (S.homeMode === 'chat' ? ' on' : '') + '" onclick="setHomeMode(\'chat\')">💬 ' + pxText('چت سریع') + '</button>' +
            '<button type="button" class="pro-pill' + (S.homeMode === 'agentic' ? ' on' : '') + '" onclick="setHomeMode(\'agentic\')">⚡ ' + pxText('ایجنتیک') + '</button>' +
          '</div>' +
          '<button class="pro-send" type="submit">' + (S.homeMode === 'agentic' ? pxText('⚡ اجرای ایجنت') : pxText('ارسال ↵')) + '</button>' +
        '</div>' +
      '</form>' +
    '</section>' +

    '<div class="prompt-chips">' +
      '<button onclick="launchPrompt(\'برای انجام کارهای امروز یک برنامه عملی و کوتاه پیشنهاد بده\')">' + pxIcon('plan') + ' ' + pxText('برنامه‌ریزی روز') + '</button>' +
      '<button onclick="go(\'speedtest\');setTimeout(function(){if(window.proRunSpeedtest)window.proRunSpeedtest();},150)">🚀 ' + pxText('تست سرعت الان') + '</button>' +
      '<button onclick="go(\'arena\')">⚔️ ' + pxText('مقایسه مدل‌ها') + '</button>' +
      '<button onclick="go(\'research\')">🔬 ' + pxText('تحقیق عمیق') + '</button>' +
    '</div>' +

    (!snap.providers ? '<div class="studio-onboarding"><div>' + pxIcon('provider') + pxText('<strong>اولین پروایدر را وصل کن</strong><p>یک API اضافه کن تا مدل‌ها، ایجنت‌ها و آرنای زنده فعال شوند.</p></div><button class="btn pri" onclick="providerPresets()">افزودن پروایدر ') + pxIcon('arrow') + '</button></div>' : '') +

    '<div class="pro-sec-h"><div><span class="studio-eyebrow">' + pxText('ابزارهای نسل جدید') + '</span><h3>' + pxText('استودیوهای پیشرفته Pro') + '</h3></div><button onclick="go(\'tools\')">' + pxText('همه ابزارها') + ' ' + pxIcon('arrow') + '</button></div>' +
    '<div class="pro-grid">' +
      proTiles.map(function (t) {
        return '<button type="button" class="pro-tile ' + t[4] + '"' + act('go', t[0]) + '>' +
          '<span class="pro-tile-badge">' + t[5] + '</span>' +
          '<span class="pro-tile-ic">' + t[1] + '</span>' +
          '<strong>' + t[2] + '</strong>' +
          '<small>' + t[3] + '</small>' +
        '</button>';
      }).join('') +
    '</div>' +

    '<div class="pro-sec-h"><div><span class="studio-eyebrow">' + pxText('فضای کار کامل') + '</span><h3>' + pxText('بخش‌های تخصصی') + '</h3></div><button onclick="go(\'providers\')">' + pxText('زیرساخت') + ' ' + pxIcon('arrow') + '</button></div>' +
    '<div class="studio-tools">' +
      classicTools.map(function (t) {
        return '<button class="studio-tool tone-' + t[3] + '"' + act('go', t[0]) + '><span class="tool-symbol">' + pxIcon(t[0]) + '</span><span class="tool-arrow">' + pxIcon('arrow') + '</span><strong>' + t[1] + '</strong><span class="tool-description">' + t[2] + '</span></button>';
      }).join('') +
    '</div>' +

    '<div class="studio-bottom">' +
      '<section class="recent-panel"><div class="studio-section-title"><h3>' + pxText('ادامه گفتگوها') + '</h3><button onclick="go(\'chat\')">' + pxText('همه گفتگوها') + ' ' + pxIcon('arrow') + '</button></div>' +
        (recent.length
          ? recent.map(function (c) {
              return '<button class="recent-chat"' + act('openConv', c.id) + '><span class="recent-icon">' + pxIcon(c.pinned ? 'pin' : 'chat') + '</span><span class="recent-copy"><strong>' + h(c.title || pxText('گفتگو')) + '</strong><small>' + h(c.preview || pxText('برای ادامه باز کن')) + '</small></span><time>' + h(rel(c.updatedAt)) + '</time>' + pxIcon('arrow') + '</button>';
            }).join('')
          : '<div class="studio-empty">' + pxIcon('chat') + pxText('<strong>اولین گفتگو منتظر توست</strong><p>یک پیام بنویس؛ ادامهٔ آن همین‌جا می‌ماند.</p></div>')) +
      '</section>' +
      '<section class="carry-card"><span class="carry-icon">' + pxIcon('backup') + '</span><span class="studio-eyebrow">' + pxText('حافظه‌ات، همراهت') + '</span><h3>' + pxText('همه‌چیز را') + '<br>' + pxText('با خودت ببر.') + '</h3><p>' + pxText('گفتگو، حافظه و اسنادت را در یک فایل ذخیره کن و روی حساب دیگر ادامه بده.') + '</p><button onclick="go(\'backup\')">' + pxText('پشتیبان و انتقال') + ' ' + pxIcon('arrow') + '</button></section>' +
    '</div>' +

    '<div class="studio-status"><span><i class="status-dot' + (snap.providersHealthy ? ' live' : '') + '"></i>' + (snap.providersHealthy ? n(snap.providersHealthy) + pxText(' پروایدر آماده') : pxText('پروایدر آماده‌ای نیست')) + '</span><button onclick="go(\'monitor\')">' + pxText('وضعیت پلتفرم') + ' ' + pxIcon('arrow') + '</button><span class="studio-keyhint">' + pxText('جستجوی سریع') + ' <kbd>Ctrl K</kbd></span></div>' +
  '</div>';
}
VIEWS.home = viewHomeV2;
`;
