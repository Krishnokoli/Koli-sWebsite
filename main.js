/* =========================================================
   KOLI — interaction layer
   ========================================================= */
(function () {
  "use strict";
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const smooth = (x, a, b) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const reduce = window.matchMedia("(prefers-reduced-motion:reduce)").matches;
  const coarse = window.matchMedia("(pointer:coarse)").matches;

  const hero   = document.querySelector(".hero");
  const stage  = document.querySelector(".hero-stage");
  const nameEl = document.querySelector(".hero-name");
  const scrim  = document.querySelector(".hero-scrim");
  const hint   = document.querySelector(".hero-hint");

  /* hero hint: alternate between a playful nudge and the real instruction */
  const hintTxt = document.getElementById("hero-hint-txt");
  if (hintTxt) {
    const hintMsgs = [
      "move your cursor around",
      "press &amp; hold the art &middot; scroll to enter",
    ];
    let hintI = 0;
    setInterval(() => {
      hintTxt.classList.add("swapping");
      setTimeout(() => {
        hintI = (hintI + 1) % hintMsgs.length;
        hintTxt.innerHTML = hintMsgs[hintI];
        hintTxt.classList.remove("swapping");
      }, 450);
    }, 3200);
  }
  const topbar = document.querySelector(".topbar");
  const entryToggle = document.querySelector(".entry-view-toggle");
  const strips = Array.from(document.querySelectorAll(".pstrip"));
  const contact = document.querySelector(".contact");
  const introEl = document.querySelector(".hero-intro");
  const pathEl = document.querySelector(".hero-path");
  const introSteps = Array.from(document.querySelectorAll(".hero-intro [data-s]")).map((el) => ({
    el, s: parseFloat(el.dataset.s), d: parseFloat(el.dataset.d || "0.3"), fx: el.dataset.fx || "",
  }));
  const backOut = (x) => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); };

  function onScroll() {
    const vh = window.innerHeight;
    if (entryToggle) entryToggle.classList.toggle("is-away", window.scrollY > vh * 0.85);
    if (document.documentElement.classList.contains("agent-view")) {
      topbar.classList.add("show");
      return;
    }
    const vw = window.innerWidth;

    // ---- hero reveal ----
    // Measured in viewport heights scrolled: the eyes blur as Koli fades in,
    // Koli holds, then lifts away as the intro (headline, photo, boxes)
    // scrolls up over the still-blurred eyes.
    const s = window.scrollY / Math.max(1, vh);
    const p = clamp(s / 1.1, 0, 1);
    stage.style.setProperty("--art-blur", (p * 15).toFixed(2) + "px");
    stage.style.setProperty("--art-scale", (1 + p * 0.09).toFixed(3));
    const nin = smooth(s, 0.18, 0.66);
    const nout = smooth(s, 0.8, 1.08);
    nameEl.style.setProperty("--name-op", (nin * (1 - nout)).toFixed(3));
    nameEl.style.setProperty("--name-y", ((1 - nin) * 34 - nout * 60).toFixed(2) + "px");
    scrim.style.setProperty("--scrim-op", (nin * (0.92 + 0.05 * nout)).toFixed(3));
    hint.style.setProperty("--hint-op", (1 - smooth(p, 0.02, 0.18)).toFixed(3));

    // ---- hand-off: the intro lifts away and the resume timeline takes over ----
    if (introEl) {
      const out = smooth(s, 3.0, 3.35);
      introEl.style.opacity = (1 - out).toFixed(3);
      introEl.style.transform = out > 0 ? "translateY(" + (-out * 40).toFixed(1) + "px)" : "";
      introEl.style.visibility = out >= 1 ? "hidden" : "";
    }
    if (pathEl) {
      const pin = smooth(s, 3.3, 3.6);
      pathEl.style.opacity = pin.toFixed(3);
      pathEl.style.visibility = pin > 0 ? "visible" : "hidden";
      pathEl.style.pointerEvents = pin > 0.6 ? "auto" : "none";
    }

    // ---- pinned intro: the window pops in, the photo "loads", then the copy, then the boxes ----
    introSteps.forEach((st) => {
      const lin = clamp((s - st.s) / st.d, 0, 1);
      const el = st.el;
      if (st.fx === "window") {
        // rises from below and settles into its tilt with a small overshoot
        const e = backOut(lin);
        el.style.opacity = Math.min(1, lin * 4).toFixed(3);
        el.style.transform = "translateY(" + ((1 - e) * vh * 0.55).toFixed(1) + "px) rotate(" + (9 - 13 * e).toFixed(2) + "deg) scale(" + (0.86 + 0.14 * e).toFixed(4) + ")";
      } else if (st.fx === "load") {
        // the photo loads top-down, the way a real page paints
        const t = smooth(s, st.s, st.s + st.d);
        el.style.opacity = "1";
        el.style.clipPath = "inset(0 0 " + ((1 - t) * 100).toFixed(2) + "% 0)";
      } else if (st.fx === "bar") {
        const t = smooth(s, st.s, st.s + st.d);
        el.style.transform = "scaleX(" + t.toFixed(4) + ")";
        el.style.opacity = (1 - smooth(s, st.s + st.d, st.s + st.d + 0.12)).toFixed(3);
      } else {
        const t = smooth(s, st.s, st.s + st.d);
        el.style.opacity = t.toFixed(3);
        el.style.transform = "translateY(" + ((1 - t) * 26).toFixed(1) + "px)";
        el.style.pointerEvents = t > 0.6 ? "auto" : "none";
      }
    });

    topbar.classList.toggle("show", window.scrollY > vh * 0.85);
    // over the dark hero the difference blend is unreliable, so switch to plain light text
    topbar.classList.toggle("on-dark", window.scrollY < hero.offsetHeight - 60);

    if (!reduce) {
      // ---- horizontal parallax lines ----
      strips.forEach((s) => {
        const track = s.querySelector(".track");
        const speed = parseFloat(s.dataset.speed || "0.1");
        const r = s.getBoundingClientRect();
        const prog = (vh - r.top) / (vh + r.height);      // 0 enter -> 1 leave
        const base = -0.16 * vw;
        const delta = (prog - 0.5) * vw * speed * 3;
        track.style.transform = "translateX(" + (base + delta).toFixed(1) + "px)";
      });
    }
  }
  window.addEventListener("scroll", () => requestAnimationFrame(onScroll), { passive: true });
  window.addEventListener("resize", onScroll);
  onScroll();

  /* ---------- FIGMA multiplayer cursors (whole page) ---------- */
  const cursors = document.querySelector(".cursors");
  if (cursors && !coarse && !document.documentElement.classList.contains("agent-view")) {
    const you  = cursors.querySelector(".fcursor.you");
    const koli = cursors.querySelector(".fcursor.koli");
    const darkSecs = Array.from(document.querySelectorAll(".hero, .hscroll"));
    const TIPX = 3, TIPY = 2;                 // arrow-tip offset -> aligns hotspot to mouse
    let mx = innerWidth / 2, my = innerHeight / 2;   // real pointer
    let kx = innerWidth * 0.5, ky = innerHeight * 0.42;   // Koli's eased position (autonomous)
    let shown = false, t = 0;

    const show = () => {
      if (!shown) {
        shown = true;
        document.documentElement.classList.add("figcursor");
      }
      cursors.classList.add("on");
    };

    window.addEventListener("pointermove", (e) => {
      if (e.pointerType === "touch") return;
      mx = e.clientX; my = e.clientY; show();
    }, { passive: true });
    window.addEventListener("pointerdown", (e) => {
      if (e.pointerType === "touch") return;
      show();
    });
    document.addEventListener("mouseleave", () => cursors.classList.remove("on"));
    document.addEventListener("mouseenter", () => { if (shown) cursors.classList.add("on"); });

    /* ---- Koli moves like a real person on a Figma canvas ----
       Purposeful eased hops from point to point (quick to leave, soft to
       land), short dwells where it idles with a hair of jitter and the odd
       click, and now and then it slips off the edge of the screen entirely
       and wanders back in from a random side a moment later. */
    const rand  = (a, b) => a + Math.random() * (b - a);
    const ease  = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
    const now   = () => performance.now();

    const pickInside = () => {
      const m = 80;
      return [rand(m, innerWidth - m), rand(m, innerHeight - m)];
    };
    const pickNudge = () => {              // a small adjustment near current spot
      const m = 60, r = rand(40, 160), a = rand(0, Math.PI * 2);
      return [clamp(kx + Math.cos(a) * r, m, innerWidth - m),
              clamp(ky + Math.sin(a) * r, m, innerHeight - m)];
    };
    const pickOff = () => {                // a point safely beyond an edge
      const pad = 140, e = Math.floor(rand(0, 4));
      if (e === 0) return [rand(-pad, innerWidth + pad), -pad];
      if (e === 1) return [innerWidth + pad, rand(-pad, innerHeight + pad)];
      if (e === 2) return [rand(-pad, innerWidth + pad), innerHeight + pad];
      return [-pad, rand(-pad, innerHeight + pad)];
    };

    let sx = kx, sy = ky, ex = kx, ey = ky;       // move start / end
    let moveStart = now(), moveDur = 600;
    let state = "dwell", stateUntil = now() + 500;
    let targetOff = false, pressUntil = 0;

    const startMove = (tx, ty, off) => {
      sx = kx; sy = ky; ex = tx; ey = ty; targetOff = off;
      const dist = Math.hypot(ex - sx, ey - sy);
      // Fitts-ish: longer hops take longer, but speed isn't linear
      moveDur = clamp(200 + dist * 0.62, 260, 1150) * rand(0.85, 1.18);
      moveStart = now();
      state = "move";
    };

    (function tick() {
      const tn = now();

      if (state === "move") {
        const p = clamp((tn - moveStart) / moveDur, 0, 1);
        const e = ease(p);
        kx = sx + (ex - sx) * e;
        ky = sy + (ey - sy) * e;
        if (p >= 1) {
          kx = ex; ky = ey;
          if (targetOff) {
            state = "offscreen";
            stateUntil = tn + rand(7000, 18000);   // stay gone a good while
          } else {
            state = "dwell";
            stateUntil = tn + rand(650, 2400);
            if (Math.random() < 0.4) pressUntil = tn + rand(170, 340);  // a click
          }
        }
      } else if (state === "dwell") {
        if (tn >= stateUntil) {
          const roll = Math.random();
          if (roll < 0.32) startMove(...pickOff(), true);       // sometimes: duck back out
          else if (roll < 0.62) startMove(...pickNudge(), false); // small nudge
          else startMove(...pickInside(), false);              // keep working on-screen
        }
      } else if (state === "offscreen") {
        if (tn >= stateUntil) {
          [kx, ky] = pickOff();          // re-enter from a (possibly new) edge
          startMove(...pickInside(), false);
        }
      }

      // a touch of idle life while parked, plus the click squash
      let rx = kx, ry = ky;
      if (state === "dwell") {
        rx += Math.sin(tn * 0.012) * 1.1;
        ry += Math.cos(tn * 0.0094) * 1.0;
      }
      koli.classList.toggle("fc-press", tn < pressUntil);

      you.style.transform  = "translate(" + (mx - TIPX) + "px," + (my - TIPY) + "px)";
      koli.style.transform = "translate(" + (rx - TIPX) + "px," + (ry - TIPY) + "px)";
      // white halo when the K rides over a dark section (hero / timeline)
      let onDark = false;
      for (const sec of darkSecs) {
        const r = sec.getBoundingClientRect();
        if (rx >= r.left && rx <= r.right && ry >= r.top && ry <= r.bottom) { onDark = true; break; }
      }
      koli.classList.toggle("on-dark", onDark);
      requestAnimationFrame(tick);
    })();
  }

  /* ---------- PATH · horizontal scroll timeline (pinned) ---------- */
  {
    const sec = document.querySelector(".hscroll");
    const track = document.getElementById("hscroll-track");
    const fill = document.getElementById("hs-progress");
    const idxEl = document.getElementById("hs-idx");
    if (sec && track) {
      const stops = Array.from(track.querySelectorAll(".hs-stop"));
      let maxX = 0;
      const measure = () => { maxX = Math.max(0, track.scrollWidth - window.innerWidth); };
      const onHS = () => {
        const vh = window.innerHeight, vw = window.innerWidth;
        let p;
        if (sec.dataset.from) {
          // pinned inside the hero: progress is read from how far the page has scrolled
          const from = parseFloat(sec.dataset.from), to = parseFloat(sec.dataset.to);
          p = clamp((window.scrollY / vh - from) / (to - from), 0, 1);
        } else {
          const total = Math.max(1, sec.offsetHeight - vh);
          p = clamp(-sec.getBoundingClientRect().top, 0, total) / total;
        }
        track.style.transform = "translate3d(" + (-p * maxX).toFixed(1) + "px,0,0)";
        if (fill) fill.style.transform = "scaleY(" + p.toFixed(3) + ")";
        // active = stop whose centre is nearest the viewport centre
        const cx = vw / 2;
        let best = 0, bestD = Infinity;
        stops.forEach((s, i) => {
          const r = s.getBoundingClientRect();
          const d = Math.abs(r.left + r.width / 2 - cx);
          if (d < bestD) { bestD = d; best = i; }
        });
        stops.forEach((s, i) => s.classList.toggle("is-active", i === best));
        if (idxEl) idxEl.textContent = String(best + 1).padStart(2, "0");
      };
      const onResize = () => { measure(); onHS(); };
      measure();
      window.addEventListener("scroll", () => requestAnimationFrame(onHS), { passive: true });
      window.addEventListener("resize", onResize);
      window.addEventListener("load", onResize);
      onHS();
    }
  }

  /* ---------- Work list: rows rise in, one after another ----------
     Hidden only once JS has marked the list (.rv), so without JS, with reduced
     motion, or in agent view the rows simply show. A plain position check on
     load and on scroll reveals them: nothing can leave the list hidden once it
     is on screen. */
  document.querySelectorAll(".work-list").forEach(function workReveal(list) {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (document.documentElement.classList.contains("agent-view")) return;

    const reveal = () => {
      list.classList.add("in");
      window.removeEventListener("scroll", check);
      window.removeEventListener("resize", check);
    };
    function check() {
      if (list.getBoundingClientRect().top < window.innerHeight * 0.9) reveal();
    }
    list.classList.add("rv");
    window.addEventListener("scroll", check, { passive: true });
    window.addEventListener("resize", check);
    check();
  });

  /* ---------- Work preview ----------
     The window beside the list follows the row under the pointer or keyboard
     focus: it swaps in that cover, names the project in the title bar and
     shows its details below. Leaving the list returns the
     panel to its hint. CSS shows the window only on pointer devices with room
     for it. Work and Play each have one. */
  document.querySelectorAll(".work-wrap").forEach(function workPreview(wrap) {
    const list = wrap.querySelector(".work-list");
    const rows = [...wrap.querySelectorAll(".work-item")];
    const imgs = [...wrap.querySelectorAll(".wp-frame img")];
    const items = [...wrap.querySelectorAll(".wd-item")];
    const file = wrap.querySelector(".wp-file b");
    const count = wrap.querySelector(".wp-count b");
    if (!list || !rows.length || imgs.length !== rows.length || items.length !== rows.length) return;

    let on = 0;
    const activate = (k) => {
      wrap.classList.add("is-active");
      rows.forEach((row, i) => row.classList.toggle("is-hot", i === k));
      if (k === on && items[k].classList.contains("on")) return;
      imgs[on].classList.remove("on");
      items[on].classList.remove("on");
      imgs[k].classList.add("on");
      items[k].classList.add("on");
      const name = rows[k].dataset.name || "";
      if (file) file.textContent = name;
      if (count) count.textContent = String(k + 1).padStart(2, "0");
      on = k;
    };
    const rest = () => {
      wrap.classList.remove("is-active");
      rows.forEach((row) => row.classList.remove("is-hot"));
    };

    rows.forEach((row, k) => {
      row.addEventListener("mouseenter", () => activate(k));
      row.addEventListener("focusin", () => activate(k));
    });
    list.addEventListener("mouseleave", rest);
    list.addEventListener("focusout", (e) => {
      if (!list.contains(e.relatedTarget)) rest();
    });
  });

  /* ---------- Contact form -> mailto ---------- */
  const chaiSwitch = document.querySelector("#chai-switch");
  const chaiTrack = chaiSwitch && chaiSwitch.querySelector(".chai-track");
  let chaiTimer = null;
  if (chaiSwitch && chaiTrack) {
    chaiSwitch.addEventListener("pointerenter", () => document.documentElement.classList.add("chai-hover"));
    chaiSwitch.addEventListener("pointerleave", () => document.documentElement.classList.remove("chai-hover"));
    // The switch flips this page between the human and agent views (the same
    // thing the "Read in agent view" button does). Its href to /agent/ is only
    // the fallback when scripts don't run.
    chaiTrack.addEventListener("click", (event) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      if (typeof window.koliSetView !== "function") return;
      event.preventDefault();
      window.clearTimeout(chaiTimer);
      const agent = !document.documentElement.classList.contains("agent-view");
      chaiSwitch.classList.toggle("is-agent", agent);
      chaiTrack.classList.toggle("is-agent", agent);
      chaiSwitch.querySelector(".chai-label-human").classList.toggle("is-active", !agent);
      chaiSwitch.querySelector(".chai-label-agent").classList.toggle("is-active", agent);
      const flip = () => {
        window.koliSetView(agent);
        // the page changes height between views: go to the top once it settles
        const top = () => window.scrollTo({ top: 0, behavior: "instant" });
        top();
        requestAnimationFrame(() => requestAnimationFrame(top));
        window.setTimeout(top, 300);
      };
      if (reduce) flip();
      else chaiTimer = window.setTimeout(flip, 550);
    });
  }

  const form = document.querySelector("#tea-form");
  if (form) {
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const to = form.dataset.email || "hello@koli.design";
      const from = (form.querySelector("[name=from]").value || "").trim();
      const subject = encodeURIComponent("Tea? A note via your portfolio");
      const body = encodeURIComponent((from ? "From: " + from + "\n\n" : "") + "Hi Koli,\n\n");
      window.location.href = "mailto:" + to + "?subject=" + subject + "&body=" + body;
    });
  }

  /* ---------- Letter (envelope) -> mailto ---------- */
  const letter = document.querySelector("#letter-form");
  if (letter) {
    letter.addEventListener("submit", (e) => {
      e.preventDefault();
      const to = letter.dataset.email || "hello@koli.design";
      const from = (letter.querySelector("[name=from]").value || "").trim();
      const msg = (letter.querySelector("[name=msg]").value || "").trim();
      const subject = encodeURIComponent("A letter via koli.design");
      const body = encodeURIComponent((msg ? msg + "\n\n" : "Hi Koli,\n\n") + (from ? "— " + from : ""));
      window.location.href = "mailto:" + to + "?subject=" + subject + "&body=" + body;
    });
  }
})();
