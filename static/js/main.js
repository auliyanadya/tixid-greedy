/**
 * TIX ID Greedy Scheduler — main.js
 * Frontend logic: simulasi, rendering, charts
 */

"use strict";

// ─────────────────────────────────────────────────────────
//  CONSTANTS
// ─────────────────────────────────────────────────────────

const FILM_NAMES = [
  "Ghost in the Cell",
  "Salmokji: Whispering Water",
  "Ayah, Ini Arahnya Kemana?",
  "The Devil Wears Prada 2",
  "Kupeluk Kamu Selamanya",
  "Dilan ITB 1997",
];

const FILM_COLORS = ["#c8960c", "#378add", "#22c55e", "#c792ea", "#ef9f27", "#ed93b1"];

const STEP_ICONS = {
  sort: "⇅", init: "⚑", pick: "✓", skip: "✗", done: "🏆",
};
const STEP_ICON_CLS = {
  sort: "si-sort", init: "si-init", pick: "si-pick", skip: "si-skip", done: "si-done",
};

// ─────────────────────────────────────────────────────────
//  STATE
// ─────────────────────────────────────────────────────────

let state = {
  mode     : "auto",   // "auto" | "step"
  speed    : 700,      // ms per step
  steps    : [],
  stepIdx  : 0,
  running  : false,
  result   : null,
  dataset  : [],       // fetched from /api/dataset
};

// ─────────────────────────────────────────────────────────
//  UTILS
// ─────────────────────────────────────────────────────────

function toMins(t) {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
}
function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

// ─────────────────────────────────────────────────────────
//  SLIDERS
// ─────────────────────────────────────────────────────────

function minsToTime(m) {
  return String(Math.floor(m / 60)).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0");
}

function updateSliders() {
  const sv = parseInt(document.getElementById("startSlider").value);
  let ev   = parseInt(document.getElementById("endSlider").value);
  if (ev <= sv + 30) {
    ev = sv + 30;
    document.getElementById("endSlider").value = ev;
  }
  document.getElementById("startDisp").textContent = minsToTime(sv);
  document.getElementById("endDisp").textContent   = minsToTime(ev);
}

// ─────────────────────────────────────────────────────────
//  TABS
// ─────────────────────────────────────────────────────────

function switchTab(name, btn) {
  document.querySelectorAll(".tab-pane").forEach(p => p.classList.remove("active"));
  document.querySelectorAll(".tab-btn").forEach(b => b.classList.remove("active"));
  document.getElementById("tab-" + name).classList.add("active");
  btn.classList.add("active");
}

// ─────────────────────────────────────────────────────────
//  MODE & SPEED
// ─────────────────────────────────────────────────────────

function setMode(m) {
  state.mode = m;
  document.querySelectorAll("[data-mode]").forEach(b => {
    b.classList.toggle("active", b.dataset.mode === m);
  });
  document.getElementById("speedGroup").style.display = m === "step" ? "none" : "block";
}

function setSpeed(s, btn) {
  state.speed = s;
  document.querySelectorAll("[data-speed]").forEach(b => b.classList.remove("active"));
  btn.classList.add("active");
}

// ─────────────────────────────────────────────────────────
//  RUN GREEDY (calls Flask API)
// ─────────────────────────────────────────────────────────

async function runGreedy() {
  if (state.running) return;

  const userStart = minsToTime(parseInt(document.getElementById("startSlider").value));
  const userEnd   = minsToTime(parseInt(document.getElementById("endSlider").value));

  // UI feedback
  const runBtn = document.getElementById("runBtn");
  runBtn.disabled = true;
  runBtn.innerHTML = `<span class="spin">⟳</span> Memproses...`;

  try {
    const res  = await fetch("/api/run", {
      method : "POST",
      headers: { "Content-Type": "application/json" },
      body   : JSON.stringify({ start: userStart, end: userEnd }),
    });
    const data = await res.json();

    if (data.error) {
      alert("⚠ " + data.error);
      runBtn.disabled = false;
      runBtn.innerHTML = "▶ &nbsp;Jalankan Greedy";
      return;
    }

    state.result  = data;
    state.steps   = data.steps;
    state.stepIdx = 0;

    // Reset log
    document.getElementById("stepLogBody").innerHTML = "";

    // Update stats immediately (out count doesn't change)
    document.getElementById("s-out").textContent = data.total_out;

    if (state.mode === "step") {
      document.getElementById("stepBtn").style.display = "flex";
      applyStep(state.steps[0]);
      state.stepIdx = 1;
      runBtn.innerHTML = "▶ &nbsp;Jalankan Greedy";
      return;
    }

    // Auto mode
    state.running = true;
    for (let i = 0; i < state.steps.length; i++) {
      applyStep(state.steps[i]);
      if (i < state.steps.length - 1) await sleep(state.speed);
    }
    state.running = false;
    runBtn.innerHTML = "▶ &nbsp;Jalankan Greedy";

  } catch (err) {
    console.error(err);
    alert("Gagal konek ke server. Pastikan Flask sudah berjalan.");
    runBtn.disabled  = false;
    runBtn.innerHTML = "▶ &nbsp;Jalankan Greedy";
  }
}

