// 手繪白板動畫與配音同步引擎 (Rough.js + GSAP + Gemini WAV / Web Speech Fallback)
(function () {
  const svg = document.getElementById("board");
  const rc = rough.svg(svg);
  const tabsEl = document.getElementById("episodeTabs");
  const sceneTitleEl = document.getElementById("sceneTitle");
  const sceneCounterEl = document.getElementById("sceneCounter");
  const subtitleEl = document.getElementById("subtitleText");
  const dotsEl = document.getElementById("progressDots");
  const playBtn = document.getElementById("playBtn");
  const prevBtn = document.getElementById("prevBtn");
  const nextBtn = document.getElementById("nextBtn");
  const replayBtn = document.getElementById("replayBtn");
  const rateSelect = document.getElementById("rateSelect");
  const audioStatusEl = document.getElementById("audioStatus");

  let currentEpIdx = 0;
  let currentSceneIdx = 0;
  let isPlaying = false;
  let currentAudio = null;
  let fallbackTimer = null;
  let activeTimeline = null;

  function clearBoard() {
    if (activeTimeline) activeTimeline.kill();
    while (svg.firstChild) svg.removeChild(svg.firstChild);
  }

  function stopAudio() {
    if (currentAudio) {
      currentAudio.pause();
      currentAudio = null;
    }
    if (fallbackTimer) {
      clearTimeout(fallbackTimer);
      fallbackTimer = null;
    }
    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
  }

  function addText(x, y, text, opts = {}) {
    const t = document.createElementNS("http://www.w3.org/2000/svg", "text");
    t.setAttribute("x", x);
    t.setAttribute("y", y);
    t.setAttribute("fill", opts.fill || "#1e293b");
    t.setAttribute("font-size", opts.size || "18");
    t.setAttribute("font-weight", opts.weight || "700");
    t.setAttribute("text-anchor", opts.anchor || "start");
    t.setAttribute("font-family", '"Zen Maru Gothic", "Noto Sans TC", sans-serif');
    t.textContent = text;
    svg.appendChild(t);
    return t;
  }

  function animateRoughDraw(el, tl, at = ">-0.15", duration = 0.6) {
    const paths = el.querySelectorAll("path");
    paths.forEach((p) => {
      const len = p.getTotalLength ? p.getTotalLength() : 300;
      p.style.strokeDasharray = len;
      p.style.strokeDashoffset = len;
      tl.to(p, { strokeDashoffset: 0, duration, ease: "power1.out" }, at);
    });
    if (paths.length === 0) {
      tl.fromTo(el, { opacity: 0 }, { opacity: 1, duration }, at);
    }
  }

  function drawAxes(tl, x0, y0, w, h, xLabel, yLabel) {
    const xAxis = rc.line(x0, y0, x0 + w, y0, { stroke: "#334155", strokeWidth: 2.5, roughness: 1.4 });
    const yAxis = rc.line(x0, y0, x0, y0 - h, { stroke: "#334155", strokeWidth: 2.5, roughness: 1.4 });
    svg.appendChild(yAxis);
    svg.appendChild(xAxis);
    animateRoughDraw(yAxis, tl, 0, 0.5);
    animateRoughDraw(xAxis, tl, 0.2, 0.5);

    const yl = addText(x0 - 10, y0 - h - 12, yLabel, { size: 15, fill: "#475569", anchor: "middle" });
    const xl = addText(x0 + w + 10, y0 + 6, xLabel, { size: 15, fill: "#475569", anchor: "start" });
    tl.from([yl, xl], { opacity: 0, duration: 0.3 }, 0.4);
  }

  function renderScene(scene) {
    clearBoard();
    const tl = gsap.timeline();
    activeTimeline = tl;

    const banner = addText(40, 42, scene.title, { size: 24, fill: "#1d4ed8" });
    const underline = rc.line(40, 50, 40 + scene.title.length * 24, 50, { stroke: "#93c5fd", strokeWidth: 3, roughness: 1.6 });
    svg.appendChild(underline);
    tl.from(banner, { opacity: 0, y: -8, duration: 0.35 }, 0);
    animateRoughDraw(underline, tl, 0.1, 0.45);

    const v = scene.visual;

    if (v.type === "raw_scores") {
      const box = rc.rectangle(50, 75, 700, 250, { stroke: "#64748b", strokeWidth: 2, roughness: 1.8, fill: "rgba(254, 249, 195, 0.45)", fillStyle: "solid" });
      svg.appendChild(box);
      animateRoughDraw(box, tl, 0.3, 0.5);

      v.scores.forEach((sc, i) => {
        const col = i % 6;
        const row = Math.floor(i / 6);
        const x = 110 + col * 110;
        const y = 118 + row * 42;
        const item = addText(x, y, `${sc}分`, { size: 20, anchor: "middle", fill: sc < 60 ? "#dc2626" : "#1e293b" });
        tl.from(item, { opacity: 0, scale: 0.7, duration: 0.15 }, 0.6 + i * 0.05);
      });

      const callout = rc.rectangle(170, 350, 460, 56, { stroke: "#ea580c", strokeWidth: 2.5, fill: "#ffedd5", fillStyle: "solid", roughness: 1.6 });
      svg.appendChild(callout);
      animateRoughDraw(callout, tl, 2.2, 0.5);
      const ct = addText(400, 385, v.highlight, { size: 20, anchor: "middle", fill: "#c2410c" });
      tl.from(ct, { opacity: 0, duration: 0.4 }, 2.5);
    }

    else if (v.type === "boundary_rule") {
      v.groups.forEach((g, idx) => {
        const y = 85 + idx * 54;
        const isFocus = g.focus;
        const rowBox = rc.rectangle(70, y, 660, 44, {
          stroke: isFocus ? "#ea580c" : "#64748b",
          strokeWidth: isFocus ? 3 : 1.5,
          fill: isFocus ? "rgba(254, 215, 170, 0.55)" : "rgba(241, 245, 249, 0.6)",
          fillStyle: "solid",
          roughness: 1.5
        });
        svg.appendChild(rowBox);
        animateRoughDraw(rowBox, tl, 0.3 + idx * 0.25, 0.35);

        const t1 = addText(100, y + 29, g.label, { size: 19, fill: isFocus ? "#9a3412" : "#1e293b" });
        const t2 = addText(360, y + 29, g.rule, { size: 19, fill: isFocus ? "#c2410c" : "#475569" });
        const t3 = addText(630, y + 29, `${g.count} 人`, { size: 19, fill: "#0f172a" });
        tl.from([t1, t2, t3], { opacity: 0, duration: 0.25 }, 0.45 + idx * 0.25);
      });

      const noteBox = rc.rectangle(160, 370, 480, 48, { stroke: "#dc2626", strokeWidth: 2.5, fill: "#fee2e2", fillStyle: "solid" });
      svg.appendChild(noteBox);
      animateRoughDraw(noteBox, tl, 2.0, 0.4);
      const nt = addText(400, 401, v.note, { size: 20, anchor: "middle", fill: "#b91c1c" });
      tl.from(nt, { opacity: 0, duration: 0.3 }, 2.2);
    }

    else if (v.type === "histogram") {
      const x0 = 120, y0 = 360, w = 560, h = 250;
      drawAxes(tl, x0, y0, w, h, "分數(分)", "次數(人)");

      const barW = 90;
      const startX = x0 + 40;
      v.bars.forEach((b, i) => {
        const bh = b.value * 21;
        const bx = startX + i * barW;
        const by = y0 - bh;
        const bar = rc.rectangle(bx, by, barW, bh, {
          fill: b.color,
          fillStyle: "hachure",
          hachureAngle: 60,
          hachureGap: 6,
          stroke: "#1e3a8a",
          strokeWidth: 2.2,
          roughness: 1.4
        });
        svg.appendChild(bar);
        animateRoughDraw(bar, tl, 0.8 + i * 0.35, 0.45);
        const lbl = addText(bx + barW / 2, y0 + 25, b.label, { size: 15, anchor: "middle" });
        const val = addText(bx + barW / 2, by - 10, `${b.value}`, { size: 16, anchor: "middle", fill: "#1d4ed8" });
        tl.from([lbl, val], { opacity: 0, duration: 0.25 }, 1.0 + i * 0.35);
      });

      const callout = addText(400, 422, v.callout, { size: 18, anchor: "middle", fill: "#ea580c" });
      tl.from(callout, { opacity: 0, y: 10, duration: 0.4 }, 2.8);
    }

    else if (v.type === "histogram_midpoints" || v.type === "frequency_polygon") {
      const x0 = 100, y0 = 360, w = 620, h = 240;
      drawAxes(tl, x0, y0, w, h, "分數", "次數");

      const barW = 86;
      const startX = x0 + 95;
      const polyPts = [];

      if (v.tails) {
        polyPts.push([startX - barW / 2, y0]);
      }

      v.bars.forEach((b, i) => {
        const bh = b.value * 20;
        const bx = startX + i * barW;
        const by = y0 - bh;
        const bar = rc.rectangle(bx, by, barW, bh, {
          fill: "rgba(147, 197, 253, 0.35)",
          fillStyle: "solid",
          stroke: "#94a3b8",
          strokeWidth: 1.5,
          roughness: 1.2
        });
        svg.appendChild(bar);
        tl.from(bar, { opacity: 0, duration: 0.25 }, 0.5 + i * 0.12);

        const mx = bx + barW / 2;
        const my = by;
        polyPts.push([mx, my]);

        const dot = rc.circle(mx, my, 12, { fill: "#ea580c", fillStyle: "solid", stroke: "#9a3412", strokeWidth: 2 });
        svg.appendChild(dot);
        tl.from(dot, { opacity: 0, scale: 0, transformOrigin: "center", duration: 0.3 }, 1.2 + i * 0.22);

        const mt = addText(mx, y0 + 24, `${b.mid}`, { size: 15, anchor: "middle", fill: "#ea580c" });
        tl.from(mt, { opacity: 0, duration: 0.2 }, 1.2 + i * 0.22);
      });

      if (v.tails) {
        const endX = startX + v.bars.length * barW + barW / 2;
        polyPts.push([endX, y0]);
        [
          [startX - barW / 2, "45"],
          [endX, "105"]
        ].forEach(([tx, label]) => {
          const td = rc.circle(tx, y0, 11, { fill: "#16a34a", fillStyle: "solid", stroke: "#14532d", strokeWidth: 2 });
          svg.appendChild(td);
          const tt = addText(tx, y0 + 24, label, { size: 15, anchor: "middle", fill: "#15803d" });
          tl.from([td, tt], { opacity: 0, duration: 0.3 }, 2.3);
        });
      }

      if (v.type === "frequency_polygon") {
        const path = rc.linearPath(polyPts, { stroke: "#ea580c", strokeWidth: 3.5, roughness: 1.3 });
        svg.appendChild(path);
        animateRoughDraw(path, tl, 2.6, 1.4);
      } else if (v.formula) {
        const fBox = rc.rectangle(220, 82, 360, 44, { stroke: "#ea580c", fill: "#fff7ed", fillStyle: "solid", strokeWidth: 2 });
        svg.appendChild(fBox);
        animateRoughDraw(fBox, tl, 2.4, 0.4);
        const ft = addText(400, 110, v.formula, { size: 18, anchor: "middle", fill: "#c2410c" });
        tl.from(ft, { opacity: 0, duration: 0.3 }, 2.6);
      }
    }

    else if (v.type === "relative_table") {
      v.rows.forEach((r, idx) => {
        const y = 85 + idx * 50;
        const row = rc.rectangle(90, y, 620, 42, { stroke: "#64748b", fill: idx % 2 === 0 ? "#f8fafc" : "#eff6ff", fillStyle: "solid", strokeWidth: 1.5 });
        svg.appendChild(row);
        animateRoughDraw(row, tl, 0.3 + idx * 0.2, 0.3);
        const t1 = addText(130, y + 27, `${r.range} 分`, { size: 18 });
        const t2 = addText(340, y + 27, `${r.count} 人`, { size: 18, fill: "#475569" });
        const t3 = addText(550, y + 27, r.rel, { size: 19, fill: "#2563eb" });
        tl.from([t1, t2, t3], { opacity: 0, duration: 0.25 }, 0.45 + idx * 0.2);
      });
      const fb = rc.rectangle(150, 360, 500, 50, { stroke: "#2563eb", fill: "#dbeafe", fillStyle: "solid", strokeWidth: 2.2 });
      svg.appendChild(fb);
      animateRoughDraw(fb, tl, 1.8, 0.4);
      const ft = addText(400, 392, v.formula, { size: 18, anchor: "middle", fill: "#1e40af" });
      tl.from(ft, { opacity: 0, duration: 0.3 }, 2.0);
    }

    else if (v.type === "cumulative_polygon") {
      const x0 = 120, y0 = 365, w = 550, h = 250;
      drawAxes(tl, x0, y0, w, h, "分數上限", "累積相對次數(%)");

      const pts = v.points.map((p, idx) => {
        const px = x0 + 40 + idx * 92;
        const py = y0 - (p.y / 100) * 220;
        return { px, py, ...p };
      });

      const linePts = pts.map((p) => [p.px, p.py]);
      const poly = rc.linearPath(linePts, { stroke: "#7c3aed", strokeWidth: 3.5, roughness: 1.2 });
      svg.appendChild(poly);
      animateRoughDraw(poly, tl, 0.9, 1.5);

      pts.forEach((p, idx) => {
        const dot = rc.circle(p.px, p.py, 11, { fill: "#7c3aed", fillStyle: "solid", stroke: "#4c1d95", strokeWidth: 2 });
        svg.appendChild(dot);
        const xt = addText(p.px, y0 + 24, `${p.x}`, { size: 15, anchor: "middle" });
        const yt = addText(p.px, p.py - 14, `${p.y}%`, { size: 14, anchor: "middle", fill: "#6d28d9" });
        tl.from([dot, xt, yt], { opacity: 0, duration: 0.25 }, 0.9 + idx * 0.25);
      });

      const p80 = pts[3];
      const guide = rc.line(p80.px, y0, p80.px, p80.py, { stroke: "#ea580c", strokeWidth: 2, strokeLineDash: [6, 6] });
      svg.appendChild(guide);
      animateRoughDraw(guide, tl, 2.6, 0.4);
    }

    else if (v.type === "three_metrics") {
      v.items.forEach((item, idx) => {
        const x = 60 + idx * 235;
        const card = rc.rectangle(x, 110, 210, 230, {
          stroke: "#334155",
          strokeWidth: 2.2,
          fill: ["#fef3c7", "#dbeafe", "#dcfce7"][idx],
          fillStyle: "solid",
          roughness: 1.7
        });
        svg.appendChild(card);
        animateRoughDraw(card, tl, 0.4 + idx * 0.35, 0.45);
        const ico = addText(x + 105, 165, item.icon, { size: 36, anchor: "middle" });
        const nm = addText(x + 105, 220, item.name, { size: 22, anchor: "middle" });
        const ds = addText(x + 105, 265, item.desc, { size: 15, anchor: "middle", fill: "#475569" });
        tl.from([ico, nm, ds], { opacity: 0, y: 8, duration: 0.3 }, 0.65 + idx * 0.35);
      });
    }

    else if (v.type === "outlier_demo") {
      const x0 = 100, y0 = 355, w = 600, h = 230;
      drawAxes(tl, x0, y0, w, h, "同學", "零用錢(元)");
      v.values.forEach((val, idx) => {
        const bh = Math.min(215, (val / 5000) * 210 + 18);
        const bx = x0 + 45 + idx * 105;
        const isOut = val === 5000;
        const bar = rc.rectangle(bx, y0 - bh, 64, bh, {
          fill: isOut ? "#fca5a5" : "#93c5fd",
          fillStyle: "hachure",
          stroke: isOut ? "#dc2626" : "#1d4ed8",
          strokeWidth: 2.2
        });
        svg.appendChild(bar);
        animateRoughDraw(bar, tl, 0.7 + idx * 0.25, 0.4);
        const vt = addText(bx + 32, y0 - bh - 10, `${val}`, { size: 15, anchor: "middle", fill: isOut ? "#dc2626" : "#1e293b" });
        tl.from(vt, { opacity: 0, duration: 0.2 }, 0.9 + idx * 0.25);
      });

      const info = addText(400, 415, `平均數被拉高到 ${v.mean} 元 ｜ 中位數仍是 ${v.median} 元！`, { size: 19, anchor: "middle", fill: "#b91c1c" });
      tl.from(info, { opacity: 0, duration: 0.4 }, 2.3);
    }

    else if (v.type === "summary_card") {
      const box = rc.rectangle(70, 95, 660, 270, {
        stroke: "#2563eb",
        strokeWidth: 2.5,
        fill: "#eff6ff",
        fillStyle: "solid",
        roughness: 1.6
      });
      svg.appendChild(box);
      animateRoughDraw(box, tl, 0.3, 0.5);
      v.bullets.forEach((b, idx) => {
        const bt = addText(105, 165 + idx * 68, b, { size: 21, fill: "#1e3a8a" });
        tl.from(bt, { opacity: 0, x: -16, duration: 0.4 }, 0.7 + idx * 0.5);
      });
    }
  }

  function playVoice(scene, onDone) {
    stopAudio();
    const rate = parseFloat(rateSelect.value) || 1.0;
    const wavPath = `audio/${scene.id}.wav`;

    const audio = new Audio(wavPath);
    audio.playbackRate = rate;
    currentAudio = audio;

    let started = false;
    audio.addEventListener("canplaythrough", () => {
      if (started) return;
      started = true;
      audioStatusEl.textContent = "配音模式：Gemini 真人感配音 (.wav)";
      audio.play().catch(() => {});
    });
    audio.addEventListener("ended", () => {
      if (isPlaying) onDone();
    });
    audio.addEventListener("error", () => {
      if (started) return;
      currentAudio = null;
      if ("speechSynthesis" in window) {
        audioStatusEl.textContent = "配音模式：瀏覽器預覽語音（執行 generate-tts.mjs 可升級為 Gemini 人聲）";
        const utter = new SpeechSynthesisUtterance(scene.narration);
        utter.lang = "zh-TW";
        utter.rate = rate;
        utter.onend = () => { if (isPlaying) onDone(); };
        utter.onerror = () => {
          fallbackTimer = setTimeout(() => { if (isPlaying) onDone(); }, (scene.duration * 1000) / rate);
        };
        window.speechSynthesis.speak(utter);
      } else {
        audioStatusEl.textContent = "配音模式：靜音字幕預覽";
        fallbackTimer = setTimeout(() => { if (isPlaying) onDone(); }, (scene.duration * 1000) / rate);
      }
    });
  }

  function loadScene(epIdx, sceneIdx, autoPlay = false) {
    currentEpIdx = epIdx;
    currentSceneIdx = sceneIdx;
    const ep = window.EPISODES[epIdx];
    const scene = ep.scenes[sceneIdx];

    sceneTitleEl.textContent = `${ep.title} — ${scene.title}`;
    sceneCounterEl.textContent = `第 ${sceneIdx + 1} / ${ep.scenes.length} 幕`;
    subtitleEl.textContent = scene.narration;

    renderTabs();
    renderDots();
    renderScene(scene);

    if (autoPlay) {
      isPlaying = true;
      playBtn.textContent = "⏸ 暫停";
      playVoice(scene, () => {
        if (currentSceneIdx < ep.scenes.length - 1) {
          loadScene(currentEpIdx, currentSceneIdx + 1, true);
        } else {
          isPlaying = false;
          playBtn.textContent = "▶ 播放本集";
        }
      });
    } else {
      stopAudio();
      isPlaying = false;
      playBtn.textContent = "▶ 播放本集";
    }
  }

  function renderTabs() {
    tabsEl.innerHTML = "";
    window.EPISODES.forEach((ep, idx) => {
      const btn = document.createElement("button");
      btn.className = `tab-btn ${idx === currentEpIdx ? "active" : ""}`;
      btn.innerHTML = `<div class="tab-title">${ep.title}</div><div class="tab-sub">${ep.subtitle} (${ep.durationLabel})</div>`;
      btn.onclick = () => loadScene(idx, 0, false);
      tabsEl.appendChild(btn);
    });
  }

  function renderDots() {
    dotsEl.innerHTML = "";
    const ep = window.EPISODES[currentEpIdx];
    ep.scenes.forEach((_, idx) => {
      const d = document.createElement("button");
      d.className = `dot ${idx === currentSceneIdx ? "active" : ""}`;
      d.onclick = () => loadScene(currentEpIdx, idx, isPlaying);
      dotsEl.appendChild(d);
    });
  }

  playBtn.onclick = () => {
    if (isPlaying) {
      isPlaying = false;
      stopAudio();
      playBtn.textContent = "▶ 繼續播放";
    } else {
      loadScene(currentEpIdx, currentSceneIdx, true);
    }
  };
  prevBtn.onclick = () => {
    if (currentSceneIdx > 0) loadScene(currentEpIdx, currentSceneIdx - 1, isPlaying);
  };
  nextBtn.onclick = () => {
    const ep = window.EPISODES[currentEpIdx];
    if (currentSceneIdx < ep.scenes.length - 1) loadScene(currentEpIdx, currentSceneIdx + 1, isPlaying);
  };
  replayBtn.onclick = () => loadScene(currentEpIdx, currentSceneIdx, true);

  loadScene(0, 0, false);
})();
