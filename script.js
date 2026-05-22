"use strict";

const SCREEN_DPI = 96;
const PAPER_PRESETS = {
  A4: [210, 297],
  A5: [148, 210],
  Letter: [215.9, 279.4],
  A3: [297, 420],
  "A3+": [329, 483],
};
const TO_PX = { mm: SCREEN_DPI / 25.4, cm: SCREEN_DPI / 2.54, px: 1 };

// ---- STATE ----
const state = {
  stickers: [], // { id, src, name, indivW, indivH } — indivW/H in current unit
  unit: "mm",
  paperW: 210,
  paperH: 297,
  stickerW: 50,
  stickerH: 50,
  lockAspect: false,
  gapH: 5,
  gapV: 5,
  margin: 5,
  bgColor: "#ffffff",
  bgTransparent: false,
  snapGrid: true,
  showRuler: true,
  zoom: 1.0,
  placed: [],
  sizeMode: "fixed", // "fixed" | "individual"
  indivStrategy: "sequence",
};

const $ = (id) => document.getElementById(id);

const els = {
  dropZone: $("dropZone"),
  fileInput: $("fileInput"),
  thumbnailGrid: $("thumbnailGrid"),
  btnClear: $("btnClearStickers"),
  paperWidth: $("paperWidth"),
  paperHeight: $("paperHeight"),
  stickerWidth: $("stickerWidth"),
  stickerHeight: $("stickerHeight"),
  lockAspect: $("lockAspect"),
  gapH: $("gapH"),
  gapV: $("gapV"),
  paperMargin: $("paperMargin"),
  gapHLabel: $("gapHLabel"),
  gapVLabel: $("gapVLabel"),
  marginLabel: $("marginLabel"),
  bgColor: $("bgColor"),
  bgColorText: $("bgColorText"),
  bgTransparent: $("bgTransparent"),
  showGrid: $("showGrid"),
  showRuler: $("showRuler"),
  btnReset: $("btnReset"),
  btnPrint: $("btnPrint"),
  btnDownload: $("btnDownload"),
  themeToggle: $("themeToggle"),
  iconSun: $("iconSun"),
  iconMoon: $("iconMoon"),
  btnZoomIn: $("btnZoomIn"),
  btnZoomOut: $("btnZoomOut"),
  btnZoomFit: $("btnZoomFit"),
  zoomLabel: $("zoomLabel"),
  canvasWrapper: $("canvasWrapper"),
  canvasContainer: $("canvasContainer"),
  paperEl: $("paperEl"),
  rulerH: $("rulerH"),
  rulerV: $("rulerV"),
  rulerCorner: $("rulerCorner"),
  gridInfoLabel: $("gridInfoLabel"),
  fitCountLabel: $("fitCountLabel"),
  stickerCountLabel: $("stickerCountLabel"),
  loadingOverlay: $("loadingOverlay"),
  modeFixed: $("modeFixed"),
  modeIndividual: $("modeIndividual"),
  fixedSizePanel: $("fixedSizePanel"),
  individualSizePanel: $("individualSizePanel"),
  individualSizeList: $("individualSizeList"),
  individualEmptyMsg: $("individualEmptyMsg"),
  individualStrategy: $("individualStrategy"),
};

// ---- UTILS ----
function toPx(val) {
  return val * TO_PX[state.unit];
}
function uid() {
  return Math.random().toString(36).slice(2, 9);
}
function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}
function setLoading(show) {
  els.loadingOverlay.classList.toggle("hidden", !show);
}
function round2(n) {
  return Math.round(n * 100) / 100;
}

// ---- THEME ----
function applyTheme(dark) {
  document.documentElement.classList.toggle("dark", dark);
  els.iconSun.classList.toggle("hidden", !dark);
  els.iconMoon.classList.toggle("hidden", dark);
  localStorage.setItem("sp_theme", dark ? "dark" : "light");
  drawRulers();
}
els.themeToggle.addEventListener("click", () =>
  applyTheme(!document.documentElement.classList.contains("dark")),
);
applyTheme(localStorage.getItem("sp_theme") === "dark");

