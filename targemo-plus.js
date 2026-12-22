/* ============================================================
   ترجمو بلس — كاميرا فورية، ترجمة PDF كامل بنفس الشكل،
   قاموس شخصي بالمراجعة، ترجمة صوت، وحزمة عبارات أوفلاين.
   بيلزق على نفس دوال التطبيق الأصلية (S, translateAll, pdfBytes …)
   ============================================================ */
(function () {
  "use strict";
  var $ = window.$ || function (id) { return document.getElementById(id); };
  var PLUS = {};

  /* ---------- helpers ---------- */
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function luma(hex) {
    var m = /^#?([0-9a-f]{6})$/i.exec(hex || "");
    if (!m) return 255;
    var n = parseInt(m[1], 16);
    return 0.2126 * ((n >> 16) & 255) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255);
  }
  function rgbToHex(r, g, b) {
    return "#" + [r, g, b].map(function (v) {
      var s = Math.max(0, Math.min(255, Math.round(v))).toString(16);
      return s.length < 2 ? "0" + s : s;
    }).join("");
  }

  /* ============================================================
     1) الكاميرا — لقطة مجمّدة + الترجمة فوقها + سماع/نسخ
     ============================================================ */
  var camAuto = false;

  function camFreeze(dataUrl) {
    var img = $("camSnap");
    if (!img) return;
    if (dataUrl) { img.src = dataUrl; img.classList.add("on"); }
    else { img.removeAttribute("src"); img.classList.remove("on"); }
  }

  function camResult(text, translated, dir) {
    var box = $("camRes");
    if (!box) return;
    box.innerHTML = "";
    box.appendChild(el("div", "big", translated));
    box.lastChild.setAttribute("dir", dir ? "rtl" : "ltr");
    box.appendChild(el("div", "small", text.slice(0, 160)));
    var acts = el("div", "acts");
    var bSpeak = el("button", "mini", "🔊 اسمع");
    bSpeak.onclick = function () { speak(translated, S.tgt); };
    var bCopy = el("button", "mini", "📋 نسخ");
    bCopy.onclick = function () {
      copyText(translated).then(function () { toast("اتنسخت ✓"); }).catch(function () { toast("مش قادر ينسخ"); });
    };
    var bSave = el("button", "mini", "➕ قاموسي");
    bSave.onclick = function () {
      var sl = (S.src === "auto" ? (S.detected || "ar") : S.src);
      S.text = text; S.out = translated; S.detected = S.detected || "";
      S.src = sl;
      addToDict();
    };
    var bBack = el("button", "mini", "📷 صورة تانية");
    bBack.onclick = function () { camFreeze(null); box.classList.remove("on"); };
    [bSpeak, bCopy, bSave, bBack].forEach(function (b) { acts.appendChild(b); });
    box.appendChild(acts);
    box.classList.add("on");
  }

  function camShotPlus() {
    if (camBusy) return;
    var data = grabFrame();
    if (!data) return;
    camBusy = true;
    var shoot = $("camShoot");
    var old = shoot.textContent;
    shoot.textContent = "بقرا…";
    if (!camAuto) camFreeze(data);
    getWorker().then(function (w) {
      return w.recognize(data).then(function (out) { return (out && out.data && out.data.text) || ""; });
    }).then(function (text) {
      text = (text || "").replace(/[ \t]+\n/g, "\n").replace(/\n{2,}/g, "\n").trim();
      if (!text) {
        var box = $("camRes");
        if (box) { box.innerHTML = ""; box.appendChild(el("div", "big", "مش شايف نص — قرّب الكاميرا من الورقة وثبّتها")); box.classList.add("on"); }
        return;
      }
      autoPairFor(text);
      return translateAll(S.src, S.tgt, text).then(function (r) {
        camResult(text, r.text, !!RTL[S.tgt]);
        if (!camAuto) speak(r.text, S.tgt);
      });
    }).catch(function () {
      toast("مش قادر أقرا اللقطة دي، جرّب تاني");
    }).then(function () {
      camBusy = false; shoot.textContent = old || "اقرا وترجم";
    });
  }

  /* ============================================================
     2) ترجمة PDF كامل مع الحفاظ على الشكل
     ============================================================ */
  var pdf = { running: false, cancel: false };

  function pdfPanel(show, msg, pct) {
    var p = $("pdfProg");
    if (!p) return;
    p.hidden = !show;
    if (msg != null) $("pdfMsg").textContent = msg;
    if (pct != null) $("pdfBarIn").style.width = Math.max(0, Math.min(100, pct)) + "%";
  }

  function pdfjsLoad() {
    return loadScript("https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.min.js").then(function () {
      window.pdfjsLib.GlobalWorkerOptions.workerSrc = "https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.worker.min.js";
    });
  }

  function buildLines(items, pageH) {
    var lines = [];
    items.forEach(function (it) {
      var s = (it.str || "");
      if (!s || !s.trim()) return;
      var tr = it.transform || [1, 0, 0, 1, 0, 0];
      var x = tr[4], y = tr[5];
      var h = Math.abs(it.height || tr[3] || 10) || 10;
      var w = Math.abs(it.width || 0);
      var line = null;
      for (var i = 0; i < lines.length; i++) {
        var L = lines[i];
        if (Math.abs(L.y - y) <= Math.max(2.2, h * 0.45)) { line = L; break; }
      }
      if (!line) { line = { y: y, h: h, parts: [] }; lines.push(line); }
      line.parts.push({ x: x, w: w, s: s });
      line.h = Math.max(line.h, h);
    });
    /* نقسم السطر لأجزاء لو فيه فراغ كبير (خلايا جدول / أعمدة) */
    var outLines = [];
    lines.forEach(function (L) {
      L.parts.sort(function (a, b) { return a.x - b.x; });
      var run = [], prevEnd = null;
      var flush = function () {
        if (!run.length) return;
        var text = "", pe = null;
        run.forEach(function (p) {
          if (pe != null && p.x - pe > Math.max(1, L.h * 0.22) && !/\s$/.test(text) && !/^\s/.test(p.s)) text += " ";
          text += p.s;
          pe = p.x + p.w;
        });
        var t = text.replace(/\s{2,}/g, " ").trim();
        if (t) {
          outLines.push({
            y: L.y, h: L.h, text: t,
            x: Math.min.apply(null, run.map(function (p) { return p.x; })),
            x2: Math.max.apply(null, run.map(function (p) { return p.x + p.w; }))
          });
        }
        run = [];
      };
      L.parts.forEach(function (p) {
        if (prevEnd != null && p.x - prevEnd > Math.max(9, L.h * 1.25)) flush();
        run.push(p);
        prevEnd = p.x + p.w;
      });
      flush();
    });
    return outLines.sort(function (a, b) { return b.y - a.y; });
  }

  function groupParas(lines) {
    var paras = [];
    var cur = null;
    lines.forEach(function (L) {
      var joinable = cur && (cur.yLast - L.y) < cur.h * 2.0 &&
        Math.abs(L.x - cur.x) < Math.max(18, cur.h * 2.2) &&
        L.h > cur.h * 0.6 && L.h < cur.h * 1.7 &&
        cur.lines.length < 9;
      if (joinable) {
        cur.lines.push(L);
        cur.yLast = L.y;
        cur.text += (cur.text.length ? " " : "") + L.text;
        cur.x2 = Math.max(cur.x2, L.x2);
      } else {
        cur = { x: L.x, x2: L.x2, h: L.h, yLast: L.y, yFirst: L.y, lines: [L], text: L.text };
        paras.push(cur);
      }
    });
    paras.forEach(function (p) {
      p.yTop = p.yFirst + p.h * 0.82;
      p.yBottom = p.yLast - p.h * 0.26;
      p.w = Math.max(8, p.x2 - p.x);
      p.hh = Math.max(6, p.yTop - p.yBottom);
      p.text = p.text.replace(/\s{2,}/g, " ").trim();
    });
    return paras.filter(function (p) { return /[\p{L}]/u.test(p.text) && p.text.length > 1; });
  }

  function wrapCtx(ctx, text, maxW) {
    var words = (text || "").split(/\s+/).filter(function (w) { return w; });
    var lines = [], cur = "";
    words.forEach(function (w) {
      var t = cur ? cur + " " + w : w;
      if (ctx.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; }
      else cur = t;
    });
    if (cur) lines.push(cur);
    return lines.length ? lines : [text || ""];
  }

  function sampleBg(ctx, x, y, w, h) {
    try {
      var px = ctx.getImageData(Math.max(0, Math.round(x - 3)), Math.max(0, Math.round(y + h / 2)), 1, 1).data;
      return rgbToHex(px[0], px[1], px[2]);
    } catch (e) { return "#FFFFFF"; }
  }

  function drawPara(ctx, p, translated, scale, pageHpt, bold) {
    var x = p.x * scale, w = p.w * scale;
    var top = (pageHpt - p.yTop) * scale;
    var h = Math.max(6, (p.yTop - p.yBottom) * scale);
    var bg = sampleBg(ctx, x, top, w, h);
    ctx.fillStyle = bg;
    ctx.fillRect(x - 1, top - 1, w + 2, h + 2);
    if (!translated) return;
    var ink = luma(bg) < 120 ? "#F3F6FA" : "#12283D";
    var rtl = !!RTL[S.tgt];
    var size = p.h * scale * 0.94;
    var lines = [];
    for (var k = 0; k < 10; k++) {
      ctx.font = (bold ? "700 " : "400 ") + size.toFixed(1) + "px Cairo, system-ui, sans-serif";
      lines = wrapCtx(ctx, translated, w);
      if (lines.length * size * 1.2 <= h + size * 0.55 || size <= p.h * scale * 0.55) break;
      size *= 0.93;
    }
    ctx.fillStyle = ink;
    ctx.direction = rtl ? "rtl" : "ltr";
    ctx.textAlign = rtl ? "right" : "left";
    ctx.textBaseline = "alphabetic";
    var ax = rtl ? x + w : x;
    var lh = size * 1.2;
    for (var i = 0; i < lines.length; i++) {
      var by = top + size * 0.96 + i * lh;
      if (by > top + h + lh) break;
      ctx.fillText(lines[i], ax, by);
    }
  }

  function canvasToPage(canvas, pw, ph) {
    if (!pw) pw = canvas.width;
    if (!ph) ph = canvas.height;
    var dataUrl = canvas.toDataURL("image/jpeg", 0.86);
    var b = atob(dataUrl.split(",")[1]);
    var bytes = new Uint8Array(b.length);
    for (var i = 0; i < b.length; i++) bytes[i] = b.charCodeAt(i);
    return { bytes: bytes, px: canvas.width, py: canvas.height, pw: pw, ph: ph, iw: pw, ih: ph, ix: 0, iy: 0 };
  }

  /* ترجمة مجموعة فقرات في طلب واحد — أسرع بكتير للملفات الطويلة */
  function translateBatch(texts, sl, tl) {
    var out = [], i = 0;
    function step() {
      if (pdf.cancel) return Promise.reject(new Error("cancel"));
      if (i >= texts.length) return Promise.resolve(out);
      var chunk = [], len = 0;
      while (i < texts.length && chunk.length < 10 && len + texts[i].length < 1600) {
        chunk.push(texts[i]); len += texts[i].length + 1; i++;
      }
      var oneByOne = function () {
        var seq = Promise.resolve();
        chunk.forEach(function (t) {
          seq = seq.then(function () {
            return translateOne(sl, tl, t).then(function (r) { out.push((r.text || "").trim()); })
              .catch(function () { out.push(""); });
          });
        });
        return seq.then(step);
      };
      return gtx(sl, tl, chunk.join("\n")).then(function (r) {
        var parts = (r.text || "").split("\n").map(function (x) { return x.trim(); });
        if (parts.length === chunk.length) { parts.forEach(function (x) { out.push(x); }); return step(); }
        return oneByOne();
      }).catch(oneByOne);
    }
    return step();
  }

  /* يرجع كل صفحة كـ canvas مترجم — مفصولة عن التنزيل عشان تتنضف لوحدها */
  function renderPdfPages(file, onProgress) {
    var report = onProgress || function () { };
    var pdfDoc = null, canvases = [], texts = [], sizes = [], imgPages = 0, failedParas = 0;
    return pdfjsLoad().then(function () {
      return file.arrayBuffer();
    }).then(function (buf) {
      return window.pdfjsLib.getDocument({ data: buf }).promise;
    }).then(function (doc) {
      pdfDoc = doc;
      return doc.numPages;
    }).then(function (nPages) {
      var chain = Promise.resolve();
      for (var n = 1; n <= nPages; n++) {
        (function (n) {
          chain = chain.then(function () {
            if (pdf.cancel) throw new Error("cancel");
            report("صفحة " + n + " من " + nPages + " — بقرا الشكل…", ((n - 1) / nPages) * 100);
            return pdfDoc.getPage(n).then(function (page) {
              var vp1 = page.getViewport({ scale: 1 });
              var scale = Math.min(2, 1500 / vp1.width);
              var vp = page.getViewport({ scale: scale });
              var canvas = document.createElement("canvas");
              canvas.width = Math.round(vp.width);
              canvas.height = Math.round(vp.height);
              var ctx = canvas.getContext("2d");
              ctx.fillStyle = "#FFFFFF";
              ctx.fillRect(0, 0, canvas.width, canvas.height);
              return page.render({ canvasContext: ctx, viewport: vp }).promise.then(function () {
                return page.getTextContent();
              }).then(function (tc) {
                var lines = buildLines(tc.items || [], vp1.height);
                var paras = groupParas(lines);
                if (!paras.length) {
                  imgPages++;
                  canvases.push(canvas);
                  sizes.push([vp1.width, vp1.height]);
                  return;
                }
                if (n === 1) autoPairFor(paras.map(function (p) { return p.text; }).join(" ").slice(0, 600));
                report("صفحة " + n + " من " + nPages + " — بترجم " + paras.length + " فقرة…", ((n - 1) / nPages) * 100);
                var hs = paras.map(function (p) { return p.h; }).sort(function (a, b) { return a - b; });
                var median = hs[Math.floor(hs.length / 2)] || 10;
                return translateBatch(paras.map(function (p) { return p.text; }), S.src, S.tgt).then(function (trs) {
                  paras.forEach(function (p, k) {
                    var t = (trs[k] || "").replace(/\s+/g, " ").trim();
                    if (!t) { failedParas++; return; }
                    drawPara(ctx, p, t, scale, vp1.height, p.h > median * 1.18);
                    texts.push(t);
                  });
                  canvases.push(canvas); sizes.push([vp1.width, vp1.height]);
                  report("صفحة " + n + " من " + nPages + " خلصت", (n / nPages) * 100);
                });
              });
            });
          });
        })(n);
      }
      return chain.then(function () {
        return { canvases: canvases, texts: texts, sizes: sizes, imgPages: imgPages, failedParas: failedParas, pages: nPages };
      });
    });
  }

  function translatePdfFull(file) {
    if (!file || pdf.running) return;
    if (!navigator.onLine) { toast("ترجمة الملف محتاجة نت"); return; }
    if (S.src === S.tgt) { toast("اختار لغتين مختلفين الأول"); return; }
    pdf.running = true; pdf.cancel = false;
    pdfPanel(true, "بفتح الملف…", 2);
    var fileName = file.name || "document";
    return renderPdfPages(file, function (msg, pct) { pdfPanel(true, msg, pct); }).then(function (res) {
      if (pdf.cancel) throw new Error("cancel");
      pdfPanel(true, "بجهز ملف الـPDF…", 98);
      return res;
    }).then(function (res) {
      /* نحوّل كل canvas لصفحة PDF بنفس مقاس الصفحة الأصلي */
      var outPages = [];
      res.canvases.forEach(function (c, i) {
        outPages.push(canvasToPage(c, res.sizes ? res.sizes[i][0] : c.width, res.sizes ? res.sizes[i][1] : c.height));
      });
      var bytes = pdfBytes(outPages);
      var blob = new Blob([bytes], { type: "application/pdf" });
      var a = document.createElement("a");
      var base = fileName.replace(/\.pdf$/i, "");
      a.href = URL.createObjectURL(blob);
      a.download = base + "-targemo.pdf";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 8000);
      S.text = "(ملف: " + fileName + ")";
      S.out = res.texts.join("\n").trim();
      if (S.out) { renderOut(); pushHistory(); }
      var msg = "خلصت — " + res.pages + " صفحة اتحولت ونزلت على جهازك";
      if (res.imgPages) msg += " · " + res.imgPages + " صفحة صور سبتها زي ما هي";
      if (res.failedParas) msg += " · " + res.failedParas + " فقرة الخدمة رفضتها";
      toast(msg);
      pdfPanel(false);
    }).catch(function (e) {
      pdfPanel(false);
      toast(e && e.message === "cancel" ? "اتلغت الترجمة" : "مش قادر أترجم الملف ده — جرّب ملف تاني");
    }).then(function () {
      pdf.running = false; pdf.cancel = false;
    });
  }

  /* ============================================================
     3) القاموس — مراجعة + إضافة يدوية + حفظ تلقائي للكلمات
     ============================================================ */
  var rev = { list: [], i: 0, shown: false, ok: 0, no: 0 };

  function dictTab(which) {
    var list = $("dictListWrap"), revw = $("dictRevWrap");
    if (!list || !revw) return;
    var isList = which === "list";
    list.hidden = !isList;
    revw.hidden = isList;
    $("dtabList").classList.toggle("on", isList);
    $("dtabRev").classList.toggle("on", !isList);
    if (!isList) startReview();
  }

  function startReview() {
    var pool = S.dict.slice();
    for (var i = pool.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = pool[i]; pool[i] = pool[j]; pool[j] = t;
    }
    rev = { list: pool.slice(0, Math.min(12, pool.length)), i: 0, shown: false, ok: 0, no: 0 };
    renderReview();
  }

  function renderReview() {
    var box = $("dictRevWrap");
    if (!box) return;
    box.innerHTML = "";
    if (!S.dict.length) {
      box.appendChild(el("div", "empty", "القاموس فاضي — احفظ كلمات الأول (من الترجمة أو بإضافة كلمة) وبعدين راجعها هنا"));
      return;
    }
    if (rev.i >= rev.list.length) {
      var done = el("div", "revcard");
      done.appendChild(el("div", "rw", "خلصت المراجعة 🎉"));
      done.appendChild(el("div", "rh", "عرفت " + rev.ok + " · محتاجة مراجعة " + rev.no));
      box.appendChild(done);
      var again = el("div", "revbtns");
      var b = el("button", "go", "مراجعة تانية");
      b.onclick = startReview;
      again.appendChild(b);
      box.appendChild(again);
      return;
    }
    var d = rev.list[rev.i];
    var card = el("div", "revcard");
    card.appendChild(el("div", "rh", "الكلمة " + (rev.i + 1) + " من " + rev.list.length));
    card.appendChild(el("div", "rw", d.w));
    if (rev.shown) {
      var t = el("div", "rt", d.t);
      t.setAttribute("dir", RTL[d.tl] ? "rtl" : "ltr");
      card.appendChild(t);
      var sp = el("button", "mini", "🔊 اسمع");
      sp.style.margin = "6px auto 0";
      sp.onclick = function () { speak(d.t, d.tl); };
      card.appendChild(sp);
    } else {
      card.appendChild(el("div", "rh", "افتكر معناها… بعدين اكشف"));
    }
    box.appendChild(card);

    var btns = el("div", "revbtns");
    if (!rev.shown) {
      var show = el("button", "go", "اكشف الترجمة");
      show.onclick = function () { rev.shown = true; renderReview(); };
      btns.appendChild(show);
    } else {
      var no = el("button", "mini", "✗ مش عارفها");
      no.style.flex = "1";
      no.onclick = function () {
        d.lvl = 0; saveDict(); rev.no++; rev.i++; rev.shown = false; renderReview();
      };
      var yes = el("button", "go", "✓ عرفتها");
      yes.onclick = function () {
        d.lvl = Math.min(5, (d.lvl || 0) + 1); saveDict(); rev.ok++; rev.i++; rev.shown = false; renderReview();
      };
      btns.appendChild(no); btns.appendChild(yes);
    }
    box.appendChild(btns);
    var prog = el("div", "revprog", "✓ " + rev.ok + " · ✗ " + rev.no);
    box.appendChild(prog);
  }

  function addWordManual() {
    var w = ($("dwInput").value || "").trim();
    var t = ($("dtInput").value || "").trim();
    if (!w || !t) { toast("اكتب الكلمة وترجمتها"); return; }
    var sl = (S.src === "auto" ? (S.detected || "ar") : S.src);
    var dup = S.dict.some(function (d) { return d.w === w && d.tl === S.tgt; });
    if (dup) { toast("الكلمة دي موجودة بالفعل"); return; }
    S.dict.unshift({ w: w.slice(0, 120), t: t.slice(0, 160), sl: sl, tl: S.tgt, ts: Date.now(), lvl: 0, manual: true });
    saveDict(); renderDict();
    $("dwInput").value = ""; $("dtInput").value = "";
    toast("اتحفظت في قاموسي 📖");
  }

  /* حفظ تلقائي: أي ترجمة قصيرة (٣ كلمات أو أقل) تتحفظ في القاموس */
  var _pushHistory = window.pushHistory;
  window.pushHistory = function () {
    try {
      var w = (S.text || "").trim(), t = (S.out || "").trim();
      var wc = w ? w.split(/\s+/).length : 0;
      if (w && t && wc > 0 && wc <= 3 && w.length <= 60 && t.length <= 90) {
        var sl = (S.src === "auto" ? (S.detected || "ar") : S.src);
        var exists = S.dict.some(function (d) { return d.w === w && d.tl === S.tgt; });
        if (!exists) {
          S.dict.unshift({ w: w, t: t, sl: sl, tl: S.tgt, ts: Date.now(), lvl: 0, auto: true });
          saveDict();
          if (typeof renderDict === "function") renderDict();
        }
      }
    } catch (e) { }
    return _pushHistory.apply(this, arguments);
  };

  /* ============================================================
     4) ترجمة الكلام — اتكلم والكلام يتترجم ويتسمع على طول
     ============================================================ */
  var v = { rec: null, on: false, autoSpeak: true, base: "" };

  function vState(txt, listening) {
    var s = $("vState");
    if (s) s.textContent = txt || "";
    var b = $("vMic");
    if (b) b.classList.toggle("rec", !!listening);
    var p = $("vPair");
    if (p) p.textContent = (S.src === "auto" ? "اكتشاف تلقائي" : nameOf(S.src)) + " → " + nameOf(S.tgt);
  }

  function vShow(which, txt, dir) {
    var box = $(which === "src" ? "vSrcText" : "vOutText");
    if (!box) return;
    box.textContent = txt || "…";
    box.setAttribute("dir", dir ? "rtl" : "ltr");
  }

  function vLog(q, a) {
    var box = $("vLog");
    if (!box) return;
    var ph = box.querySelector(".empty");
    if (ph) ph.remove();
    var row = el("div", "vrow");
    row.appendChild(el("div", "q", q));
    var aa = el("div", "a", a);
    aa.setAttribute("dir", RTL[S.tgt] ? "rtl" : "ltr");
    row.appendChild(aa);
    box.insertBefore(row, box.firstChild);
    while (box.children.length > 20) box.removeChild(box.lastChild);
  }

  function vStop() {
    v.on = false;
    if (v.rec) { try { v.rec.onend = null; v.rec.stop(); } catch (e) { } v.rec = null; }
    vState("اتوقفت — دوس المايك تاني عشان تكمل", false);
  }

  function vStart() {
    var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) { toast("الترجمة الصوتية مش مدعومة في المتصفح ده — افتح التطبيق في كروم"); return; }
    if (!navigator.onLine) { toast("تحويل الكلام لنص محتاج نت"); return; }
    v.on = true;
    vState("بسمعك… اتكلم عادي", true);
    var lang = (S.src === "auto" || S.src === "ar") ? "ar-EG" : S.src;
    var r;
    try { r = new SR(); } catch (e) { toast("المايك مش شغال"); v.on = false; return; }
    r.lang = lang; r.continuous = true; r.interimResults = true; r.maxAlternatives = 1;
    var lastFinal = "";
    r.onresult = function (e) {
      var interim = "", final = "";
      for (var i = e.resultIndex; i < e.results.length; i++) {
        var res = e.results[i];
        if (res.isFinal) final += res[0].transcript; else interim += res[0].transcript;
      }
      if (interim) vShow("src", interim, !!RTL[(S.src === "auto" ? "ar" : S.src)]);
      if (final.trim()) {
        lastFinal = final.trim();
        vShow("src", lastFinal, !!RTL[(S.src === "auto" ? "ar" : S.src)]);
        vState("بترجم…", true);
        translateAll(S.src, S.tgt, lastFinal).then(function (out) {
          vShow("out", out.text, !!RTL[S.tgt]);
          vLog(lastFinal, out.text);
          if (v.autoSpeak) speak(out.text, S.tgt);
          vState("بسمعك… اتكلم عادي", v.on);
        }).catch(function () {
          vState("الخدمة مش بترد — جرّب تاني", v.on);
        });
      }
    };
    r.onerror = function (ev) {
      var code = ev && ev.error;
      if (code === "no-speech") return;
      if (code === "not-allowed" || code === "service-not-allowed") {
        vStop(); toast("لازم تسمح للمتصفح يستخدم المايك");
        return;
      }
      if (code === "network") { vState("محتاج نت لتحويل الكلام", v.on); return; }
    };
    r.onend = function () {
      if (!v.on) return;
      try { r.start(); } catch (e) { setTimeout(function () { if (v.on) vStart(); }, 400); }
    };
    v.rec = r;
    try { r.start(); } catch (e) { toast("المايك مش شغال"); v.on = false; vState("", false); }
  }

  /* ============================================================
     5) حزمة العبارات الأوفلاين
     ============================================================ */
  var P = window.TARGEMO_PHRASES || null;
  var phr = { lang: localStorage.getItem("targemo.phrLang") || "", cat: "" };

  function phrLangs() {
    if (!P) return [];
    return P.langs.map(function (c) { return [c, nameOf(c) || c]; });
  }

  function renderPhrases() {
    var box = $("phrBody");
    if (!box) return;
    if (!P) { box.innerHTML = '<div class="empty">حزمة العبارات مش محمّلة — افتح التطبيق مع نت مرة واحدة</div>'; return; }
    if (!phr.lang || P.langs.indexOf(phr.lang) < 0) phr.lang = (P.langs.indexOf(S.tgt) > -1 ? S.tgt : "en");
    if (!phr.cat) phr.cat = P.cats[0].id;
    box.innerHTML = "";

    var lrow = el("div", "phrlang");
    phrLangs().forEach(function (pair) {
      var b = el("button", "chip" + (pair[0] === phr.lang ? " act" : ""), pair[1]);
      b.onclick = function () { phr.lang = pair[0]; localStorage.setItem("targemo.phrLang", phr.lang); renderPhrases(); };
      lrow.appendChild(b);
    });
    box.appendChild(lrow);

    var crow = el("div", "phrcat");
    P.cats.forEach(function (c) {
      var b = el("button", "chip sm" + (c.id === phr.cat ? " act" : ""), c.name);
      b.onclick = function () { phr.cat = c.id; renderPhrases(); };
      crow.appendChild(b);
    });
    box.appendChild(crow);

    var cat = P.cats.filter(function (c) { return c.id === phr.cat; })[0] || P.cats[0];
    cat.items.forEach(function (it) {
      var row = el("div", "phritem");
      var txt = el("div", "pa");
      txt.appendChild(el("div", "par", it.ar));
      var tr = el("div", "ptr", it.t[phr.lang] || "");
      tr.setAttribute("dir", RTL[phr.lang] ? "rtl" : "ltr");
      txt.appendChild(tr);
      row.appendChild(txt);
      var sp = el("button", "mini", "🔊");
      sp.setAttribute("aria-label", "اسمع");
      sp.onclick = function () { speak(it.t[phr.lang] || it.ar, phr.lang); };
      var cp = el("button", "mini", "📋");
      cp.setAttribute("aria-label", "نسخ");
      cp.onclick = function () {
        copyText(it.t[phr.lang] || it.ar).then(function () { toast("اتنسخت ✓"); }).catch(function () { });
      };
      row.appendChild(sp); row.appendChild(cp);
      box.appendChild(row);
    });
  }

  /* ============================================================
     wiring
     ============================================================ */
  function wire() {
    /* modes: نص / محادثة / صوت */
    var mv = $("modeVoice");
    if (mv) {
      mv.onclick = function () {
        $("modeVoice").classList.add("on");
        $("modeText").classList.remove("on");
        $("modeChat").classList.remove("on");
        $("voiceMode").hidden = false;
        $("textMode").hidden = true;
        $("chatMode").hidden = true;
        vState(v.on ? "بسمعك… اتكلم عادي" : "دوس المايك واتكلم", v.on);
      };
    }
    ["modeText", "modeChat"].forEach(function (id) {
      var b = $(id);
      if (!b) return;
      b.addEventListener("click", function () {
        $("voiceMode").hidden = true;
        if (v.on) vStop();
      });
    });

    if ($("vMic")) $("vMic").onclick = function () { if (v.on) vStop(); else vStart(); };
    if ($("vSpeak")) $("vSpeak").onclick = function () { if (S.out) speak(S.out, S.tgt); else toast("مفيش ترجمة تتقري"); };
    if ($("vCopy")) $("vCopy").onclick = function () { if (S.out) copyText(S.out).then(function () { toast("اتنسخت ✓"); }).catch(function () { }); };
    if ($("vClear")) $("vClear").onclick = function () {
      vShow("src", "", false); vShow("out", "", false); $("vLog").innerHTML = ""; vState("دوس المايك واتكلم", false);
    };
    if ($("vAutoSpeak")) $("vAutoSpeak").onclick = function () {
      v.autoSpeak = !v.autoSpeak;
      this.classList.toggle("on", v.autoSpeak);
      this.textContent = v.autoSpeak ? "🔊 بيسمعك الترجمة: شغال" : "🔇 بيسمعك الترجمة: مقفول";
    };

    /* camera */
    if ($("camShoot")) $("camShoot").onclick = camShotPlus;
    if ($("camAutoBtn")) $("camAutoBtn").onclick = function () {
      var self = this;
      if (camTimer) { clearInterval(camTimer); camTimer = null; camAuto = false; self.classList.remove("on"); return; }
      camAuto = true; self.classList.add("on");
      camFreeze(null);
      $("camRes").classList.remove("on");
      camShotPlus();
      camTimer = setInterval(camShotPlus, 3800);
    };

    /* pdf full */
    if ($("pdfFullBtn")) $("pdfFullBtn").onclick = function () { $("docSheet").classList.remove("open"); $("pdfFullInput").click(); };
    if ($("pdfFullInput")) $("pdfFullInput").onchange = function () {
      var f = this.files && this.files[0];
      this.value = "";
      if (f) translatePdfFull(f);
    };
    if ($("pdfCancel")) $("pdfCancel").onclick = function () { pdf.cancel = true; pdfPanel(true, "بلاش… بوقف", 0); };

    /* dictionary */
    if ($("dtabList")) $("dtabList").onclick = function () { dictTab("list"); };
    if ($("dtabRev")) $("dtabRev").onclick = function () { dictTab("rev"); };
    if ($("dwAdd")) $("dwAdd").onclick = addWordManual;
    if ($("dwInput")) $("dwInput").addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); addWordManual(); } });
    if ($("dtInput")) $("dtInput").addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); addWordManual(); } });

    /* phrases */
    if ($("phrBtn")) $("phrBtn").onclick = function () { renderPhrases(); $("phrSheet").classList.add("open"); };
    if ($("phrBg")) $("phrBg").onclick = function () { $("phrSheet").classList.remove("open"); };

    /* keep the dict button opening the list tab */
    if ($("dictBtn")) $("dictBtn").addEventListener("click", function () { dictTab("list"); });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", wire);
  else wire();

  PLUS.renderPdfPages = renderPdfPages;
  PLUS.translatePdfFull = translatePdfFull;
  PLUS.renderPhrases = renderPhrases;
  PLUS.startReview = startReview;
  PLUS.dictTab = dictTab;
  PLUS.camShot = camShotPlus;
  window.TARGEMO_PLUS = PLUS;
})();
