/* زر «ثبّت التطبيق على شاشتك» — ملف مشترك بين برامج علي أحمد.
   - لو المتصفح بيدعم التثبيت (beforeinstallprompt) الزر بيفتح نافذة التثبيت الرسمية.
   - لو مش بيدعمه (سفاري/آيفون أو متصفح جوه تطبيق) بيطلع خطوات عربية حسب المتصفح.
   - لو التطبيق متثبت خلاص الزر بيختفي.
   الاستخدام:
   <script src="./install-app.js?v=1" data-app="وِرد" data-accent="var(--accent,#0e6a5b)"
           data-accent-ink="#fff" data-mount=".wird-top" data-where="after" defer></script>
   أو لزر موجود أصلاً في الهيدر: data-hook="#installBtn" بدل data-mount. */
(function () {
  'use strict';

  var me = document.currentScript;
  function attr(name, dflt) {
    var v = me && me.getAttribute('data-' + name);
    return (v === null || v === '') ? dflt : v;
  }

  var APP = attr('app', 'التطبيق');
  var ACCENT = attr('accent', 'var(--accent,#0e6a5b)');
  var ACCENT_INK = attr('accent-ink', '#ffffff');
  var HOOK = attr('hook', '');
  var MOUNT = attr('mount', '');
  var WHERE = attr('where', 'after');

  var DONE_KEY = 'instaDone:' + APP;
  var HIDE_KEY = 'instaHide:' + APP;
  var HIDE_DAYS = 10;

  var deferred = null;
  var triggerEl = null;
  var sheetEl = null;
  var stripEl = null;

  function read(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function write(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }

  function isInstalled() {
    if (read(DONE_KEY) === '1') return true;
    if (navigator.standalone === true) return true;
    try {
      if (window.matchMedia('(display-mode: standalone)').matches) return true;
      if (window.matchMedia('(display-mode: fullscreen)').matches) return true;
      if (window.matchMedia('(display-mode: minimal-ui)').matches) return true;
    } catch (e) {}
    return false;
  }

  function hiddenRecently() {
    var t = parseInt(read(HIDE_KEY) || '0', 10);
    return !!t && (Date.now() - t) < HIDE_DAYS * 864e5;
  }

  function shouldShow() { return !isInstalled() && !hiddenRecently(); }

  /* ---------- خطوات التثبيت حسب المتصفح ---------- */
  function platform() {
    var ua = navigator.userAgent || '';
    var iOS = /iPad|iPhone|iPod/.test(ua) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    if (/(FBAN|FBAV|FB_IAB|Instagram|Line\/|Twitter|TikTok|musical_ly|Snapchat|Pinterest|WhatsApp|MicroMessenger)/i.test(ua)) return 'inapp';
    if (iOS) return /CriOS|FxiOS|EdgiOS|OPiOS/i.test(ua) ? 'ios-other' : 'ios';
    if (/SamsungBrowser/i.test(ua)) return 'samsung';
    if (/Firefox|FxiOS/i.test(ua)) return 'firefox';
    if (/Android/i.test(ua) && /Chrome|Chromium|CriOS/i.test(ua)) return 'chrome-android';
    if (/Edg\//i.test(ua)) return 'edge';
    if (/Chrome|Chromium/i.test(ua)) return 'chrome-desktop';
    return 'other';
  }

  var STEPS = {
    'chrome-android': [
      'من كروم، دوس على الثلاث نقط ⋮ فوق على اليمين.',
      'اختار «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية».',
      'دوس «تثبيت» — وهتلاقي أيقونة ' + '«' + APP + '» على شاشتك.'
    ],
    'samsung': [
      'من متصفح سامسونج، دوس على ≡ تحت على اليمين.',
      'اختار «إضافة صفحة إلى» ← «الشاشة الرئيسية».',
      'دوس «إضافة» — والأيقونة هتظهر على شاشتك.'
    ],
    'firefox': [
      'من فايرفوكس، دوس على ⋮ فوق على اليمين.',
      'اختار «إضافة إلى الشاشة الرئيسية».',
      'دوس «إضافة».'
    ],
    'ios': [
      'دوس على زر المشاركة (المربع اللي فيه سهم طالع) في شريط سفاري تحت.',
      'اسحب لتحت واختار «إضافة إلى الشاشة الرئيسية».',
      'دوس «إضافة» — والأيقونة هتظهر على شاشتك.'
    ],
    'ios-other': [
      'افتح اللينك ده في سفاري الأول (الإضافة للشاشة موجودة في سفاري بس).',
      'دوس على زر المشاركة (المربع اللي فيه سهم طالع) تحت.',
      'اختار «إضافة إلى الشاشة الرئيسية» ← «إضافة».'
    ],
    'inapp': [
      'انت فاتح اللينك جوه تطبيق تاني. دوس على ⋮ أو ••• فوق على اليمين.',
      'اختار «فتح في Chrome» أو «فتح في المتصفح».',
      'لما يفتح في المتصفح، اضغط زر «تثبيت» تاني.'
    ],
    'chrome-desktop': [
      'دوس على أيقونة التثبيت (شاشة صغيرة أو ⊕) جنب لينك الموقع فوق.',
      'دوس «تثبيت» — التطبيق هيفتح في نافذة لوحده.'
    ],
    'edge': [
      'دوس على أيقونة التثبيت (⊕) جنب لينك الموقع فوق.',
      'دوس «تثبيت».'
    ],
    'other': [
      'افتح قائمة المتصفح (⋮ أو ≡).',
      'اختار «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية».',
      'دوس «تثبيت».'
    ]
  };

  /* ---------- التنسيق ---------- */
  function injectCss() {
    if (document.getElementById('instaCss')) return;
    var css = '' +
      '.insta-strip{display:flex;align-items:center;gap:10px;box-sizing:border-box;' +
      'margin:8px 14px 0;padding:9px 11px;border:1px solid var(--line,#e4ddcd);' +
      'border-radius:14px;background:var(--card,var(--surface,var(--paper,#ffffff)));' +
      'color:var(--ink,var(--txt,#152620));font-family:inherit;font-size:13px;line-height:1.45;' +
      'box-shadow:0 4px 14px rgba(20,30,25,.06);text-align:start;flex:0 0 auto;' +
      'animation:instaIn .35s ease both}' +
      '@keyframes instaIn{from{opacity:0;transform:translateY(-6px)}to{opacity:1;transform:none}}' +
      '.insta-strip *{box-sizing:border-box}' +
      '.insta-ic{flex:0 0 auto;width:30px;height:30px;border-radius:10px;display:grid;place-items:center;' +
      'background:' + ACCENT + ';color:' + ACCENT_INK + ';font-size:15px;font-weight:800}' +
      '.insta-tx{flex:1 1 auto;min-width:0}' +
      '.insta-tx b{display:block;font-size:13px;font-weight:800}' +
      '.insta-tx span{display:block;font-size:11.5px;color:var(--muted,#63776f);margin-top:1px}' +
      '.insta-go{flex:0 0 auto;border:0;border-radius:999px;padding:8px 14px;font-family:inherit;' +
      'font-size:12.5px;font-weight:800;background:' + ACCENT + ';color:' + ACCENT_INK + ';cursor:pointer}' +
      '.insta-x{flex:0 0 auto;border:0;background:transparent;color:var(--muted,#7a8a80);' +
      'font-size:18px;line-height:1;padding:2px 4px;cursor:pointer;font-family:inherit}' +
      '.insta-ov{position:fixed;inset:0;z-index:2147483647;display:flex;align-items:flex-end;' +
      'justify-content:center;background:rgba(10,20,18,.55);padding:0;font-family:inherit;' +
      'animation:instaFade .2s ease both}' +
      '@keyframes instaFade{from{opacity:0}to{opacity:1}}' +
      '.insta-sheet{width:100%;max-width:520px;max-height:88vh;overflow:auto;' +
      'background:var(--card,var(--surface,var(--paper,#ffffff)));color:var(--ink,var(--txt,#152620));' +
      'border-radius:22px 22px 0 0;padding:16px 16px calc(16px + env(safe-area-inset-bottom));' +
      'box-shadow:0 -10px 40px rgba(0,0,0,.28);text-align:start;direction:rtl}' +
      '.insta-head{display:flex;align-items:flex-start;gap:10px;margin-bottom:6px}' +
      '.insta-head b{flex:1 1 auto;font-size:16px;font-weight:800;line-height:1.4}' +
      '.insta-close{flex:0 0 auto;border:0;background:var(--bg-soft,rgba(0,0,0,.06));color:inherit;' +
      'width:30px;height:30px;border-radius:999px;font-size:16px;cursor:pointer;font-family:inherit}' +
      '.insta-sub{margin:0 0 12px;font-size:12.5px;line-height:1.7;color:var(--muted,#63776f)}' +
      '.insta-steps{margin:0 0 14px;padding:0 18px 0 0;list-style:none;counter-reset:insta}' +
      '.insta-steps li{counter-increment:insta;position:relative;padding:0 30px 0 0;margin:0 0 11px;' +
      'font-size:13px;line-height:1.7}' +
      '.insta-steps li:before{content:counter(insta);position:absolute;inset-inline-start:auto;right:0;top:1px;' +
      'width:21px;height:21px;border-radius:999px;background:' + ACCENT + ';color:' + ACCENT_INK + ';' +
      'font-size:11.5px;font-weight:800;display:grid;place-items:center}' +
      '.insta-ok{width:100%;border:0;border-radius:14px;padding:12px;font-family:inherit;font-size:14px;' +
      'font-weight:800;background:' + ACCENT + ';color:' + ACCENT_INK + ';cursor:pointer}' +
      '.insta-note{margin:10px 0 0;font-size:11.5px;line-height:1.7;color:var(--muted,#63776f);text-align:center}' +
      '@media(min-width:640px){.insta-ov{align-items:center}.insta-sheet{border-radius:22px;max-width:440px;padding-bottom:16px}}';
    var st = document.createElement('style');
    st.id = 'instaCss';
    st.textContent = css;
    document.head.appendChild(st);
  }

  /* ---------- نافذة الخطوات ---------- */
  function openSheet() {
    if (sheetEl) return;
    var steps = STEPS[platform()] || STEPS.other;
    var ov = document.createElement('div');
    ov.className = 'insta-ov';
    ov.setAttribute('role', 'dialog');
    ov.setAttribute('aria-modal', 'true');
    var html = '<div class="insta-sheet">' +
      '<div class="insta-head"><b>ثبّت «' + APP + '» على شاشتك</b>' +
      '<button class="insta-close" type="button" aria-label="إغلاق">✕</button></div>' +
      '<p class="insta-sub">أسرع في الفتح، وتلاقيه مع تطبيقاتك من غير ما تدور على اللينك كل مرة.</p>' +
      '<ol class="insta-steps">' + steps.map(function (s) { return '<li>' + s + '</li>'; }).join('') + '</ol>' +
      '<button class="insta-ok" type="button">تمام</button>' +
      '<p class="insta-note">بعد التثبيت الرسالة دي بتختفي لوحدها.</p>' +
      '</div>';
    ov.innerHTML = html;
    document.body.appendChild(ov);
    sheetEl = ov;
    ov.addEventListener('click', function (e) {
      if (e.target === ov || e.target.classList.contains('insta-close') || e.target.classList.contains('insta-ok')) closeSheet();
    });
    document.addEventListener('keydown', onKey);
  }
  function onKey(e) { if (e.key === 'Escape') closeSheet(); }
  function closeSheet() {
    if (!sheetEl) return;
    sheetEl.remove();
    sheetEl = null;
    document.removeEventListener('keydown', onKey);
  }

  /* ---------- التشغيل ---------- */
  function hideAll() {
    if (stripEl) stripEl.remove();
    if (triggerEl) triggerEl.style.display = 'none';
    closeSheet();
  }

  function onTrigger() {
    if (deferred) {
      try { deferred.prompt(); } catch (e) { openSheet(); return; }
      var p = deferred.userChoice;
      deferred = null;
      if (p && p.then) {
        p.then(function (res) {
          if (res && res.outcome === 'accepted') { write(DONE_KEY, '1'); hideAll(); }
        }).catch(function () {});
      }
    } else {
      openSheet();
    }
  }

  function makeStrip() {
    var el = document.createElement('div');
    el.className = 'insta-strip';
    el.setAttribute('role', 'region');
    el.setAttribute('aria-label', 'تثبيت التطبيق');
    el.innerHTML = '<span class="insta-ic" aria-hidden="true">⤓</span>' +
      '<div class="insta-tx"><b>ثبّت «' + APP + '» على شاشتك</b>' +
      '<span>أسرع — من غير شريط المتصفح</span></div>' +
      '<button class="insta-go" type="button">تثبيت</button>' +
      '<button class="insta-x" type="button" aria-label="إخفاء">✕</button>';
    el.querySelector('.insta-go').addEventListener('click', onTrigger);
    el.querySelector('.insta-x').addEventListener('click', function () {
      write(HIDE_KEY, String(Date.now()));
      el.remove();
    });
    return el;
  }

  function setupHook() {
    var btn = document.querySelector(HOOK);
    if (!btn) return false;
    var fresh = btn.cloneNode(true); /* نشيل أي مستمع قديم على الزرار */
    btn.parentNode.replaceChild(fresh, btn);
    fresh.removeAttribute('hidden');
    fresh.hidden = false;
    fresh.style.display = '';
    fresh.classList.add('show');
    fresh.addEventListener('click', onTrigger);
    triggerEl = fresh;
    return true;
  }

  function placeStrip() {
    var target = MOUNT ? document.querySelector(MOUNT) : null;
    if (!target) return false;
    var el = makeStrip();
    if (WHERE === 'prepend') target.insertBefore(el, target.firstChild);
    else if (WHERE === 'append') target.appendChild(el);
    else target.parentNode.insertBefore(el, target.nextSibling);
    stripEl = el;
    return true;
  }

  function waitFor(selector, cb, ms) {
    var t0 = Date.now();
    (function tick() {
      var el = document.querySelector(selector);
      if (el) return cb(el);
      if (Date.now() - t0 > (ms || 10000)) return;
      setTimeout(tick, 150);
    })();
  }

  function start() {
    if (location.hash === '#insta') { injectCss(); openSheet(); return; }
    if (!shouldShow()) return;
    injectCss();
    if (HOOK && setupHook()) return;
    if (placeStrip()) return;
    if (MOUNT) {
      waitFor(MOUNT, function () {
        if (shouldShow() && !stripEl) placeStrip();
      });
    }
  }

  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault();
    deferred = e;
  });
  window.addEventListener('appinstalled', function () {
    write(DONE_KEY, '1');
    hideAll();
  });

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
