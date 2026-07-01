var canvas = document.querySelector("#sketchCanvas"),
  ctx = canvas.getContext("2d"),
  uiStage = document.querySelector("#uiStage"),
  toast = document.querySelector("#toast");

var state = {
  tool: "pen",
  drawing: false,
  strokes: [],
  currentStroke: null,
  components: [],
  selectedId: null,
  snapshots: [],
  snapshotIndex: -1,
  exportMode: "react",
  theme: "clean",
  backgroundImage: "",
  clipboard: null,
};

var themes = {
  clean: {
    accent: "#126c8f",
    surface: "#ffffff",
    text: "#18212f",
    muted: "#667085",
    image: "#e6f3f7",
    overlay: 0.72,
  },
  bold: {
    accent: "#7c3aed",
    surface: "#f5f3ff",
    text: "#21123d",
    muted: "#6d5a8a",
    image: "#ede9fe",
    overlay: 0.66,
  },
  warm: {
    accent: "#c35b6b",
    surface: "#fff7ed",
    text: "#3a2430",
    muted: "#8a5f62",
    image: "#ffe4d6",
    overlay: 0.68,
  },
  mono: {
    accent: "#18212f",
    surface: "#f8fafc",
    text: "#111827",
    muted: "#64748b",
    image: "#e5e7eb",
    overlay: 0.74,
  },
};

var defaults = {
  button: {
    text: "Get Started",
    w: 132,
    h: 46,
    fill: "#126c8f",
    color: "#ffffff",
  },
  card: {
    text: "Feature card",
    w: 220,
    h: 150,
    fill: "#ffffff",
    color: "#18212f",
  },
  text: {
    text: "Headline text",
    w: 210,
    h: 44,
    fill: "#ffffff",
    color: "#18212f",
  },
  input: {
    text: "Email address",
    w: 220,
    h: 44,
    fill: "#ffffff",
    color: "#667085",
  },
  image: { text: "Image", w: 210, h: 140, fill: "#e6f3f7", color: "#475467" },
  nav: {
    text: "Home  Work  Contact",
    w: 360,
    h: 56,
    fill: "#ffffff",
    color: "#18212f",
  },
};

function resizeCanvas() {
  var r = canvas.getBoundingClientRect(),
    d = window.devicePixelRatio || 1;
  canvas.width = Math.max(1, Math.floor(r.width * d));
  canvas.height = Math.max(1, Math.floor(r.height * d));
  ctx.setTransform(d, 0, 0, d, 0, 0);
  redrawSketch();
}

function showToast(m) {
  toast.textContent = m;
  toast.classList.add("show");
  setTimeout(function () {
    toast.classList.remove("show");
  }, 2200);
}

function point(e) {
  var r = canvas.getBoundingClientRect();
  // Support touch matrices along with traditional pointer events cleanly for cross-device metrics
  var clientX = e.clientX !== undefined ? e.clientX : (e.touches && e.touches[0] ? e.touches[0].clientX : 0);
  var clientY = e.clientY !== undefined ? e.clientY : (e.touches && e.touches[0] ? e.touches[0].clientY : 0);
  return { x: clientX - r.left, y: clientY - r.top };
}

function startDraw(e) {
  if (e.pointerId) canvas.setPointerCapture(e.pointerId);
  state.drawing = true;
  state.currentStroke = {
    tool: state.tool,
    color: document.querySelector("#strokeColor").value,
    size: Number(document.querySelector("#strokeSize").value),
    points: [point(e)],
    corrected: null,
  };
}

function moveDraw(e) {
  if (!state.drawing || !state.currentStroke) return;
  state.currentStroke.points.push(point(e));
  redrawSketch();
  drawStroke(state.currentStroke, true);
}

function endDraw() {
  if (!state.drawing || !state.currentStroke) return;
  state.drawing = false;
  state.currentStroke.corrected = correctStroke(state.currentStroke);
  state.strokes.push(state.currentStroke);
  state.currentStroke = null;
  pushSnapshot("Sketch updated");
  redrawSketch();
}