function nextStep() {
  if (state.stepIdx >= state.steps.length) {
    document.getElementById("stepBtn").disabled = true;
    return;
  }
  applyStep(state.steps[state.stepIdx]);
  state.stepIdx++;
  if (state.stepIdx >= state.steps.length) {
    document.getElementById("stepBtn").disabled = true;
  }
}

// ─────────────────────────────────────────────────────────
//  APPLY ONE STEP
// ─────────────────────────────────────────────────────────

function applyStep(step) {
  const selSet = new Set(step.selected_ids);
  const outSet = new Set(step.out_ids);
  const curId  = step.current_id;

  // Stats
  document.getElementById("s-sel").textContent  = selSet.size;
  const skipCount = state.dataset.filter(
    m => !selSet.has(m.id) && !outSet.has(m.id) && m.id !== curId
  ).length;
  document.getElementById("s-skip").textContent = skipCount;

  // Pseudocode highlight
  document.querySelectorAll(".ps-line").forEach(el => el.classList.remove("active"));
  const psMap = {
    sort: ["ps3","ps4"],
    init: ["ps5","ps6"],
    pick: ["ps9","ps10","ps11"],
    skip: ["ps9","ps10","ps12"],
    done: ["ps14","ps15"],
  };
  (psMap[step.type] || []).forEach(id => {
    const el = document.getElementById(id);
    if (el) el.classList.add("active");
  });

  // Table
  renderTable(selSet, outSet, curId);

  // Timeline
  renderTimeline(selSet, outSet, curId);

  // Log entry
  addLogEntry(step);
}

// ─────────────────────────────────────────────────────────
//  RENDER TABLE
// ─────────────────────────────────────────────────────────

function renderTable(selSet, outSet, curId) {
  const sorted = [...state.dataset].sort((a, b) => toMins(a.end) - toMins(b.end));
  const tbody  = document.getElementById("tableBody");

  tbody.innerHTML = sorted.map((m, i) => {
    let rowCls    = "";
    let badgeHtml = `<span class="badge badge-init">–</span>`;

    if (!selSet) {
      // initial state
    } else if (curId === m.id) {
      rowCls    = "row-cur";
      badgeHtml = `<span class="badge badge-cur">🔍 Diperiksa</span>`;
    } else if (outSet.has(m.id)) {
      rowCls    = "row-out";
      badgeHtml = `<span class="badge badge-out">Di Luar Waktu</span>`;
    } else if (selSet.has(m.id)) {
      rowCls    = "row-sel";
      badgeHtml = `<span class="badge badge-sel">✓ Dipilih</span>`;
    } else if (selSet !== null) {
      rowCls    = "row-rej";
      badgeHtml = `<span class="badge badge-rej">✗ Konflik</span>`;
    }

    const fi  = FILM_NAMES.indexOf(m.title);
    const dot = `<span class="dot" style="background:${FILM_COLORS[fi] || '#888'}"></span>`;

    return `
      <tr class="${rowCls}">
        <td style="color:var(--muted);font-family:'Montserrat',sans-serif;font-weight:700">${i + 1}</td>
        <td class="col-title">${dot}${m.title}</td>
        <td style="font-family:'Montserrat',sans-serif">${m.start}</td>
        <td style="font-family:'Montserrat',sans-serif">${m.end}</td>
        <td style="color:var(--muted)">${m.duration} mnt</td>
        <td>${badgeHtml}</td>
      </tr>`;
  }).join("");
}

// ─────────────────────────────────────────────────────────
//  RENDER TIMELINE
// ─────────────────────────────────────────────────────────