// ---- SIZE MODE TOGGLE ----
els.modeFixed.addEventListener("click", () => setSizeMode("fixed"));
els.modeIndividual.addEventListener("click", () => setSizeMode("individual"));

function setSizeMode(mode) {
  state.sizeMode = mode;
  els.modeFixed.classList.toggle("active", mode === "fixed");
  els.modeIndividual.classList.toggle("active", mode === "individual");

  if (mode === "fixed") {
    els.fixedSizePanel.classList.remove("hidden-panel");
    els.individualSizePanel.classList.remove("visible");
  } else {
    els.fixedSizePanel.classList.add("hidden-panel");
    els.individualSizePanel.classList.add("visible");
    renderIndividualSizeList();
  }
  renderLayout();
}

els.individualStrategy.addEventListener("change", () => {
  state.indivStrategy = els.individualStrategy.value;
  renderLayout();
});

// ---- RENDER INDIVIDUAL SIZE LIST ----
function renderIndividualSizeList() {
  const list = els.individualSizeList;
  list.innerHTML = "";

  if (state.stickers.length === 0) {
    els.individualEmptyMsg.style.display = "block";
    return;
  }
  els.individualEmptyMsg.style.display = "none";

  state.stickers.forEach((sticker) => {
    const row = document.createElement("div");
    row.className = "sticker-size-row";

    const img = document.createElement("img");
    img.src = sticker.src;
    img.className = "sticker-size-thumb";

    const name = document.createElement("div");
    name.className = "sticker-size-name";
    name.textContent = sticker.name.replace(/\.[^.]+$/, "");
    name.title = sticker.name;

    const wInput = document.createElement("input");
    wInput.type = "number";
    wInput.className = "sticker-size-input";
    wInput.value = sticker.indivW || state.stickerW;
    wInput.min = 1;
    wInput.placeholder = "W";
    wInput.title = "Lebar sticker";

    const sep = document.createElement("span");
    sep.className = "sticker-size-sep";
    sep.textContent = "×";

    const hInput = document.createElement("input");
    hInput.type = "number";
    hInput.className = "sticker-size-input";
    hInput.value = sticker.indivH || state.stickerH;
    hInput.min = 1;
    hInput.placeholder = "H";
    hInput.title = "Tinggi sticker";

    const unitLabel = document.createElement("span");
    unitLabel.className = "sticker-size-sep";
    unitLabel.textContent = state.unit;
    unitLabel.style.fontSize = "8px";

    wInput.addEventListener("input", () => {
      sticker.indivW = parseFloat(wInput.value) || state.stickerW;
      updateThumbBadge(sticker);
      renderLayout();
    });
    hInput.addEventListener("input", () => {
      sticker.indivH = parseFloat(hInput.value) || state.stickerH;
      updateThumbBadge(sticker);
      renderLayout();
    });

    row.appendChild(img);
    row.appendChild(name);
    row.appendChild(wInput);
    row.appendChild(sep);
    row.appendChild(hInput);
    row.appendChild(unitLabel);
    list.appendChild(row);
  });
}

function updateThumbBadge(sticker) {
  const thumb = els.thumbnailGrid.querySelector(`[data-id="${sticker.id}"]`);
  if (!thumb) return;
  let badge = thumb.querySelector(".thumb-size-badge");
  if (state.sizeMode === "individual") {
    if (!badge) {
      badge = document.createElement("div");
      badge.className = "thumb-size-badge";
      thumb.appendChild(badge);
    }
    badge.textContent = `${round2(sticker.indivW)}×${round2(sticker.indivH)}`;
  } else {
    if (badge) badge.remove();
  }
}

function updateAllThumbBadges() {
  state.stickers.forEach((s) => updateThumbBadge(s));
}

