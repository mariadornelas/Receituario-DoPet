{
  /* Coordenadas em pixels da imagem do modelo (1414 x 2000, proporção A4). */
  const W = 1414, H = 2000;
  const INK = "#1d2b2e";
  const LAYOUT = {
    ce: {
      img: "img-ce",
      lines: [
        { id: "paciente", x: 270, y: 556, maxW: 1045, size: 30 },
        { id: "especie", x: 270, y: 616, maxW: 1045, size: 30 },
        { id: "tutor", x: 270, y: 676, maxW: 1045, size: 30 },
        { id: "data", x: 175, y: 1397, maxW: 420, size: 28 },
        { id: "cNome", x: 200, y: 1580, maxW: 480, size: 24 },
        { id: "cCpf", x: 185, y: 1624, maxW: 495, size: 24 },
        { id: "cEnd", x: 240, y: 1668, maxW: 270, size: 24 },
        { id: "cUf", x: 580, y: 1668, maxW: 95, size: 24 },
        { id: "cEnd2", x: 120, y: 1716, maxW: 560, size: 24 },
        { id: "cCidade", x: 212, y: 1762, maxW: 465, size: 24 },
        { id: "cTel", x: 232, y: 1813, maxW: 450, size: 24 }
      ],
      checks: [
        { id: "usoInterno", x: 460, y: 713, s: 42 },
        { id: "manipular", x: 792, y: 713, s: 42 }
      ],
      rx: { x: 70, y: 845, w: 1270, h: 520 }
    },
    vet: {
      img: "img-vet",
      lines: [
        { id: "paciente", x: 434, y: 608, maxW: 905, size: 32 },
        { id: "tutor", x: 434, y: 679, maxW: 905, size: 32 }
      ],
      checks: [],
      rx: { x: 70, y: 860, w: 1270, h: 700 },
      date: { x: 70, y: 1600, size: 28 }
    }
  };

  const $ = id => document.getElementById(id);
  const FIELDS = ["paciente", "especie", "tutor", "usoInterno", "manipular", "prescricao", "data",
    "cNome", "cCpf", "cEnd", "cUf", "cEnd2", "cCidade", "cTel", "duasVias"];
  let tpl = "ce";

  function val(id) {
    const el = $(id);
    if (el.type === "checkbox") return el.checked;
    if (id === "data") {
      if (!el.value) return "";
      const [y, m, d] = el.value.split("-");
      return `${d}/${m}/${y}`;
    }
    return el.value.trim();
  }

  function fitLine(ctx, text, maxW, size) {
    let s = size;
    ctx.font = `400 ${s}px Poppins, Arial, sans-serif`;
    while (ctx.measureText(text).width > maxW && s > 14) {
      s -= 1; ctx.font = `400 ${s}px Poppins, Arial, sans-serif`;
    }
  }

  function wrap(ctx, text, maxW) {
    const out = [];
    for (const para of text.split(/\r?\n/)) {
      if (!para.trim()) { out.push(""); continue; }
      const indent = para.match(/^\s*/)[0];
      const words = para.trim().split(/\s+/);
      let line = indent;
      for (const w of words) {
        const test = line.trim() ? line + " " + w : indent + w;
        if (ctx.measureText(test).width <= maxW) line = test;
        else {
          if (line.trim()) out.push(line);
          line = indent + w;
          /* palavra maior que a linha: quebra em pedaços */
          while (ctx.measureText(line).width > maxW && line.length > 1) {
            let i = line.length;
            while (i > 1 && ctx.measureText(line.slice(0, i)).width > maxW) i--;
            out.push(line.slice(0, i)); line = line.slice(i);
          }
        }
      }
      out.push(line);
    }
    while (out.length && !out[out.length - 1].trim()) out.pop();
    return out;
  }

  /* Desenha a página. Retorna true se a prescrição coube no tamanho mínimo. */
  function draw(ctx, which) {
    const L = LAYOUT[which];
    ctx.clearRect(0, 0, W, H);
    ctx.drawImage($(L.img), 0, 0, W, H);
    ctx.fillStyle = INK;
    ctx.textBaseline = "alphabetic";

    for (const f of L.lines) {
      const t = val(f.id);
      if (!t) continue;
      fitLine(ctx, t, f.maxW, f.size);
      ctx.fillText(t, f.x, f.y);
    }

    ctx.strokeStyle = INK; ctx.lineWidth = 5; ctx.lineCap = "round";
    for (const c of L.checks) {
      if (!val(c.id)) continue;
      const p = c.s * 0.24;
      ctx.beginPath();
      ctx.moveTo(c.x + p, c.y + c.s * 0.52);
      ctx.lineTo(c.x + c.s * 0.42, c.y + c.s - p);
      ctx.lineTo(c.x + c.s - p, c.y + p);
      ctx.stroke();
    }

    /* Prescrição com ajuste automático do tamanho da letra */
    const r = L.rx, text = $("prescricao").value;
    let fits = true;
    if (text.trim()) {
      let size = 32, lines, lh;
      for (; ;) {
        ctx.font = `400 ${size}px Poppins, Arial, sans-serif`;
        lh = size * 1.5;
        lines = wrap(ctx, text, r.w);
        if (lines.length * lh <= r.h || size <= 18) break;
        size -= 1;
      }
      if (lines.length * lh > r.h) { fits = false; lines = lines.slice(0, Math.floor(r.h / lh)); }
      lines.forEach((ln, i) => ctx.fillText(ln, r.x, r.y + size + i * lh));
    }

    if (L.date) {
      const d = val("data");
      if (d) {
        ctx.font = `400 ${L.date.size}px Poppins, Arial, sans-serif`;
        ctx.fillText("Data: " + d, L.date.x, L.date.y);
      }
    }
    return fits;
  }

  const cv = $("cv"), cx = cv.getContext("2d");
  function render() {
    const ok = draw(cx, tpl);
    const st = $("st");
    st.className = "status" + (ok ? "" : " warn");
    $("warn2").classList.toggle("on", !ok);
    st.textContent = ok ? "Prévia do PDF" : "A prescrição não coube inteira — encurte o texto (as linhas finais estão sendo cortadas).";
    save();
  }

  /* Guarda o rascunho neste navegador */
  function save() {
    try {
      const o = { tpl };
      for (const id of FIELDS) { const el = $(id); o[id] = el.type === "checkbox" ? el.checked : el.value; }
      localStorage.setItem("dopet-receita", JSON.stringify(o));
    } catch (e) { }
  }
  function load() {
    try {
      const o = JSON.parse(localStorage.getItem("dopet-receita") || "null");
      if (!o) return;
      for (const id of FIELDS) {
        if (!(id in o)) continue;
        const el = $(id);
        if (el.type === "checkbox") el.checked = o[id]; else el.value = o[id];
      }
      if (o.tpl) tpl = o.tpl;
    } catch (e) { }
  }

  function today() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }

  function setTpl(t) {
    tpl = t;
    document.body.classList.toggle("ce", t === "ce");
    document.querySelectorAll(".tab").forEach(b => b.setAttribute("aria-selected", b.dataset.t === t));
    render();
  }

  function slug(s) {
    return s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^\w]+/g, "-").replace(/^-|-$/g, "").toLowerCase();
  }

  /* Desenha a receita num canvas grande e devolve a imagem JPEG (ou null se falhar) */
  function renderPage(k) {
    const big = document.createElement("canvas");
    big.width = W * k; big.height = H * k;
    const bx = big.getContext("2d");
    bx.scale(k, k);
    draw(bx, tpl);
    const data = big.toDataURL("image/jpeg", 0.92);
    big.width = big.height = 0; /* libera memória (importante no iPhone) */
    return data && data.length > 5000 ? data : null; /* canvas vazio = falhou */
  }

  function showError(msg) {
    const st = $("st"), w2 = $("warn2");
    st.className = "status warn"; st.textContent = msg;
    w2.textContent = msg; w2.classList.add("on");
  }

  /* iPhone/iPad (inclui iPad que se identifica como Mac) */
  const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

  function saveBlob(blob, name) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }

  async function downloadPdf(e) {
    e.preventDefault();
    let data;
    try {
      data = renderPage(2) || renderPage(1); /* se faltar memória, tenta em resolução menor */
    } catch (err) {
      /* Aberto direto do disco (file://): o navegador bloqueia ler o canvas com imagens externas */
      showError("Não foi possível gerar o PDF: abra a página por um servidor (ex.: Live Server do VS Code ou hospedada no GitHub Pages), não direto do arquivo.");
      return;
    }
    if (!data) { showError("Não foi possível gerar o PDF neste aparelho. Tente de novo ou use outro navegador."); return; }

    const { jsPDF } = window.jspdf;
    const pdf = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait" });
    pdf.addImage(data, "JPEG", 0, 0, 210, 297);
    if (tpl === "ce" && val("duasVias")) {
      pdf.addPage();
      pdf.addImage(data, "JPEG", 0, 0, 210, 297);
    }
    const nome = slug(val("paciente")) || "paciente";
    const d = ($("data").value || today());
    const tipo = tpl === "ce" ? "controle-especial" : "receita";
    const fileName = `${tipo}-${nome}-${d}.pdf`;
    const blob = pdf.output("blob");

    /* No iPhone o download direto não funciona bem: abre a folha de compartilhar
       com o PDF (Salvar em Arquivos, WhatsApp, AirDrop, assinador...). */
    if (isIOS && navigator.canShare) {
      const file = new File([blob], fileName, { type: "application/pdf" });
      if (navigator.canShare({ files: [file] })) {
        try {
          await navigator.share({ files: [file] });
          return;
        } catch (err) {
          if (err && err.name === "AbortError") return; /* ela fechou a folha: tudo bem */
          /* outro erro: cai no download normal abaixo */
        }
      }
    }
    saveBlob(blob, fileName);
  }

  function openPv() { render(); document.body.classList.add("pv-open"); }
  function closePv() { document.body.classList.remove("pv-open"); }
  $("verPrevia").addEventListener("click", openPv);
  $("fecharPrevia").addEventListener("click", closePv);
  $("cv").addEventListener("click", closePv);
  document.addEventListener("keydown", e => { if (e.key === "Escape") closePv(); });

  load();
  if (!$("data").value) $("data").value = today();

  document.querySelectorAll(".tab").forEach(b => b.addEventListener("click", () => setTpl(b.dataset.t)));
  $("f").addEventListener("input", render);
  $("f").addEventListener("change", render);
  $("f").addEventListener("submit", downloadPdf);
  $("limpar").addEventListener("click", () => {
    if (!window.confirmClear) { /* segundo clique confirma */
      window.confirmClear = true;
      $("limpar").textContent = "Confirmar?";
      setTimeout(() => { window.confirmClear = false; $("limpar").textContent = "Limpar"; }, 3000);
      return;
    }
    window.confirmClear = false;
    $("limpar").textContent = "Limpar";
    for (const id of FIELDS) {
      const el = $(id);
      if (el.type === "checkbox") el.checked = id === "duasVias"; else el.value = "";
    }
    $("data").value = today();
    render();
  });

  /* Espera imagens e fonte antes da primeira prévia */
  const imgs = [$("img-ce"), $("img-vet")].map(i => i.complete ? Promise.resolve() : new Promise(r => i.onload = r));
  Promise.all([...imgs, document.fonts.load("400 30px Poppins")]).then(() => setTpl(tpl));
}
