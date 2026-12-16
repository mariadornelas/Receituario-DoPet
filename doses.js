/* Calculadora de dose por peso + lista de medicamentos da veterinária.
   Nenhuma dose vem pré-cadastrada: todas são definidas por quem usa. */
{
    const $ = id => document.getElementById(id);
    const KEY = "dopet-medicamentos";
    const DRAFT = "dopet-dose-rascunho";
    const FIELDS = ["dPeso", "dNome", "dConc", "dUn", "dDose", "dFrac", "dMin", "dMax", "dVia", "dFreq", "dDias"];

    /* ---------- números e textos ---------- */
    const num = s => {
        const t = String(s ?? "").trim().replace(/\s/g, "").replace(",", ".");
        if (!t) return NaN;
        const n = Number(t);
        return isFinite(n) ? n : NaN;
    };
    const fmt = (n, d = 2) => n.toLocaleString("pt-BR", { maximumFractionDigits: d });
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
            min: num($("dMin").value), max: num($("dMax").value),
            freq: num($("dFreq").value), dias: num($("dDias").value),
            un: $("dUn").value, frac: Number($("dFrac").value),
            nome: $("dNome").value.trim(), via: $("dVia").value.trim()
        };
        const missing = [];
        if (!(v.peso > 0)) missing.push("peso");
        if (!(v.conc > 0)) missing.push("concentração");
        if (!(v.dose > 0)) missing.push("dose");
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
        if (v.min > 0 && perKgReal < v.min - 1e-9)
            alerts.push(`Abaixo da faixa cadastrada (${fmt(v.min)}–${isNaN(v.max) ? "?" : fmt(v.max)} mg/kg).`);
        if (v.max > 0 && perKgReal > v.max + 1e-9)
            alerts.push(`Acima da faixa cadastrada (${isNaN(v.min) ? "?" : fmt(v.min)}–${fmt(v.max)} mg/kg).`);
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
        const nome = v.nome || "Medicamento";
        let head = `${n}) ${nome} ${concText(v.conc, v.un)}`;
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
        const lines = $("prescricao").value.split(/\r?\n/);
        let max = 0;
        for (const l of lines) { const m = l.match(/^\s*(\d+)\)/); if (m) max = Math.max(max, +m[1]); }
        return max + 1;
    }

    /* ---------- interface ---------- */
    let current = null;

    function show() {
        $("dFracWrap").style.visibility = $("dUn").value === "comprimido" ? "visible" : "hidden";
        const r = calc(), box = $("dRes");
        current = r.ok ? r : null;
        $("dAdd").disabled = !r.ok;
        if (!r.ok) {
            box.innerHTML = `<span class="hint">Falta preencher: ${r.missing.join(", ")}.</span>`;
            saveDraft();
            return;
        }
        const v = r.v;
        const esc = s => s.replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
        let html = `${fmt(v.dose)} mg/kg × ${fmt(v.peso)} kg = <b>${fmt(r.mg)} mg</b> por administração`;
        html += `<span class="big">Dar ${esc(r.qTxt)}</span>`;
        html += `<span class="hint">Valor exato: ${fmt(r.exact)} ${v.un === "mL" ? "mL" : unitWord(v.un, 2)} · dose real: ${fmt(r.mgReal)} mg (${fmt(r.perKgReal)} mg/kg)</span>`;
        if (r.total) html += `<br>Total do tratamento: <b>${v.un === "mL" ? fmt(r.total.q, 1) + " mL" : r.total.q + " " + unitWord(v.un, r.total.q)}</b> (${r.total.adm} administrações)`;
        for (const a of r.alerts) html += `<span class="alert">⚠ ${esc(a)}</span>`;
        html += `<span class="pre">${esc(prescriptionText(r, nextNumber()))}</span>`;
        box.innerHTML = html;
        saveDraft();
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

    /* ---------- lista de medicamentos ---------- */
    let meds = [];
    const loadMeds = () => { try { meds = JSON.parse(localStorage.getItem(KEY) || "[]"); } catch (e) { meds = []; } };
    let storageOk = true;
    const storeMeds = () => {
        try { localStorage.setItem(KEY, JSON.stringify(meds)); storageOk = true; }
        catch (e) { storageOk = false; }
        return storageOk;
    };
    const MED_FIELDS = { nome: "dNome", conc: "dConc", un: "dUn", dose: "dDose", frac: "dFrac", min: "dMin", max: "dMax", via: "dVia", freq: "dFreq", dias: "dDias" };

    let msgTimer;
    function msg(t, warn) {
        const el = $("dMsg");
        el.textContent = t; el.classList.toggle("warn", !!warn);
        clearTimeout(msgTimer);
        if (!warn) msgTimer = setTimeout(() => { el.textContent = ""; }, 6000);
    }

    function renderMeds() {
        meds.sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
        const sel = $("dMed"), cur = sel.value;
        sel.innerHTML = `<option value="">${meds.length ? "— escolher ou preencher abaixo —" : "nenhum salvo ainda"}</option>` +
            meds.map(m => `<option value="${m.id}"></option>`).join("");
        [...sel.options].slice(1).forEach((o, i) => { o.textContent = `${meds[i].nome} ${concText(num(meds[i].conc), meds[i].un)}`; });
        sel.value = meds.some(m => m.id === cur) ? cur : "";
        $("dCount").textContent = meds.length;
        $("dDel").disabled = !sel.value;

        const ul = $("dList");
        ul.textContent = "";
        if (!meds.length) {
            const li = document.createElement("li"); li.className = "empty";
            li.textContent = "Nenhum medicamento salvo ainda. Preencha nome, concentração e dose na calculadora e toque em “Salvar na minha lista”.";
            ul.appendChild(li); return;
        }
        for (const m of meds) {
            const li = document.createElement("li"), b = document.createElement("button"), s = document.createElement("small");
            b.type = "button";
            b.setAttribute("aria-pressed", m.id === sel.value);
            b.textContent = `${m.nome} ${concText(num(m.conc), m.un)}`;
            const faixa = (m.min || m.max) ? ` · faixa ${m.min || "?"}–${m.max || "?"} mg/kg` : "";
            s.textContent = `${m.dose || "?"} mg/kg · ${m.un}${faixa}${m.freq ? " · a cada " + m.freq + " h" : ""}`;
            b.appendChild(s);
            b.addEventListener("click", () => { sel.value = m.id; pick(); });
            li.appendChild(b); ul.appendChild(li);
        }
    }

    function pick() {
        const m = meds.find(x => x.id === $("dMed").value);
        if (m) for (const [k, id] of Object.entries(MED_FIELDS)) $(id).value = m[k] ?? "";
        renderMeds(); show();
    }

    function saveMed() {
        const nome = $("dNome").value.trim();
        if (!nome) { msg("Para salvar, preencha o nome do medicamento.", true); $("dNome").focus(); return; }
        if (!(num($("dConc").value) > 0)) { msg("Para salvar, preencha a concentração (só números, ex.: 100).", true); $("dConc").focus(); return; }
        const data = {};
        for (const [k, id] of Object.entries(MED_FIELDS)) data[k] = $(id).value.trim();
        const sel = $("dMed").value;
        /* atualiza o selecionado, ou um com mesmo nome e concentração; senão cria */
        const selM = meds.find(x => x.id === sel);
        /* só atualiza o selecionado se o nome continuar o mesmo; nome novo = medicamento novo */
        let m = (selM && selM.nome.toLowerCase() === nome.toLowerCase() ? selM : null) ||
            meds.find(x => x.nome.toLowerCase() === nome.toLowerCase() && num(x.conc) === num(data.conc) && x.un === data.un);
        if (m) { Object.assign(m, data); msg(`“${nome}” atualizado.`); }
        else { m = { id: "m" + Date.now().toString(36), ...data }; meds.push(m); msg(`“${nome}” salvo na lista.`); }
        const ok = storeMeds(); $("dMed").value = m.id; renderMeds();
        if (!ok) msg("Atenção: este navegador não deixou guardar a lista (modo anônimo/privado?). Ela some ao fechar a página.", true);
    }

    let delArmed = false;
    function delMed() {
        const m = meds.find(x => x.id === $("dMed").value);
        if (!m) return;
        if (!delArmed) {
            delArmed = true; $("dDel").textContent = `Confirmar exclusão?`;
            setTimeout(() => { delArmed = false; $("dDel").textContent = "Excluir da lista"; }, 4000);
            return;
        }
        delArmed = false; $("dDel").textContent = "Excluir da lista";
        meds = meds.filter(x => x !== m); storeMeds();
        $("dMed").value = ""; renderMeds(); msg(`“${m.nome}” excluído.`);
    }

    function exportMeds() {
        const blob = new Blob([JSON.stringify({ app: "dopet-receitas", versao: 1, medicamentos: meds }, null, 2)], { type: "application/json" });
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob); a.download = "medicamentos-dopet.json";
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 1000);
        msg("Backup exportado. Guarde o arquivo para não perder a lista.");
    }

    function importMeds(file) {
        const fr = new FileReader();
        fr.onload = () => {
            try {
                const o = JSON.parse(fr.result);
                const list = Array.isArray(o) ? o : o.medicamentos;
                if (!Array.isArray(list)) throw 0;
                let n = 0;
                for (const raw of list) {
                    if (!raw || typeof raw.nome !== "string" || !raw.nome.trim()) continue;
                    const clean = { id: "m" + Date.now().toString(36) + n };
                    for (const k of Object.keys(MED_FIELDS)) clean[k] = String(raw[k] ?? "").slice(0, 200);
                    if (!["comprimido", "cápsula", "mL", "gota"].includes(clean.un)) clean.un = "comprimido";
                    if (!["1", "0.5", "0.25"].includes(clean.frac)) clean.frac = "0.25";
                    const same = meds.find(x => x.nome.toLowerCase() === clean.nome.toLowerCase() && num(x.conc) === num(clean.conc) && x.un === clean.un);
                    if (same) Object.assign(same, clean, { id: same.id }); else meds.push(clean);
                    n++;
                }
                storeMeds(); renderMeds(); msg(`${n} medicamento(s) importado(s).`);
            } catch (e) { msg("Não consegui ler esse arquivo. Use um backup exportado por esta página."); }
        };
        fr.readAsText(file);
    }

    /* ---------- rascunho da calculadora ---------- */
    function saveDraft() {
        try { const o = {}; for (const id of FIELDS) o[id] = $(id).value; localStorage.setItem(DRAFT, JSON.stringify(o)); } catch (e) { }
    }
    function loadDraft() {
        try { const o = JSON.parse(localStorage.getItem(DRAFT) || "null"); if (o) for (const id of FIELDS) if (id in o) $(id).value = o[id]; } catch (e) { }
    }

    /* ---------- eventos ---------- */
    loadMeds(); loadDraft(); renderMeds(); show();
    try { localStorage.setItem("dopet-teste", "1"); localStorage.removeItem("dopet-teste"); }
    catch (e) { msg("Este navegador está bloqueando o armazenamento local (modo anônimo/privado?). A lista de medicamentos não vai ficar salva.", true); }
    for (const id of FIELDS) { $(id).addEventListener("input", show); $(id).addEventListener("change", show); }
    $("dMed").addEventListener("change", pick);
    $("dAdd").addEventListener("click", addToPrescription);
    $("dSave").addEventListener("click", saveMed);
    $("dDel").addEventListener("click", delMed);
    $("dExport").addEventListener("click", exportMeds);
    $("dImport").addEventListener("change", e => { if (e.target.files[0]) importMeds(e.target.files[0]); e.target.value = ""; });
    $("prescricao").addEventListener("input", show); /* atualiza o número do próximo item */

    /* Enter num campo de texto não deve baixar o PDF */
    $("f").addEventListener("keydown", e => {
        if (e.key === "Enter" && e.target.tagName === "INPUT") e.preventDefault();
    });

    /* "Limpar" também limpa a calculadora (mas não a lista de medicamentos) */
    $("limpar").addEventListener("click", () => {
        setTimeout(() => {
            if ($("limpar").textContent !== "Limpar") return; /* primeiro clique: só pediu confirmação */
            for (const id of ["dPeso", "dNome", "dConc", "dDose", "dMin", "dMax", "dFreq", "dDias"]) $(id).value = "";
            $("dMed").value = ""; $("dUn").value = "comprimido"; $("dFrac").value = "0.25"; $("dVia").value = "via oral";
            renderMeds(); show();
        }, 0);
    });
}