// ---- UNIT ----
document.querySelectorAll(".unit-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    const newUnit = btn.dataset.unit;
    if (newUnit === state.unit) return;
    const factor = TO_PX[state.unit] / TO_PX[newUnit];
    state.paperW = round2(state.paperW * factor);
    state.paperH = round2(state.paperH * factor);
    state.stickerW = round2(state.stickerW * factor);
    state.stickerH = round2(state.stickerH * factor);
    state.gapH = round2(state.gapH * factor);
    state.gapV = round2(state.gapV * factor);
    state.margin = round2(state.margin * factor);

    // Convert individual sizes too
    state.stickers.forEach((s) => {
      s.indivW = round2((s.indivW || state.stickerW / factor) * factor);
      s.indivH = round2((s.indivH || state.stickerH / factor) * factor);
    });

    state.unit = newUnit;
    els.paperWidth.value = state.paperW;
    els.paperHeight.value = state.paperH;
    els.stickerWidth.value = state.stickerW;
    els.stickerHeight.value = state.stickerH;
    els.gapH.value = state.gapH;
    els.gapV.value = state.gapV;
    els.paperMargin.value = state.margin;

    document
      .querySelectorAll(".unit-btn")
      .forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    updateGapLabels();
    if (state.sizeMode === "individual") renderIndividualSizeList();
    renderLayout();
  });
});

// ---- PAPER PRESETS ----
document.querySelectorAll(".preset-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    document
      .querySelectorAll(".preset-btn")
      .forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    const preset = btn.dataset.preset;
    if (preset === "Custom") return;
    const [w, h] = PAPER_PRESETS[preset];
    const factor = (1 / TO_PX["mm"]) * TO_PX[state.unit];
    state.paperW = round2(w * factor);
    state.paperH = round2(h * factor);
    els.paperWidth.value = state.paperW;
    els.paperHeight.value = state.paperH;
    renderLayout();
  });
});

// ---- PAPER SIZE INPUTS ----
function onPaperInput() {
  state.paperW = parseFloat(els.paperWidth.value) || state.paperW;
  state.paperH = parseFloat(els.paperHeight.value) || state.paperH;
  renderLayout();
}
els.paperWidth.addEventListener("input", onPaperInput);
els.paperHeight.addEventListener("input", onPaperInput);

// ---- STICKER SIZE (FIXED MODE) ----
els.stickerWidth.addEventListener("input", () => {
  const newW = parseFloat(els.stickerWidth.value) || state.stickerW;
  if (state.lockAspect && state.stickerW !== 0) {
    state.stickerH = round2(newW * (state.stickerH / state.stickerW));
    els.stickerHeight.value = state.stickerH;
  }
  state.stickerW = newW;
  renderLayout();
});
els.stickerHeight.addEventListener("input", () => {
  const newH = parseFloat(els.stickerHeight.value) || state.stickerH;
  if (state.lockAspect && state.stickerH !== 0) {
    state.stickerW = round2(newH * (state.stickerW / state.stickerH));
    els.stickerWidth.value = state.stickerW;
  }
  state.stickerH = newH;
  renderLayout();
});
els.lockAspect.addEventListener("change", () => {
  state.lockAspect = els.lockAspect.checked;
});

// ---- GAP ----
function updateGapLabels() {
  els.gapHLabel.textContent = `${state.gapH} ${state.unit}`;
  els.gapVLabel.textContent = `${state.gapV} ${state.unit}`;
  els.marginLabel.textContent = `${state.margin} ${state.unit}`;
}
els.gapH.addEventListener("input", () => {
  state.gapH = parseFloat(els.gapH.value);
  updateGapLabels();
  renderLayout();
});
els.gapV.addEventListener("input", () => {
  state.gapV = parseFloat(els.gapV.value);
  updateGapLabels();
  renderLayout();
});
els.paperMargin.addEventListener("input", () => {
  state.margin = parseFloat(els.paperMargin.value);
  updateGapLabels();
  renderLayout();
});

