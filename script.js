"use strict";

/* =========================================================
   WEARCRAFT STUDIO
   Interactive clothing designer with 3D drag rotation,
   animated background, custom colors, saved designs,
   reset, and SVG export.
   ========================================================= */

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

const state = {
  type: "tshirt",
  garmentColor: "#242424",
  garmentName: "Obsidian",
  printColor: "#d7bd85",
  printName: "Champagne",
  text: "YOUR BRAND",
  symbol: "✳",
  size: "M",
  view: "2d"
};

const stage = $("#canvasStage");
const toast = $("#toast");

let toastTimer = null;
let isDragging = false;
let dragStartX = 0;
let dragStartY = 0;
let startRotationX = -5;
let startRotationY = -15;
let rotationX = -5;
let rotationY = -15;
let shirtElement = null;

/* =========================================================
   NOTIFICATIONS
   ========================================================= */

function notify(message) {
  if (!toast) {
    console.info(message);
    return;
  }

  toast.textContent = message;
  toast.classList.add("show");

  clearTimeout(toastTimer);

  toastTimer = setTimeout(() => {
    toast.classList.remove("show");
  }, 2600);
}

/* =========================================================
   ADD INTERACTIVE 3D STYLES
   ========================================================= */

function setup3D() {
  if (!stage) return;

  const styleId = "wearcraft-3d-styles";

  if (!$("#" + styleId)) {
    const style = document.createElement("style");
    style.id = styleId;

    style.textContent = `
      #canvasStage {
        position: relative;
        isolation: isolate;
        perspective: 1400px;
        transform-style: preserve-3d;
        overflow: hidden;
        border-radius: 18px;
        background: radial-gradient(
          ellipse at 50% 35%,
          #ffffff 0%,
          #f1ede4 48%,
          #d7d0c2 100%
        );
        background-size: 180% 180%;
        animation: wcBackgroundMove 12s ease-in-out infinite alternate;
        user-select: none;
        -webkit-user-select: none;
        touch-action: pan-y;
        cursor: default;
        transition: box-shadow .3s ease, background .3s ease;
      }

      #canvasStage.mode-3d {
        cursor: grab;
        box-shadow:
          inset 0 0 45px rgba(255,255,255,.5),
          0 15px 40px rgba(0,0,0,.09);
      }

      #canvasStage.mode-3d.is-dragging {
        cursor: grabbing;
        animation-play-state: paused;
      }

      #canvasStage::before {
        content: "";
        position: absolute;
        inset: 0;
        z-index: 0;
        pointer-events: none;
        background:
          radial-gradient(
            ellipse at 50% 42%,
            rgba(255,255,255,.7),
            transparent 70%
          ),
          linear-gradient(
            135deg,
            rgba(255,255,255,.25),
            transparent 55%,
            rgba(70,60,45,.06)
          );
      }

      #canvasStage::after {
        content: "";
        position: absolute;
        z-index: 0;
        pointer-events: none;
        width: 42%;
        height: 7%;
        left: 50%;
        bottom: 9%;
        border-radius: 50%;
        background: rgba(0,0,0,.2);
        filter: blur(22px);
        transform: translateX(-50%);
      }

      #canvasStage > * {
        z-index: 1;
      }

      #canvasStage.mode-3d .shirt,
      #canvasStage.mode-3d .tshirt,
      #canvasStage.mode-3d .shirt-body,
      #canvasStage.mode-3d .garment,
      #canvasStage.mode-3d .shirt-preview,
      #canvasStage.mode-3d #shirtPreview {
        transform-origin: center center;
        transform-style: preserve-3d;
        backface-visibility: visible;
        will-change: transform, filter;
        filter:
          drop-shadow(12px 15px 12px rgba(0,0,0,.18))
          drop-shadow(-2px -2px 3px rgba(255,255,255,.2));
      }

      #canvasStage.mode-2d {
        animation: none;
        transform: none;
      }

      #canvasStage.mode-2d .shirt,
      #canvasStage.mode-2d .tshirt,
      #canvasStage.mode-2d .shirt-body,
      #canvasStage.mode-2d .garment,
      #canvasStage.mode-2d .shirt-preview,
      #canvasStage.mode-2d #shirtPreview {
        transform: none;
        filter: none;
        animation: none;
      }

      #canvasStage.mode-3d .wc-shadow {
        opacity: .8;
      }

      .wc-hint {
        position: absolute;
        z-index: 5;
        left: 50%;
        bottom: 12px;
        transform: translateX(-50%);
        padding: 8px 13px;
        border-radius: 30px;
        background: rgba(25,25,25,.76);
        color: #fff;
        font: 11px/1.4 Arial, sans-serif;
        letter-spacing: .5px;
        white-space: nowrap;
        pointer-events: none;
        opacity: .85;
      }

      @keyframes wcBackgroundMove {
        0% { background-position: 0% 30%; }
        100% { background-position: 100% 70%; }
      }

      @media (prefers-reduced-motion: reduce) {
        #canvasStage {
          animation: none !important;
        }
      }
    `;

    document.head.appendChild(style);
  }

  /* Find the clothing element used by your HTML. */
  shirtElement =
    $("#shirtPreview", stage) ||
    $(".shirt-preview", stage) ||
    $(".shirt-body", stage) ||
    $(".garment", stage) ||
    $(".tshirt", stage) ||
    $(".shirt", stage);

  /* Add a friendly interaction hint. */
  let hint = $(".wc-hint", stage);

  if (!hint) {
    hint = document.createElement("div");
    hint.className = "wc-hint";
    hint.textContent = "✦ Select 3D, then drag to rotate";
    stage.appendChild(hint);
  }

  function findShirt() {
    return (
      $("#shirtPreview", stage) ||
      $(".shirt-preview", stage) ||
      $(".shirt-body", stage) ||
      $(".garment", stage) ||
      $(".tshirt", stage) ||
      $(".shirt", stage)
    );
  }

  function updateRotation() {
    if (state.view !== "3d") return;

    shirtElement = findShirt();

    if (shirtElement) {
      shirtElement.style.transform =
        `rotateX(${rotationX}deg) rotateY(${rotationY}deg) translateZ(12px)`;
    } else {
      stage.style.transform =
        `perspective(1400px) rotateX(${rotationX * 0.25}deg) rotateY(${rotationY * 0.25}deg)`;
    }
  }

  function startDrag(event) {
    if (state.view !== "3d") return;

    if (
      event.target.closest(
        "button, input, textarea, select, a, label"
      )
    ) {
      return;
    }

    isDragging = true;
    dragStartX = event.clientX;
    dragStartY = event.clientY;
    startRotationX = rotationX;
    startRotationY = rotationY;

    stage.classList.add("is-dragging");

    if (stage.setPointerCapture) {
      try {
        stage.setPointerCapture(event.pointerId);
      } catch (error) {
        // Pointer capture is optional.
      }
    }

    event.preventDefault();
  }

  function dragMove(event) {
    if (!isDragging || state.view !== "3d") return;

    const deltaX = event.clientX - dragStartX;
    const deltaY = event.clientY - dragStartY;

    rotationY = startRotationY + deltaX * 0.8;
    rotationX = Math.max(
      -60,
      Math.min(60, startRotationX - deltaY * 0.6)
    );

    updateRotation();
  }

  function stopDrag(event) {
    if (!isDragging) return;

    isDragging = false;
    stage.classList.remove("is-dragging");

    if (
      event &&
      stage.hasPointerCapture &&
      stage.hasPointerCapture(event.pointerId)
    ) {
      try {
        stage.releasePointerCapture(event.pointerId);
      } catch (error) {
        // Safe to ignore if capture was already released.
      }
    }
  }

  stage.addEventListener("pointerdown", startDrag);
  stage.addEventListener("pointermove", dragMove);
  stage.addEventListener("pointerup", stopDrag);
  stage.addEventListener("pointercancel", stopDrag);
  stage.addEventListener("lostpointercapture", stopDrag);

  /* Double-click to reset the viewing angle. */
  stage.addEventListener("dblclick", () => {
    if (state.view !== "3d") return;

    rotationX = -5;
    rotationY = -15;
    updateRotation();
  });

  /* Mouse wheel rotates the garment while in 3D mode. */
  stage.addEventListener(
    "wheel",
    event => {
      if (state.view !== "3d") return;

      event.preventDefault();
      rotationY += event.deltaY * 0.12;
      updateRotation();
    },
    { passive: false }
  );

  stage.addEventListener("wearcraft-view-change", () => {
    if (state.view === "2d") {
      rotationX = 0;
      rotationY = 0;
      stage.style.transform = "none";

      shirtElement = findShirt();

      if (shirtElement) {
        shirtElement.style.transform = "none";
      }

      stage.classList.remove("is-dragging");
      isDragging = false;

      if (hint) {
        hint.textContent = "Switch to 3D to rotate your design";
      }
    } else {
      rotationX = -5;
      rotationY = -15;

      if (hint) {
        hint.textContent = "✦ Drag to rotate • Double-click to reset";
      }

      updateRotation();
    }
  });
}