function drawStroke(s, preview) {
  var p = s.points;
  if (p.length < 2) return;
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.strokeStyle = s.color;
  ctx.lineWidth = s.size;
  if (s.corrected && !preview) {
    ctx.strokeStyle = "#126c8f";
    ctx.lineWidth = Math.max(2, s.size - 1);
    drawShape(s.corrected);
    ctx.restore();
    return;
  }
  ctx.beginPath();
  ctx.moveTo(p[0].x, p[0].y);
  p.slice(1).forEach(function (pt) {
    ctx.lineTo(pt.x, pt.y);
  });
  ctx.stroke();
  ctx.restore();
}

function drawShape(sh) {
  if (sh.kind === "rectangle" || sh.kind === "square")
    ctx.strokeRect(sh.x, sh.y, sh.w, sh.h);
  if (sh.kind === "circle") {
    ctx.beginPath();
    ctx.arc(sh.cx, sh.cy, sh.r, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (sh.kind === "line") {
    ctx.beginPath();
    ctx.moveTo(sh.x1, sh.y1);
    ctx.lineTo(sh.x2, sh.y2);
    ctx.stroke();
  }
}

function redrawSketch() {
  var r = canvas.getBoundingClientRect();
  ctx.clearRect(0, 0, r.width, r.height);
  state.strokes.forEach(function (s) {
    drawStroke(s, false);
  });
}

function correctStroke(s) {
  var p = s.points,
    xs = p.map(function (q) { return q.x; }),
    ys = p.map(function (q) { return q.y; }),
    minX = Math.min.apply(null, xs),
    maxX = Math.max.apply(null, xs),
    minY = Math.min.apply(null, ys),
    maxY = Math.max.apply(null, ys),
    w = maxX - minX,
    h = maxY - minY,
    start = p[0],
    end = p[p.length - 1],
    // Expanded the distance threshold for forgiving wireframe closure loops
    closed = dist(start, end) < Math.max(45, Math.min(w, h) * 0.40),
    diag = dist(start, end),
    len = pathLen(p);
    
  if (s.tool === "rectangle") return normRect(minX, minY, w, h);
  if (s.tool === "circle") return normCircle(minX, minY, w, h);
  if (s.tool === "line")
    return { kind: "line", x1: start.x, y1: start.y, x2: end.x, y2: end.y };
  if (!closed && diag > 20 && len / Math.max(diag, 1) < 1.40)
    return { kind: "line", x1: start.x, y1: start.y, x2: end.x, y2: end.y };
  if (closed && w > 20 && h > 20)
    return cornerScore(p, minX, maxX, minY, maxY) > 0.20
      ? normRect(minX, minY, w, h)
      : normCircle(minX, minY, w, h);
  return null;
}

function normRect(x, y, w, h) {
  if (Math.abs(w - h) / Math.max(w, h, 1) < 0.16) {
    var side = Math.max(w, h);
    return { kind: "square", x: x, y: y, w: side, h: side };
  }
  return { kind: "rectangle", x: x, y: y, w: w, h: h };
}

function normCircle(x, y, w, h) {
  var r = Math.max(w, h) / 2;
  return { kind: "circle", cx: x + w / 2, cy: y + h / 2, r: r };
}

function cornerScore(p, minX, maxX, minY, maxY) {
  var corners = [
      [minX, minY],
      [maxX, minY],
      [maxX, maxY],
      [minX, maxY],
    ],
    near = p.filter(function (pt) {
      return corners.some(function (c) {
        return dist(pt, { x: c[0], y: c[1] }) < 24;
      });
    });
  return near.length / p.length;
}

function dist(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function pathLen(p) {
  return p.slice(1).reduce(function (sum, pt, i) {
    return sum + dist(p[i], pt);
  }, 0);
}

function createComponent(kind, x, y, w, h, text) {
  var p = defaults[kind] || defaults.card,
    t = themes[state.theme] || themes.clean,
    fill = p.fill,
    color = p.color;
  if (kind === "button") fill = t.accent;
  if (kind === "card" || kind === "nav" || kind === "text") fill = t.surface;
  if (kind === "image") fill = t.image;
  if (kind === "card" || kind === "nav" || kind === "text") color = t.text;
  if (kind === "input") color = t.muted;
  return {
    id: typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : 'id-' + Math.random().toString(36).substr(2, 9) + '-' + Date.now(),
    kind: kind,
    text: text || p.text,
    x: Math.round(x),
    y: Math.round(y),
    w: Math.round(w || p.w),
    h: Math.round(h || p.h),
    fill: fill,
    color: color,
  };
}

function componentFromShape(sh, i) {
  if (sh.kind === "circle")
    return createComponent(
      "image",
      sh.cx - sh.r,
      sh.cy - sh.r,
      sh.r * 2,
      sh.r * 2,
      "Avatar " + (i + 1),
    );
  if (sh.kind === "line")
    return createComponent(
      "text",
      sh.x1,
      sh.y1,
      Math.max(120, Math.abs(sh.x2 - sh.x1)),
      36,
      "Section title",
    );
  var kind = sh.h < 58 ? "button" : sh.w > 260 && sh.h < 90 ? "nav" : "card";
  return createComponent(
    kind,
    sh.x,
    sh.y,
    Math.max(70, sh.w),
    Math.max(36, sh.h),
  );
}

function generateFromSketch(source) {
  source = source || "Local shape model";
  var next = state.strokes
    .map(function (s) { return s.corrected; })
    .filter(Boolean)
    .map(componentFromShape);
  if (!next.length) {
    showToast("Draw a few boxes, circles, or lines first.");
    return;
  }
  state.components = next;
  state.selectedId = null;
  pushSnapshot(source + " generated " + next.length + " components");
  renderComponents();
  switchView("ui");
}

function renderComponents() {
  applyStageTheme();
  uiStage.innerHTML = "";
  state.components.forEach(function (c) {
    var n = document.createElement("div");
    n.className = "ui-element" + (c.id === state.selectedId ? " selected" : "");
    n.dataset.id = c.id;
    n.dataset.kind = c.kind;
    n.textContent = c.text;
    Object.assign(n.style, {
      left: c.x + "px",
      top: c.y + "px",
      width: c.w + "px",
      height: c.h + "px",
      background: c.fill,
      color: c.color,
    });
    n.addEventListener("pointerdown", function (e) {
      startMove(e, c.id);
    });
    uiStage.appendChild(n);
  });
  renderInspector();
}

function startMove(e, id) {
  e.preventDefault();
  selectComponent(id);
  var c = findComponent(id),
    o = { x: e.clientX, y: e.clientY, left: c.x, top: c.y };
  function mv(me) {
    c.x = Math.round(o.left + me.clientX - o.x);
    c.y = Math.round(o.top + me.clientY - o.y);
    constrain(c);
    renderComponents();
  }
  function up() {
    window.removeEventListener("pointermove", mv);
    window.removeEventListener("pointerup", up);
    pushSnapshot("Component moved");
  }
  window.addEventListener("pointermove", mv);
  window.addEventListener("pointerup", up, { once: true });
}

function constrain(c) {
  var b = uiStage.getBoundingClientRect();
  c.x = Math.max(0, Math.min(c.x, b.width - c.w));
  c.y = Math.max(0, Math.min(c.y, b.height - c.h));
}

function selectComponent(id) {
  state.selectedId = id;
  renderComponents();
}

function findComponent(id) {
  return state.components.find(function (c) { return c.id === id; });
}

function renderInspector() {
  var c = findComponent(state.selectedId);
  document.querySelector("#emptyInspector").classList.toggle("hidden", !!c);
  document.querySelector("#inspectorForm").classList.toggle("hidden", !c);
  if (!c) return;
  [
    ["#editText", c.text],
    ["#editX", c.x],
    ["#editY", c.y],
    ["#editW", c.w],
    ["#editH", c.h],
    ["#editFill", c.fill],
    ["#editColor", c.color],
  ].forEach(function (x) {
    document.querySelector(x[0]).value = x[1];
  });
}

function updateSelected(patch) {
  var c = findComponent(state.selectedId);
  if (!c) return;
  Object.assign(c, patch);
  constrain(c);
  renderComponents();
}

function updateSelectedFinal(patch) {
  var c = findComponent(state.selectedId);
  if (!c) return;
  Object.assign(c, patch);
  constrain(c);
  renderComponents();
  pushSnapshot("Component updated");
}

function pushSnapshot(label) {
  var snap = {
    label: label,
    at: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    strokes: structuredClone(state.strokes),
    components: structuredClone(state.components),
  };
  state.snapshots = state.snapshots.slice(0, state.snapshotIndex + 1);
  state.snapshots.push(snap);
  state.snapshotIndex = state.snapshots.length - 1;
  renderHistory();
}

function restoreSnapshot(i) {
  var s = state.snapshots[i];
  if (!s) return;
  state.snapshotIndex = i;
  state.strokes = structuredClone(s.strokes);
  state.components = structuredClone(s.components);
  state.selectedId = null;
  redrawSketch();
  renderComponents();
  renderHistory();
}

function undo() {
  if (state.snapshotIndex > 0) restoreSnapshot(state.snapshotIndex - 1);
}

function redo() {
  if (state.snapshotIndex < state.snapshots.length - 1)
    restoreSnapshot(state.snapshotIndex + 1);
}

function renderHistory() {
  var list = document.querySelector("#historyList");
  list.innerHTML = "";
  state.snapshots
    .slice(-6)
    .reverse()
    .forEach(function (s) {
      var i = state.snapshots.indexOf(s),
        row = document.createElement("div");
      row.className = "history-item";
      row.innerHTML = "<span>" + s.at + " - " + s.label + "</span>";
      var b = document.createElement("button");
      b.textContent = "Load";
      b.onclick = function () { restoreSnapshot(i); };
      row.appendChild(b);
      list.appendChild(row);
    });
}

function saveProject() {
  var saved = getSaved(),
    entry = {
        id: typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : 'id-' + Math.random().toString(36).substr(2, 9) + '-' + Date.now(),
      name: "Screen " + (saved.length + 1),
      at: new Date().toLocaleString(),
      strokes: state.strokes,
      components: state.components,
      theme: state.theme,
      backgroundImage: state.backgroundImage,
    };
  saved.unshift(entry);
  localStorage.setItem("sketchforge-projects", JSON.stringify(saved.slice(0, 12)));
  renderSaved();
  showToast("Saved to browser history.");
}

function getSaved() {
  return JSON.parse(localStorage.getItem("sketchforge-projects") || "[]");
}

function renderSaved() {
  var list = document.querySelector("#savedList"),
    saved = getSaved();
  list.innerHTML = "";
  if (!saved.length) {
    list.textContent = "No saved screens yet.";
    return;
  }
  saved.forEach(function (entry) {
    var row = document.createElement("div");
    row.className = "saved-item";
    row.innerHTML = "<span>" + entry.name + "<br><small>" + entry.at + "</small></span>";
    var b = document.createElement("button");
    b.textContent = "Open";
    b.onclick = function () {
      state.strokes = entry.strokes || [];
      state.components = entry.components || [];
      state.theme = entry.theme || "clean";
      state.backgroundImage = entry.backgroundImage || "";
      state.selectedId = null;
      pushSnapshot("Opened " + entry.name);
      redrawSketch();
      renderComponents();
      switchView("ui");
    };
    row.appendChild(b);
    list.appendChild(row);
  });
}

function switchView(view) {
  document.querySelectorAll(".tab").forEach(function (t) {
    t.classList.toggle("active", t.dataset.view === view);
  });
  document.querySelector("#sketchView").classList.toggle("active", view === "sketch");
  document.querySelector("#uiView").classList.toggle("active", view === "ui");
  if (view === "sketch") resizeCanvas();
}

function esc(v) {
  return String(v).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
}

function buildCode() {
  var bg = state.backgroundImage
    ? "background-image:linear-gradient(rgba(255,255,255,.72),rgba(255,255,255,.72)),url(" + state.backgroundImage + ");background-size:cover;background-position:center;"
    : "";
  var reactBg = state.backgroundImage
    ? ' style={{backgroundImage:"linear-gradient(rgba(255,255,255,.72),rgba(255,255,255,.72)),url(' + state.backgroundImage + ')",backgroundSize:"cover",backgroundPosition:"center"}}'
    : "";
  var htmlBg = state.backgroundImage
    ? ' style="background-image:linear-gradient(rgba(255,255,255,.72),rgba(255,255,255,.72)),url(' + state.backgroundImage + ');background-size:cover;background-position:center;"'
    : "";
  var css = ".generated-screen{position:relative;width:100%;min-height:720px;background:#fff;" + bg + "font-family:Inter,system-ui,sans-serif}.generated-item{position:absolute;display:flex;align-items:center;justify-content:center;border:1px solid #d9e1ea;border-radius:8px;padding:10px;box-shadow:0 8px 20px rgba(24,33,47,.08)}";
  
  var react = 'export default function GeneratedScreen(){\n  return (\n    <main className="generated-screen"' + reactBg + ">\n" +
    state.components.map(function (c) {
        return '      <div className="generated-item ' + c.kind + '" style={{left:' + c.x + ",top:" + c.y + ",width:" + c.w + ",height:" + c.h + ',background:"' + c.fill + '",color:"' + c.color + '"}}>' + esc(c.text) + "</div>";
      }).join("\n") + "\n    </main>\n  );\n}";
      
  var html = '<style>\n' + css + '\n</style>\n<main class="generated-screen"' + htmlBg + ">\n" +
    state.components.map(function (c) {
        return '  <div class="generated-item ' + c.kind + '" style="left:' + c.x + "px;top:" + c.y + "px;width:" + c.w + "px;height:" + c.h + "px;background:" + c.fill + ";color:" + c.color + ';">' + esc(c.text) + "</div>";
      }).join("\n") + "\n</main>";
  return { react: react, html: html, css: css };
}

function openExport() {
  document.querySelector("#exportDialog").showModal();
  renderExport();
}

function renderExport() {
  var code = buildCode();
  document.querySelector("#exportCode").value = code[state.exportMode];
  document.querySelectorAll(".export-tab").forEach(function (t) {
    t.classList.toggle("active", t.dataset.export === state.exportMode);
  });
}

function applyStageTheme() {
  var t = themes[state.theme] || themes.clean;
  uiStage.style.setProperty("--stage-overlay", String(t.overlay));
  uiStage.style.backgroundImage = state.backgroundImage ? 'url("' + state.backgroundImage.replaceAll('"', "%22") + '")' : "";
  document.querySelectorAll(".theme-chip").forEach(function (chip) {
    chip.classList.toggle("active", chip.dataset.theme === state.theme);
  });
}

function applyTheme(name) {
  state.theme = name;
  if (!themes[name]) state.theme = "clean";
  state.components.forEach(function (c) {
    var t = themes[state.theme];
    if (c.kind === "button") { c.fill = t.accent; c.color = "#ffffff"; }
    if (c.kind === "card" || c.kind === "nav" || c.kind === "text") { c.fill = t.surface; c.color = t.text; }
    if (c.kind === "input") { c.fill = "#ffffff"; c.color = t.muted; }
    if (c.kind === "image") { c.fill = t.image; c.color = t.muted; }
  });
  pushSnapshot("Theme changed");
  renderComponents();
}

function previewBackgroundImage(value) {
  state.backgroundImage = value || "";
  renderComponents();
}

function setBackgroundImage(value) {
  state.backgroundImage = value || "";
  pushSnapshot(state.backgroundImage ? "Background image added" : "Background cleared");
  renderComponents();
}

function copySelectedComponent() {
  var c = findComponent(state.selectedId);
  if (!c) return;
  state.clipboard = structuredClone(c);
  showToast("Component copied.");
}

function pasteComponent() {
  if (!state.clipboard) return;
  var copy = structuredClone(state.clipboard);
  copy.id = crypto.randomUUID();
  copy.x += 24;
  copy.y += 24;
  state.components.push(copy);
  state.selectedId = copy.id;
  pushSnapshot("Component pasted");
  renderComponents();
}

function wire() {
  window.addEventListener("resize", resizeCanvas);
  canvas.addEventListener("pointerdown", startDraw);
  canvas.addEventListener("pointermove", moveDraw);
  canvas.addEventListener("pointerup", endDraw);
  canvas.addEventListener("pointercancel", endDraw);
  
  document.querySelectorAll(".tool-button[data-tool]").forEach(function (b) {
    b.onclick = function () {
      state.tool = b.dataset.tool;
      document.querySelectorAll(".tool-button").forEach(function (x) { x.classList.remove("active"); });
      b.classList.add("active");
    };
  });
  
  document.querySelector("#clearSketch").onclick = function () {
    state.strokes = [];
    pushSnapshot("Sketch cleared");
    redrawSketch();
  };
  
  document.querySelectorAll(".theme-chip").forEach(function (chip) {
    chip.onclick = function () { applyTheme(chip.dataset.theme); };
  });
  
  var bgUrlInput = document.querySelector("#backgroundUrl");
  bgUrlInput.addEventListener("input", function (e) { previewBackgroundImage(e.target.value.trim()); });
  bgUrlInput.addEventListener("change", function (e) { setBackgroundImage(e.target.value.trim()); });
  
  document.querySelector("#backgroundFile").addEventListener("change", function (e) {
    var file = e.target.files && e.target.files[0];
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () { setBackgroundImage(reader.result); };
    reader.readAsDataURL(file);
  });
  
  document.querySelector("#clearBackground").onclick = function () {
    document.querySelector("#backgroundUrl").value = "";
    document.querySelector("#backgroundFile").value = "";
    setBackgroundImage("");
  };
  
  window.addEventListener("keydown", function (e) {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "c" && state.selectedId) {
      e.preventDefault();
      copySelectedComponent();
    }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "v" && state.clipboard) {
      e.preventDefault();
      pasteComponent();
    }
  });
  
  document.querySelectorAll(".tab").forEach(function (t) {
    t.onclick = function () { switchView(t.dataset.view); };
  });
  
  document.querySelector("#generateBtn").onclick = function () { generateFromSketch(); };
  document.querySelector("#saveBtn").onclick = saveProject;
  document.querySelector("#undoBtn").onclick = undo;
  document.querySelector("#redoBtn").onclick = redo;
  document.querySelector("#exportBtn").onclick = openExport;
  document.querySelector("#closeExport").onclick = function () { document.querySelector("#exportDialog").close(); };
  
  document.querySelector("#copyCode").onclick = async function () {
    await navigator.clipboard.writeText(document.querySelector("#exportCode").value);
    showToast("Code copied.");
  };
  
  document.querySelectorAll(".export-tab").forEach(function (t) {
    t.onclick = function () {
      state.exportMode = t.dataset.export;
      renderExport();
    };
  });
  
  document.querySelectorAll(".component-chip").forEach(function (chip) {
    chip.addEventListener("dragstart", function (e) { e.dataTransfer.setData("kind", chip.dataset.kind); });
  });
  
  uiStage.addEventListener("dragover", function (e) { e.preventDefault(); });
  uiStage.addEventListener("drop", function (e) {
    e.preventDefault();
    var kind = e.dataTransfer.getData("kind");
    if (!kind) return;
    var r = uiStage.getBoundingClientRect(),
      p = defaults[kind],
      c = createComponent(
        kind,
        e.clientX - r.left - (p.w / 2),
        e.clientY - r.top - (p.h / 2),
        p.w,
        p.h
      );
    state.components.push(c);
    state.selectedId = c.id;
    pushSnapshot(kind + " added");
    renderComponents();
  });
  
  uiStage.addEventListener("pointerdown", function (e) {
    if (e.target === uiStage) {
      state.selectedId = null;
      renderComponents();
    }
  });
  
  [
    ["#editText", "text", String],
    ["#editX", "x", Number],
    ["#editY", "y", Number],
    ["#editW", "w", Number],
    ["#editH", "h", Number],
    ["#editFill", "fill", String],
    ["#editColor", "color", String],
  ].forEach(function (b) {
    var el = document.querySelector(b[0]);
    el.addEventListener("input", function (e) {
      var p = {};
      p[b[1]] = b[2](e.target.value);
      updateSelected(p);
    });
    el.addEventListener("change", function (e) {
      var p = {};
      p[b[1]] = b[2](e.target.value);
      updateSelectedFinal(p);
    });
  });
  
  document.querySelector("#copyComponent").onclick = copySelectedComponent;
  document.querySelector("#pasteComponent").onclick = pasteComponent;
  document.querySelector("#deleteComponent").onclick = function () {
    state.components = state.components.filter(function (c) { return c.id !== state.selectedId; });
    state.selectedId = null;
    pushSnapshot("Component deleted");
    renderComponents();
  };

  resizeCanvas();
}

wire();
renderSaved();
applyStageTheme();
pushSnapshot("Project started");
requestAnimationFrame(resizeCanvas);