// ---- BACKGROUND ----
els.bgColor.addEventListener("input", () => {
  state.bgColor = els.bgColor.value;
  els.bgColorText.value = state.bgColor;
  applyBackground();
});
els.bgColorText.addEventListener("input", () => {
  const val = els.bgColorText.value;
  if (/^#[0-9a-fA-F]{6}$/.test(val)) {
    state.bgColor = val;
    els.bgColor.value = val;
    applyBackground();
  }
});
els.bgTransparent.addEventListener("change", () => {
  state.bgTransparent = els.bgTransparent.checked;
  applyBackground();
});
function applyBackground() {
  if (state.bgTransparent) {
    els.paperEl.style.background = "transparent";
    els.paperEl.classList.add("transparent-bg");
  } else {
    els.paperEl.style.background = state.bgColor;
    els.paperEl.classList.remove("transparent-bg");
  }
}

// ---- DISPLAY ----
els.showGrid.addEventListener("change", () => {
  state.snapGrid = els.showGrid.checked;
  updateGridOverlay();
});
els.showRuler.addEventListener("change", () => {
  state.showRuler = els.showRuler.checked;
  els.rulerH.style.display = state.showRuler ? "" : "none";
  els.rulerV.style.display = state.showRuler ? "" : "none";
  els.rulerCorner.style.display = state.showRuler ? "" : "none";
  drawRulers();
});

// ---- UPLOAD ----
els.dropZone.addEventListener("click", () => els.fileInput.click());
els.dropZone.addEventListener("dragover", (e) => {
  e.preventDefault();
  els.dropZone.classList.add("drag-over");
});
els.dropZone.addEventListener("dragleave", () =>
  els.dropZone.classList.remove("drag-over"),
);
els.dropZone.addEventListener("drop", (e) => {
  e.preventDefault();
  els.dropZone.classList.remove("drag-over");
  handleFiles(e.dataTransfer.files);
});
els.fileInput.addEventListener("change", () => {
  handleFiles(els.fileInput.files);
  els.fileInput.value = "";
});

function handleFiles(fileList) {
  const files = Array.from(fileList).filter((f) => f.type.startsWith("image/"));
  if (!files.length) return;
  files.forEach((file) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const sticker = {
        id: uid(),
        src: e.target.result,
        name: file.name,
        indivW: state.stickerW, // default to current fixed size
        indivH: state.stickerH,
      };
      state.stickers.push(sticker);
      addThumbnail(sticker);
      if (state.sizeMode === "individual") renderIndividualSizeList();
      renderLayout();
      updateStickerCount();
    };
    reader.readAsDataURL(file);
  });
}

function addThumbnail(sticker) {
  const div = document.createElement("div");
  div.className = "thumb-item";
  div.dataset.id = sticker.id;

  const img = document.createElement("img");
  img.src = sticker.src;
  img.alt = sticker.name;
  img.title = sticker.name;

  const removeBtn = document.createElement("div");
  removeBtn.className = "thumb-remove";
  removeBtn.textContent = "×";
  removeBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    removeSticker(sticker.id);
  });

  div.appendChild(img);
  div.appendChild(removeBtn);
  els.thumbnailGrid.appendChild(div);

  if (state.sizeMode === "individual") updateThumbBadge(sticker);
}

function removeSticker(id) {
  state.stickers = state.stickers.filter((s) => s.id !== id);
  const thumb = els.thumbnailGrid.querySelector(`[data-id="${id}"]`);
  if (thumb) thumb.remove();
  if (state.sizeMode === "individual") renderIndividualSizeList();
  renderLayout();
  updateStickerCount();
}

els.btnClear.addEventListener("click", () => {
  state.stickers = [];
  state.placed = [];
  els.thumbnailGrid.innerHTML = "";
  if (state.sizeMode === "individual") renderIndividualSizeList();
  renderLayout();
  updateStickerCount();
});

