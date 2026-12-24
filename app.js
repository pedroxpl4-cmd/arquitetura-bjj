/* ============================================================================
   ARQUITETURA BJJ · ARSENAL 360° — APLICAÇÃO INTERATIVA (VANILLA JS)
   Sem dependências externas ou build step. Pronto para GitHub Pages / Netlify / Vercel.
   ============================================================================ */

(function () {
  "use strict";

  const DATA = window.BJJ_DATA;
  const STORAGE_KEY = "bjj_arsenal_state_v1";

  const DEFAULT_STATE = {
    activeTab: "filosofia",
    activeDecisionId: DATA.decisionTree[0].id,
    activeBlock: "B1",
    arsenalStatus: {}, // { [id]: 'nao_iniciado' | 'estudando' | 'dominando' }
    checklistDone: {}, // { [id]: true }
    watchedVideos: {}, // { [videoId]: true }
    usedRestrictions: {}, // { [id]: true }
    customVideos: [], // [{ videoId, block, cat, mod, title, channel, note, custom: true }]
    diaryEntries: [], // [{ id, date, block, modality, tested, stuck90, fix }]
    currentVideoId: DATA.videos[0].videoId,
    missionLastIdx: {},
  };

  let state = loadState();
  let timerInterval = null;
  let timerSeconds = 120;
  let timerDefault = 120;
  let arsenalFilters = { query: "", category: "all", status: "all", mod: "all", anti90: false };
  let videoFilters = { block: "all", query: "" };

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return structuredClone(DEFAULT_STATE);
      return Object.assign(structuredClone(DEFAULT_STATE), JSON.parse(raw));
    } catch {
      return structuredClone(DEFAULT_STATE);
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      /* ignore quota */
    }
  }

  function esc(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function showToast(msg) {
    const t = document.getElementById("toast");
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(showToast._timer);
    showToast._timer = setTimeout(() => t.classList.remove("show"), 2600);
  }

  function allVideos() {
    return [...state.customVideos, ...DATA.videos];
  }

  function extractYouTubeId(input) {
    const s = String(input || "").trim();
    if (/^[A-Za-z0-9_-]{11}$/.test(s)) return s;
    const patterns = [
      /[?&]v=([A-Za-z0-9_-]{11})/,
      /youtu\.be\/([A-Za-z0-9_-]{11})/,
      /\/embed\/([A-Za-z0-9_-]{11})/,
      /\/shorts\/([A-Za-z0-9_-]{11})/,
      /\/live\/([A-Za-z0-9_-]{11})/,
    ];
    for (const re of patterns) {
      const m = s.match(re);
      if (m) return m[1];
    }
    return null;
  }

  function updateGlobalProgress() {
    const total = DATA.arsenal.length;
    let score = 0;
    for (const item of DATA.arsenal) {
      const st = state.arsenalStatus[item.id] || "nao_iniciado";
      if (st === "dominando") score += 1;
      else if (st === "estudando") score += 0.4;
    }
    const pct = Math.round((score / total) * 100);
    document.getElementById("global-progress-fill").style.width = `${pct}%`;
    document.getElementById("global-progress-text").textContent = `${pct}%`;
  }

  /* ============================ NAVEGAÇÃO DE ABAS ============================ */
  function switchTab(tabName, scrollTop = true) {
    const valid = ["filosofia", "melhorar", "arsenal", "dicas", "videos"];
    if (!valid.includes(tabName)) tabName = "filosofia";
    state.activeTab = tabName;
    saveState();

    document.querySelectorAll(".tab-panel").forEach((el) => {
      el.classList.toggle("active", el.id === `tab-${tabName}`);
    });
    document.querySelectorAll(".nav-tab, .mobile-tab").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.tab === tabName);
    });

    if (window.location.hash !== `#${tabName}`) {
      history.replaceState(null, "", `#${tabName}`);
    }
    if (scrollTop) window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function openVideoInPlayer(videoId) {
    const vid = allVideos().find((v) => v.videoId === videoId);
    if (!vid) return;
    state.currentVideoId = videoId;
    saveState();
    switchTab("videos");
    renderVideosTab();
    setTimeout(() => {
      const stage = document.getElementById("yt-player-stage");
      if (stage) stage.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 60);
  }

  /* ============================ LIGHTBOX ============================ */
  function openLightbox(src, caption, isDark = false) {
    const modal = document.getElementById("lightbox-modal");
    const img = document.getElementById("lightbox-img");
    const cap = document.getElementById("lightbox-cap");
    const wrap = document.getElementById("lightbox-wrap");
    img.src = src;
    img.alt = caption || "";
    cap.textContent = caption || "";
    wrap.classList.toggle("dark-img", !!isDark);
    modal.classList.add("open");
  }

  /* ============================ ABA 1: FILOSOFIA ============================ */
  function renderFilosofia() {
    const el = document.getElementById("tab-filosofia");
    const circlesHtml = DATA.philosophy.circles
      .map(
        (c) => `
        <div class="card ${c.tone}">
          <div style="margin-bottom:6px;"><span class="badge ${c.badge}">${esc(c.badgeText)}</span></div>
          <h3>${esc(c.title)}</h3>
          <ul>${c.items.map((i) => `<li>${i}</li>`).join("")}</ul>
        </div>`
      )
      .join("");

    const bioRows = DATA.philosophy.biomechanics
      .map(
        (b) => `
        <tr>
          <td><strong>${esc(b.situation)}</strong></td>
          <td style="color:#fca5a5;">${esc(b.trap)}</td>
          <td style="color:#e4e4e7;">${esc(b.fix)}</td>
        </tr>`
      )
      .join("");

    const athletesHtml = DATA.philosophy.athletes
      .map(
        (a, i) => `
        <div class="athlete-card">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:6px;">
            <strong style="font-size:14px;">${i + 1}. ${esc(a.name)}</strong>
            <span class="badge ${a.mod === "Gi" ? "b-gi" : a.mod === "No-Gi" ? "b-nogi" : "b-ambos"}">${esc(a.mod)}</span>
          </div>
          <div class="ath-meta">${esc(a.meta)}</div>
          <p style="margin:0; font-size:12.6px; color:var(--text-muted);"><strong style="color:var(--text);">O que roubar:</strong> ${esc(a.steal)}</p>
        </div>`
      )
      .join("");

    el.innerHTML = `
      <div class="hero-card">
        <div>
          <span class="eyebrow">Manual Tático Pessoal · Faixa Azul → Roxa</span>
          <h1>Pare de se fechar cedo nas 3 posições confortáveis. Construa um Arsenal 360°.</h1>
          <p>
            Seu jogo atual (<strong>DLR, Meia/Coyote, Torreando, Knee Cut e Leque</strong>) não é descartado — vira suas
            <strong>âncoras de segurança</strong> enquanto você expande para <strong>Borboleta, Meia-Borboleta, Shin-to-Shin,
            SLX, X-Guard, K-Guard, Collar-Sleeve, Lasso, Deep Half, Wrestle-ups, Body Lock, Over-Under, Smash e Tripod</strong>.
          </p>
          <div class="hero-stats">
            <div class="stat-chip"><strong>1,72 m / 85 kg</strong><span>Biotipo Compacto</span></div>
            <div class="stat-chip"><strong>Anti-90+ kg</strong><span>Frames &amp; Alavanca</span></div>
            <div class="stat-chip"><strong>3x / semana</strong><span>75% Gi · 25% No-Gi</span></div>
            <div class="stat-chip"><strong>${DATA.arsenal.length} Módulos</strong><span>Arsenal 360°</span></div>
            <div class="stat-chip"><strong>${allVideos().length} Vídeos</strong><span>Player YouTube</span></div>
          </div>
          <div style="display:flex; gap:8px; flex-wrap:wrap; margin-top:16px;">
            <button class="btn btn-primary" data-jump="melhorar">Abrir Árvore Anti-90+ kg →</button>
            <button class="btn" data-jump="dicas">Missão do Treino de Hoje</button>
            <button class="btn btn-ghost" data-jump="videos">Player YouTube</button>
          </div>
        </div>
        <div class="hero-img-wrap" data-zoom="img/capa_bjj.jpg" data-cap="Arquitetura do Jiu-Jitsu: alavancas, centro de gravidade e vetores de força." data-dark="1">
          <img src="img/capa_bjj.jpg" alt="Arte geométrica de Jiu-Jitsu">
          <span class="zoom-hint">Ampliar</span>
        </div>
      </div>

      <div class="section-block">
        <h2 class="section-heading">1.1 Os 3 Círculos do Seu Arsenal na Faixa Azul</h2>
        <div class="grid-3">${circlesHtml}</div>
      </div>

      <div class="section-block">
        <h2 class="section-heading">1.2 Biomecânica: 1,72 m / 85 kg vs. Oponentes de 90–110+ kg</h2>
        <figure class="tech-figure">
          <div class="tech-figure-frame" data-zoom="img/biomecanica_90kg.jpg" data-cap="Esquerda (erro): costas chapadas sofrendo esmagamento vertical. Direita (correto): frames ósseos angulados (antebraço na clavícula + escudo de joelho alto) e alavanca abaixo do centro de gravidade.">
            <img src="img/biomecanica_90kg.jpg" alt="Comparação biomecânica contra oponente de 90+ kg">
            <span class="zoom-hint">Clique para ampliar</span>
          </div>
          <figcaption>
            <strong>Figura 1.1 — Diferença estrutural contra 90–110+ kg:</strong>
            À esquerda, tentar segurar peso no peito com força muscular de braço leva ao colapso e fadiga rápida.
            À direita, <strong>ângulo lateral + frames ósseos + escudo alto</strong> transferem o peso pro esqueleto e abrem entrada sob o quadril do grandão.
          </figcaption>
        </figure>
        <div class="table-wrap">
          <table class="tactical-table">
            <thead>
              <tr>
                <th style="width:22%;">Situação Física</th>
                <th style="width:36%;">Armadilha (Por Que Você Toma Amasso)</th>
                <th style="width:42%;">Lei Mecânica Corretiva (1,72 m / 85 kg)</th>
              </tr>
            </thead>
            <tbody>${bioRows}</tbody>
          </table>
        </div>
      </div>

      <div class="section-block">
        <h2 class="section-heading">1.3 Hall de Referências — 12 Atletas &amp; O Que Extrair de Cada Um</h2>
        <div class="grid-3">${athletesHtml}</div>
      </div>
    `;

    el.querySelectorAll("[data-jump]").forEach((b) =>
      b.addEventListener("click", () => switchTab(b.dataset.jump))
    );
  }

  /* ============================ ABA 2: COISAS A MELHORAR ============================ */
  function renderMelhorar() {
    const el = document.getElementById("tab-melhorar");
    const active =
      DATA.decisionTree.find((d) => d.id === state.activeDecisionId) || DATA.decisionTree[0];

    const listBtns = DATA.decisionTree
      .map(
        (d) => `
        <button class="decision-btn ${d.id === active.id ? "active" : ""}" data-dec="${d.id}">
          <span class="d-idx">${esc(d.idx)}</span>
          <span class="d-title">${esc(d.trigger)}</span>
          <span class="d-sub">${esc(d.symptom)}</span>
        </button>`
      )
      .join("");

    const layersHtml = DATA.retentionLayers
      .map(
        (l) => `
        <div class="card card-accent">
          <span class="eyebrow" style="margin-bottom:6px;">${esc(l.step)}</span>
          <h3>${esc(l.title)}</h3>
          <p>${esc(l.desc)}</p>
        </div>`
      )
      .join("");

    const escapesRows = DATA.escapes
      .map(
        (e) => `
        <tr>
          <td><strong>${esc(e.pin)}</strong></td>
          <td>${esc(e.goal)}</td>
          <td>${esc(e.exits)}</td>
        </tr>`
      )
      .join("");

    const gChecks = DATA.readinessChecklist.filter((c) => c.group === "Guarda & Defesa");
    const pChecks = DATA.readinessChecklist.filter((c) => c.group === "Passagem & Pinagem");
    const doneCount = DATA.readinessChecklist.filter((c) => state.checklistDone[c.id]).length;

    const renderChk = (arr) =>
      arr
        .map((c) => {
          const done = !!state.checklistDone[c.id];
          return `
            <label class="chk-row ${done ? "done" : ""}">
              <input type="checkbox" data-chk="${c.id}" ${done ? "checked" : ""}>
              <span>${esc(c.text)}</span>
            </label>`;
        })
        .join("");

    el.innerHTML = `
      <div class="page-header">
        <div>
          <span class="eyebrow">Diagnóstico &amp; Blindagem</span>
          <h2>Coisas a Melhorar &amp; Árvore Anti-90+ kg</h2>
          <p>Clique no que o oponente pesado está fazendo com você para ver a resposta mecânica, imagem e vídeo direto no player.</p>
        </div>
      </div>

      <div class="section-block">
        <h2 class="section-heading">2.1 Árvore de Decisão Interativa (Anti-90+ kg)</h2>
        <div class="decision-layout">
          <div class="decision-list">${listBtns}</div>
          <div class="decision-panel">
            <span class="eyebrow">${esc(active.idx)} · ${esc(active.symptom)}</span>
            <h3>${esc(active.trigger)}</h3>
            <p class="decision-meta">${esc(active.mechanic)}</p>

            <div class="dp-box dp-ok">
              <span class="dp-label">Plano A · Resposta Imediata</span>
              <div style="font-size:13.3px;">${esc(active.planA)}</div>
            </div>
            <div class="dp-box">
              <span class="dp-label">Plano B · Se o Plano A Travar</span>
              <div style="font-size:13.3px; color:var(--text-muted);">${esc(active.planB)}</div>
            </div>
            <div class="dp-box dp-danger">
              <span class="dp-label">O Que NÃO Fazer</span>
              <div style="font-size:13.3px;">${esc(active.dontDo)}</div>
            </div>

            <figure class="tech-figure" style="margin:12px 0;">
              <div class="tech-figure-frame" data-zoom="${esc(active.image)}" data-cap="${esc(active.imageCaption)}">
                <img src="${esc(active.image)}" alt="${esc(active.trigger)}">
                <span class="zoom-hint">Clique para ampliar</span>
              </div>
              <figcaption>${esc(active.imageCaption)}</figcaption>
            </figure>

            <button class="btn btn-primary" data-play-vid="${esc(active.videoId)}">▶ ${esc(active.videoLabel)}</button>
          </div>
        </div>
      </div>

      <div class="section-block">
        <h2 class="section-heading">2.2 Retenção de Guarda em 4 Camadas</h2>
        <div class="grid-4">${layersHtml}</div>
      </div>

      <div class="section-block">
        <h2 class="section-heading">2.3 Matriz de Escapes Obrigatórios Contra Pesados</h2>
        <div class="table-wrap">
          <table class="tactical-table">
            <thead>
              <tr>
                <th style="width:18%;">Pinagem</th>
                <th style="width:32%;">Objetivo #1 (Antes de Explodir)</th>
                <th style="width:50%;">Saídas de Alta Eficiência (Sistema Moderno)</th>
              </tr>
            </thead>
            <tbody>${escapesRows}</tbody>
          </table>
        </div>
      </div>

      <div class="section-block">
        <h2 class="section-heading">
          <span>2.4 Checklist de Prontidão (Faixa Azul → Roxa)</span>
          <span class="badge b-ambos" id="chk-counter">${doneCount} / ${DATA.readinessChecklist.length} concluídos</span>
        </h2>
        <div class="grid-2">
          <div>
            <h4 style="margin:0 0 8px; font-size:12.5px; text-transform:uppercase; color:var(--text-dim);">Guarda &amp; Defesa</h4>
            <div class="chk-list">${renderChk(gChecks)}</div>
          </div>
          <div>
            <h4 style="margin:0 0 8px; font-size:12.5px; text-transform:uppercase; color:var(--text-dim);">Passagem &amp; Pinagem</h4>
            <div class="chk-list">${renderChk(pChecks)}</div>
          </div>
        </div>
      </div>
    `;

    el.querySelectorAll("[data-dec]").forEach((btn) =>
      btn.addEventListener("click", () => {
        state.activeDecisionId = btn.dataset.dec;
        saveState();
        renderMelhorar();
      })
    );

    el.querySelectorAll("[data-play-vid]").forEach((btn) =>
      btn.addEventListener("click", () => openVideoInPlayer(btn.dataset.playVid))
    );

    el.querySelectorAll("[data-chk]").forEach((input) =>
      input.addEventListener("change", () => {
        const id = input.dataset.chk;
        if (input.checked) state.checklistDone[id] = true;
        else delete state.checklistDone[id];
        saveState();
        input.closest(".chk-row").classList.toggle("done", input.checked);
        const cnt = DATA.readinessChecklist.filter((c) => state.checklistDone[c.id]).length;
        document.getElementById("chk-counter").textContent = `${cnt} / ${DATA.readinessChecklist.length} concluídos`;
      })
    );
  }

  /* ============================ ABA 3: ARSENAL 360° ============================ */
  function arsenalSvgMap() {
    return `
      <div class="svg-box">
        <svg viewBox="0 0 780 185" xmlns="http://www.w3.org/2000/svg" font-family="Segoe UI, Arial, sans-serif">
          <rect x="0" y="0" width="780" height="185" rx="8" fill="#121216"/>
          <text x="20" y="25" font-size="11" font-weight="800" fill="#f8fafc">MAPA RÁPIDO DO ARSENAL 360° — 4 DISTÂNCIAS DE GUARDA ↔ 3 FAMÍLIAS DE PASSAGEM</text>

          <rect x="18" y="38" width="174" height="62" rx="6" fill="#19191f" stroke="#38bdf8" stroke-width="1.3"/>
          <text x="105" y="57" text-anchor="middle" font-size="9.5" font-weight="800" fill="#7dd3fc">1. LONGA (GUARDA)</text>
          <text x="105" y="72" text-anchor="middle" font-size="8.2" fill="#e4e4e7">Collar-Sleeve · Lasso</text>
          <text x="105" y="85" text-anchor="middle" font-size="8.2" fill="#a1a1aa">DLR [Âncora] · RDLR</text>

          <rect x="206" y="38" width="174" height="62" rx="6" fill="#19191f" stroke="#f59e0b" stroke-width="1.3"/>
          <text x="293" y="57" text-anchor="middle" font-size="9.5" font-weight="800" fill="#fcd34d">2. SENTADA &amp; INSIDE</text>
          <text x="293" y="72" text-anchor="middle" font-size="8.2" fill="#e4e4e7">Borboleta · Meia-Borboleta</text>
          <text x="293" y="85" text-anchor="middle" font-size="8.2" fill="#a1a1aa">Shin-to-Shin · Wrestle-Up</text>

          <rect x="394" y="38" width="178" height="62" rx="6" fill="#19191f" stroke="#dc2626" stroke-width="1.3"/>
          <text x="483" y="57" text-anchor="middle" font-size="9.5" font-weight="800" fill="#fca5a5">3. EMBAIXO DO QUADRIL</text>
          <text x="483" y="72" text-anchor="middle" font-size="8.2" fill="#e4e4e7">SLX · X-Guard · K-Guard</text>
          <text x="483" y="85" text-anchor="middle" font-size="8.2" fill="#a1a1aa">Deep Half / Waiter</text>

          <rect x="586" y="38" width="176" height="62" rx="6" fill="#19191f" stroke="#22c55e" stroke-width="1.3"/>
          <text x="674" y="57" text-anchor="middle" font-size="9.5" font-weight="800" fill="#86efac">4. CURTA &amp; RETENÇÃO</text>
          <text x="674" y="72" text-anchor="middle" font-size="8.2" fill="#e4e4e7">Meia-Escudo · Coyote</text>
          <text x="674" y="85" text-anchor="middle" font-size="8.2" fill="#a1a1aa">4 Camadas · Roll-Under</text>

          <rect x="18" y="114" width="234" height="54" rx="6" fill="#19191f" stroke="#3a3a46"/>
          <text x="135" y="133" text-anchor="middle" font-size="9.5" font-weight="800" fill="#f8fafc">PASSAGEM A · POR FORA</text>
          <text x="135" y="149" text-anchor="middle" font-size="8.2" fill="#a1a1aa">Torreando · Leg Drag · X-Pass · Camping</text>

          <rect x="266" y="114" width="248" height="54" rx="6" fill="#19191f" stroke="#f59e0b"/>
          <text x="390" y="133" text-anchor="middle" font-size="9.5" font-weight="800" fill="#fcd34d">PASSAGEM B · HEADQUARTERS</text>
          <text x="390" y="149" text-anchor="middle" font-size="8.2" fill="#a1a1aa">Knee Cut · Leque · Smash · Leg Weave</text>

          <rect x="528" y="114" width="234" height="54" rx="6" fill="#2a1215" stroke="#dc2626"/>
          <text x="645" y="133" text-anchor="middle" font-size="9.5" font-weight="800" fill="#fca5a5">PASSAGEM C · PRESSÃO (1,72m/85kg)</text>
          <text x="645" y="149" text-anchor="middle" font-size="8.2" fill="#f8fafc">Body Lock · Over-Under · Tripod</text>
        </svg>
        <div class="svg-caption">Use os filtros abaixo para marcar o progresso real de cada posição (Não iniciado → Estudando → Dominando). Tudo fica salvo automaticamente neste navegador.</div>
      </div>`;
  }

  function renderArsenal() {
    const el = document.getElementById("tab-arsenal");
    const statusLabel = { nao_iniciado: "Não iniciado", estudando: "Estudando", dominando: "Dominando ✓" };
    const statusOrder = ["nao_iniciado", "estudando", "dominando"];

    const q = arsenalFilters.query.trim().toLowerCase();
    const filtered = DATA.arsenal.filter((item) => {
      if (arsenalFilters.category !== "all" && item.category !== arsenalFilters.category) return false;
      if (arsenalFilters.status !== "all" && item.status !== arsenalFilters.status) return false;
      if (arsenalFilters.mod !== "all") {
        if (arsenalFilters.mod === "gi" && item.modality === "nogi") return false;
        if (arsenalFilters.mod === "nogi" && item.modality === "gi") return false;
      }
      if (arsenalFilters.anti90 && !item.anti90) return false;
      if (q) {
        const hay = `${item.name} ${item.family} ${item.why} ${item.mechanics} ${item.connections}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const cardsHtml = filtered.length
      ? filtered
          .map((item) => {
            const st = state.arsenalStatus[item.id] || "nao_iniciado";
            const stCls = st === "dominando" ? "st-dominando" : st === "estudando" ? "st-estudando" : "";
            const btnCls = st === "dominando" ? "s-dominando" : st === "estudando" ? "s-estudando" : "";
            const modBadge =
              item.modality === "gi"
                ? `<span class="badge b-gi">Gi</span>`
                : item.modality === "nogi"
                ? `<span class="badge b-nogi">No-Gi</span>`
                : `<span class="badge b-ambos">Gi &amp; No-Gi</span>`;
            const thumb = item.image
              ? `<div class="ac-thumb" data-zoom="${esc(item.image)}" data-cap="${esc(item.name)} — ${esc(item.mechanics)}">
                   <img src="${esc(item.image)}" alt="${esc(item.name)}">
                 </div>`
              : "";
            return `
              <article class="arsenal-card ${stCls} ${item.status === "novo" ? "is-new" : ""}">
                <div class="ac-top">
                  <div>
                    <div class="ac-family">${esc(item.family)}</div>
                    <h3 class="ac-title">${esc(item.name)}</h3>
                  </div>
                  <div class="badges" style="justify-content:flex-end;">
                    <span class="badge ${item.status === "novo" ? "b-new" : "b-ancora"}">${item.status === "novo" ? "Novo" : "Âncora"}</span>
                    ${modBadge}
                    ${item.anti90 ? `<span class="badge b-anti90">Anti-90+</span>` : ""}
                  </div>
                </div>
                ${thumb}
                <div class="ac-body">
                  <p><strong>Por quê:</strong> ${esc(item.why)}</p>
                  <p><strong>Mecânica:</strong> ${esc(item.mechanics)}</p>
                  <p><strong>Gatilho:</strong> ${esc(item.triggers)}</p>
                  <p><strong>Conexões:</strong> ${esc(item.connections)}</p>
                </div>
                <div class="ac-footer">
                  <button class="status-btn ${btnCls}" data-cycle-id="${item.id}" title="Clique para alternar progresso">
                    ${statusLabel[st]}
                  </button>
                  <button class="btn btn-sm" data-play-vid="${esc(item.videoId)}">▶ Ver Vídeo</button>
                </div>
              </article>`;
          })
          .join("")
      : `<div class="empty-state" style="grid-column:1/-1;">Nenhuma técnica encontrada com esses filtros. Limpe a busca para ver os ${DATA.arsenal.length} itens.</div>`;

    const domCount = DATA.arsenal.filter((i) => state.arsenalStatus[i.id] === "dominando").length;
    const estCount = DATA.arsenal.filter((i) => state.arsenalStatus[i.id] === "estudando").length;

    el.innerHTML = `
      <div class="page-header">
        <div>
          <span class="eyebrow">Repertório Completo</span>
          <h2>Arsenal 360° (${DATA.arsenal.length} Sistemas)</h2>
          <p><strong>${domCount}</strong> dominando · <strong>${estCount}</strong> estudando · Clique no status de cada card para salvar seu progresso.</p>
        </div>
        <button class="btn btn-sm btn-ghost" id="arsenal-reset-filters">Limpar Filtros</button>
      </div>

      ${arsenalSvgMap()}

      <div class="toolbar">
        <div class="search-row">
          <input id="arsenal-search" class="input-tactical" type="search" placeholder="Buscar posição, conceito ou conexão (ex.: SLX, body lock, whizzer, knee cut)..." value="${esc(arsenalFilters.query)}">
        </div>
        <div class="filter-chips">
          <button class="chip-btn ${arsenalFilters.category === "all" ? "active" : ""}" data-fc="all">Todos</button>
          <button class="chip-btn ${arsenalFilters.category === "guarda" ? "active" : ""}" data-fc="guarda">Guarda (12)</button>
          <button class="chip-btn ${arsenalFilters.category === "passagem" ? "active" : ""}" data-fc="passagem">Passagem (11)</button>
          <button class="chip-btn ${arsenalFilters.category === "pinagem" ? "active" : ""}" data-fc="pinagem">Pinagem</button>
          <button class="chip-btn ${arsenalFilters.status === "novo" ? "active" : ""}" data-fs="novo">Só Novos</button>
          <button class="chip-btn ${arsenalFilters.status === "ancora" ? "active" : ""}" data-fs="ancora">Só Âncoras</button>
          <button class="chip-btn ${arsenalFilters.mod === "gi" ? "active" : ""}" data-fm="gi">Gi</button>
          <button class="chip-btn ${arsenalFilters.mod === "nogi" ? "active" : ""}" data-fm="nogi">No-Gi</button>
          <button class="chip-btn ${arsenalFilters.anti90 ? "active" : ""}" data-fa="1">Anti-90+ kg</button>
        </div>
      </div>

      <div class="arsenal-grid">${cardsHtml}</div>
    `;

    const sInput = document.getElementById("arsenal-search");
    sInput.addEventListener("input", () => {
      arsenalFilters.query = sInput.value;
      const pos = sInput.selectionStart;
      renderArsenal();
      const ni = document.getElementById("arsenal-search");
      ni.focus();
      ni.setSelectionRange(pos, pos);
    });

    el.querySelectorAll("[data-fc]").forEach((b) =>
      b.addEventListener("click", () => {
        arsenalFilters.category = b.dataset.fc;
        renderArsenal();
      })
    );
    el.querySelectorAll("[data-fs]").forEach((b) =>
      b.addEventListener("click", () => {
        arsenalFilters.status = arsenalFilters.status === b.dataset.fs ? "all" : b.dataset.fs;
        renderArsenal();
      })
    );
    el.querySelectorAll("[data-fm]").forEach((b) =>
      b.addEventListener("click", () => {
        arsenalFilters.mod = arsenalFilters.mod === b.dataset.fm ? "all" : b.dataset.fm;
        renderArsenal();
      })
    );
    el.querySelectorAll("[data-fa]").forEach((b) =>
      b.addEventListener("click", () => {
        arsenalFilters.anti90 = !arsenalFilters.anti90;
        renderArsenal();
      })
    );
    document.getElementById("arsenal-reset-filters").addEventListener("click", () => {
      arsenalFilters = { query: "", category: "all", status: "all", mod: "all", anti90: false };
      renderArsenal();
    });
    el.querySelectorAll("[data-cycle-id]").forEach((b) =>
      b.addEventListener("click", () => {
        const id = b.dataset.cycleId;
        const cur = state.arsenalStatus[id] || "nao_iniciado";
        const next = statusOrder[(statusOrder.indexOf(cur) + 1) % statusOrder.length];
        state.arsenalStatus[id] = next;
        saveState();
        updateGlobalProgress();
        renderArsenal();
        showToast(`Status atualizado: ${statusLabel[next]}`);
      })
    );
    el.querySelectorAll("[data-play-vid]").forEach((b) =>
      b.addEventListener("click", () => openVideoInPlayer(b.dataset.playVid))
    );
  }

  /* ============================ ABA 4: DICAS DE TREINO ============================ */
  function pickMission(blockId, mod) {
    const block = DATA.blocks48.find((b) => b.id === blockId) || DATA.blocks48[0];
    const isGuardHeavy = ["B1", "B2", "B4"].includes(block.id);
    const poolR = isGuardHeavy
      ? DATA.restrictions.guarda
      : block.id === "B6"
      ? [...DATA.restrictions.guarda, ...DATA.restrictions.passagem]
      : DATA.restrictions.passagem;
    const poolG = DATA.positionalGames;
    const poolV = allVideos().filter((v) => v.block === block.id);

    const key = `${blockId}-${mod}`;
    const idx = ((state.missionLastIdx[key] ?? -1) + 1);
    state.missionLastIdx[key] = idx;
    saveState();

    const restriction = poolR[idx % poolR.length];
    const game = poolG[idx % poolG.length];
    const vid = poolV.length ? poolV[idx % poolV.length] : DATA.videos[0];
    return { block, mod, restriction, game, vid };
  }

  function formatTime(sec) {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }

  function playBeep() {
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      const ctx = new Ctx();
      [0, 0.28, 0.56].forEach((offset) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.value = offset === 0.56 ? 880 : 660;
        gain.gain.value = 0.2;
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(ctx.currentTime + offset);
        osc.stop(ctx.currentTime + offset + 0.18);
      });
    } catch {
      /* audio blocked */
    }
  }

  let currentMission = null;

  function renderDicas() {
    const el = document.getElementById("tab-dicas");
    if (!currentMission) {
      currentMission = pickMission(state.activeBlock, "Gi");
    }

    const blockCards = DATA.blocks48
      .map(
        (b) => `
        <div class="block-card ${state.activeBlock === b.id ? "active" : ""}" data-blk="${b.id}">
          <div class="bc-head">
            <span class="bc-code">${esc(b.id)} · ${esc(b.weeks)}</span>
            <span class="bc-ratio">${esc(b.ratio)}</span>
          </div>
          <h4 class="bc-title">${esc(b.title)}</h4>
          <p class="bc-desc">${esc(b.focus)}</p>
        </div>`
      )
      .join("");

    const rGuarda = DATA.restrictions.guarda
      .map((r) => {
        const done = !!state.usedRestrictions[r.id];
        return `<label class="chk-row ${done ? "done" : ""}"><input type="checkbox" data-rest="${r.id}" ${done ? "checked" : ""}><span><strong>${esc(r.title)}:</strong> ${esc(r.desc)}</span></label>`;
      })
      .join("");

    const rPass = DATA.restrictions.passagem
      .map((r) => {
        const done = !!state.usedRestrictions[r.id];
        return `<label class="chk-row ${done ? "done" : ""}"><input type="checkbox" data-rest="${r.id}" ${done ? "checked" : ""}><span><strong>${esc(r.title)}:</strong> ${esc(r.desc)}</span></label>`;
      })
      .join("");

    const gamesRows = DATA.positionalGames
      .map(
        (g) => `
        <tr>
          <td><strong>${esc(g.name)}</strong></td>
          <td>${esc(g.start)}</td>
          <td>${esc(g.win)}</td>
        </tr>`
      )
      .join("");

    const mapRows = DATA.giNogiMap
      .map(
        (m) => `
        <tr>
          <td><strong>${esc(m.pos)}</strong></td>
          <td>${esc(m.gi)}</td>
          <td>${esc(m.nogi)}</td>
        </tr>`
      )
      .join("");

    const diaryHtml = state.diaryEntries.length
      ? state.diaryEntries
          .map(
            (d) => `
            <div class="diary-entry">
              <div class="de-head">
                <div>
                  <span class="de-date">${esc(d.date)}</span>
                  <span class="badge b-ancora" style="margin-left:6px;">${esc(d.block)}</span>
                  <span class="badge ${d.modality === "Gi" ? "b-gi" : "b-nogi"}" style="margin-left:4px;">${esc(d.modality)}</span>
                </div>
                <button class="btn btn-sm btn-ghost btn-danger" data-del-diary="${d.id}">Excluir</button>
              </div>
              <p style="margin:0 0 3px; font-size:12.8px; color:var(--text-muted);"><strong style="color:var(--text);">Testado:</strong> ${esc(d.tested)}</p>
              ${d.stuck90 ? `<p style="margin:0 0 3px; font-size:12.8px; color:#fca5a5;"><strong>Travou (90+ kg):</strong> ${esc(d.stuck90)}</p>` : ""}
              ${d.fix ? `<p style="margin:0; font-size:12.8px; color:#86efac;"><strong>Ajuste p/ próximo treino:</strong> ${esc(d.fix)}</p>` : ""}
            </div>`
          )
          .join("")
      : `<div class="empty-state">Nenhum registro ainda. Leva só 1 minuto após o treino — é o que transforma YouTube em evolução real.</div>`;

    el.innerHTML = `
      <div class="page-header">
        <div>
          <span class="eyebrow">Execução Autônoma · 3x/Semana</span>
          <h2>Dicas de Treino, Missão do Dia &amp; Diário</h2>
          <p>Independente da "posição do dia" da academia: nos rolas livres, o laboratório é 100% seu.</p>
        </div>
      </div>

      <!-- Gerador de Missão + Timer -->
      <div class="section-block">
        <div class="mission-grid">
          <div class="mission-card">
            <span class="eyebrow">Gerador de Missão</span>
            <h3 style="margin:0 0 10px; font-size:19px;">Sua Missão do Treino de Hoje</h3>
            <div class="mission-controls">
              <select id="mission-block" class="select-tactical">
                ${DATA.blocks48.map((b) => `<option value="${b.id}" ${b.id === state.activeBlock ? "selected" : ""}>${b.id} · ${esc(b.title)} (${b.weeks})</option>`).join("")}
              </select>
              <select id="mission-mod" class="select-tactical">
                <option value="Gi" ${currentMission.mod === "Gi" ? "selected" : ""}>Treino Gi (Kimono · 75%)</option>
                <option value="No-Gi" ${currentMission.mod === "No-Gi" ? "selected" : ""}>Treino No-Gi (25%)</option>
              </select>
              <button class="btn btn-primary" id="btn-gen-mission">Sortear Nova Missão</button>
            </div>
            <div class="mission-output">
              <div class="mo-item">
                <span class="mo-lbl">Restrição no Rola</span>
                <span class="mo-val">${esc(currentMission.restriction.title)}</span>
                <span class="mo-desc">${esc(currentMission.restriction.desc)}</span>
              </div>
              <div class="mo-item">
                <span class="mo-lbl">Jogo Posicional (2 min)</span>
                <span class="mo-val">${esc(currentMission.game.name)}</span>
                <span class="mo-desc">${esc(currentMission.game.win)}</span>
              </div>
              <div class="mo-item">
                <span class="mo-lbl">Vídeo Rápido Pré-Treino</span>
                <span class="mo-val">${esc(currentMission.vid.title)}</span>
                <button class="btn btn-sm" style="margin-top:6px;" data-play-vid="${esc(currentMission.vid.videoId)}">▶ Abrir no Player</button>
              </div>
            </div>
          </div>

          <div class="timer-card">
            <span class="eyebrow" style="margin-bottom:4px;">Jogos Posicionais</span>
            <div class="timer-display" id="timer-display">${formatTime(timerSeconds)}</div>
            <div class="timer-presets">
              <button class="chip-btn ${timerDefault === 120 ? "active" : ""}" data-preset="120">2:00</button>
              <button class="chip-btn ${timerDefault === 180 ? "active" : ""}" data-preset="180">3:00</button>
              <button class="chip-btn ${timerDefault === 300 ? "active" : ""}" data-preset="300">5:00</button>
            </div>
            <div class="timer-actions">
              <button class="btn btn-primary" id="timer-toggle">${timerInterval ? "Pausar" : "Iniciar"}</button>
              <button class="btn" id="timer-reset">Zerar</button>
            </div>
          </div>
        </div>
      </div>

      <!-- Regra dos 3 Perfis -->
      <div class="section-block">
        <h2 class="section-heading">4.1 Estrutura Semanal (3x/sem) &amp; 3 Perfis de Parceiro</h2>
        <div class="grid-3">
          <div class="card card-ok"><h3>Treino 1 · Volume (Leves/Menos Grad.)</h3><p>Proibido vencer usando suas âncoras (DLR/Coyote/Knee Cut) ou força. Teste posições <strong>NOVAS</strong>.</p></div>
          <div class="card card-warn"><h3>Treino 2 · Estresse (Mesmo Nível / 90+)</h3><p>Aplique o <strong>mesmo</strong> sistema contra os caras duros e pesados para descobrir exatamente onde quebra.</p></div>
          <div class="card card-accent"><h3>Treino 3 · Correção Cirúrgica</h3><p>Estude 15–20 min sobre o <em>único</em> travamento da semana e dedique os rolas a corrigir só aquele ponto.</p></div>
        </div>
      </div>

      <!-- Cronograma 48 semanas -->
      <div class="section-block">
        <h2 class="section-heading">4.2 Cronograma Anual (48 Semanas · Clique para Definir Seu Bloco Atual)</h2>
        <div class="blocks-grid">${blockCards}</div>
      </div>

      <!-- 16 Restrições -->
      <div class="section-block">
        <h2 class="section-heading">4.3 16 Restrições Autoimpostas (Marque as Que Já Aplicou)</h2>
        <div class="grid-2">
          <div>
            <h4 style="margin:0 0 8px; font-size:12px; text-transform:uppercase; color:var(--text-dim);">8 de Guarda</h4>
            <div class="chk-list">${rGuarda}</div>
          </div>
          <div>
            <h4 style="margin:0 0 8px; font-size:12px; text-transform:uppercase; color:var(--text-dim);">8 de Passagem</h4>
            <div class="chk-list">${rPass}</div>
          </div>
        </div>
      </div>

      <!-- 8 Jogos Posicionais -->
      <div class="section-block">
        <h2 class="section-heading">4.4 8 Jogos Posicionais (Método Ecológico · 2 min)</h2>
        <div class="table-wrap">
          <table class="tactical-table">
            <thead><tr><th style="width:24%;">Jogo</th><th style="width:32%;">Posição Inicial</th><th style="width:44%;">Condição de Vitória (Reinicia na Hora)</th></tr></thead>
            <tbody>${gamesRows}</tbody>
          </table>
        </div>
      </div>

      <!-- Tradução Gi <-> No-Gi -->
      <div class="section-block">
        <h2 class="section-heading">4.5 Tradução de Pegadas Gi (75%) ↔ No-Gi (25%)</h2>
        <div class="table-wrap">
          <table class="tactical-table">
            <thead><tr><th style="width:26%;">Conceito</th><th style="width:37%;">No Kimono (Gi)</th><th style="width:37%;">Sem Kimono (No-Gi)</th></tr></thead>
            <tbody>${mapRows}</tbody>
          </table>
        </div>
      </div>

      <!-- Diário Pós-Treino -->
      <div class="section-block">
        <h2 class="section-heading">
          <span>4.6 Diário Pós-Treino (3 min · Salvo no Navegador)</span>
          <div style="display:flex; gap:6px; flex-wrap:wrap;">
            <button class="btn btn-sm" id="btn-export-json">Exportar Backup JSON</button>
            <label class="btn btn-sm" style="cursor:pointer;">
              Importar JSON
              <input type="file" id="input-import-json" accept="application/json" style="display:none;">
            </label>
          </div>
        </h2>
        <form id="diary-form" class="diary-form">
          <div class="field">
            <label for="df-block">Bloco</label>
            <select id="df-block" class="select-tactical" style="width:100%;">
              ${DATA.blocks48.map((b) => `<option value="${b.id}" ${b.id === state.activeBlock ? "selected" : ""}>${b.id} · ${esc(b.title)}</option>`).join("")}
            </select>
          </div>
          <div class="field">
            <label for="df-mod">Modalidade</label>
            <select id="df-mod" class="select-tactical" style="width:100%;">
              <option value="Gi">Gi (Kimono)</option>
              <option value="No-Gi">No-Gi</option>
            </select>
          </div>
          <div class="field full">
            <label for="df-tested">O que você testou de novo hoje? *</label>
            <input id="df-tested" class="input-tactical" style="width:100%;" placeholder="Ex.: Entradas de Borboleta → SLX e Body Lock contra guarda sentada" required>
          </div>
          <div class="field">
            <label for="df-stuck">Onde travou contra 90+ kg?</label>
            <textarea id="df-stuck" class="input-tactical" placeholder="Ex.: Ele deu whizzer forte no Coyote e me achatou"></textarea>
          </div>
          <div class="field">
            <label for="df-fix">Qual única correção p/ próximo treino?</label>
            <textarea id="df-fix" class="input-tactical" placeholder="Ex.: Estudar Roll-Under (Plan B) e entrar esgrima mais baixa"></textarea>
          </div>
          <div class="full">
            <button type="submit" class="btn btn-primary">Salvar Registro Pós-Treino</button>
          </div>
        </form>
        <div id="diary-list">${diaryHtml}</div>
      </div>
    `;

    // Bind events
    document.getElementById("btn-gen-mission").addEventListener("click", () => {
      const b = document.getElementById("mission-block").value;
      const m = document.getElementById("mission-mod").value;
      state.activeBlock = b;
      currentMission = pickMission(b, m);
      renderDicas();
      showToast("Nova missão gerada!");
    });
    el.querySelectorAll("[data-blk]").forEach((card) =>
      card.addEventListener("click", () => {
        state.activeBlock = card.dataset.blk;
        saveState();
        currentMission = pickMission(state.activeBlock, currentMission.mod);
        renderDicas();
        showToast(`Bloco ativo alterado para ${state.activeBlock}`);
      })
    );
    el.querySelectorAll("[data-play-vid]").forEach((b) =>
      b.addEventListener("click", () => openVideoInPlayer(b.dataset.playVid))
    );
    el.querySelectorAll("[data-rest]").forEach((inp) =>
      inp.addEventListener("change", () => {
        if (inp.checked) state.usedRestrictions[inp.dataset.rest] = true;
        else delete state.usedRestrictions[inp.dataset.rest];
        saveState();
        inp.closest(".chk-row").classList.toggle("done", inp.checked);
      })
    );

    // Timer
    el.querySelectorAll("[data-preset]").forEach((btn) =>
      btn.addEventListener("click", () => {
        clearInterval(timerInterval);
        timerInterval = null;
        timerDefault = Number(btn.dataset.preset);
        timerSeconds = timerDefault;
        renderDicas();
      })
    );
    document.getElementById("timer-toggle").addEventListener("click", () => {
      const disp = document.getElementById("timer-display");
      const btn = document.getElementById("timer-toggle");
      if (timerInterval) {
        clearInterval(timerInterval);
        timerInterval = null;
        btn.textContent = "Continuar";
        disp.classList.remove("running");
      } else {
        if (timerSeconds <= 0) timerSeconds = timerDefault;
        disp.classList.remove("finished");
        disp.classList.add("running");
        btn.textContent = "Pausar";
        timerInterval = setInterval(() => {
          timerSeconds -= 1;
          const d = document.getElementById("timer-display");
          if (timerSeconds <= 0) {
            clearInterval(timerInterval);
            timerInterval = null;
            timerSeconds = 0;
            if (d) {
              d.textContent = "00:00";
              d.classList.remove("running");
              d.classList.add("finished");
            }
            const tb = document.getElementById("timer-toggle");
            if (tb) tb.textContent = "Reiniciar";
            playBeep();
            showToast("Tempo esgotado! Reinicie a posição.");
          } else if (d) {
            d.textContent = formatTime(timerSeconds);
          }
        }, 1000);
      }
    });
    document.getElementById("timer-reset").addEventListener("click", () => {
      clearInterval(timerInterval);
      timerInterval = null;
      timerSeconds = timerDefault;
      const d = document.getElementById("timer-display");
      if (d) {
        d.textContent = formatTime(timerSeconds);
        d.classList.remove("running", "finished");
      }
      const tb = document.getElementById("timer-toggle");
      if (tb) tb.textContent = "Iniciar";
    });

    // Diário CRUD + Backup
    document.getElementById("diary-form").addEventListener("submit", (e) => {
      e.preventDefault();
      const now = new Date();
      const entry = {
        id: "d_" + Date.now(),
        date: now.toLocaleDateString("pt-BR") + " " + now.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }),
        block: document.getElementById("df-block").value,
        modality: document.getElementById("df-mod").value,
        tested: document.getElementById("df-tested").value.trim(),
        stuck90: document.getElementById("df-stuck").value.trim(),
        fix: document.getElementById("df-fix").value.trim(),
      };
      state.diaryEntries.unshift(entry);
      saveState();
      renderDicas();
      showToast("Treino registrado no diário!");
    });

    el.querySelectorAll("[data-del-diary]").forEach((btn) =>
      btn.addEventListener("click", () => {
        state.diaryEntries = state.diaryEntries.filter((x) => x.id !== btn.dataset.delDiary);
        saveState();
        renderDicas();
        showToast("Registro excluído.");
      })
    );

    document.getElementById("btn-export-json").addEventListener("click", () => {
      const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `bjj_arsenal_backup_${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      showToast("Backup JSON exportado!");
    });

    document.getElementById("input-import-json").addEventListener("change", (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(String(reader.result));
          state = Object.assign(structuredClone(DEFAULT_STATE), parsed);
          saveState();
          updateGlobalProgress();
          renderAll();
          showToast("Backup importado com sucesso!");
        } catch {
          showToast("Arquivo JSON inválido.");
        }
      };
      reader.readAsText(file);
    });
  }

  /* ============================ ABA 5: VÍDEOS YT ============================ */
  function renderVideosTab() {
    const el = document.getElementById("tab-videos");
    const vids = allVideos();
    const current = vids.find((v) => v.videoId === state.currentVideoId) || vids[0];
    const isFileProto = window.location.protocol === "file:";

    const q = videoFilters.query.trim().toLowerCase();
    const filtered = vids.filter((v) => {
      if (videoFilters.block !== "all" && v.block !== videoFilters.block) return false;
      if (q) {
        const hay = `${v.title} ${v.channel} ${v.cat} ${v.note} ${v.block}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const isWatched = !!state.watchedVideos[current.videoId];
    const cardsHtml = filtered.length
      ? filtered
          .map((v) => {
            const w = !!state.watchedVideos[v.videoId];
            const playing = v.videoId === current.videoId;
            return `
              <div class="video-card ${playing ? "playing" : ""} ${w ? "watched" : ""}" data-select-vid="${esc(v.videoId)}">
                <div class="vc-thumb">
                  <img src="https://i.ytimg.com/vi/${esc(v.videoId)}/hqdefault.jpg" alt="${esc(v.title)}" loading="lazy">
                  <div class="vc-play-overlay"><div class="vc-play-dot">&#9654;</div></div>
                  <span class="vc-tag-tl">${esc(v.block)} · ${esc(v.cat)}</span>
                  ${w ? `<span class="vc-tag-tr">ASSISTIDO</span>` : ""}
                </div>
                <div class="vc-body">
                  <div class="vc-title">${esc(v.title)}</div>
                  <div class="vc-channel">${esc(v.channel || "YouTube")}</div>
                  <p class="vc-desc">${esc(v.note || "")}</p>
                  <div class="vc-foot">
                    <span class="badge ${v.mod === "Gi" ? "b-gi" : v.mod === "No-Gi" ? "b-nogi" : "b-ambos"}">${esc(v.mod)}</span>
                    ${v.custom ? `<button class="btn btn-sm btn-ghost btn-danger" data-del-vid="${esc(v.videoId)}">Remover</button>` : `<span style="font-size:10.5px; color:var(--text-dim); font-weight:700;">${playing ? "TOCANDO" : "Assistir →"}</span>`}
                  </div>
                </div>
              </div>`;
          })
          .join("")
      : `<div class="empty-state" style="grid-column:1/-1;">Nenhum vídeo encontrado neste filtro.</div>`;

    const channelsHtml = DATA.channels
      .map(
        (c) => `
        <div class="channel-card">
          <div>
            <strong>${esc(c.name)}</strong>
            <span>${esc(c.desc)}</span>
          </div>
          <a href="${esc(c.url)}" target="_blank" rel="noopener noreferrer" class="btn btn-sm btn-primary">${esc(c.handle)} ↗</a>
        </div>`
      )
      .join("");

    const instRows = DATA.instructionals
      .map(
        (i) => `<tr><td><strong>${esc(i.block)}</strong></td><td>${esc(i.main)}</td><td>${esc(i.alt)}</td></tr>`
      )
      .join("");

    const watchedCount = vids.filter((v) => state.watchedVideos[v.videoId]).length;

    el.innerHTML = `
      <div class="page-header">
        <div>
          <span class="eyebrow">Videoteca Validada · ${watchedCount}/${vids.length} Assistidos</span>
          <h2>Vídeos com Player do YouTube</h2>
          <p>27 vídeos reais verificados + seus vídeos personalizados salvos localmente.</p>
        </div>
        <button class="btn btn-primary btn-sm" id="btn-open-add-video">+ Adicionar Vídeo do YT</button>
      </div>

      ${
        isFileProto
          ? `<div class="file-protocol-alert">
               <strong>Aviso de reprodução local (<code>file://</code>):</strong> o YouTube às vezes bloqueia o player embutido quando um arquivo HTML é aberto direto do disco.
               Para 100% dos players funcionarem sem erro, execute o atalho <strong><code>abrir_local.bat</code></strong> (abre em <code>http://localhost:8080</code>) ou publique o site grátis seguindo o <strong><code>DEPLOY.md</code></strong>. Você sempre pode usar o botão <em>"Abrir no YouTube ↗"</em> logo abaixo do player.
             </div>`
          : ""
      }

      <!-- PLAYER EMBUTIDO -->
      <div class="player-stage" id="yt-player-stage">
        <div class="player-aspect">
          <iframe
            src="https://www.youtube.com/embed/${encodeURIComponent(current.videoId)}?rel=0&modestbranding=1"
            title="${esc(current.title)}"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            referrerpolicy="strict-origin-when-cross-origin"
            allowfullscreen>
          </iframe>
        </div>
        <div class="player-info">
          <div style="flex:1; min-width:240px;">
            <div class="badges" style="margin-bottom:6px;">
              <span class="badge b-anti90">${esc(current.block)} · ${esc(current.cat)}</span>
              <span class="badge ${current.mod === "Gi" ? "b-gi" : current.mod === "No-Gi" ? "b-nogi" : "b-ambos"}">${esc(current.mod)}</span>
            </div>
            <h3>${esc(current.title)}</h3>
            <p><strong>${esc(current.channel || "YouTube")}</strong> — ${esc(current.note || "")}</p>
          </div>
          <div class="player-actions">
            <button class="btn ${isWatched ? "" : "btn-primary"} btn-sm" id="btn-toggle-watched">
              ${isWatched ? "✓ Assistido" : "Marcar como Assistido"}
            </button>
            <a class="btn btn-sm" href="https://www.youtube.com/watch?v=${encodeURIComponent(current.videoId)}" target="_blank" rel="noopener noreferrer">
              Abrir no YouTube ↗
            </a>
          </div>
        </div>
      </div>

      <!-- FILTROS -->
      <div class="toolbar">
        <div class="search-row">
          <input id="video-search" class="input-tactical" type="search" placeholder="Buscar por instrutor, técnica ou bloco (ex.: Lachlan, body lock, coyote, Jon Thomas)..." value="${esc(videoFilters.query)}">
        </div>
        <div class="filter-chips">
          <button class="chip-btn ${videoFilters.block === "all" ? "active" : ""}" data-vb="all">Todos (${vids.length})</button>
          <button class="chip-btn ${videoFilters.block === "B1" ? "active" : ""}" data-vb="B1">B1 · Retenção/Escapes</button>
          <button class="chip-btn ${videoFilters.block === "B2" ? "active" : ""}" data-vb="B2">B2 · Borboleta/SLX</button>
          <button class="chip-btn ${videoFilters.block === "B3" ? "active" : ""}" data-vb="B3">B3 · Body Lock/Tripod</button>
          <button class="chip-btn ${videoFilters.block === "B4" ? "active" : ""}" data-vb="B4">B4 · Collar/K/Coyote</button>
          <button class="chip-btn ${videoFilters.block === "B5" ? "active" : ""}" data-vb="B5">B5 · HQ/Leg Drag/KC</button>
          <button class="chip-btn ${videoFilters.block === "B6" ? "active" : ""}" data-vb="B6">B6 · Integração</button>
        </div>
      </div>

      <div class="video-grid" style="margin-bottom:28px;">${cardsHtml}</div>

      <div class="section-block">
        <h2 class="section-heading">10 Canais Oficiais Verificados</h2>
        <div class="channels-grid">${channelsHtml}</div>
      </div>

      <div class="section-block">
        <h2 class="section-heading">Curadoria de Instrucionais (1 por Bloco de 8 Semanas)</h2>
        <p style="font-size:13px; color:var(--text-muted); margin:0 0 10px;">
          Trilha progressiva estruturada: <a href="https://submeta.io" target="_blank" rel="noopener noreferrer"><strong>Submeta.io (Lachlan Giles) ↗</strong></a> ·
          Instrucionais avulsos: <a href="https://bjjfanatics.com" target="_blank" rel="noopener noreferrer"><strong>BJJFanatics.com ↗</strong></a>
        </p>
        <div class="table-wrap">
          <table class="tactical-table">
            <thead><tr><th style="width:16%;">Bloco</th><th style="width:42%;">Principal Recomendado</th><th style="width:42%;">Alternativa (Gi / No-Gi)</th></tr></thead>
            <tbody>${instRows}</tbody>
          </table>
        </div>
      </div>
    `;

    document.getElementById("btn-open-add-video").addEventListener("click", () => {
      document.getElementById("add-video-modal").classList.add("open");
    });

    document.getElementById("btn-toggle-watched").addEventListener("click", () => {
      if (state.watchedVideos[current.videoId]) delete state.watchedVideos[current.videoId];
      else state.watchedVideos[current.videoId] = true;
      saveState();
      renderVideosTab();
      showToast(state.watchedVideos[current.videoId] ? "Marcado como assistido!" : "Desmarcado.");
    });

    const vs = document.getElementById("video-search");
    vs.addEventListener("input", () => {
      videoFilters.query = vs.value;
      const pos = vs.selectionStart;
      renderVideosTab();
      const nv = document.getElementById("video-search");
      nv.focus();
      nv.setSelectionRange(pos, pos);
    });

    el.querySelectorAll("[data-vb]").forEach((btn) =>
      btn.addEventListener("click", () => {
        videoFilters.block = btn.dataset.vb;
        renderVideosTab();
      })
    );

    el.querySelectorAll("[data-select-vid]").forEach((card) =>
      card.addEventListener("click", (e) => {
        if (e.target.closest("[data-del-vid]")) return;
        state.currentVideoId = card.dataset.selectVid;
        saveState();
        renderVideosTab();
        document.getElementById("yt-player-stage").scrollIntoView({ behavior: "smooth", block: "start" });
      })
    );

    el.querySelectorAll("[data-del-vid]").forEach((btn) =>
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const vidId = btn.dataset.delVid;
        state.customVideos = state.customVideos.filter((x) => x.videoId !== vidId);
        if (state.currentVideoId === vidId) state.currentVideoId = DATA.videos[0].videoId;
        saveState();
        renderVideosTab();
        showToast("Vídeo removido.");
      })
    );
  }

  /* ============================ BINDINGS GLOBAIS ============================ */
  function renderAll() {
    renderFilosofia();
    renderMelhorar();
    renderArsenal();
    renderDicas();
    renderVideosTab();
    updateGlobalProgress();
  }

  function init() {
    // Delegação global para ampliar qualquer imagem com data-zoom
    document.addEventListener("click", (e) => {
      const z = e.target.closest("[data-zoom]");
      if (z) {
        openLightbox(z.dataset.zoom, z.dataset.cap || "", z.dataset.dark === "1");
      }
    });

    // Fechar Lightbox
    const lb = document.getElementById("lightbox-modal");
    document.getElementById("lightbox-close").addEventListener("click", () => lb.classList.remove("open"));
    lb.addEventListener("click", (e) => {
      if (e.target === lb) lb.classList.remove("open");
    });

    // Fechar/salvar modal Adicionar Vídeo
    const avm = document.getElementById("add-video-modal");
    document.getElementById("add-video-close").addEventListener("click", () => avm.classList.remove("open"));
    avm.addEventListener("click", (e) => {
      if (e.target === avm) avm.classList.remove("open");
    });
    document.getElementById("add-video-form").addEventListener("submit", (e) => {
      e.preventDefault();
      const rawUrl = document.getElementById("av-url").value;
      const vidId = extractYouTubeId(rawUrl);
      if (!vidId) {
        showToast("Link inválido. Cole uma URL válida do YouTube.");
        return;
      }
      const newVid = {
        videoId: vidId,
        block: document.getElementById("av-block").value,
        cat: "Personalizado",
        mod: document.getElementById("av-mod").value,
        title: document.getElementById("av-title").value.trim(),
        channel: "Adicionado por você",
        note: document.getElementById("av-note").value.trim() || "Vídeo salvo na sua videoteca.",
        custom: true,
      };
      state.customVideos = [newVid, ...state.customVideos.filter((v) => v.videoId !== vidId)];
      state.currentVideoId = vidId;
      saveState();
      e.target.reset();
      avm.classList.remove("open");
      videoFilters.block = "all";
      renderVideosTab();
      showToast("Vídeo adicionado ao player!");
    });

    // Tecla ESC fecha modais
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        lb.classList.remove("open");
        avm.classList.remove("open");
      }
    });

    // Navegação desktop + mobile + marca
    document.querySelectorAll(".nav-tab, .mobile-tab").forEach((btn) =>
      btn.addEventListener("click", () => switchTab(btn.dataset.tab))
    );
    document.getElementById("brand-home").addEventListener("click", () => switchTab("filosofia"));

    renderAll();

    const hashTab = window.location.hash.replace("#", "");
    switchTab(hashTab || state.activeTab || "filosofia", false);
  }

  document.addEventListener("DOMContentLoaded", init);
})();
