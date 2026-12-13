(function () {
  var PLANS = [
    { key: "estandar", name: "Estándar", price: 15, dur: "5 a 15 segundos", max: 5 },
    { key: "pro", name: "Pro", price: 21, was: 28, dur: "15 a 30 segundos", max: 10 },
    { key: "premium", name: "Premium", price: 32, dur: "30 segundos a 1 minuto", max: 20 },
    { key: "ultra", name: "Ultra", price: 48, dur: "1 a 2 minutos", max: 40 }
  ];
  var MUEBLE = 3, LAST = 4;
  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var state;
  function fresh() { return { step: 1, plan: null, qty: 1, format: null, amb: 0, avatar: null, voz: null, mueble: false, mu: [], files: {} }; }
  state = fresh();

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var back = $("#back"), next = $("#next"), bar = $("#bar"), toastEl = $("#toast");
  var bcount = $("#bcount"), bnum = $("#bnum");
  var toastTimer, rafId, shown = 0;

  function plan() { return PLANS.filter(function (p) { return p.key === state.plan; })[0] || null; }
  function muN() { return state.mueble ? state.mu.filter(function (i) { return i <= state.qty; }).length : 0; }
  function total() { var p = plan(); return p ? p.price * state.qty + MUEBLE * muN() : 0; }
  function esc(s) { var d = document.createElement("div"); d.textContent = s; return d.innerHTML; }
  function retrigger(el, cls) {
    if (reduced) return;
    el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls);
  }
  function toast(msg) {
    toastEl.textContent = msg; toastEl.classList.add("on");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove("on"); }, 2800);
  }

  function setNum(to) {
    cancelAnimationFrame(rafId);
    if (reduced || to === shown) { shown = to; bnum.textContent = "USD " + to; return; }
    var from = shown, t0 = performance.now(), dur = 450;
    retrigger(bnum, "bump");
    (function step(t) {
      var k = Math.min(1, (t - t0) / dur); k = 1 - Math.pow(1 - k, 3);
      shown = Math.round(from + (to - from) * k);
      bnum.textContent = "USD " + shown;
      if (k < 1) rafId = requestAnimationFrame(step);
    })(t0);
  }
  function refresh() {
    if (plan()) {
      bcount.textContent = state.qty + (state.qty === 1 ? " video ·" : " videos ·");
      bnum.hidden = false; setNum(total());
    } else {
      bcount.textContent = "Elegí un plan para empezar";
      bnum.hidden = true; shown = 0;
    }
  }

  // Planes
  function renderPlans() {
    var h = '<legend class="sr">Plan de video</legend>';
    PLANS.forEach(function (p) {
      var on = state.plan === p.key;
      h += '<label class="card' + (p.was ? " card--off" : "") + '"><input type="radio" name="plan" value="' + p.key + '"' + (on ? " checked" : "") + '>' +
        '<span class="card__in"><span class="chosen">Elegido</span>' +
        (p.was ? '<span class="tag">En descuento</span>' : "") +
        '<span class="card__name">' + p.name + '</span>' +
        '<span class="card__price"><b>USD ' + p.price + '</b>' + (p.was ? "<s>antes USD " + p.was + "</s>" : "") + '</span>' +
        '<span class="card__dur">' + p.dur + '</span>' +
        '<ul><li>Hasta ' + p.max + ' ambientes</li><li>Con o sin avatar</li></ul>' +
        '<span class="buy"><span>Videos</span><span class="qty" role="group" aria-label="Cantidad de videos ' + p.name + '">' +
        '<button type="button" data-act="minus" aria-label="Quitar un video">&minus;</button>' +
        '<output>' + (on ? state.qty : 1) + '</output>' +
        '<button type="button" data-act="plus" aria-label="Agregar un video">+</button></span></span>' +
        '</span></label>';
    });
    $("#plans").innerHTML = h;
    $$("#plans .card").forEach(function (c, i) { c.style.setProperty("--i", i); });
    $$('#plans input').forEach(function (r) {
      r.addEventListener("change", function () {
        state.plan = r.value;
        var p = plan(); if (state.amb > p.max) state.amb = p.max;
        refresh(); syncQty();
      });
    });
    $$("#plans .buy button").forEach(function (b) {
      b.addEventListener("click", function (e) {
        e.preventDefault(); e.stopPropagation();
        var card = b.closest(".card"), r = $("input", card);
        if (state.plan !== r.value) { state.plan = r.value; r.checked = true; state.qty = 1; var p = plan(); if (state.amb > p.max) state.amb = p.max; }
        state.qty = b.dataset.act === "plus" ? Math.min(99, state.qty + 1) : Math.max(1, state.qty - 1);
        syncQty(); refresh(); retrigger($("output", card), "bump");
      });
    });
  }
  function syncQty() {
    $$("#plans .card").forEach(function (c) {
      $("output", c).textContent = $("input", c).checked ? state.qty : 1;
    });
  }

  $$('input[name="formato"]').forEach(function (r) {
    r.addEventListener("change", function () { state.format = r.value; });
  });

  // Material
  function vozOk() { return state.voz === "no" || (state.voz === "si" && (state.files.voz || 0) > 0); }
  function reqs() {
    var list = [
      { key: "fotos", label: "fotos o videos", ok: (state.files.fotos || 0) > 0 },
      { key: "ambientes", label: "ambientes", ok: state.amb > 0 },
      { key: "guion", label: "guion o datos", ok: $("#guion").value.trim().length > 0 }
    ];
    if (state.format === "con") {
      list.push({ key: "avatar", label: "avatar", ok: state.avatar === "agencia" || (state.avatar === "propio" && (state.files.avatar || 0) >= 3 && vozOk()) });
    }
    if (state.mueble) list.push({ key: "mueble", label: "videos a amueblar", ok: muN() > 0 });
    return list;
  }
  function updateFields() {
    var p = plan(); if (!p) return;
    $("#maxamb").textContent = p.max;
    $("#ambout").textContent = state.amb;
    $("#avatarfield").hidden = state.format !== "con";
    $("#avatarup").hidden = state.avatar !== "propio";
    $("#vozup").hidden = state.voz !== "si";
    var r = reqs(), done = 0;
    r.forEach(function (q) {
      if (q.ok) done++;
      var f = $('.field[data-need="' + q.key + '"]'); if (f) f.classList.toggle("is-done", q.ok);
    });
    var fill = $("#meterfill"), all = done === r.length;
    fill.style.transform = "scaleX(" + done / r.length + ")";
    fill.classList.toggle("full", all);
    $("#metertext").textContent = all ? "Todo listo. Podés continuar." : "Listo " + done + " de " + r.length + " datos obligatorios";
  }
  $("#ambminus").addEventListener("click", function () { state.amb = Math.max(0, state.amb - 1); updateFields(); });
  $("#ambplus").addEventListener("click", function () {
    var p = plan();
    if (state.amb >= p.max) { toast("El plan " + p.name + " llega hasta " + p.max + " ambientes."); return; }
    state.amb++; updateFields();
  });
  $("#guion").addEventListener("input", updateFields);
  function renderMu() {
    $("#mubox").hidden = !state.mueble;
    state.mu = state.mu.filter(function (i) { return i <= state.qty; });
    var h = "";
    for (var i = 1; i <= state.qty; i++) h += '<button type="button" data-i="' + i + '" aria-pressed="' + (state.mu.indexOf(i) > -1) + '">Video ' + i + '</button>';
    if (state.qty > 1) h += '<button type="button" class="all" data-all="1">' + (state.mu.length === state.qty ? "Quitar todos" : "Todos") + '</button>';
    $("#mulist").innerHTML = h;
  }
  $("#mulist").addEventListener("click", function (e) {
    var b = e.target.closest("button"); if (!b) return;
    if (b.dataset.all) {
      state.mu = state.mu.length === state.qty ? [] : Array.apply(null, Array(state.qty)).map(function (_, k) { return k + 1; });
    } else {
      var i = Number(b.dataset.i), at = state.mu.indexOf(i);
      if (at > -1) state.mu.splice(at, 1); else state.mu.push(i);
    }
    renderMu(); updateFields(); refresh();
  });
  $("#mueble").addEventListener("change", function () {
    state.mueble = this.checked;
    state.mu = state.mueble ? Array.apply(null, Array(state.qty)).map(function (_, k) { return k + 1; }) : [];
    renderMu(); updateFields(); refresh();
  });
  $$('input[name="avatar"]').forEach(function (r) {
    r.addEventListener("change", function () { state.avatar = r.value; updateFields(); });
  });

  $$('input[name="voz"]').forEach(function (r) {
    r.addEventListener("change", function () { state.voz = r.value; updateFields(); });
  });
  function clearThumbs(inp) {
    (inp._urls || []).forEach(function (u) { URL.revokeObjectURL(u); });
    inp._urls = [];
    var box = inp.closest("[data-fg]") || inp.closest(".field");
    var t = box.querySelector(".thumbs") || document.createElement("div"); t.innerHTML = ""; return t;
  }
  $$('input[type="file"]').forEach(function (inp) {
    inp.addEventListener("change", function () {
      var n = inp.files.length, label = inp.parentNode.querySelector(".file__name");
      var thumbs = clearThumbs(inp);
      state.files[inp.dataset.key] = n;
      if (!n) { label.textContent = "Ningún archivo elegido"; label.classList.remove("ok"); }
      else {
        label.textContent = n === 1 ? inp.files[0].name : n + " archivos elegidos";
        label.classList.add("ok");
        var imgs = Array.prototype.slice.call(inp.files).filter(function (f) { return /^image\//.test(f.type); });
        imgs.slice(0, 6).forEach(function (f, i) {
          var u = URL.createObjectURL(f); inp._urls.push(u);
          var img = document.createElement("img"); img.src = u; img.alt = "Archivo elegido " + (i + 1);
          thumbs.appendChild(img);
        });
        if (n > 6) { var m = document.createElement("span"); m.className = "more"; m.textContent = "+" + (n - 6); thumbs.appendChild(m); }
      }
      updateFields();
    });
  });

  // Resumen
  function row(label, value, ok, i) {
    var cls = ok === true ? "okk" : ok === false ? "pend" : "";
    var ck = ok === true ? '<svg class="ck" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7"/></svg>' : "";
    return '<div style="--i:' + i + '"><dt>' + label + '</dt><dd class="' + cls + '">' + ck + value + "</dd></div>";
  }
  function renderSummary() {
    var p = plan(), h = "", i = 0, q = state.qty;
    h += row("Plan", p.name + " · " + p.dur, null, i++);
    h += row("Videos", q + " × USD " + p.price, null, i++);
    h += row("Formato", state.format === "con" ? "Con avatar" : "Sin avatar, con voz en off", null, i++);
    h += row("Fotos y videos", state.files.fotos ? state.files.fotos + " archivos" : "Falta enviar", (state.files.fotos || 0) > 0, i++);
    h += row("Ambientes", state.amb ? state.amb + " de " + p.max : "Falta indicar", state.amb > 0, i++);
    var g = $("#guion").value.trim();
    h += row("Guion o datos", g ? esc(g.length > 120 ? g.slice(0, 120) + "…" : g) : "Falta escribirlo", g.length > 0, i++);
    if (state.format === "con") {
      var av = state.avatar === "agencia" ? "A criterio de la agencia" : state.avatar === "propio" ? ((state.files.avatar || 0) >= 3 ? "El tuyo · " + state.files.avatar + " fotos" : (state.files.avatar || 0) ? "Faltan fotos (mínimo 3)" : "Falta subirlo") : "Falta elegir";
      h += row("Avatar", av, state.avatar === "agencia" || (state.avatar === "propio" && (state.files.avatar || 0) >= 3), i++);
      if (state.avatar === "propio") {
        var vz = state.voz === "si" ? ((state.files.voz || 0) ? "Clonar su voz · audio subido" : "Falta subir el audio") : state.voz === "no" ? "Sin clonar, a criterio de la agencia" : "Falta elegir";
        h += row("Voz del avatar", vz, vozOk(), i++);
      }
    }
    var ms = state.mu.filter(function (k) { return k <= q; }).sort(function (a, b) { return a - b; });
    h += row("Amueblado con IA", state.mueble && ms.length ? (ms.length === q && q > 1 ? "Todos los videos" : (ms.length === 1 ? "Video " : "Videos ") + ms.join(", ")) + " · + USD " + MUEBLE * ms.length : "No", null, i++);
    $("#summary").innerHTML = h;
    $("#sumtotal").textContent = "USD " + total();
    var pend = reqs().filter(function (x) { return !x.ok; }).map(function (x) { return x.label; });
    $("#warn").textContent = pend.length ? "Todavía falta: " + pend.join(", ") + "." : "";
  }

  function show(n) {
    var prev = state.step; state.step = n;
    $$(".step").forEach(function (s) {
      var on = Number(s.dataset.step) === n;
      s.hidden = !on;
      if (on) { s.style.setProperty("--dir", n >= prev ? 1 : -1); retrigger(s, "enter"); } else s.classList.remove("enter");
    });
    $$(".progress li").forEach(function (li) {
      var p = Number(li.dataset.p);
      li.classList.toggle("is-now", p === n); li.classList.toggle("is-done", p < n);
    });
    if (n === 3) { renderMu(); updateFields(); }
    if (n === 4) renderSummary();
    $(".progress").hidden = n > LAST; bar.hidden = n > LAST;
    back.style.visibility = n === 1 ? "hidden" : "visible";
    $("#nexttext").textContent = n === LAST ? "Enviar pedido" : "Siguiente";
    refresh();
    window.scrollTo({ top: 0, behavior: reduced ? "auto" : "smooth" });
    var h = $('.step[data-step="' + n + '"] h2'); if (h) h.focus({ preventScroll: true });
  }

  next.addEventListener("click", function () {
    if (state.step === 1 && !state.plan) { toast("Tocá un plan para continuar."); retrigger($("#plans"), "shake"); return; }
    if (state.step === 2 && !state.format) { toast("Tocá un formato para continuar."); retrigger($(".formats"), "shake"); return; }
    show(state.step < LAST ? state.step + 1 : 5);
  });
  back.addEventListener("click", function () { if (state.step > 1) show(state.step - 1); });

  $("#restart").addEventListener("click", function () {
    state = fresh();
    $$("input[type=radio], input[type=checkbox]").forEach(function (i) { i.checked = false; });
    $$("input[type=file]").forEach(function (i) {
      clearThumbs(i); i.value = "";
      var l = i.parentNode.querySelector(".file__name"); l.textContent = "Ningún archivo elegido"; l.classList.remove("ok");
    });
    $("#guion").value = "";
    $$(".field").forEach(function (f) { f.classList.remove("is-done"); });
    renderPlans(); show(1);
  });

  if (reduced) $$(".phone video").forEach(function (v) { v.autoplay = false; v.pause(); });
  renderPlans();
  $$(".formats .card").forEach(function (el, i) { el.style.setProperty("--i", i); });
  show(1);
  window.scrollTo(0, 0);
})();