/* =========================================================
   UPDATE PREVIEW
   ========================================================= */

function render() {
  document.documentElement.style.setProperty(
    "--shirt-color",
    state.garmentColor
  );

  document.documentElement.style.setProperty(
    "--print-color",
    state.printColor
  );

  const artText = $("#artText");
  const artSymbol = $("#artSymbol");
  const colorValue = $("#colorValue");
  const printColorValue = $("#printColorValue");

  if (artText) {
    artText.textContent = state.text.trim() || " ";
  }

  if (artSymbol) {
    artSymbol.textContent = state.symbol;
  }

  if (colorValue) {
    colorValue.textContent = state.garmentName;
  }

  if (printColorValue) {
    printColorValue.textContent = state.printName;
  }

  if (stage) {
    stage.classList.toggle("mode-3d", state.view === "3d");
    stage.classList.toggle("mode-2d", state.view === "2d");
    stage.dispatchEvent(new Event("wearcraft-view-change"));
  }

  const viewLabel = $("#viewLabel");

  if (viewLabel) {
    viewLabel.textContent =
      state.view === "3d" ? "3D / DRAG TO ROTATE" : "2D / FLAT";
  }

  $$(".view-btn").forEach(button => {
    button.classList.toggle(
      "active",
      button.dataset.view === state.view
    );
  });

  const collar = $(".collar");

  if (collar) {
    if (state.type === "hoodie") {
      collar.style.width = "62px";
      collar.style.height = "35px";
      collar.style.borderRadius = "40% 40% 20% 20%";
      collar.style.clipPath =
        "polygon(10% 0,90% 0,100% 65%,50% 100%,0 65%)";
    } else {
      collar.style.width = "54px";
      collar.style.height = "23px";
      collar.style.borderRadius = "0";
      collar.style.clipPath =
        "polygon(0 0,100% 0,78% 65%,50% 100%,22% 65%)";
    }
  }

  const previewStatus = $("#previewStatus");

  if (previewStatus) {
    previewStatus.textContent =
      state.type.toUpperCase() + " preview updated";
  }
}

