(() => {
  const $ = (id) => document.getElementById(id);
  let selectedProfile = "media";
  let latest = null;
  let progressTimer = null;

  const profileButtons = [...document.querySelectorAll(".choice")];
  profileButtons.forEach(btn => btn.addEventListener("click", () => {
    selectedProfile = btn.dataset.profile;
    $("profile").value = selectedProfile;
    profileButtons.forEach(b => {
      const active = b === btn;
      b.classList.toggle("selected", active);
      b.setAttribute("aria-pressed", String(active));
    });
  }));

  document.querySelectorAll(".nav-item").forEach(btn => btn.addEventListener("click", () => showView(btn.dataset.view)));
  function showView(view) {
    $("sensi-view").classList.toggle("active", view === "sensi");
    $("stability-view").classList.toggle("active", view === "stability");
    document.querySelectorAll(".nav-item").forEach(btn => {
      const active = btn.dataset.view === view;
      btn.classList.toggle("active", active);
      if (active) btn.setAttribute("aria-current", "page"); else btn.removeAttribute("aria-current");
    });
    window.scrollTo({top:0,behavior:"smooth"});
  }

  // Presets are transparent starting points, not device benchmark results.
  const presets = {
    baixa: {Geral:82, "Ponto vermelho":76, "Mira 2x":69, "Mira 4x":58, "Mira AWM":34, Olhadinha:60},
    media: {Geral:91, "Ponto vermelho":84, "Mira 2x":77, "Mira 4x":66, "Mira AWM":42, Olhadinha:68},
    alta: {Geral:96, "Ponto vermelho":91, "Mira 2x":84, "Mira 4x":73, "Mira AWM":49, Olhadinha:75}
  };
  const profileNames = {baixa:"BAIXA",media:"MÉDIA",alta:"ALTA"};
  const modelAdjust = [
    {match:/moto g04|g04s|moto e/i, adjust:-2, dpi:390, note:"Ajuste inicial conservador para aparelhos de entrada."},
    {match:/galaxy a0[1-5]|redmi a|redmi 9a|redmi 10a/i, adjust:-2, dpi:390, note:"Ajuste inicial conservador para aparelhos de entrada."},
    {match:/galaxy s|poco f|redmi note|xiaomi 1[2-9]|iphone/i, adjust:1, dpi:420, note:"Sugestão inicial geral; confirme a resposta no treinamento."}
  ];

  function makeConfig(brand, model, profile) {
    const p = {...presets[profile]};
    const match = modelAdjust.find(x => x.match.test(model));
    const adjust = match ? match.adjust : 0;
    Object.keys(p).forEach(k => p[k] = Math.max(20, Math.min(100, p[k] + adjust)));
    // Keep Android interface scale conservative; this is a suggestion only.
    const dpi = match ? match.dpi : 400;
    return {brand, model, profile, values:p, dpi, note:match ? match.note : "Modelo sem referência específica cadastrada. Valores estimados como ponto de partida; não foram medidos ou testados neste aparelho."};
  }

  $("sensi-form").addEventListener("submit", e => {
    e.preventDefault();
    const brand = $("brand").value.trim();
    const model = $("model").value.trim();
    if (!brand || !model) return;
    latest = makeConfig(brand, model, selectedProfile);
    renderResult(latest);
    localStorage.setItem("sensix.latest", JSON.stringify(latest));
    $("result").classList.remove("hidden");
    $("copy-status").textContent = "";
    $("result").scrollIntoView({behavior:"smooth",block:"start"});
    renderHistory();
  });

  function renderResult(data) {
    $("result-device").textContent = `${data.brand} • ${data.model}`;
    $("result-profile").textContent = `PERFIL ${profileNames[data.profile]}`;
    $("dpi-value").textContent = data.dpi;
    $("result-note").textContent = data.note + " A DPI não é aplicada pelo SensiX.";
    $("values").innerHTML = "";
    Object.entries(data.values).forEach(([name,value]) => {
      const card = document.createElement("div");
      card.className = "value-card";
      const label = document.createElement("span");
      label.textContent = name;
      const number = document.createElement("strong");
      number.textContent = value;
      card.append(label,number);
      $("values").append(card);
    });
  }
  function asText(data) {
    return `SensiX — SUGESTÃO DE SENSIBILIDADE\nAparelho: ${data.brand} ${data.model}\nPerfil: ${profileNames[data.profile]}\n${Object.entries(data.values).map(([k,v])=>`${k}: ${v}`).join("\n")}\nDPI sugerida: ${data.dpi}\nObservação: ${data.note}\nSugestões estimadas; não são resultados de testes reais.`;
  }
  $("copy-btn").addEventListener("click", async () => {
    if (!latest) return;
    try {
      await navigator.clipboard.writeText(asText(latest));
      $("copy-status").textContent = "Configuração copiada!";
    } catch {
      const area = document.createElement("textarea");
      area.value = asText(latest); document.body.append(area); area.select();
      const ok = document.execCommand("copy"); area.remove();
      $("copy-status").textContent = ok ? "Configuração copiada!" : "Não foi possível copiar neste navegador.";
    }
  });
  $("again-btn").addEventListener("click", () => {
    $("result").classList.add("hidden");
    $("sensi-form").scrollIntoView({behavior:"smooth",block:"start"});
  });
  $("clear-history").addEventListener("click", () => {
    localStorage.removeItem("sensix.latest"); $("history-panel").classList.add("hidden");
  });
  function renderHistory() {
    $("history-panel").classList.remove("hidden");
    $("history-summary").textContent = `${latest.brand} ${latest.model} • Perfil ${profileNames[latest.profile]} • DPI sugerida ${latest.dpi}`;
  }
  try {
    const saved = JSON.parse(localStorage.getItem("sensix.latest") || "null");
    if (saved && saved.values) { latest = saved; renderHistory(); }
  } catch {}

  $("stabilize-btn").addEventListener("click", () => {
    if (progressTimer) return;
    $("stabilize-btn").disabled = true;
    $("stabilize-btn").textContent = "ANALISANDO...";
    $("stability-result").classList.add("hidden");
    let progress = 0;
    $("progress-label").textContent = "ORGANIZANDO RECOMENDAÇÕES";
    progressTimer = setInterval(() => {
      progress = Math.min(100, progress + 4);
      $("progress-fill").style.width = progress + "%";
      $("progress-number").textContent = progress + "%";
      if (progress >= 100) {
        clearInterval(progressTimer); progressTimer = null;
        $("progress-label").textContent = "CONCLUÍDO";
        $("stabilize-btn").textContent = "CONCLUÍDO";
        $("stability-result").classList.remove("hidden");
      }
    }, 55);
  });
  $("open-sensi").addEventListener("click", () => showView("sensi"));

  if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
    window.addEventListener("load", () => navigator.serviceWorker.register("./sw.js").catch(()=>{}));
  }
})();