function updateStickerCount() {
  els.stickerCountLabel.textContent = `${state.stickers.length} sticker dimuat`;
  if (state.sizeMode === "individual") {
    els.individualEmptyMsg.style.display =
      state.stickers.length === 0 ? "block" : "none";
  }
}

// ---- ZOOM ----
const ZOOM_STEP = 0.1,
  ZOOM_MIN = 0.2,
  ZOOM_MAX = 3.0;
function setZoom(z) {
  state.zoom = clamp(z, ZOOM_MIN, ZOOM_MAX);
  els.canvasContainer.style.transform = `scale(${state.zoom})`;
  els.zoomLabel.textContent = `${Math.round(state.zoom * 100)}%`;
  drawRulers();
}
els.btnZoomIn.addEventListener("click", () => setZoom(state.zoom + ZOOM_STEP));
els.btnZoomOut.addEventListener("click", () => setZoom(state.zoom - ZOOM_STEP));
els.btnZoomFit.addEventListener("click", fitZoom);
function fitZoom() {
  const wrapper = els.canvasWrapper;
  const paperPxW = toPx(state.paperW);
  const paperPxH = toPx(state.paperH);
  const z = Math.min(
    (wrapper.clientWidth - 100) / paperPxW,
    (wrapper.clientHeight - 100) / paperPxH,
    1.5,
  );
  setZoom(z);
}
els.canvasWrapper.addEventListener(
  "wheel",
  (e) => {
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault();
      setZoom(state.zoom + (e.deltaY > 0 ? -ZOOM_STEP : ZOOM_STEP));
    }
  },
  { passive: false },
);

// ============================================================
// CORE LAYOUT RENDERING
// ============================================================

function renderLayout() {
  const paperPxW = toPx(state.paperW);
  const paperPxH = toPx(state.paperH);
  const marginPx = toPx(state.margin);
  const gapHpx = toPx(state.gapH);
  const gapVpx = toPx(state.gapV);

  els.paperEl.style.width = `${paperPxW}px`;
  els.paperEl.style.height = `${paperPxH}px`;
  applyBackground();

  const availW = paperPxW - marginPx * 2;
  const availH = paperPxH - marginPx * 2;

  if (state.sizeMode === "fixed") {
    renderFixed(availW, availH, marginPx, gapHpx, gapVpx);
  } else {
    renderIndividual(availW, availH, marginPx, gapHpx, gapVpx);
  }

  updateGridOverlay();
  drawRulers();
  updateAllThumbBadges();
}

// ---- FIXED MODE ----
function renderFixed(availW, availH, marginPx, gapHpx, gapVpx) {
  const stickerPxW = toPx(state.stickerW);
  const stickerPxH = toPx(state.stickerH);
  const cols = Math.max(
    1,
    Math.floor((availW + gapHpx) / (stickerPxW + gapHpx)),
  );
  const rows = Math.max(
    1,
    Math.floor((availH + gapVpx) / (stickerPxH + gapVpx)),
  );
  const totalSlots = cols * rows;

  els.gridInfoLabel.textContent = `${cols} kolom × ${rows} baris`;
  els.fitCountLabel.textContent = `${totalSlots} sticker muat`;
  els.stickerCountLabel.textContent = `${state.stickers.length} sticker — ${totalSlots} slot`;

  const newPlaced = [];
  if (state.stickers.length > 0) {
    for (let i = 0; i < totalSlots; i++) {
      const sticker = state.stickers[i % state.stickers.length];
      const col = i % cols;
      const row = Math.floor(i / cols);
      const x = marginPx + col * (stickerPxW + gapHpx);
      const y = marginPx + row * (stickerPxH + gapVpx);
      const existing = state.placed.find(
        (p) => p.slot === i && p.stickerId === sticker.id,
      );
      if (existing) newPlaced.push({ ...existing });
      else
        newPlaced.push({
          id: uid(),
          slot: i,
          stickerId: sticker.id,
          x,
          y,
          w: stickerPxW,
          h: stickerPxH,
        });
    }
  }
  state.placed = newPlaced;
  renderStickerDom();
}