/* =========================================================
   VIEW BUTTONS
   ========================================================= */

$$(".view-btn").forEach(button => {
  button.addEventListener("click", () => {
    const requestedView = button.dataset.view;

    if (requestedView !== "2d" && requestedView !== "3d") return;

    state.view = requestedView;
    render();
  });
});

/* =========================================================
   CLOTHING TYPE
   ========================================================= */

$$(".type-option").forEach(button => {
  button.addEventListener("click", () => {
    state.type = button.dataset.type || "tshirt";

    $$(".type-option").forEach(option => {
      option.classList.toggle("selected", option === button);
    });

    render();
  });
});

/* =========================================================
   CLOTHING COLORS
   ========================================================= */

const customColor = $("#customColor");

$$(".swatch").forEach(button => {
  button.addEventListener("click", () => {
    if (!button.dataset.color) return;

    state.garmentColor = button.dataset.color;
    state.garmentName = button.dataset.name || "Custom color";

    $$(".swatch").forEach(swatch => {
      swatch.classList.toggle("selected", swatch === button);
    });

    if (customColor) {
      customColor.value = state.garmentColor;
    }

    render();
  });
});

if (customColor) {
  customColor.addEventListener("input", event => {
    state.garmentColor = event.target.value;
    state.garmentName = "Custom color";

    $$(".swatch").forEach(swatch => {
      swatch.classList.remove("selected");
    });

    render();
  });
}

/* =========================================================
   BRAND TEXT
   ========================================================= */

const brandText = $("#brandText");

if (brandText) {
  brandText.addEventListener("input", event => {
    state.text = event.target.value.slice(0, 18);
    render();
  });
}

/* =========================================================
   PRINT SYMBOLS
   ========================================================= */

