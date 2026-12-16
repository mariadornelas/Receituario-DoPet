/* Calculadora de dose por peso. Tudo é preenchido manualmente; nada é salvo. */
{
    const $ = id => document.getElementById(id);
    const FIELDS = ["dPeso", "dDose", "dNome", "dConc", "dUn", "dFrac", "dVia", "dFreq", "dDias"];

    /* ---------- números e textos ---------- */
    const num = s => {
        const t = String(s ?? "").trim().replace(/\s/g, "").replace(",", ".");
        if (!t) return NaN;
        const n = Number(t);
        return isFinite(n) ? n : NaN;
    };
    const fmt = (n, d = 2) => n.toLocaleString("pt-BR", { maximumFractionDigits: d });
    const esc = s => s.replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
    const FR = { 0.25: "¼", 0.5: "½", 0.75: "¾" };

    function fracText(v) {
        const whole = Math.floor(v + 1e-9), rest = Math.round((v - whole) * 4) / 4;
        if (!rest) return String(whole);
        return whole ? `${whole} e ${FR[rest]}` : FR[rest];
    }

    function unitWord(un, q) {
        if (un === "mL") return "mL";
        const plural = q >= 2;
        if (un === "comprimido") return plural ? "comprimidos" : "comprimido";
        if (un === "cápsula") return plural ? "cápsulas" : "cápsula";
        if (un === "gota") return plural ? "gotas" : "gota";
        return un;
    }

    function concText(conc, un) {
        if (un === "mL") return `${fmt(conc)} mg/mL`;
        if (un === "gota") return `${fmt(conc)} mg/gota`;
        return `${fmt(conc)} mg`;
    }

    /* ---------- cálculo ---------- */
    function calc() {
        const v = {
            peso: num($("dPeso").value), conc: num($("dConc").value), dose: num($("dDose").value),
            freq: num($("dFreq").value), dias: num($("dDias").value),
            un: $("dUn").value, frac: Number($("dFrac").value),
            nome: $("dNome").value.trim(), via: $("dVia").value.trim()
        };
        const missing = [];
        if (!(v.peso > 0)) missing.push("peso");
        if (!(v.dose > 0)) missing.push("dose");
        if (!(v.conc > 0)) missing.push("concentração");
        if (missing.length) return { ok: false, missing };

        const mg = v.peso * v.dose;              /* mg por administração */
        const exact = mg / v.conc;               /* unidades exatas */
        let step;
        if (v.un === "comprimido") step = v.frac;
        else if (v.un === "cápsula" || v.un === "gota") step = 1;
        else step = exact < 1 ? 0.05 : exact < 10 ? 0.1 : 0.5;  /* mL: mais fino em volumes pequenos */
        let q = Math.round(exact / step) * step;
        if (q <= 0) q = step;
        q = Math.round(q * 100) / 100;

        const mgReal = q * v.conc, perKgReal = mgReal / v.peso;
        const diff = (mgReal - mg) / mg;

        const alerts = [];
        if (Math.abs(diff) > 0.1)
            alerts.push(`O arredondamento mudou a dose em ${fmt(diff * 100, 0)}% (${fmt(perKgReal)} mg/kg). Confira se outra apresentação fica mais próxima.`);
        if (exact < step * 0.5)
            alerts.push("A dose calculada é menor que a menor fração possível desta apresentação.");

        /* quantidade total do tratamento */
        let total = null;
        if (v.freq > 0 && v.dias > 0) {
            const adm = Math.ceil(24 / v.freq) * v.dias;
            if (v.un === "mL") total = { q: Math.ceil(q * adm * 10) / 10, adm };
            else total = { q: Math.ceil(q * adm - 1e-9), adm };
        }

        const qTxt = v.un === "mL" ? `${fmt(q, 2)} mL` : `${fracText(q)} ${unitWord(v.un, q)}`;
        return { ok: true, v, mg, exact, q, qTxt, mgReal, perKgReal, alerts, total };
    }

    function prescriptionText(r, n) {
        const v = r.v;
        let head = `${n}) ${v.nome || "Medicamento"} ${concText(v.conc, v.un)}`;
        if (r.total) {
            const t = v.un === "mL" ? `${fmt(r.total.q, 1)} mL` : `${r.total.q} ${unitWord(v.un, r.total.q)}`;
            head += ` ............ ${t}`;
        }
        let body = `   Dar ${r.qTxt}`;
        if (v.via) body += `, ${v.via}`;
        if (v.freq > 0) body += `, a cada ${fmt(v.freq, 1)} horas`;
        body += v.dias > 0 ? `, por ${fmt(v.dias, 0)} ${v.dias === 1 ? "dia" : "dias"}.` : ", uso contínuo.";
        return head + "\n" + body;
    }

    function nextNumber() {
        let max = 0;
        for (const l of $("prescricao").value.split(/\r?\n/)) {
            const m = l.match(/^\s*(\d+)\)/); if (m) max = Math.max(max, +m[1]);
        }
        return max + 1;
    }

    /* ---------- interface ---------- */
    let current = null;

    function show() {
        $("dFracWrap").hidden = $("dUn").value !== "comprimido";
        const r = calc(), box = $("dRes");
        current = r.ok ? r : null;
        $("dAdd").disabled = !r.ok;
        if (!r.ok) {
            box.innerHTML = `<span class="hint">Falta preencher: ${r.missing.join(", ")}.</span>`;
            return;
        }
        const v = r.v;
        let html = `${fmt(v.dose)} mg/kg × ${fmt(v.peso)} kg = <b>${fmt(r.mg)} mg</b> por administração`;
        html += `<span class="big">Dar ${esc(r.qTxt)}</span>`;
        html += `<span class="hint">Valor exato: ${fmt(r.exact)} ${v.un === "mL" ? "mL" : unitWord(v.un, 2)} · dose real: ${fmt(r.mgReal)} mg (${fmt(r.perKgReal)} mg/kg)</span>`;
        if (r.total) html += `<br>Total do tratamento: <b>${v.un === "mL" ? fmt(r.total.q, 1) + " mL" : r.total.q + " " + unitWord(v.un, r.total.q)}</b> (${r.total.adm} administrações)`;
        for (const a of r.alerts) html += `<span class="alert">⚠ ${esc(a)}</span>`;
        html += `<span class="pre">${esc(prescriptionText(r, nextNumber()))}</span>`;
        box.innerHTML = html;
    }

    function addToPrescription() {
        if (!current) return;
        const ta = $("prescricao");
        const text = prescriptionText(current, nextNumber());
        const cur = ta.value.replace(/\s+$/, "");
        ta.value = cur ? cur + "\n\n" + text : text;
        ta.dispatchEvent(new Event("input", { bubbles: true })); /* atualiza a prévia */
        ta.scrollIntoView({ behavior: "smooth", block: "center" });
        show();
    }

    function clearCalc() {
        for (const id of ["dPeso", "dDose", "dNome", "dConc", "dFreq", "dDias"]) $(id).value = "";
        $("dUn").value = "comprimido"; $("dFrac").value = "0.25"; $("dVia").value = "via oral";
        show();
    }

    /* ---------- eventos ---------- */
    show();
    for (const id of FIELDS) { $(id).addEventListener("input", show); $(id).addEventListener("change", show); }
    $("dAdd").addEventListener("click", addToPrescription);
    $("dClear").addEventListener("click", clearCalc);
    $("prescricao").addEventListener("input", show); /* atualiza o número do próximo item */

    /* Enter num campo de texto não deve baixar o PDF */
    $("f").addEventListener("keydown", e => {
        if (e.key === "Enter" && e.target.tagName === "INPUT") e.preventDefault();
    });

    /* "Limpar" do formulário também limpa a calculadora */
    $("limpar").addEventListener("click", () => {
        setTimeout(() => { if ($("limpar").textContent === "Limpar") clearCalc(); }, 0);
    });
}