function renderTimeline(selSet, outSet, curId) {
  const userStart = parseInt(document.getElementById("startSlider").value);
  const userEnd   = parseInt(document.getElementById("endSlider").value);
  const tlMin     = Math.min(userStart, toMins("14:00"));
  const tlMax     = Math.max(userEnd,   toMins("23:00"));
  const tlRange   = tlMax - tlMin;

  document.getElementById("tl-s").textContent = minsToTime(tlMin);
  document.getElementById("tl-m").textContent = minsToTime(Math.round((tlMin + tlMax) / 2));
  document.getElementById("tl-e").textContent = minsToTime(tlMax);

  const container = document.getElementById("tlRows");

  container.innerHTML = FILM_NAMES.map((fname, fi) => {
    const filmMovies = state.dataset
      .filter(m => m.title === fname)
      .sort((a, b) => toMins(a.start) - toMins(b.start));

    const segs = filmMovies.map(m => {
      const ms    = toMins(m.start);
      const me    = toMins(m.end);
      const left  = ((ms - tlMin) / tlRange * 100).toFixed(2);
      const width = ((me - ms)   / tlRange * 100).toFixed(2);

      let cls = "rej";
      if (outSet && outSet.has(m.id))  cls = "out";
      if (curId  === m.id)              cls = "cur";
      if (selSet && selSet.has(m.id))  cls = "sel";

      const label = parseFloat(width) > 7 ? m.start : "";
      return `<div class="tl-seg ${cls}"
                   style="left:${left}%;width:${width}%"
                   title="${m.title} ${m.start}–${m.end} (${m.duration}mnt)">
                ${label}
              </div>`;
    }).join("");

    const short = fname.length > 14 ? fname.slice(0, 13) + "…" : fname;
    return `
      <div class="tl-row">
        <div class="tl-film-name" title="${fname}">
          <span class="dot" style="background:${FILM_COLORS[fi]}"></span>${short}
        </div>
        <div class="tl-track">${segs}</div>
      </div>`;
  }).join("");
}

// ─────────────────────────────────────────────────────────
//  ADD LOG ENTRY
// ─────────────────────────────────────────────────────────

function addLogEntry(step) {
  const body = document.getElementById("stepLogBody");
  const div  = document.createElement("div");
  div.className = "step-item" + (["pick","done"].includes(step.type) ? " step-hl" : "");
  div.innerHTML = `
    <div class="step-icon ${STEP_ICON_CLS[step.type]}">${STEP_ICONS[step.type]}</div>
    <div class="step-text">${step.message}</div>`;
  body.appendChild(div);
  body.scrollTop = body.scrollHeight;
}

// ─────────────────────────────────────────────────────────
//  RESET
// ─────────────────────────────────────────────────────────

function resetAll() {
  state.steps   = [];
  state.stepIdx = 0;
  state.running = false;
  state.result  = null;

  const runBtn = document.getElementById("runBtn");
  runBtn.disabled = false;
  runBtn.innerHTML = "▶ &nbsp;Jalankan Greedy";

  const stepBtn = document.getElementById("stepBtn");
  stepBtn.style.display = "none";
  stepBtn.disabled = false;

  document.getElementById("s-sel").textContent  = "–";
  document.getElementById("s-skip").textContent = "–";
  document.getElementById("s-out").textContent  = "–";
  document.getElementById("stepLogBody").innerHTML = `
    <div class="step-empty">
      Tekan <strong style="color:#e8a900">Jalankan Greedy</strong> untuk memulai simulasi...
    </div>`;

  document.querySelectorAll(".ps-line").forEach(el => el.classList.remove("active"));
  renderTable(null, null, null);
  renderTimeline(null, null, null);
}

// ─────────────────────────────────────────────────────────
//  CHARTS (complexity page)
// ─────────────────────────────────────────────────────────

let chartsInitialized = false;