$$(".symbol-btn").forEach(button => {
  button.addEventListener("click", () => {
    if (!button.dataset.symbol) return;

    state.symbol = button.dataset.symbol;

    $$(".symbol-btn").forEach(symbol => {
      symbol.classList.toggle("selected", symbol === button);
    });

    render();
  });
});

/* =========================================================
   PRINT COLORS
   ========================================================= */

$$(".print-swatch").forEach(button => {
  button.addEventListener("click", () => {
    if (!button.dataset.print) return;

    state.printColor = button.dataset.print;
    state.printName = button.dataset.name || "Custom color";

    $$(".print-swatch").forEach(swatch => {
      swatch.classList.toggle("selected", swatch === button);
    });

    render();
  });
});

/* =========================================================
   CLOTHING SIZE
   ========================================================= */

$$(".size-options button").forEach(button => {
  button.addEventListener("click", () => {
    state.size = button.textContent.trim();

    $$(".size-options button").forEach(sizeButton => {
      sizeButton.classList.toggle("selected", sizeButton === button);
    });
  });
});

/* =========================================================
   APPLY DESIGN
   ========================================================= */

const applyButton = $("#applyBtn");

if (applyButton) {
  applyButton.addEventListener("click", () => {
    render();
    notify("Your clothing design has been updated!");
  });
}

/* =========================================================
   RESET DESIGN
   ========================================================= */

const resetButton = $("#resetBtn");

function syncControls() {
  if (brandText) brandText.value = state.text;
  if (customColor) customColor.value = state.garmentColor;

  $$(".type-option").forEach(button => {
    button.classList.toggle(
      "selected",
      button.dataset.type === state.type
    );
  });

  $$(".swatch").forEach(button => {
    button.classList.toggle(
      "selected",
      button.dataset.color === state.garmentColor
    );
  });

  $$(".print-swatch").forEach(button => {
    button.classList.toggle(
      "selected",
      button.dataset.print === state.printColor
    );
  });

  $$(".symbol-btn").forEach(button => {
    button.classList.toggle(
      "selected",
      button.dataset.symbol === state.symbol
    );
  });

  $$(".size-options button").forEach(button => {
    button.classList.toggle(
      "selected",
      button.textContent.trim() === state.size
    );
  });
}

if (resetButton) {
  resetButton.addEventListener("click", () => {
    Object.assign(state, {
      type: "tshirt",
      garmentColor: "#242424",
      garmentName: "Obsidian",
      printColor: "#d7bd85",
      printName: "Champagne",
      text: "YOUR BRAND",
      symbol: "✳",
      size: "M",
      view: "2d"
    });

    rotationX = -5;
    rotationY = -15;

    syncControls();
    render();
    notify("Design reset successfully!");
  });
}

/* =========================================================
   SAVE AND LOAD DESIGNS
   ========================================================= */

function getSaved() {
  try {
    const saved = JSON.parse(
      localStorage.getItem("wearcraft-designs") || "[]"
    );

    return Array.isArray(saved) ? saved : [];
  } catch (error) {
    return [];
  }
}

function setSaved(designs) {
  try {
    localStorage.setItem(
      "wearcraft-designs",
      JSON.stringify(designs)
    );

    return true;
  } catch (error) {
    notify("Unable to save. Check your browser storage settings.");
    return false;
  }
}

const saveButton = $("#saveBtn");

if (saveButton) {
  saveButton.addEventListener("click", () => {
    const designs = getSaved();

    designs.unshift({
      ...state,
      name: "WearCraft Design " + new Date().toLocaleString(),
      savedAt: Date.now()
    });

    if (setSaved(designs)) {
      notify("Design saved successfully!");
    }
  });
}

/* =========================================================
   EXPORT DESIGN AS SVG
   ========================================================= */

