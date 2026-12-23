const state = {
  presets: [],
  activePresetId: null,
  imageDataUrl: null,
  lastResult: null,
  health: null,
};

const els = {
  healthBadges: document.getElementById("healthBadges"),
  presetBar: document.getElementById("presetBar"),
  docInput: document.getElementById("docInput"),
  imageInput: document.getElementById("imageInput"),
  imageLabel: document.getElementById("imageLabel"),
  clearImageBtn: document.getElementById("clearImageBtn"),
  criticToggle: document.getElementById("criticToggle"),
  demoToggle: document.getElementById("demoToggle"),
  verifyBtn: document.getElementById("verifyBtn"),
  exportMdBtn: document.getElementById("exportMdBtn"),
  exportJsonBtn: document.getElementById("exportJsonBtn"),
  pipelineStrip: document.getElementById("pipelineStrip"),
  telemetryText: document.getElementById("telemetryText"),
  emptyState: document.getElementById("emptyState"),
  resultsContainer: document.getElementById("resultsContainer"),
  scoreGrid: document.getElementById("scoreGrid"),
  verdictsList: document.getElementById("verdictsList"),
};

function escapeHtml(str) {
  return String(str ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

async function init() {
  const [healthRes, presetsRes] = await Promise.all([
    fetch("/api/health").then((r) => r.json()),
    fetch("/api/presets").then((r) => r.json()),
  ]);

  state.health = healthRes;
  state.presets = presetsRes.presets || [];

  const modeClass = healthRes.mode === "live" ? "live" : "demo";
  els.healthBadges.innerHTML = `
    <span class="badge ${modeClass}">MODE: ${escapeHtml(healthRes.mode.toUpperCase())}</span>
    <span class="badge">PRIMARY: ${escapeHtml(healthRes.models.primary)}</span>
    <span class="badge">CRITIC: ${escapeHtml(healthRes.models.critic)}</span>
  `;
  els.demoToggle.checked = healthRes.mode === "demo";

  els.presetBar.innerHTML = state.presets
    .map(
      (p) =>
        `<button type="button" class="preset-btn" data-preset="${escapeHtml(p.id)}" title="${escapeHtml(p.subtitle)}">${escapeHtml(p.title)}</button>`
    )
    .join("");

  els.presetBar.querySelectorAll(".preset-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const preset = state.presets.find((p) => p.id === btn.dataset.preset);
      if (!preset) return;
      state.activePresetId = preset.id;
      els.docInput.value = preset.document;
    });
  });

  if (state.presets[0]) {
    state.activePresetId = state.presets[0].id;
    els.docInput.value = state.presets[0].document;
  }
}

els.docInput.addEventListener("input", () => {
  state.activePresetId = null;
});

els.imageInput.addEventListener("change", () => {
  const file = els.imageInput.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    state.imageDataUrl = String(reader.result);
    els.imageLabel.textContent = `Attached: ${file.name}`;
    els.clearImageBtn.classList.remove("hidden");
  };
  reader.readAsDataURL(file);
});

els.clearImageBtn.addEventListener("click", () => {
  state.imageDataUrl = null;
  els.imageInput.value = "";
  els.imageLabel.textContent = "Attach Diagram / Screenshot (optional, Nemotron 3.5 Super VL)";
  els.clearImageBtn.classList.add("hidden");
});

function setStageState(activeIndex) {
  els.pipelineStrip.querySelectorAll(".stage").forEach((el, idx) => {
    el.classList.remove("active", "done");
    if (activeIndex === 5) el.classList.add("done");
    else if (idx + 1 < activeIndex) el.classList.add("done");
    else if (idx + 1 === activeIndex) el.classList.add("active");
  });
}