// ---- INDIVIDUAL MODE ----
function renderIndividual(availW, availH, marginPx, gapHpx, gapVpx) {
  if (state.stickers.length === 0) {
    state.placed = [];
    renderStickerDom();
    els.gridInfoLabel.textContent = `— kolom × — baris`;
    els.fitCountLabel.textContent = `— sticker muat`;
    els.stickerCountLabel.textContent = `0 sticker dimuat`;
    return;
  }

  const newPlaced = [];
  let totalFit = 0;

  if (state.indivStrategy === "sequence") {
    // Strategy: lay out stickers in sequence, each sticker type takes up a row section
    // Row height is determined by the sticker placed in that row (one sticker type per row, tiled horizontally)
    let y = marginPx;
    let stickerIdx = 0;
    let rowCount = 0;
    let colCount = 0;

    while (
      y +
        toPx(
          state.stickers[stickerIdx % state.stickers.length].indivH ||
            state.stickerH,
        ) <=
      marginPx + availH
    ) {
      const sticker = state.stickers[stickerIdx % state.stickers.length];
      const sw = toPx(sticker.indivW || state.stickerW);
      const sh = toPx(sticker.indivH || state.stickerH);

      if (y + sh > marginPx + availH) break;

      // How many fit in this row?
      const colsInRow = Math.max(
        1,
        Math.floor((availW + gapHpx) / (sw + gapHpx)),
      );
      colCount = Math.max(colCount, colsInRow);

      for (let c = 0; c < colsInRow; c++) {
        const x = marginPx + c * (sw + gapHpx);
        const slot = newPlaced.length;
        const existing = state.placed.find(
          (p) => p.slot === slot && p.stickerId === sticker.id,
        );
        if (existing) newPlaced.push({ ...existing });
        else
          newPlaced.push({
            id: uid(),
            slot,
            stickerId: sticker.id,
            x,
            y,
            w: sw,
            h: sh,
          });
        totalFit++;
      }

      y += sh + gapVpx;
      rowCount++;
      stickerIdx++;
    }

    els.gridInfoLabel.textContent = `${colCount} kolom × ${rowCount} baris`;
  } else {
    // Strategy: "pack" — fill columns greedily
    // We use a simple strip packing: go column by column, stacking stickers
    let x = marginPx;
    let colCount = 0;
    let rowCount = 0;

    while (x < marginPx + availW) {
      // Pick next sticker (cycle)
      const sticker = state.stickers[colCount % state.stickers.length];
      const sw = toPx(sticker.indivW || state.stickerW);
      if (x + sw > marginPx + availW) break;

      let y = marginPx;
      let rowsInCol = 0;
      while (y < marginPx + availH) {
        const sh = toPx(sticker.indivH || state.stickerH);
        if (y + sh > marginPx + availH) break;
        const slot = newPlaced.length;
        const existing = state.placed.find(
          (p) => p.slot === slot && p.stickerId === sticker.id,
        );
        if (existing) newPlaced.push({ ...existing });
        else
          newPlaced.push({
            id: uid(),
            slot,
            stickerId: sticker.id,
            x,
            y,
            w: sw,
            h: sh,
          });
        totalFit++;
        y += sh + gapVpx;
        rowsInCol++;
      }
      rowCount = Math.max(rowCount, rowsInCol);
      x += sw + gapHpx;
      colCount++;
    }

    els.gridInfoLabel.textContent = `${colCount} kolom × ${rowCount} baris`;
  }

  els.fitCountLabel.textContent = `${totalFit} sticker muat`;
  els.stickerCountLabel.textContent = `${state.stickers.length} jenis — ${totalFit} slot`;
  state.placed = newPlaced;
  renderStickerDom();
}

