(function () {
  "use strict";

  var params = new URLSearchParams(location.search);
  var QA_SHOT = params.get("screenshot") === "1";
  var QA_P = params.has("p") ? parseFloat(params.get("p")) : null;
  var reduced = params.get("reducedMotion") === "1" || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var coarse = window.matchMedia("(pointer: coarse)").matches;

  var N = 6;                 // chapters
  var R0 = 0.5, R1 = 0.98;   // part of a chapter where the blind is pulled down
  var MAX_CHAPTERS_PER_SEC = 0.9; // playback speed cap, so a hard flick still plays like film

  var stage = document.getElementById("stage");
  var frame = document.getElementById("frame");
  var spacer = document.getElementById("spacer");
  var top = document.getElementById("top");
  var bar = document.getElementById("bar");
  var cv = document.getElementById("avatar");
  var shadow = document.getElementById("avshadow");
  var cord = document.getElementById("cord");
  var ctx2d = cv.getContext("2d");
  var scenes = Array.prototype.slice.call(document.querySelectorAll(".scene"));
  var copies = Array.prototype.slice.call(document.querySelectorAll(".copy"));

  var SHIFT = [0, -22, 28, -30, 28, 0];            // portrait: which slice of each wide plate to show
  var LIGHT_TOP = [false, false, false, true, false, true];

  // ---- the avatar: three video clips, cut out of a green screen, drawn frame by frame --------
  // walk: 31-frame seamless loop. pull: 192 frames (rope appears at 67, he lets go at 147). wave: 72 frames.
  var SRC = 720, SRC_W = 370, CX0 = 170, FEET = 679 / 720;   // frame height, width of the cropped column, where it starts, where his feet land
  var COUNT = { walk: 31, pull: 192, wave: 72 };
  var FR = { walk: [], pull: [], wave: [] };
  ["walk", "pull", "wave"].forEach(function (k) {
    for (var i = 0; i < COUNT[k]; i++) {
      var im = new Image(); im.decoding = "async";
      im.onload = function () { needsDraw = true; };
      im.src = "/assets/avatar/v/" + k + "-" + i + ".webp";
      FR[k][i] = im;
    }
  });
  var ROPE_X = {"67":281,"68":281,"69":281,"70":281,"71":281,"72":279,"73":279,"74":279,"75":279,"76":279,"77":279,"78":279,"79":278,"80":279,"81":279,"82":279,"83":279,"84":279,"85":279,"86":279,"87":279,"88":281,"89":281,"90":281,"91":281,"92":282,"93":282,"94":283,"95":283,"96":284,"97":284,"98":285,"99":285,"100":286,"101":287,"102":287,"103":287,"104":287,"105":288,"106":288,"107":288,"108":287,"109":287,"110":287,"111":287,"112":287,"113":287,"114":287,"115":287,"116":287,"117":287,"118":288,"119":287,"120":289,"121":289,"122":289,"123":289,"124":289,"125":289,"126":289,"127":289,"128":289,"129":289,"130":289,"131":289,"132":289,"133":289,"134":288,"135":287,"136":287,"137":287,"138":287,"139":287,"140":287,"141":286,"142":283,"143":279,"144":273,"145":267,"146":259,"147":249};   // rope x in frame pixels, per pull frame
  // fist height (frame pixels) at key moments of the pull, read from the footage
  var FIST = [[55, 95], [67, 100], [80, 136], [90, 200], [100, 270], [110, 320], [120, 380], [130, 430], [140, 450], [147, 455]];
  var F_ROPE0 = 67, F_LETGO = 147, F_END = 175, F_START = 24, ROPE_LEN = 90;
  var U_REACH = 0.12, U_PULL = 0.62;               // how the pull scroll is split: reach, pull hand over hand, let go and fall

  // ---- sound: synthesised in the browser, no files, off until the visitor opts in ----
  var Sound = (function () {
    var ctx, master, beds = {}, on = false, lastIdx = -1;
    var btn = document.getElementById("sound");
    var BED_FOR = [
      { rain: 0.5, hum: 0.25 },            // cover: rain on the window
      { rain: 0.2, hum: 0.5 },             // studio: room tone
      { rain: 0.4, hum: 0.2 },             // lane: wet street
      { wind: 0.5 },                       // hill: wind
      { hum: 0.7 },                        // workbench: low hum
      { pad: 0.6, wind: 0.15 }             // dawn: soft chord
    ];
    function noiseBuf() {
      var len = ctx.sampleRate * 3, b = ctx.createBuffer(1, len, ctx.sampleRate), d = b.getChannelData(0), last = 0;
      for (var i = 0; i < len; i++) { var w = Math.random() * 2 - 1; last = (last + 0.02 * w) / 1.02; d[i] = w * 0.6 + last * 6; }
      return b;
    }
    function build() {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      master = ctx.createGain(); master.gain.value = 0; master.connect(ctx.destination);
      var nb = noiseBuf();
      function noise(type, freq, q) {
        var s = ctx.createBufferSource(); s.buffer = nb; s.loop = true;
        var f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; if (q) f.Q.value = q;
        var g = ctx.createGain(); g.gain.value = 0;
        s.connect(f); f.connect(g); g.connect(master); s.start(); return { g: g, f: f };
      }
      beds.rain = noise("highpass", 1800); beds.rain.f.Q.value = 0.4;
      beds.wind = noise("lowpass", 520, 0.7);
      var lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = 0.12; lg.gain.value = 220;
      lfo.connect(lg); lg.connect(beds.wind.f.frequency); lfo.start();
      // low hum: two soft sines
      var hg = ctx.createGain(); hg.gain.value = 0; hg.connect(master); beds.hum = { g: hg };
      [55, 82.5].forEach(function (fr, i) { var o = ctx.createOscillator(); o.type = "sine"; o.frequency.value = fr; var og = ctx.createGain(); og.gain.value = i ? 0.15 : 0.3; o.connect(og); og.connect(hg); o.start(); });
      // dawn pad: open fifth, slow swell
      var pg = ctx.createGain(); pg.gain.value = 0; pg.connect(master); beds.pad = { g: pg };
      [261.6, 392, 523.3].forEach(function (fr, i) { var o = ctx.createOscillator(); o.type = "sine"; o.frequency.value = fr; o.detune.value = i * 3; var og = ctx.createGain(); og.gain.value = 0.07; o.connect(og); og.connect(pg); o.start(); });
    }
    function mix(idx) {
      if (!ctx) return;
      var want = BED_FOR[idx] || {};
      Object.keys(beds).forEach(function (k) {
        var v = (want[k] || 0) * 0.16;
        beds[k].g.gain.cancelScheduledValues(ctx.currentTime);
        beds[k].g.gain.setTargetAtTime(v, ctx.currentTime, 0.9);
      });
    }
    function whoosh() {
      if (!ctx || !on) return;
      var s = ctx.createBufferSource(); s.buffer = noiseBuf();
      var f = ctx.createBiquadFilter(); f.type = "bandpass"; f.Q.value = 0.9;
      var g = ctx.createGain(), t = ctx.currentTime;
      f.frequency.setValueAtTime(300, t); f.frequency.exponentialRampToValueAtTime(2600, t + 0.9);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.09, t + 0.3); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.1);
      s.connect(f); f.connect(g); g.connect(master); s.start(t); s.stop(t + 1.2);
    }
    function blip() {
      if (!ctx || !on) return;
      var o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime;
      o.type = "sine"; o.frequency.setValueAtTime(660, t); o.frequency.exponentialRampToValueAtTime(990, t + 0.08);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.05, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
      o.connect(g); g.connect(master); o.start(t); o.stop(t + 0.16);
    }
    function set(v) {
      on = v;
      if (v && !ctx) build();
      if (ctx) { if (v) ctx.resume(); master.gain.setTargetAtTime(v ? 1 : 0, ctx.currentTime, 0.25); if (v) mix(Math.max(lastIdx, 0)); }
      btn.setAttribute("aria-pressed", v ? "true" : "false");
      btn.textContent = v ? "Sound on" : "Sound off";
      try { localStorage.setItem("sound", v ? "1" : "0"); } catch (e) {}
    }
    btn.addEventListener("click", function () { set(!on); blip(); });
    document.addEventListener("click", function (e) { if (e.target.closest && e.target.closest(".btn") && e.target !== btn) blip(); });
    return {
      chapter: function (i) { if (i === lastIdx) return; var first = lastIdx < 0; lastIdx = i; if (!first) whoosh(); mix(i); }
    };
  })();



  // ---- build layer sources ------------------------------------------------------
  var imgs = [];
  scenes.forEach(function (sc, i) {
    var layers = {};
    ["scene", "mid", "near"].forEach(function (k) {
      var el = sc.querySelector(".z-" + k);
      if (!el) return;
      var img = el.querySelector("img");
      if (img && img.dataset.src) {
        var base = "/assets/layers/" + img.dataset.src;
        img.sizes = "max(108vw, 192dvh)";
        img.srcset = base + "-1920.webp 1920w, " + base + "-3840.webp 3840w";
        img.src = base + "-1920.webp";
        img.addEventListener("error", function () { el.style.display = "none"; });
      }
      if (img) imgs.push(img);
      layers[k] = el;
    });
    var t = sc.querySelector(".z-title");
    if (t) layers.title = t;
    sc._layers = layers;
  });

  // ---- state ----------------------------------------------------------------------
  var target = 0, p = 0, lastNow = 0, needsDraw = true, lastKey = "";
  var mx = 0, my = 0, tmx = 0, tmy = 0;
  var vw = 0, vh = 0, spacerH = 0;
  var S = 0, cTop = 0, cLeft = 0, K = 1, dprc = 1;   // avatar square size, its position, and screen px per frame px
  var walkPh = 0, prevP = 0;

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function ease(t) { return t * t * (3 - 2 * t); }
  function lerp(a, b, t) { return a + (b - a) * t; }

  function measure() {
    vw = window.innerWidth; vh = window.innerHeight;
    spacerH = spacer.offsetHeight;
    var portrait = vw / vh < 1;
    var figH = vh * (portrait ? 0.46 : 0.64);          // his height on screen
    S = Math.round(figH * SRC / 600);                // the whole frame, figure is 600 of 720 px
    K = S / SRC;
    dprc = Math.min(window.devicePixelRatio || 1, 2);
    var Sw = Math.round(S * SRC_W / SRC);
    cv.width = Math.round(Sw * dprc); cv.height = Math.round(S * dprc);
    var floorY = vh * (1 - 0.012);
    cTop = Math.round(floorY - FEET * S); cLeft = Math.round(vw / 2 - (SRC_W / 2) * K);
    cv.style.cssText = "width:" + Sw + "px;height:" + S + "px;left:" + cLeft + "px;top:" + cTop + "px";
    ctx2d.imageSmoothingEnabled = true; ctx2d.imageSmoothingQuality = "high";
    shadow.style.width = Math.round(S * 0.42) + "px";
    lastKey = ""; needsDraw = true;
  }

  function readScroll() {
    var max = Math.max(1, spacerH - vh);
    target = clamp(window.scrollY / max, 0, 1);
    if (QA_P !== null) target = clamp(QA_P, 0, 1);
  }

  function setT(el, x, y, s) {
    if (!el) return;
    el.style.transform = "translate3d(" + x.toFixed(1) + "px," + y.toFixed(1) + "px,0) scale(" + s.toFixed(4) + ")";
  }

  function fistY(f) {                                // frame pixels
    if (f <= FIST[0][0]) return FIST[0][1];
    for (var i = 1; i < FIST.length; i++) if (f <= FIST[i][0]) return lerp(FIST[i - 1][1], FIST[i][1], (f - FIST[i - 1][0]) / (FIST[i][0] - FIST[i - 1][0]));
    return FIST[FIST.length - 1][1];
  }
  function ropeX(f) {
    for (var d = 0; d < 40; d++) { var v = ROPE_X[Math.round(f) + d] || ROPE_X[Math.round(f) - d]; if (v) return v; }
    return 281;
  }

  function draw(img) {
    var key = img.src;
    if (key === lastKey && !needsDraw) return;
    lastKey = key; needsDraw = false;
    ctx2d.clearRect(0, 0, cv.width, cv.height);
    ctx2d.imageSmoothingEnabled = true; ctx2d.imageSmoothingQuality = "high";
    if (img.complete && img.naturalWidth) ctx2d.drawImage(img, 0, 0, cv.width, cv.height);
  }

  function render(now) {
    var c = p * N;
    var portrait = vw / vh < 1;
    var k = portrait ? 0.7 : 1;
    var t = (now || 0) / 1000;
    var sway = reduced ? 0 : 1;
    var FW = frame.offsetWidth, FH = frame.offsetHeight;
    var frameTop = vh / 2 - FH / 2;
    var pxm = reduced || coarse ? 0 : 1;
    var ox = mx * FW * 0.004 * pxm, oy = my * FH * 0.004 * pxm;

    stage.style.visibility = window.scrollY > spacerH + 40 && QA_P === null ? "hidden" : "visible";
    top.classList.toggle("on", p > 0.006 || window.scrollY > 40);
    if (top.classList.contains("on")) top.removeAttribute("inert"); else top.setAttribute("inert", "");
    top.classList.toggle("past-stage", window.scrollY > spacerH - vh * 0.6 && QA_P === null);

    var ch = clamp(Math.floor(c), 0, N - 1);   // chapter whose timeline we are in
    var d = c - ch;                           // 0..1 within it
    if (p >= 1) { ch = N - 1; d = 1; }
    var last = ch === N - 1;

    // ---- what he is doing, and where the blind's rail is --------------------------
    var barY = null, img, ropeAt = null;
    if (!last && d >= R0) {
      var u = clamp((d - R0) / (R1 - R0), 0, 1);
      var f = u < U_REACH ? lerp(F_START, F_ROPE0, u / U_REACH)
            : u < U_PULL ? lerp(F_ROPE0, F_LETGO, (u - U_REACH) / (U_PULL - U_REACH))
            : lerp(F_LETGO, F_END, (u - U_PULL) / (1 - U_PULL));
      img = FR.pull[clamp(Math.round(f), 0, COUNT.pull - 1)];
      if (f >= F_ROPE0 - 3 && f <= F_LETGO) {
        // the blind's rail rides down with his hands
        var barC = fistY(f) - ROPE_LEN;                         // rail height in frame pixels
        var yHere = cTop + barC * K;
        barY = lerp(-140, yHere, ease(clamp((f - (F_ROPE0 - 3)) / 6, 0, 1)));
        if (f >= F_ROPE0) ropeAt = cLeft + (ropeX(f) - CX0) * K;       // the rope runs up to a pulley above the screen
      } else if (f > F_LETGO) {
        // he lets go: the blind falls, smoothly, taking its cord with it
        var q = clamp((u - U_PULL) / (1 - U_PULL), 0, 1);
        var y0 = cTop + (fistY(F_LETGO) - ROPE_LEN) * K;
        barY = lerp(y0, vh + 180, q * q * (3 - 2 * q));
        if (u >= 1) barY = null;
      }
    } else if (last && d > 0.3) {                   // finale: he waves hello, scrubbed by scroll
      img = FR.wave[clamp(Math.round(clamp((d - 0.3) / 0.55, 0, 1) * (COUNT.wave - 1)), 0, COUNT.wave - 1)];
    } else {
      var standing = (ch === 0 && d < 0.06) || (!last && d > 0.44);
      if (standing) img = FR.pull[0];
      else {
        var ph = QA_P !== null || QA_SHOT ? (c * 4) % 1 : ((walkPh % 1) + 1) % 1;   // 0..1 round one walking cycle
        img = FR.walk[Math.floor(ph * COUNT.walk) % COUNT.walk];
      }
    }
    draw(img);

    // the rail (behind him) and the cord that hangs under it once he lets go
    if (barY === null || barY > vh + 170) bar.style.visibility = "hidden";
    else { bar.style.visibility = "visible"; bar.style.transform = "translate3d(-50%," + (barY - bar.offsetHeight * 0.724).toFixed(1) + "px,0) scaleY(0.58)"; }
    // the rope above the picture: the footage's rope reaches the top of the frame, this carries it on up to the top of the screen
    if (ropeAt !== null) cord.style.cssText = "visibility:visible;left:" + ropeAt.toFixed(1) + "px;top:0px;height:" + (cTop + 3).toFixed(1) + "px";
    else cord.style.visibility = "hidden";

    // ---- scenes: this one, plus the next one hanging behind the rail -------------
    for (var i = 0; i < N; i++) {
      var sc = scenes[i], L = sc._layers, di = c - i;
      var on = di > -0.5 && di < 1 && (i === 0 || i === ch || i === ch + 1);
      if (i === 0 && ch > 1) on = false;
      sc.style.visibility = on ? "visible" : "hidden";
      if (!on) continue;
      var clipB = 0;
      if (i === ch + 1) clipB = barY === null ? (!last && d >= R1 ? 0 : FH) : Math.max(0, FH - (barY - frameTop));
      sc.style.clipPath = i === ch + 1 ? "inset(0 0 " + clipB.toFixed(1) + "px 0)" : "none";
      sc.style.zIndex = i === ch + 1 ? 2 : 1;

      var life = clamp(di + 0.5, 0, 1.5);
      var dr = Math.sin(t * 0.5 + i) * sway;
      var dd = clamp(di, -0.5, 1);
      setT(L.scene, ox * 0.6 - dd * FW * 0.022 + dr * FW * 0.0012, -life * FH * 0.015 * k, 1.0 + life * 0.035);
      if (L.mid) setT(L.mid, -ox * 2.2 - dd * FW * 0.05, -life * FH * 0.04 * k, 1.0 + life * 0.05);
      if (L.near) setT(L.near, ox * 3.6 - dd * FW * 0.085 + Math.sin(t * 0.8 + i * 2) * sway * FW * 0.004, oy * 3 - life * FH * 0.05 * k, 1.0 + life * 0.06);
      if (i === 0 && L.title) {
        var ft = clamp((di - 0.02) / 0.3, 0, 1);
        L.title.style.opacity = (1 - ease(ft)).toFixed(3);
        setT(L.title, ox * 1.2, -ft * FH * 0.2, 1 + ft * 0.14);
      }
    }

    // ---- copy: reads while he walks, leaves before he reaches up -------------------
    for (var j = 0; j < N; j++) {
      var cp = copies[j], dj = c - j, a;
      if (j === 0) a = 1 - ease(clamp((dj - 0.02) / 0.12, 0, 1));
      else {
        a = ease(clamp((dj - 0.04) / 0.12, 0, 1));
        if (j < N - 1) a *= 1 - ease(clamp((dj - 0.4) / 0.1, 0, 1));
      }
      if (j === N - 1) a = ease(clamp((dj - 0.18) / 0.14, 0, 1));
      cp.style.opacity = a.toFixed(3);
      cp.style.transform = "translate3d(0," + ((1 - a) * 22).toFixed(1) + "px,0)";
      cp.classList.toggle("live", a > 0.4);
    }

    var activeIdx = clamp(Math.floor(c + 0.22), 0, N - 1);
    Sound.chapter(activeIdx);
    top.classList.toggle("light-bg", LIGHT_TOP[activeIdx] && !top.classList.contains("past-stage"));
    frame.style.setProperty("--shift", portrait ? SHIFT[activeIdx] + "vw" : "0vw");
  }

  function tick(now) {
    var dt = Math.min(0.1, (now - (lastNow || now)) / 1000); lastNow = now;
    if (reduced || QA_SHOT || QA_P !== null) p = target;
    else {
      var step = (target - p) * 0.09, cap = dt * MAX_CHAPTERS_PER_SEC / N;
      p += clamp(step, -cap, cap);
      if (Math.abs(target - p) < 0.00002) p = target;
    }
    mx += (tmx - mx) * 0.06; my += (tmy - my) * 0.06;
    // the walk is real video at 24 frames a second: it plays while the page is moving and holds when it stops
    var vel = dt > 0 ? (p - prevP) / dt * N : 0; prevP = p;
    var go = clamp(Math.abs(vel) / 0.1, 0, 1);
    walkPh += (vel >= 0 ? 1 : -1) * dt * (24 / COUNT.walk) * go;
    window.__dbg = { walkPh: walkPh, vel: vel, p: p };
    render(now);
    requestAnimationFrame(tick);
  }

  // ---- input --------------------------------------------------------------------
  window.addEventListener("scroll", readScroll, { passive: true });
  window.addEventListener("resize", function () { measure(); readScroll(); });
  if (!coarse && !reduced) {
    window.addEventListener("pointermove", function (e) {
      tmx = (e.clientX / window.innerWidth - 0.5) * 2;
      tmy = (e.clientY / window.innerHeight - 0.5) * 2;
    }, { passive: true });
  }
  document.querySelectorAll("[data-jump]").forEach(function (a) {
    a.addEventListener("click", function (e) { e.preventDefault(); window.scrollTo({ top: 0, behavior: reduced ? "auto" : "smooth" }); });
  });
  document.querySelectorAll("[data-jump-id]").forEach(function (a) {
    a.addEventListener("click", function (e) {
      var t = document.getElementById(a.getAttribute("data-jump-id"));
      if (!t) return;
      e.preventDefault();
      t.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
    });
  });
  var dlg = document.getElementById("contact-dialog");
  document.querySelectorAll("[data-open='contact']").forEach(function (b) {
    b.addEventListener("click", function () { if (dlg.showModal) dlg.showModal(); else dlg.setAttribute("open", ""); });
  });
  dlg.addEventListener("click", function (e) { if (e.target === dlg) dlg.close(); });

  // ---- boot -----------------------------------------------------------------------
  function ready(img) {
    return new Promise(function (res) {
      if (img.complete && img.naturalWidth > 0) return res();
      img.addEventListener("load", res, { once: true });
      img.addEventListener("error", res, { once: true });
      setTimeout(res, 8000);
    });
  }
  function done() {
    document.body.dataset.ready = "true";
    if (QA_SHOT) document.getElementById("stage-loader").style.display = "none";
    requestAnimationFrame(function () { requestAnimationFrame(function () { document.body.id = "screenshot-ready"; }); });
    imgs.slice(3).forEach(function (im) { if (im.decode) im.decode().catch(function () {}); });
  }

  measure(); readScroll();
  if (QA_P !== null) p = target;
  var firstImgs = Array.prototype.slice.call(scenes[0].querySelectorAll("img"));
  // the first screen needs only the standing frame and the walk loop; the pull and wave stream in behind it
  var need = firstImgs.concat(FR.walk, [FR.pull[0]]);
  if (QA_SHOT || QA_P !== null) need = need.concat(FR.pull, FR.wave);   // deterministic captures wait for everything
  Promise.all(need.map(ready).concat(document.fonts && document.fonts.ready ? [document.fonts.ready] : [])).then(function () { measure(); done(); });
  requestAnimationFrame(tick);
})();