function renderResult(result) {
  state.lastResult = result;
  els.emptyState.classList.add("hidden");
  els.resultsContainer.classList.remove("hidden");
  els.exportMdBtn.disabled = false;
  els.exportJsonBtn.disabled = false;

  els.telemetryText.textContent = `${result.mode.toUpperCase()} | ${result.durationMs}ms | Nebius:${result.telemetry.nebiusCalls} | Tavily:${result.telemetry.tavilySearchCalls}s/${result.telemetry.tavilyExtractCalls}e | ~$${result.telemetry.estimatedCostUsd}`;

  const s = result.summary;
  els.scoreGrid.innerHTML = `
    <div class="metric-card">
      <div class="metric-label">Trust Score</div>
      <div class="metric-val">${s.trustScore}/100 (${s.grade})</div>
    </div>
    <div class="metric-card">
      <div class="metric-label">Verified</div>
      <div class="metric-val" style="color:var(--green)">${s.counts.VERIFIED}</div>
    </div>
    <div class="metric-card">
      <div class="metric-label">Outdated / Contradicted</div>
      <div class="metric-val" style="color:var(--red)">${s.counts.OUTDATED + s.counts.CONTRADICTED}</div>
    </div>
    <div class="metric-card">
      <div class="metric-label">Release Ready</div>
      <div class="metric-val" style="color:${s.releaseReady ? "var(--green)" : "var(--amber)"}">${s.releaseReady ? "PASS" : "BLOCK"}</div>
    </div>
  `;

  els.verdictsList.innerHTML = result.verdicts
    .map((v) => {
      const citationsHtml = (v.citations || [])
        .filter((c) => c.url)
        .map(
          (c) =>
            `<a class="citation-link" href="${escapeHtml(c.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(c.title || c.url)}</a>`
        )
        .join("");

      const fixHtml = v.suggestedFix
        ? `<div class="fix-box"><span><strong>Suggested Fix:</strong> ${escapeHtml(v.suggestedFix)}</span></div>`
        : "";

      const criticHtml = v.criticReview
        ? `<div class="critic-note">Critic (${escapeHtml(v.criticReview.model)}): ${v.criticReview.agrees ? "AGREES" : "FLAGGED"} — ${escapeHtml(v.criticReview.note)}</div>`
        : "";

      return `
        <article class="verdict-card ${escapeHtml(v.status)}">
          <div class="verdict-top">
            <span class="pill ${escapeHtml(v.status)}">${escapeHtml(v.status)}</span>
            <span class="meta-text">${escapeHtml(v.id)} &bull; ${escapeHtml(v.category)} &bull; severity:${escapeHtml(v.severity)} &bull; ${v.confidence}%</span>
          </div>
          <div class="claim-text">${escapeHtml(v.claim)}</div>
          <p class="explain-text">${escapeHtml(v.explanation)}</p>
          ${fixHtml}
          ${citationsHtml ? `<div class="citations">${citationsHtml}</div>` : ""}
          ${criticHtml}
        </article>
      `;
    })
    .join("");
}

els.verifyBtn.addEventListener("click", async () => {
  const doc = els.docInput.value.trim();
  if (!doc && !state.imageDataUrl) {
    alert("Paste technical text or attach an image first.");
    return;
  }

  els.verifyBtn.disabled = true;
  els.verifyBtn.textContent = "Verifying...";
  setStageState(1);

  try {
    const res = await fetch("/api/verify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        document: doc,
        imageDataUrl: state.imageDataUrl,
        presetId: state.activePresetId,
        enableCritic: els.criticToggle.checked,
        demoMode: els.demoToggle.checked,
      }),
    });

    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Verification failed");
    setStageState(5);
    renderResult(data);
  } catch (err) {
    setStageState(0);
    alert(err.message);
  } finally {
    els.verifyBtn.disabled = false;
    els.verifyBtn.textContent = "Run 4-Stage Verification";
  }
});

function downloadBlob(filename, content, mime) {
  const blob = new Blob([content], { type: mime });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  URL.revokeObjectURL(a.href);
}

els.exportJsonBtn.addEventListener("click", () => {
  if (!state.lastResult) return;
  downloadBlob("claimguard-report.json", JSON.stringify(state.lastResult, null, 2), "application/json");
});

els.exportMdBtn.addEventListener("click", async () => {
  if (!state.lastResult) return;
  const res = await fetch("/api/report/markdown", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(state.lastResult),
  });
  const md = await res.text();
  downloadBlob("claimguard-report.md", md, "text/markdown");
});

init().catch((err) => {
  els.healthBadges.innerHTML = `<span class="badge">Init error: ${escapeHtml(err.message)}</span>`;
});