function escapeXml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function exportSvg() {
  const safeText = escapeXml(state.text);
  const safeSymbol = escapeXml(state.symbol);
  const safeSize = escapeXml(state.size);

  const svg = `
  <svg xmlns="http://www.w3.org/2000/svg"
       width="600" height="600" viewBox="0 0 600 600">
    <defs>
      <linearGradient id="background" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#ffffff"/>
        <stop offset="100%" stop-color="#ded8cb"/>
      </linearGradient>
      <linearGradient id="shirtShade" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#ffffff" stop-opacity=".18"/>
        <stop offset="100%" stop-color="#000000" stop-opacity=".22"/>
      </linearGradient>
    </defs>

    <rect width="600" height="600" fill="url(#background)"/>
    <ellipse cx="300" cy="475" rx="130" ry="18"
      fill="#000000" opacity=".12"/>

    <path
      d="M210 140 L250 115 L350 115 L390 140
         L460 210 L415 270 L380 240
         L370 470 L230 470 L220 240
         L185 270 L140 210 Z"
      fill="${state.garmentColor}"/>

    <path
      d="M210 140 L250 115 L350 115 L390 140
         L460 210 L415 270 L380 240
         L370 470 L230 470 L220 240
         L185 270 L140 210 Z"
      fill="url(#shirtShade)"/>

    <text x="300" y="270" text-anchor="middle"
      font-size="38" fill="${state.printColor}">
      ${safeSymbol}
    </text>

    <text x="300" y="310" text-anchor="middle"
      font-family="Arial" font-size="20" font-weight="bold"
      fill="${state.printColor}">
      ${safeText}
    </text>

    <text x="300" y="525" text-anchor="middle"
      font-family="Arial" font-size="13" fill="#777">
      WEARCRAFT STUDIO - SIZE ${safeSize}
    </text>
  </svg>`;

  const blob = new Blob([svg], {
    type: "image/svg+xml;charset=utf-8"
  });

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = "wearcraft-design.svg";

  document.body.appendChild(link);
  link.click();
  link.remove();

  setTimeout(() => URL.revokeObjectURL(url), 1000);

  notify("Design exported successfully!");
}

const downloadButton = $("#downloadBtn");

if (downloadButton) {
  downloadButton.addEventListener("click", exportSvg);
}

/* =========================================================
   PANEL NAVIGATION
   ========================================================= */

function switchPanel(panel) {
  const designPanel = $("#designPanel");
  const libraryPanel = $("#libraryPanel");

  if (designPanel) {
    designPanel.classList.toggle("hidden", panel !== "design");
  }

  if (libraryPanel) {
    libraryPanel.classList.toggle("hidden", panel !== "library");
  }

  $$(".side-link").forEach(button => {
    button.classList.toggle(
      "active",
      button.dataset.panel === panel
    );
  });
}

/* =========================================================
   SAVED DESIGNS LIBRARY
   ========================================================= */

function renderSaved() {
  const grid = $("#savedGrid");

  if (!grid) return;

  const designs = getSaved();
  grid.replaceChildren();

  if (designs.length === 0) {
    const message = document.createElement("p");
    message.textContent = "No saved designs yet. Create one and press Save Design!";
    grid.appendChild(message);
    return;
  }

  designs.forEach((design, index) => {
    const card = document.createElement("article");
    card.className = "saved-card";

    const preview = document.createElement("div");
    preview.className = "saved-preview";

    const miniShirt = document.createElement("div");
    miniShirt.className = "saved-mini-shirt";
    miniShirt.style.backgroundColor = design.garmentColor;
    miniShirt.style.color = design.printColor;
    miniShirt.textContent = design.symbol;

    preview.appendChild(miniShirt);

    const title = document.createElement("h4");
    title.textContent = design.name || "My Design";

    const details = document.createElement("p");
    details.textContent =
      `${design.type} | Size ${design.size} | ${design.garmentName}`;

    const loadButton = document.createElement("button");
    loadButton.className = "btn btn-quiet";
    loadButton.textContent = "Load Design";

    loadButton.addEventListener("click", () => {
      Object.assign(state, design);
      syncControls();
      render();
      switchPanel("design");
      notify("Design loaded successfully!");
    });

    const deleteButton = document.createElement("button");
    deleteButton.className = "btn btn-quiet";
    deleteButton.textContent = "Delete";

    deleteButton.addEventListener("click", () => {
      const currentDesigns = getSaved();
      currentDesigns.splice(index, 1);

      if (setSaved(currentDesigns)) {
        renderSaved();
        notify("Design deleted.");
      }
    });

    card.append(
      preview,
      title,
      details,
      loadButton,
      deleteButton
    );

    grid.appendChild(card);
  });
}

$$(".side-link").forEach(button => {
  button.addEventListener("click", () => {
    const panel = button.dataset.panel;

    if (panel === "library") {
      renderSaved();
    }

    switchPanel(panel);
  });
});

/* =========================================================
   START THE APP
   ========================================================= */

setup3D();
syncControls();
render();