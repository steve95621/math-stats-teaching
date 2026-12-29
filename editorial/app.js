(function () {
  const DEFAULT_GROUPS = [
    { label: "60–70", min: 60, max: 70, mid: 65, count: 5 },
    { label: "70–80", min: 70, max: 80, mid: 75, count: 10 },
    { label: "80–90", min: 80, max: 90, mid: 85, count: 11 },
    { label: "90–100", min: 90, max: 100, mid: 95, count: 4 }
  ];

  // 預設 30 位同學的具體分數（嚴格對應 5, 10, 11, 4）
  const SAMPLE_SCORES = [
    62, 64, 65, 67, 69,
    70, 71, 72, 73, 74, 75, 76, 77, 78, 79,
    80, 81, 82, 83, 84, 85, 85, 86, 87, 88, 89,
    91, 93, 95, 98
  ];

  const SCENE_META = {
    1: {
      caption: "第一幕・破題：未分組的 30 筆原始分數（3 秒內能看出考得好不好嗎？）",
      cue: "先給學生 3 秒鐘感受「原始資料太散亂」，引導出「必須先分組整理」的動機。"
    },
    2: {
      caption: "第二幕・分組直方圖：分數落入四個區間（組距 10 分，含下限不含上限）",
      cue: "強調分數連續性：長條彼此緊密相連、沒有空隙，高度代表各組人數（5, 10, 11, 4）。"
    },
    3: {
      caption: "第三幕・疊積木 → 累積次數折線圖（5 → 15 → 26 → 30）",
      cue: "直方圖＝「單月零用錢」，累積折線＝「存錢筒總額」；點要畫在每一組的右端點（上限）。"
    },
    4: {
      caption: "第四幕・50% 切線找中位數 & 最陡斜率找最集中組別",
      cue: "從縱軸 50%（總人數一半）畫水平切線撞到折線再往下掉，就是中位數落點；斜率最陡＝人數最多！"
    },
    5: {
      caption: "第五幕・防呆陷阱：為什麼分組平均數只能算「近似值」？",
      cue: "只知道 70–80 分有 10 人，不知道個別幾分，只好用組中點 75 分當代表，所以是近似平均數。"
    }
  };

  let groups = DEFAULT_GROUPS.map((g) => ({ ...g }));
  let mode = "story"; // "story" | "explore"
  let currentScene = 1;
  let activeTl = null;
  let countdownTween = null;

  const svg = document.getElementById("chartSvg");
  const stageCaption = document.getElementById("stageCaption");
  const cueText = document.getElementById("cueText");
  const storyBar = document.getElementById("storyBar");
  const exploreControls = document.getElementById("exploreControls");
  const slidersWrap = document.getElementById("slidersWrap");
  const statsTableBody = document.getElementById("statsTableBody");
  const totalBadge = document.getElementById("totalBadge");
  const kpiMean = document.getElementById("kpiMean");
  const kpiMedian = document.getElementById("kpiMedian");
  const kpiSteepest = document.getElementById("kpiSteepest");
  const kpiHalf = document.getElementById("kpiHalf");
  const modeStoryBtn = document.getElementById("modeStoryBtn");
  const modeExploreBtn = document.getElementById("modeExploreBtn");
  const recordModeBtn = document.getElementById("recordModeBtn");
  const exitRecordBtn = document.getElementById("exitRecordBtn");
  const replaySceneBtn = document.getElementById("replaySceneBtn");
  const nextSceneBtn = document.getElementById("nextSceneBtn");
  const resetDataBtn = document.getElementById("resetDataBtn");

  // 圖表座標系統 (880 x 500)
  const M = { left: 96, right: 96, top: 56, bottom: 72 };
  const PLOT_W = 880 - M.left - M.right; // 688
  const PLOT_H = 500 - M.top - M.bottom; // 372
  const BASE_Y = M.top + PLOT_H;         // 428
  const BIN_W = PLOT_W / 4;              // 172

  function computeStats() {
    const total = groups.reduce((s, g) => s + g.count, 0);
    let cum = 0;
    let weightedSum = 0;
    let maxCount = -1;
    let steepestIdx = 0;

    const rows = groups.map((g, idx) => {
      cum += g.count;
      weightedSum += g.count * g.mid;
      if (g.count > maxCount) {
        maxCount = g.count;
        steepestIdx = idx;
      }
      return {
        ...g,
        cum,
        relPct: total > 0 ? (g.count / total) * 100 : 0,
        cumPct: total > 0 ? (cum / total) * 100 : 0
      };
    });

    const mean = total > 0 ? weightedSum / total : 0;
    const half = total / 2;

    // 內插求 50% 中位數落點
    let medianScore = 60;
    let medianGroup = "—";
    if (total > 0) {
      let prevCum = 0;
      for (const r of rows) {
        if (r.cum >= half) {
          const frac = r.count > 0 ? (half - prevCum) / r.count : 0;
          medianScore = r.min + frac * 10;
          medianGroup = `${r.label} 分`;
          if (Math.abs(r.cum - half) < 1e-6 && r.max < 100) {
            medianGroup = `${r.max} 分（${r.label} 上限）`;
          }
          break;
        }
        prevCum = r.cum;
      }
    }

    return { total, rows, mean, half, medianScore, medianGroup, steepestIdx };
  }

  function updateSidebar() {
    const st = computeStats();
    totalBadge.textContent = `N = ${st.total} 人`;
    kpiMean.textContent = st.total > 0 ? `${st.mean.toFixed(2)} 分` : "—";
    kpiMedian.textContent = st.total > 0 ? `${st.medianScore.toFixed(1)} 分` : "—";
    kpiSteepest.textContent = st.total > 0 ? `${st.rows[st.steepestIdx].label} 分` : "—";
    kpiHalf.textContent = `${st.half.toFixed(1)} 人`;

    statsTableBody.innerHTML = st.rows
      .map(
        (r, i) => `
      <tr style="${i === st.steepestIdx && st.total > 0 ? "background:rgba(217,93,57,0.08);" : ""}">
        <td>${r.label}</td>
        <td>${r.mid}</td>
        <td>${r.count}</td>
        <td>${r.relPct.toFixed(1)}%</td>
        <td style="font-weight:700;color:var(--cum);">${r.cum}</td>
      </tr>`
      )
      .join("");
  }

  function svgEl(tag, attrs = {}, parent = svg) {
    const el = document.createElementNS("http://www.w3.org/2000/svg", tag);
    for (const [k, v] of Object.entries(attrs)) {
      el.setAttribute(k, v);
    }
    if (parent) parent.appendChild(el);
    return el;
  }

  function clearSvg() {
    if (activeTl) activeTl.kill();
    if (countdownTween) countdownTween.kill();
    while (svg.firstChild) svg.removeChild(svg.firstChild);
  }

  function drawAxes({ maxY, showRightPct = true }) {
    const g = svgEl("g", { class: "axes-layer" });
    const yScale = (val) => BASE_Y - (val / maxY) * PLOT_H;

    // 水平輔助線與左側刻度
    const steps = 5;
    for (let i = 0; i <= steps; i++) {
      const val = Math.round((maxY / steps) * i);
      const y = yScale(val);
      svgEl("line", {
        x1: M.left,
        y1: y,
        x2: M.left + PLOT_W,
        y2: y,
        stroke: i === 0 ? "#1E2421" : "rgba(30,36,33,0.12)",
        "stroke-width": i === 0 ? 1.8 : 1
      }, g);

      const tl = svgEl("text", {
        x: M.left - 12,
        y: y + 4,
        "text-anchor": "end",
        "font-size": 12,
        "font-weight": 600,
        fill: "#5E6863"
      }, g);
      tl.textContent = `${val} 人`;

      if (showRightPct) {
        const pct = Math.round((i / steps) * 100);
        const tr = svgEl("text", {
          x: M.left + PLOT_W + 12,
          y: y + 4,
          "text-anchor": "start",
          "font-size": 12,
          "font-weight": 600,
          fill: "#D95D39"
        }, g);
        tr.textContent = `${pct}%`;
      }
    }

    // 垂直主軸
    svgEl("line", { x1: M.left, y1: M.top, x2: M.left, y2: BASE_Y, stroke: "#1E2421", "stroke-width": 1.8 }, g);
    if (showRightPct) {
      svgEl("line", { x1: M.left + PLOT_W, y1: M.top, x2: M.left + PLOT_W, y2: BASE_Y, stroke: "#D8D3C8", "stroke-width": 1.2 }, g);
    }

    // 橫軸分數刻度 (60, 70, 80, 90, 100)
    [60, 70, 80, 90, 100].forEach((score, idx) => {
      const x = M.left + idx * BIN_W;
      svgEl("line", { x1: x, y1: BASE_Y, x2: x, y2: BASE_Y + 6, stroke: "#1E2421", "stroke-width": 1.5 }, g);
      const tx = svgEl("text", {
        x,
        y: BASE_Y + 24,
        "text-anchor": "middle",
        "font-size": 13,
        "font-weight": 700,
        fill: "#1E2421"
      }, g);
      tx.textContent = `${score}`;
    });

    const xUnit = svgEl("text", { x: M.left + PLOT_W / 2, y: BASE_Y + 60, "text-anchor": "middle", "font-size": 13, "font-weight": 700, fill: "#5E6863" }, g);
    xUnit.textContent = "數學段考分數（分）";

    const yLeftUnit = svgEl("text", { x: M.left - 12, y: M.top - 16, "text-anchor": "end", "font-size": 12, "font-weight": 700, fill: "#1E2421" }, g);
    yLeftUnit.textContent = "人數";

    if (showRightPct) {
      const yRightUnit = svgEl("text", { x: M.left + PLOT_W + 12, y: M.top - 16, "text-anchor": "start", "font-size": 12, "font-weight": 700, fill: "#D95D39" }, g);
      yRightUnit.textContent = "累積相對%";
    }

    return { yScale };
  }

  // 產生散落位置（確定性亂數，重播時版面穩定美觀）
  function getScatterPos(i) {
    const cols = 6;
    const col = i % cols;
    const row = Math.floor(i / cols);
    const jitterX = ((i * 37) % 29) - 14;
    const jitterY = ((i * 53) % 23) - 11;
    return {
      x: M.left + 80 + col * 102 + jitterX,
      y: M.top + 68 + row * 64 + jitterY
    };
  }

  function renderStoryScene(sceneNum) {
    currentScene = sceneNum;
    document.querySelectorAll(".pill").forEach((p) => {
      p.classList.toggle("active", Number(p.dataset.scene) === sceneNum);
    });
    stageCaption.textContent = SCENE_META[sceneNum].caption;
    cueText.textContent = SCENE_META[sceneNum].cue;
    nextSceneBtn.textContent = sceneNum < 5 ? "下一步 →" : "回到第一幕 ↻";

    clearSvg();
    const st = computeStats();
    const maxY = Math.max(30, st.total);
    const tl = gsap.timeline();
    activeTl = tl;

    // ─── 第一幕：30 個亂數散落分數 + 3 秒倒數計時器 ───
    if (sceneNum === 1) {
      svgEl("rect", {
        x: M.left, y: M.top, width: PLOT_W, height: PLOT_H,
        fill: "#FCFBF7", stroke: "#D8D3C8", "stroke-dasharray": "4 4"
      });

      const timerBox = svgEl("g");
      svgEl("rect", { x: M.left + PLOT_W - 150, y: M.top + 14, width: 136, height: 38, fill: "#1E2421" }, timerBox);
      const timerTxt = svgEl("text", {
        x: M.left + PLOT_W - 82, y: M.top + 39,
        "text-anchor": "middle", "font-size": 15, "font-weight": 700, fill: "#F8F6F0"
      }, timerBox);
      timerTxt.textContent = "觀察倒數 3.0s";

      SAMPLE_SCORES.forEach((sc, i) => {
        const pos = getScatterPos(i);
        const node = svgEl("g", { transform: `translate(${pos.x}, ${pos.y})`, opacity: 0 });
        svgEl("rect", { x: -24, y: -16, width: 48, height: 30, fill: "#F8F6F0", stroke: "#3B6E8C", "stroke-width": 1.2 }, node);
        const t = svgEl("text", { x: 0, y: 5, "text-anchor": "middle", "font-size": 15, "font-weight": 700, fill: "#1E2421" }, node);
        t.textContent = sc;
        tl.to(node, { opacity: 1, duration: 0.25, ease: "power2.out" }, i * 0.025);
      });

      const obj = { sec: 3.0 };
      countdownTween = gsap.to(obj, {
        sec: 0,
        duration: 3.0,
        delay: 0.4,
        ease: "none",
        onUpdate: () => {
          timerTxt.textContent = obj.sec > 0.05 ? `觀察倒數 ${obj.sec.toFixed(1)}s` : "是不是看不出分布？";
        }
      });
    }

    // ─── 第二幕：分數飛入 4 個區間箱子，長出直方圖 ───
    else if (sceneNum === 2) {
      const { yScale } = drawAxes({ maxY, showRightPct: false });

      // 四個目標箱子底線標示
      st.rows.forEach((r, idx) => {
        const bx = M.left + idx * BIN_W;
        const lbl = svgEl("text", { x: bx + BIN_W / 2, y: BASE_Y - 10, "text-anchor": "middle", "font-size": 12, fill: "#5E6863" });
        lbl.textContent = `${r.label} 分區`;
      });

      // 30 顆數字飛向各自組別
      const binCounters = [0, 0, 0, 0];
      const chipLayer = svgEl("g");
      SAMPLE_SCORES.forEach((sc, i) => {
        const bIdx = Math.min(3, Math.floor((sc - 60) / 10));
        const pos = getScatterPos(i);
        const targetX = M.left + bIdx * BIN_W + BIN_W / 2 + ((binCounters[bIdx] % 3) - 1) * 32;
        const targetY = BASE_Y - 26 - Math.floor(binCounters[bIdx] / 3) * 26;
        binCounters[bIdx]++;

        const chip = svgEl("g", { transform: `translate(${pos.x}, ${pos.y})` }, chipLayer);
        svgEl("rect", { x: -20, y: -13, width: 40, height: 24, fill: "#F8F6F0", stroke: "#3B6E8C", "stroke-width": 1.2 }, chip);
        const t = svgEl("text", { x: 0, y: 4, "text-anchor": "middle", "font-size": 13, "font-weight": 700, fill: "#1E2421" }, chip);
        t.textContent = sc;

        tl.to(chip, {
          attr: { transform: `translate(${targetX}, ${targetY})` },
          duration: 0.75,
          ease: "power3.out"
        }, 0.15 + i * 0.018);
      });

      // 長出直方圖長條並淡出小數字
      tl.to(chipLayer, { opacity: 0.12, duration: 0.45 }, 1.15);
      st.rows.forEach((r, idx) => {
        const bx = M.left + idx * BIN_W;
        const bh = BASE_Y - yScale(r.count);
        const bar = svgEl("rect", {
          x: bx, y: BASE_Y, width: BIN_W, height: 0,
          fill: "#3B6E8C", "fill-opacity": 0.88, stroke: "#1E2421", "stroke-width": 1.5
        });
        tl.to(bar, { attr: { y: BASE_Y - bh, height: bh }, duration: 0.65, ease: "back.out(1.15)" }, 1.2 + idx * 0.15);

        const cnt = svgEl("text", {
          x: bx + BIN_W / 2, y: BASE_Y - bh - 10,
          "text-anchor": "middle", "font-size": 15, "font-weight": 700, fill: "#1E2421", opacity: 0
        });
        cnt.textContent = `${r.count} 人`;
        tl.to(cnt, { opacity: 1, duration: 0.3 }, 1.55 + idx * 0.15);
      });
    }

    // ─── 第三幕：疊積木 → 累積次數折線圖 ───
    else if (sceneNum === 3) {
      const { yScale } = drawAxes({ maxY, showRightPct: true });

      // 底層淡色直方圖
      st.rows.forEach((r, idx) => {
        const bx = M.left + idx * BIN_W;
        const bh = BASE_Y - yScale(r.count);
        svgEl("rect", {
          x: bx, y: BASE_Y - bh, width: BIN_W, height: bh,
          fill: "#3B6E8C", "fill-opacity": 0.28, stroke: "#3B6E8C", "stroke-width": 1
        });
      });

      // 複製長條並依序向上疊加（積木）
      let prevCum = 0;
      st.rows.forEach((r, idx) => {
        const bx = M.left + idx * BIN_W;
        const bh = BASE_Y - yScale(r.count);
        const startY = BASE_Y - bh;
        const endY = yScale(prevCum + r.count);

        const stackBar = svgEl("rect", {
          x: bx, y: startY, width: BIN_W, height: bh,
          fill: "#D95D39", "fill-opacity": 0.22, stroke: "#D95D39", "stroke-width": 1.5, opacity: 0
        });

        tl.to(stackBar, { opacity: 1, duration: 0.2 }, 0.35 + idx * 0.45);
        tl.to(stackBar, { attr: { y: endY }, duration: 0.65, ease: "power3.out" }, 0.45 + idx * 0.45);

        const cumLbl = svgEl("text", {
          x: bx + BIN_W / 2, y: endY - 8,
          "text-anchor": "middle", "font-size": 13, "font-weight": 700, fill: "#D95D39", opacity: 0
        });
        cumLbl.textContent = `累積 ${r.cum}`;
        tl.to(cumLbl, { opacity: 1, duration: 0.25 }, 0.95 + idx * 0.45);

        prevCum += r.count;
      });

      // 畫累積折線
      const pts = [[M.left, BASE_Y]];
      st.rows.forEach((r, idx) => {
        pts.push([M.left + (idx + 1) * BIN_W, yScale(r.cum)]);
      });
      const d = pts.map((p, i) => `${i === 0 ? "M" : "L"}${p[0]},${p[1]}`).join(" ");
      const path = svgEl("path", { d, fill: "none", stroke: "#D95D39", "stroke-width": 3.2 });
      const len = path.getTotalLength();
      path.style.strokeDasharray = len;
      path.style.strokeDashoffset = len;
      tl.to(path, { strokeDashoffset: 0, duration: 1.2, ease: "power2.inOut" }, 2.35);

      pts.forEach((p, idx) => {
        const dot = svgEl("circle", { cx: p[0], cy: p[1], r: 5, fill: "#D95D39", stroke: "#FCFBF7", "stroke-width": 1.8, opacity: 0 });
        tl.to(dot, { opacity: 1, duration: 0.2 }, 2.4 + idx * 0.22);
      });

      // 簡潔生活比喻圖例
      const note = svgEl("g", { opacity: 0 });
      svgEl("rect", { x: M.left + 16, y: M.top + 14, width: 292, height: 52, fill: "#FCFBF7", stroke: "#D8D3C8" }, note);
      const n1 = svgEl("text", { x: M.left + 28, y: M.top + 35, "font-size": 12.5, "font-weight": 700, fill: "#3B6E8C" }, note);
      n1.textContent = "■ 單月零用錢 ＝ 各組直方圖";
      const n2 = svgEl("text", { x: M.left + 28, y: M.top + 55, "font-size": 12.5, "font-weight": 700, fill: "#D95D39" }, note);
      n2.textContent = "━ 存錢筒總額 ＝ 累積次數折線";
      tl.to(note, { opacity: 1, duration: 0.4 }, 2.8);
    }

    // ─── 第四幕：50% 切線找中位數 + 最陡斜率高亮 ───
    else if (sceneNum === 4) {
      const { yScale } = drawAxes({ maxY, showRightPct: true });

      // 淡色直方圖
      st.rows.forEach((r, idx) => {
        const bx = M.left + idx * BIN_W;
        const bh = BASE_Y - yScale(r.count);
        svgEl("rect", {
          x: bx, y: BASE_Y - bh, width: BIN_W, height: bh,
          fill: "#3B6E8C", "fill-opacity": 0.16, stroke: "#3B6E8C", "stroke-width": 1
        });
      });

      // 累積折線
      const pts = [[M.left, BASE_Y]];
      st.rows.forEach((r, idx) => pts.push([M.left + (idx + 1) * BIN_W, yScale(r.cum)]));
      const d = pts.map((p, i) => `${i === 0 ? "M" : "L"}${p[0]},${p[1]}`).join(" ");
      svgEl("path", { d, fill: "none", stroke: "#D95D39", "stroke-width": 2.8 });
      pts.forEach((p) => svgEl("circle", { cx: p[0], cy: p[1], r: 4.5, fill: "#D95D39" }));

      // 高亮最陡斜率段
      const sIdx = st.steepestIdx;
      const pA = pts[sIdx], pB = pts[sIdx + 1];
      const steepSeg = svgEl("line", {
        x1: pA[0], y1: pA[1], x2: pB[0], y2: pB[1],
        stroke: "#D95D39", "stroke-width": 6, "stroke-opacity": 0.35, opacity: 0
      });
      const steepBadge = svgEl("text", {
        x: (pA[0] + pB[0]) / 2 - 12, y: (pA[1] + pB[1]) / 2 - 16,
        "text-anchor": "end", "font-size": 12.5, "font-weight": 700, fill: "#D95D39", opacity: 0
      });
      steepBadge.textContent = `斜率最陡：${st.rows[sIdx].label} 分最集中`;

      // 50% 切線動畫
      const halfY = yScale(st.half);
      const medX = M.left + ((st.medianScore - 60) / 10) * BIN_W;

      const halfTag = svgEl("g", { opacity: 0 });
      svgEl("rect", { x: M.left + PLOT_W + 6, y: halfY - 12, width: 78, height: 24, fill: "#2A9D8F" }, halfTag);
      const ht = svgEl("text", { x: M.left + PLOT_W + 45, y: halfY + 4, "text-anchor": "middle", "font-size": 12, "font-weight": 700, fill: "#fff" }, halfTag);
      ht.textContent = `50% (${st.half}人)`;

      const hLine = svgEl("line", {
        x1: M.left + PLOT_W, y1: halfY, x2: M.left + PLOT_W, y2: halfY,
        stroke: "#2A9D8F", "stroke-width": 2.6, "stroke-dasharray": "7 5"
      });
      const hitDot = svgEl("circle", { cx: medX, cy: halfY, r: 6.5, fill: "#2A9D8F", stroke: "#FCFBF7", "stroke-width": 2, opacity: 0 });
      const vLine = svgEl("line", {
        x1: medX, y1: halfY, x2: medX, y2: halfY,
        stroke: "#2A9D8F", "stroke-width": 2.6, "stroke-dasharray": "7 5"
      });
      const medLabel = svgEl("g", { opacity: 0 });
      svgEl("rect", { x: medX - 66, y: BASE_Y + 28, width: 132, height: 26, fill: "#2A9D8F" }, medLabel);
      const mt = svgEl("text", { x: medX, y: BASE_Y + 45, "text-anchor": "middle", "font-size": 12.5, "font-weight": 700, fill: "#fff" }, medLabel);
      mt.textContent = `中位數 ≈ ${st.medianScore.toFixed(1)} 分`;

      tl.to(halfTag, { opacity: 1, duration: 0.35 }, 0.3);
      tl.to(hLine, { attr: { x2: medX }, duration: 0.85, ease: "power2.out" }, 0.55);
      tl.to(hitDot, { opacity: 1, duration: 0.2 }, 1.35);
      tl.to(vLine, { attr: { y2: BASE_Y }, duration: 0.7, ease: "power2.out" }, 1.5);
      tl.to(medLabel, { opacity: 1, duration: 0.35 }, 2.1);
      tl.to([steepSeg, steepBadge], { opacity: 1, duration: 0.5 }, 2.3);
    }

    // ─── 第五幕：防呆陷阱：組中點近似值 ───
    else if (sceneNum === 5) {
      const { yScale } = drawAxes({ maxY, showRightPct: false });

      st.rows.forEach((r, idx) => {
        const bx = M.left + idx * BIN_W;
        const bh = BASE_Y - yScale(r.count);
        const isFocus = idx === 1; // 70-80 分組
        svgEl("rect", {
          x: bx, y: BASE_Y - bh, width: BIN_W, height: bh,
          fill: "#3B6E8C", "fill-opacity": isFocus ? 0.92 : 0.18,
          stroke: isFocus ? "#1E2421" : "#3B6E8C", "stroke-width": isFocus ? 2 : 1
        });
      });

      // 聚焦 70-80 分組內的 10 個「?」問號剪影
      const fx = M.left + BIN_W;
      const fh = BASE_Y - yScale(st.rows[1].count);
      const qLayer = svgEl("g");
      const qCount = Math.min(10, Math.max(1, st.rows[1].count));
      for (let i = 0; i < qCount; i++) {
        const col = i % 5;
        const row = Math.floor(i / 5);
        const qx = fx + 24 + col * 30;
        const qy = BASE_Y - fh + 32 + row * 34;
        const q = svgEl("text", { x: qx, y: qy, "text-anchor": "middle", "font-size": 17, "font-weight": 700, fill: "#F8F6F0", opacity: 0 }, qLayer);
        q.textContent = "?";
        tl.to(q, { opacity: 0.9, duration: 0.15 }, 0.3 + i * 0.06);
      }

      // 淡出 ? 並浮現「75 代表」與近似平均數說明框
      const rep = svgEl("g", { opacity: 0 });
      svgEl("rect", { x: fx + BIN_W / 2 - 42, y: BASE_Y - fh - 52, width: 84, height: 38, fill: "#D95D39", stroke: "#1E2421", "stroke-width": 1.5 }, rep);
      const rt = svgEl("text", { x: fx + BIN_W / 2, y: BASE_Y - fh - 27, "text-anchor": "middle", "font-size": 16, "font-weight": 700, fill: "#fff" }, rep);
      rt.textContent = "代表 75";

      const trapBox = svgEl("g", { opacity: 0 });
      svgEl("rect", { x: M.left + 20, y: M.top + 14, width: 410, height: 74, fill: "#FCFBF7", stroke: "#1E2421", "stroke-width": 1.4 }, trapBox);
      const tt1 = svgEl("text", { x: M.left + 34, y: M.top + 38, "font-size": 14, "font-weight": 700, fill: "#D95D39" }, trapBox);
      tt1.textContent = "⚠ 防呆提醒：只知「10 人在 70–80 分」，不知實際個別分數";
      const tt2 = svgEl("text", { x: M.left + 34, y: M.top + 62, "font-size": 13.5, "font-weight": 600, fill: "#1E2421" }, trapBox);
      tt2.textContent = `改用組中點 (65, 75, 85, 95) 計算 → 近似平均數 ≈ ${st.mean.toFixed(2)} 分`;

      tl.to(qLayer, { opacity: 0.25, duration: 0.4 }, 1.2);
      tl.to(rep, { opacity: 1, y: -4, duration: 0.5, ease: "back.out(1.4)" }, 1.35);
      tl.to(trapBox, { opacity: 1, duration: 0.45 }, 1.75);
    }
  }

  // ─── 自由探索模式：平滑連動圖表 ───
  let exploreRefs = null;
  function initExploreChart() {
    clearSvg();
    const st = computeStats();
    const maxY = Math.max(30, st.total || 30);
    const { yScale } = drawAxes({ maxY, showRightPct: true });

    const bars = [];
    const barLabels = [];
    st.rows.forEach((r, idx) => {
      const bx = M.left + idx * BIN_W;
      const bh = BASE_Y - yScale(r.count);
      const rect = svgEl("rect", {
        x: bx, y: BASE_Y - bh, width: BIN_W, height: bh,
        fill: "#3B6E8C", "fill-opacity": 0.42, stroke: "#3B6E8C", "stroke-width": 1.4
      });
      const lbl = svgEl("text", {
        x: bx + BIN_W / 2, y: BASE_Y - bh - 8,
        "text-anchor": "middle", "font-size": 13, "font-weight": 700, fill: "#3B6E8C"
      });
      lbl.textContent = `${r.count}`;
      bars.push(rect);
      barLabels.push(lbl);
    });

    const cumPath = svgEl("path", { fill: "none", stroke: "#D95D39", "stroke-width": 3 });
    const dots = [];
    for (let i = 0; i < 5; i++) {
      dots.push(svgEl("circle", { r: 5, fill: "#D95D39", stroke: "#FCFBF7", "stroke-width": 1.8 }));
    }

    const hLine = svgEl("line", { stroke: "#2A9D8F", "stroke-width": 2.4, "stroke-dasharray": "7 5" });
    const vLine = svgEl("line", { stroke: "#2A9D8F", "stroke-width": 2.4, "stroke-dasharray": "7 5" });
    const hitDot = svgEl("circle", { r: 6, fill: "#2A9D8F", stroke: "#FCFBF7", "stroke-width": 2 });
    const medTag = svgEl("text", { "text-anchor": "middle", "font-size": 13, "font-weight": 700, fill: "#2A9D8F" });

    exploreRefs = { bars, barLabels, cumPath, dots, hLine, vLine, hitDot, medTag };
    updateExploreChart();
  }

  function updateExploreChart() {
    if (!exploreRefs) return;
    const st = computeStats();
    const maxY = Math.max(30, st.total || 30);
    const yScale = (val) => BASE_Y - (val / maxY) * PLOT_H;

    // 確保 Y 軸數字在 total > 30 時也同步更新，最簡單做法是重算刻度或固定上限隨總人數縮放
    // 若總人數超過 30，重建軸線以維持比例正確
    const currentAxisMax = Number(svg.dataset.axisMax || 30);
    if (currentAxisMax !== maxY) {
      svg.dataset.axisMax = maxY;
      initExploreChart();
      return;
    }

    const pts = [[M.left, BASE_Y]];
    st.rows.forEach((r, idx) => {
      const bh = BASE_Y - yScale(r.count);
      gsap.to(exploreRefs.bars[idx], {
        attr: { y: BASE_Y - bh, height: bh },
        duration: 0.35,
        ease: "power2.out"
      });
      gsap.to(exploreRefs.barLabels[idx], {
        attr: { y: BASE_Y - bh - 8 },
        duration: 0.35,
        ease: "power2.out"
      });
      exploreRefs.barLabels[idx].textContent = `${r.count}`;
      pts.push([M.left + (idx + 1) * BIN_W, yScale(r.cum)]);
    });

    const d = pts.map((p, i) => `${i === 0 ? "M" : "L"}${p[0]},${p[1]}`).join(" ");
    exploreRefs.cumPath.setAttribute("d", d);
    pts.forEach((p, idx) => {
      gsap.to(exploreRefs.dots[idx], { attr: { cx: p[0], cy: p[1] }, duration: 0.35, ease: "power2.out" });
    });

    const halfY = yScale(st.half);
    const medX = M.left + ((st.medianScore - 60) / 10) * BIN_W;
    const vis = st.total > 0 ? 1 : 0;
    gsap.to(exploreRefs.hLine, { attr: { x1: M.left + PLOT_W, y1: halfY, x2: medX, y2: halfY }, opacity: vis, duration: 0.35 });
    gsap.to(exploreRefs.vLine, { attr: { x1: medX, y1: halfY, x2: medX, y2: BASE_Y }, opacity: vis, duration: 0.35 });
    gsap.to(exploreRefs.hitDot, { attr: { cx: medX, cy: halfY }, opacity: vis, duration: 0.35 });
    gsap.to(exploreRefs.medTag, { attr: { x: medX, y: BASE_Y + 46 }, opacity: vis, duration: 0.35 });
    exploreRefs.medTag.textContent = st.total > 0 ? `50% 中位數 ≈ ${st.medianScore.toFixed(1)} 分` : "";
  }

  function renderSliders() {
    slidersWrap.innerHTML = "";
    groups.forEach((g, idx) => {
      const row = document.createElement("div");
      row.className = "slider-row";
      row.innerHTML = `
        <label for="slider_${idx}">${g.label} 分</label>
        <input id="slider_${idx}" type="range" min="0" max="20" step="1" value="${g.count}" />
        <span class="slider-val" id="sval_${idx}">${g.count} 人</span>
      `;
      const input = row.querySelector("input");
      const valEl = row.querySelector(".slider-val");
      input.addEventListener("input", () => {
        groups[idx].count = Number(input.value);
        valEl.textContent = `${groups[idx].count} 人`;
        updateSidebar();
        updateExploreChart();
      });
      slidersWrap.appendChild(row);
    });
  }

  function switchMode(newMode) {
    mode = newMode;
    modeStoryBtn.classList.toggle("active", mode === "story");
    modeExploreBtn.classList.toggle("active", mode === "explore");
    storyBar.hidden = mode !== "story";
    exploreControls.hidden = mode !== "explore";

    if (mode === "story") {
      document.getElementById("cueCard").hidden = false;
      renderStoryScene(currentScene);
    } else {
      document.getElementById("cueCard").hidden = true;
      stageCaption.textContent = "自由探索白板模式：拖動右側滑桿，即時觀察圖表與 50% 中位數切線連動";
      svg.dataset.axisMax = Math.max(30, computeStats().total || 30);
      renderSliders();
      initExploreChart();
    }
  }

  function toggleRecordingMode() {
    document.body.classList.toggle("recording-mode");
  }

  // 事件綁定
  modeStoryBtn.onclick = () => switchMode("story");
  modeExploreBtn.onclick = () => switchMode("explore");
  recordModeBtn.onclick = toggleRecordingMode;
  exitRecordBtn.onclick = toggleRecordingMode;

  document.querySelectorAll(".pill").forEach((pill) => {
    pill.onclick = () => renderStoryScene(Number(pill.dataset.scene));
  });

  replaySceneBtn.onclick = () => renderStoryScene(currentScene);
  nextSceneBtn.onclick = () => {
    const next = currentScene < 5 ? currentScene + 1 : 1;
    renderStoryScene(next);
  };

  resetDataBtn.onclick = () => {
    groups = DEFAULT_GROUPS.map((g) => ({ ...g }));
    renderSliders();
    updateSidebar();
    svg.dataset.axisMax = 30;
    initExploreChart();
  };

  // 鍵盤快捷鍵
  window.addEventListener("keydown", (e) => {
    if (e.key === "h" || e.key === "H") {
      toggleRecordingMode();
    } else if (e.key === "m" || e.key === "M") {
      switchMode(mode === "story" ? "explore" : "story");
    } else if (mode === "story") {
      if (e.key === "ArrowRight") {
        renderStoryScene(currentScene < 5 ? currentScene + 1 : 1);
      } else if (e.key === "ArrowLeft") {
        renderStoryScene(currentScene > 1 ? currentScene - 1 : 5);
      } else if (e.key === "r" || e.key === "R") {
        renderStoryScene(currentScene);
      }
    }
  });

  // 初始化
  updateSidebar();
  switchMode("story");
})();