async function initCharts() {
  if (chartsInitialized) return;
  chartsInitialized = true;

  let cxData;
  try {
    const res = await fetch("/api/complexity");
    cxData = await res.json();
  } catch (e) {
    console.error("Could not fetch complexity data", e);
    return;
  }

  const gridColor  = "rgba(255,255,255,0.05)";
  const tickColor  = "#7a9ab8";
  const baseOpts   = {
    responsive: true, maintainAspectRatio: false,
    plugins: { legend: { display: false } },
    scales: {
      x: { grid: { color: gridColor }, ticks: { color: tickColor, font: { size: 10 } } },
      y: { grid: { color: gridColor }, ticks: { color: tickColor, font: { size: 10 }, maxTicksLimit: 5 } },
    },
  };

  // ── Growth Rate Chart
  new Chart(document.getElementById("growthChart"), {
    type: "line",
    data: {
      labels: cxData.n_values,
      datasets: [
        {
          label: "O(n log n)",
          data: cxData.o_nlogn,
          borderColor: "#c8960c",
          backgroundColor: "rgba(200,150,12,0.08)",
          borderWidth: 2.5, pointRadius: 3, tension: 0.4, fill: true,
        },
        {
          label: "O(n)",
          data: cxData.o_n,
          borderColor: "#378add",
          backgroundColor: "transparent",
          borderWidth: 1.5, borderDash: [5,4], pointRadius: 2, tension: 0.1,
        },
        {
          label: "O(n²)",
          data: cxData.o_n2,
          borderColor: "#ef4444",
          backgroundColor: "transparent",
          borderWidth: 1.5, borderDash: [6,3], pointRadius: 2, tension: 0.3,
        },
      ],
    },
    options: { ...baseOpts, scales: { ...baseOpts.scales, y: { ...baseOpts.scales.y, max: 600 } } },
  });

  // ── Scalability Chart
  new Chart(document.getElementById("scaleChart"), {
    type: "bar",
    data: {
      labels: cxData.scalability.labels,
      datasets: [{
        label: "Waktu (ms)",
        data : cxData.scalability.times,
        backgroundColor: [
          "rgba(200,150,12,0.75)","rgba(200,150,12,0.65)",
          "rgba(200,150,12,0.55)","rgba(200,150,12,0.45)",
          "rgba(200,150,12,0.35)","rgba(200,150,12,0.25)",
        ],
        borderColor: "#c8960c", borderWidth: 1, borderRadius: 4,
      }],
    },
    options: baseOpts,
  });

  // ── Distribution chart (dataset page)
  initDatasetCharts();
}

async function initDatasetCharts() {
  const gridColor = "rgba(255,255,255,0.05)";
  const tickColor = "#7a9ab8";

  // Distribution per film
  new Chart(document.getElementById("distChart"), {
    type: "bar",
    data: {
      labels: FILM_NAMES.map(n => n.length > 16 ? n.slice(0, 15) + "…" : n),
      datasets: [{
        label: "Jumlah Jadwal",
        data : [4, 4, 4, 2, 2, 4],
        backgroundColor: FILM_COLORS,
        borderRadius: 4,
      }],
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: {
        x: { grid: { color: gridColor }, ticks: { color: tickColor, font: { size: 9 }, maxRotation: 30 } },
        y: { grid: { color: gridColor }, ticks: { color: tickColor, font: { size: 10 }, stepSize: 1 }, min: 0, max: 6 },
      },
    },
  });

  // Time distribution doughnut
  new Chart(document.getElementById("timeChart"), {
    type: "doughnut",
    data: {
      labels: ["14:00–15:59","16:00–17:59","18:00–19:59","20:00–21:59"],
      datasets: [{
        data: [5, 5, 5, 5],
        backgroundColor: [
          "rgba(200,150,12,0.8)","rgba(55,138,221,0.8)",
          "rgba(34,197,94,0.8)","rgba(199,146,234,0.8)",
        ],
        borderColor: "#08111f", borderWidth: 2,
      }],
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: {
        legend: {
          display: true, position: "right",
          labels: { color: tickColor, font: { size: 10 }, boxWidth: 12, padding: 8 },
        },
      },
    },
  });
}

// ─────────────────────────────────────────────────────────
//  RENDER FULL DATASET TABLE (dataset section)
// ─────────────────────────────────────────────────────────

function renderFullDataset() {
  const tbody = document.getElementById("fullDatasetBody");
  if (!tbody) return;
  tbody.innerHTML = state.dataset.map(m => {
    const fi  = FILM_NAMES.indexOf(m.title);
    const dot = `<span class="dot" style="background:${FILM_COLORS[fi] || '#888'}"></span>`;
    return `
      <tr>
        <td style="color:var(--muted);font-family:'Montserrat',sans-serif;font-weight:700">${m.id}</td>
        <td>${dot}${m.title}</td>
        <td style="font-family:'Montserrat',sans-serif">${m.start}</td>
        <td style="font-family:'Montserrat',sans-serif">${m.end}</td>
        <td style="color:var(--muted)">${m.duration} mnt</td>
      </tr>`;
  }).join("");
}

// ─────────────────────────────────────────────────────────
//  INIT
// ─────────────────────────────────────────────────────────

async function init() {
  // Fetch dataset from Flask
  try {
    const res  = await fetch("/api/dataset");
    const data = await res.json();
    state.dataset = data.data;
  } catch (e) {
    console.error("Cannot fetch dataset", e);
  }

  // Initial render
  renderTable(null, null, null);
  renderTimeline(null, null, null);
  renderFullDataset();
  initCharts();

  // Slider events
  document.getElementById("startSlider").addEventListener("input", updateSliders);
  document.getElementById("endSlider").addEventListener("input", updateSliders);
  updateSliders();
}

document.addEventListener("DOMContentLoaded", init);