// ---- RENDER DOM ----
function renderStickerDom() {
  els.paperEl.querySelectorAll(".sticker-item").forEach((el) => el.remove());
  state.placed.forEach((p) => {
    const sticker = state.stickers.find((s) => s.id === p.stickerId);
    if (!sticker) return;
    const div = document.createElement("div");
    div.className = "sticker-item";
    div.dataset.placedId = p.id;
    div.style.left = `${p.x}px`;
    div.style.top = `${p.y}px`;
    div.style.width = `${p.w}px`;
    div.style.height = `${p.h}px`;
    const img = document.createElement("img");
    img.src = sticker.src;
    img.alt = sticker.name;
    img.draggable = false;
    div.appendChild(img);
    els.paperEl.appendChild(div);
    makeDraggable(div, p);
  });
}

// ---- DRAG ----
function makeDraggable(el, placedObj) {
  let startX, startY, origX, origY;
  const paperPxW = () => toPx(state.paperW);
  const paperPxH = () => toPx(state.paperH);
  el.addEventListener("mousedown", (e) => {
    e.preventDefault();
    el.classList.add("dragging");
    startX = e.clientX;
    startY = e.clientY;
    origX = placedObj.x;
    origY = placedObj.y;
    const onMove = (mv) => {
      const dx = (mv.clientX - startX) / state.zoom;
      const dy = (mv.clientY - startY) / state.zoom;
      let newX = clamp(origX + dx, 0, paperPxW() - placedObj.w);
      let newY = clamp(origY + dy, 0, paperPxH() - placedObj.h);
      if (state.snapGrid) {
        const snapX = toPx(state.stickerW + state.gapH);
        const snapY = toPx(state.stickerH + state.gapV);
        newX = Math.round(newX / snapX) * snapX;
        newY = Math.round(newY / snapY) * snapY;
      }
      placedObj.x = newX;
      placedObj.y = newY;
      el.style.left = `${newX}px`;
      el.style.top = `${newY}px`;
    };
    const onUp = () => {
      el.classList.remove("dragging");
      document.removeEventListener("mousemove", onMove);
      document.removeEventListener("mouseup", onUp);
    };
    document.addEventListener("mousemove", onMove);
    document.addEventListener("mouseup", onUp);
  });
}

// ---- GRID OVERLAY ----
function updateGridOverlay() {
  const existing = els.paperEl.querySelector(".grid-overlay");
  if (existing) existing.remove();
  if (!state.snapGrid || state.placed.length === 0) return;
  // Only show grid in fixed mode; individual mode has variable sizes
  if (state.sizeMode !== "fixed") return;
  const gx = toPx(state.stickerW + state.gapH);
  const gy = toPx(state.stickerH + state.gapV);
  const overlay = document.createElement("div");
  overlay.className = "grid-overlay";
  overlay.style.setProperty("--grid-size-x", `${gx}px`);
  overlay.style.setProperty("--grid-size-y", `${gy}px`);
  els.paperEl.insertBefore(overlay, els.paperEl.firstChild);
}

// ---- RULERS ----
function drawRulers() {
  if (!state.showRuler) return;
  const paperPxW = toPx(state.paperW);
  const paperPxH = toPx(state.paperH);
  const dark = document.documentElement.classList.contains("dark");
  const tickColor = dark ? "#57534e" : "#a8a29e";
  const labelColor = dark ? "#6b7280" : "#9ca3af";
  const bgColor = dark ? "#1e1c1b" : "#f8f7f5";

  const canH = els.rulerH;
  canH.width = Math.ceil(paperPxW * state.zoom) + 60;
  canH.height = 24;
  const ctxH = canH.getContext("2d");
  ctxH.clearRect(0, 0, canH.width, canH.height);
  ctxH.fillStyle = bgColor;
  ctxH.fillRect(0, 0, canH.width, canH.height);
  drawRulerAxis(ctxH, paperPxW * state.zoom, "h", tickColor, labelColor);

  const canV = els.rulerV;
  canV.width = 24;
  canV.height = Math.ceil(paperPxH * state.zoom) + 60;
  const ctxV = canV.getContext("2d");
  ctxV.clearRect(0, 0, canV.width, canV.height);
  ctxV.fillStyle = bgColor;
  ctxV.fillRect(0, 0, canV.width, canV.height);
  drawRulerAxis(ctxV, paperPxH * state.zoom, "v", tickColor, labelColor);
}

