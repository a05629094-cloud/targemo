/* لافتة الانتقال — برامج علي أحمد · كل البرامج: https://aslan-store.pages.dev/ */
(function () {
  if (window.__aliMigrateBanner) return;
  window.__aliMigrateBanner = true;

  var CFG = {
  "app": "ترجمو",
  "oldBase": "/targemo/",
  "newBase": "https://targemo.pages.dev/",
  "icon": "./icon-192.png",
  "accent": "#0B1B2B",
  "accentInk": "#FFFFFF",
  "gold": "#C9A96A",
  "theme": {
    "card": "#FFFFFF",
    "ink": "#12283D",
    "muted": "#68798A",
    "line": "#E7DFCC",
    "chip": "#FBF3E2",
    "iconBg": "#FFFFFF",
    "track": "#F0E9DA",
    "dark": {
      "card": "#111E2C",
      "ink": "#E8EEF5",
      "muted": "#8FA0B2",
      "line": "#22364A",
      "chip": "#1A2A3B",
      "iconBg": "#0B1B2B",
      "track": "#1B2C3D"
    }
  }
};
  var SECS = 5;
  var KEY = 'ali-migrate-stay:' + CFG.oldBase;
  var stay = false;
  try { stay = sessionStorage.getItem(KEY) === '1'; } catch (e) {}

  function dest() {
    var p = location.pathname || '/';
    var s = '';
    if (p.indexOf(CFG.oldBase) === 0) s = p.slice(CFG.oldBase.length);
    s = s.replace(/^index\.html$/i, '');
    var base = CFG.newBase.replace(/\/+$/, '/');
    return base + s + (location.search || '') + (location.hash || '');
  }

  function shortHost(u) {
    try { return new URL(u).host; } catch (e) { return u; }
  }

  var CSS = [
    ':host{all:initial}',
    '.wrap{pointer-events:none;display:flex;justify-content:center;padding:0 10px calc(10px + env(safe-area-inset-bottom,0px));',
    'font-family:system-ui,-apple-system,"Segoe UI",Tahoma,"Noto Sans Arabic","Noto Kufi Arabic",Arial,sans-serif;-webkit-font-smoothing:antialiased}',
    '.card{pointer-events:auto;position:relative;overflow:hidden;width:100%;max-width:560px;box-sizing:border-box;',
    'background:var(--card);color:var(--ink);border:1px solid var(--line);border-radius:18px;',
    'box-shadow:0 18px 44px -14px rgba(3,10,18,.5),0 2px 6px rgba(3,10,18,.10);padding:13px 14px 11px;',
    'direction:rtl;text-align:right;animation:mig-in .32s cubic-bezier(.2,.7,.3,1) both}',
    '@keyframes mig-in{from{transform:translateY(14px);opacity:0}to{transform:none;opacity:1}}',
    '@media (prefers-reduced-motion:reduce){.card{animation:none}.prog i{animation:none}}',
    '.card:before{content:"";position:absolute;top:0;left:0;right:0;height:3px;background:linear-gradient(90deg,var(--accent),var(--gold))}',
    '.top{display:flex;align-items:flex-start;gap:10px}',
    '.ic{width:38px;height:38px;border-radius:11px;flex:0 0 auto;background:var(--icon-bg);border:1px solid var(--line);object-fit:contain;padding:2px;box-sizing:border-box}',
    '.txt{flex:1 1 auto;min-width:0}',
    '.title{font-size:15.5px;font-weight:800;line-height:1.45}',
    '.sub{font-size:12.5px;color:var(--muted);line-height:1.75;margin-top:3px}',
    '.sub b{color:var(--ink);font-weight:800}',
    '.url{display:inline-block;direction:ltr;unicode-bidi:isolate;font-weight:800;color:var(--accent);background:var(--chip);',
    'border:1px solid var(--line);border-radius:7px;padding:0 6px;font-size:12px;line-height:1.7;word-break:break-all}',
    '.x{flex:0 0 auto;border:0;background:transparent;color:var(--muted);font:inherit;font-size:16px;line-height:1;padding:4px 2px;cursor:pointer;display:none}',
    '.x.on{display:block}',
    '.btns{display:flex;align-items:stretch;gap:8px;margin-top:11px}',
    '.go{flex:1 1 auto;display:flex;align-items:center;justify-content:center;gap:6px;background:var(--accent);color:var(--accent-ink);',
    'text-decoration:none;font-weight:800;font-size:14.5px;border-radius:12px;padding:11px 12px;border:0;cursor:pointer;line-height:1.4}',
    '.go:active{transform:translateY(1px)}',
    '.stay{flex:0 0 auto;background:transparent;color:var(--muted);border:1px solid var(--line);border-radius:12px;',
    'padding:11px 14px;font:inherit;font-size:13px;font-weight:700;cursor:pointer;line-height:1.4}',
    '.cd{margin-top:8px;font-size:11.5px;color:var(--muted);text-align:center;line-height:1.6}',
    '.cd b{color:var(--ink);font-weight:800}',
    '.prog{position:absolute;left:0;right:0;bottom:0;height:3px;background:var(--track)}',
    '.prog i{display:block;height:100%;width:100%;background:linear-gradient(90deg,var(--gold),var(--accent));transform-origin:right center;animation:mig-bar 5s linear forwards}',
    '@keyframes mig-bar{from{transform:scaleX(1)}to{transform:scaleX(0)}}',
    '.prog.paused i{animation-play-state:paused}',
    '.prog.gone{display:none}'
  ].join('');

  function themed(root, vars) {
    var s = document.createElement('style');
    s.className = 'mig-vars';
    var out = ':host{--accent:' + CFG.accent + ';--accent-ink:' + CFG.accentInk + ';--gold:' + CFG.gold +
      ';--card:' + vars.card + ';--ink:' + vars.ink + ';--muted:' + vars.muted + ';--line:' + vars.line +
      ';--chip:' + vars.chip + ';--icon-bg:' + vars.iconBg + ';--track:' + vars.track + '}';
    if (vars.dark) {
      out += '@media (prefers-color-scheme: dark){:host{--card:' + vars.dark.card + ';--ink:' + vars.dark.ink + ';--muted:' + vars.dark.muted +
        ';--line:' + vars.dark.line + ';--chip:' + vars.dark.chip + ';--icon-bg:' + vars.dark.iconBg + ';--track:' + vars.dark.track + '}}';
    }
    s.textContent = out;
    root.insertBefore(s, root.firstChild);
  }

  function arabic(n) {
    var d = '٠١٢٣٤٥٦٧٨٩', s = String(n), out = '';
    for (var i = 0; i < s.length; i++) { var k = s.charCodeAt(i) - 48; out += (k >= 0 && k <= 9) ? d.charAt(k) : s.charAt(i); }
    return out;
  }

  function mount() {
    var host = document.createElement('div');
    host.setAttribute('data-ali-migrate', '1');
    host.setAttribute('popover', 'manual');
    host.style.cssText = 'all:initial;position:fixed;inset:auto 0 0 0;margin:0;border:0;padding:0;background:transparent;width:auto;height:auto;max-width:none;max-height:none;overflow:visible;color:inherit;z-index:2147483646;pointer-events:none;';
    var root = host.attachShadow ? host.attachShadow({ mode: 'open' }) : host;
    var html = '';
    html += '<style>' + CSS + '</style>';
    html += '<div class="wrap"><div class="card" role="region" aria-label="البرنامج اتنقل على لينك جديد" dir="rtl" lang="ar">';
    html += '<div class="top">';
    html += '<img class="ic" alt="" src="' + CFG.icon + '">';
    html += '<div class="txt"><div class="title">البرنامج اتنقل على لينك جديد</div>';
    html += '<div class="sub"><b>' + CFG.app + '</b> بقى على <span class="url">' + shortHost(CFG.newBase) + '</span></div></div>';
    html += '<button class="x" type="button" aria-label="إغلاق اللافتة">✕</button>';
    html += '</div>';
    html += '<div class="btns">';
    html += '<a class="go" href="' + dest() + '">افتح اللينك الجديد ←</a>';
    html += '<button class="stay" type="button">خليك هنا</button>';
    html += '</div>';
    html += '<div class="cd" aria-live="polite">هيتم التحويل تلقائيًا خلال <b>' + arabic(SECS) + '</b> ثواني</div>';
    html += '<div class="prog"><i></i></div>';
    html += '</div></div>';
    root.innerHTML = html;
    themed(root, CFG.theme);
    var img = root.querySelector('.ic');
    img.addEventListener('error', function () { img.style.display = 'none'; });
    (document.body || document.documentElement).appendChild(host);
    if (host.showPopover) { try { host.showPopover(); } catch (e) {} }
    return { host: host, root: root };
  }

  function start() {
    var target = dest();
    if (shortHost(location.href).toLowerCase() === shortHost(CFG.newBase).toLowerCase()) return;
    var ui = mount();
    var cd = ui.root.querySelector('.cd');
    var prog = ui.root.querySelector('.prog');
    var x = ui.root.querySelector('.x');
    var stayBtn = ui.root.querySelector('.stay');
    var left = SECS, timer = null;

    function paint() {
      if (left > 2) cd.innerHTML = 'هيتم التحويل تلقائيًا خلال <b>' + arabic(left) + '</b> ثواني';
      else if (left === 2) cd.innerHTML = 'هيتم التحويل تلقائيًا خلال <b>ثانيتين</b>';
      else if (left === 1) cd.innerHTML = 'هيتم التحويل تلقائيًا خلال <b>ثانية واحدة</b>';
    }
    function stopTimer() { if (timer) { clearInterval(timer); timer = null; } }
    function go() { try { location.replace(target); } catch (e) { location.href = target; } }
    function tick() {
      left--;
      if (left <= 0) { stopTimer(); go(); return; }
      paint();
    }

    stayBtn.addEventListener('click', function () {
      stopTimer();
      prog.classList.add('paused');
      cd.innerHTML = 'التحويل اتوقف. تقدر تفتح اللينك الجديد في أي وقت من الزرار.';
      stayBtn.style.display = 'none';
      x.classList.add('on');
      try { sessionStorage.setItem(KEY, '1'); } catch (e) {}
    });
    x.addEventListener('click', function () { stopTimer(); ui.host.style.display = 'none'; });
    ui.root.querySelector('.go').addEventListener('click', function (ev) {
      ev.preventDefault(); stopTimer(); go();
    });

    if (stay) {
      prog.classList.add('gone');
      cd.innerHTML = 'اللينك الجديد: <b>' + shortHost(CFG.newBase) + '</b>';
      stayBtn.style.display = 'none';
      x.classList.add('on');
      return;
    }
    paint();
    timer = setInterval(tick, 1000);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
  else start();
})();