function drawRulerAxis(ctx, totalPx, axis, tickColor, labelColor) {
  const pxPerUnit = TO_PX[state.unit] * state.zoom;
  let tick = 1;
  for (const c of [1, 2, 5, 10, 25, 50, 100]) {
    if (c * pxPerUnit >= 50) {
      tick = c;
      break;
    }
    tick = c;
  }
  ctx.strokeStyle = tickColor;
  ctx.fillStyle = labelColor;
  ctx.font = "9px DM Sans, sans-serif";
  ctx.lineWidth = 1;
  const maxVal = totalPx / pxPerUnit;
  for (let v = 0; v <= maxVal + tick; v += tick) {
    const pos = Math.round(v * pxPerUnit);
    const isMajor = v % (tick * 5) === 0;
    const tickLen = isMajor ? 10 : 5;
    ctx.beginPath();
    if (axis === "h") {
      ctx.moveTo(pos, 24 - tickLen);
      ctx.lineTo(pos, 24);
    } else {
      ctx.moveTo(24 - tickLen, pos);
      ctx.lineTo(24, pos);
    }
    ctx.stroke();
    if (isMajor) {
      ctx.save();
      if (axis === "h") ctx.fillText(v, pos + 2, 11);
      else {
        ctx.translate(11, pos - 2);
        ctx.rotate(-Math.PI / 2);
        ctx.fillText(v, 0, 0);
      }
      ctx.restore();
    }
  }
}

// ---- RESET ----
els.btnReset.addEventListener("click", () => {
  state.placed = [];
  renderLayout();
});

// ---- PRINT ----
els.btnPrint.addEventListener("click", () => {
  const printArea = $("printArea");
  const clone = els.paperEl.cloneNode(true);
  clone.style.transform = "none";
  clone.classList.remove("transparent-bg");
  printArea.innerHTML = "";
  printArea.appendChild(clone);
  window.print();
});

// ---- DOWNLOAD ----
els.btnDownload.addEventListener("click", async () => {
  setLoading(true);
  try {
    const paperPxW = Math.round(toPx(state.paperW));
    const paperPxH = Math.round(toPx(state.paperH));
    const canvas = document.createElement("canvas");
    canvas.width = paperPxW;
    canvas.height = paperPxH;
    const ctx = canvas.getContext("2d");
    if (state.bgTransparent) ctx.clearRect(0, 0, paperPxW, paperPxH);
    else {
      ctx.fillStyle = state.bgColor;
      ctx.fillRect(0, 0, paperPxW, paperPxH);
    }
    await Promise.all(
      state.placed.map(
        (p) =>
          new Promise((resolve) => {
            const sticker = state.stickers.find((s) => s.id === p.stickerId);
            if (!sticker) return resolve();
            const img = new Image();
            img.onload = () => {
              ctx.drawImage(img, p.x, p.y, p.w, p.h);
              resolve();
            };
            img.onerror = resolve;
            img.src = sticker.src;
          }),
      ),
    );
    const link = document.createElement("a");
    link.download = "stickerpress-layout.png";
    link.href = canvas.toDataURL("image/png");
    link.click();
  } catch (err) {
    alert("Gagal mengunduh: " + err.message);
  } finally {
    setLoading(false);
  }
});

// ---- RESIZE ----
let resizeTimeout;
window.addEventListener("resize", () => {
  clearTimeout(resizeTimeout);
  resizeTimeout = setTimeout(drawRulers, 150);
});

// ---- INIT ----
(function init() {
  updateGapLabels();
  renderLayout();
  setTimeout(fitZoom, 100);
})();
