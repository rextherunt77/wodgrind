/* ================= charity ride: every biked calorie becomes food in a pile =================
   Each phone counts the calories its own erg adds, whatever the workout, and sends its running total. The coach's phone adds the
   phones up, keeps the event and tells everyone. ?stream=CODE is the picture for the live stream (web widget in PRISM Live or OBS). */
const STREAM = qp.get("stream") || "";
const EV0 = { on: false, ev: "", title: "", link: "", tu: "kcal", goalK: 90000, goalKg: 25, kind: "kuula", sponsor: "", food: "", g: 10, k: 359, eaten: 0, base: 0, by: {} };   // target in kcal or in kg (tu says which one was set), g grams of one piece, k kcal in 100 g, base kcal added by hand
const FOODS = { kuula: ["vihreä kuula", 10, 359], piirakka: ["lihapiirakka", 120, 285], pulla: ["korvapuusti", 70, 334] };   // name, g of one, kcal in 100 g: starting points, the coach corrects them
let CE = null, CS = null, CV = null, chAt = 0;                      // CE the coach's event, CS what this phone has biked, CV what the coach says
const chNum = (x, a, b, d) => { x = +x; return isFinite(x) ? Math.min(b, Math.max(a, x)) : d; };
const chWhole = () => CE.base + Object.values(CE.by).reduce((s, x) => s + x.b + x.l, 0);
const chGoal = () => CE.tu === "kg" ? CE.goalKg * CE.k * 10 : CE.goalK;
const chFull = v => v && Object.assign(v, { goal: v.goalK / v.k / 10 });      // the same target in kg
const chView = () => isCoach() ? CE.on ? chFull({ on: 1, ev: CE.ev, title: CE.title, link: CE.link, tu: CE.tu, goalK: chGoal(), kind: CE.kind, sponsor: CE.sponsor, food: CE.food || T(FOODS[CE.kind][0]), g: CE.g, k: CE.k, eaten: CE.eaten, cal: chWhole() }) : null : CV;
const chKg = (v, cal) => cal / v.k / 10;                            // kcal -> kg of food
function chInit() { CE = Object.assign({}, EV0, load("eg_event", {})); if (!FOODS[CE.kind]) CE.kind = "kuula"; if (!CE.by || typeof CE.by !== "object") CE.by = {}; CS = Object.assign({ ev: "", tc: 0, by: {} }, load("eg_mycal", {})); }
const chSave = () => store("eg_event", CE);
function chMine() { const v = chView(); if (!v) return null; if (CS.ev !== v.ev) { CS = { ev: v.ev, tc: 0, by: {} }; store("eg_mycal", CS); } return CS; }
function chAdd(c) { const m = chMine(); if (!m || !(c > 0)) return; m.tc += c; m.by[S.name] = (m.by[S.name] || 0) + c; store("eg_mycal", m); }   // saved at once, so a reload loses nothing
function chLane() { const m = chMine(); return m ? { ev: m.ev, tc: m.tc, nc: m.by[S.name] || 0 } : {}; }
function chTake(id, ev, tc) {                                       // coach: a phone's running total; it only drops if that phone lost its memory
  if (!isCoach() || !CE.on || ev !== CE.ev) return; tc = chNum(tc, 0, 1e6, 0); const x = CE.by[id] || (CE.by[id] = { b: 0, l: 0 }); if (tc === x.l) return;
  if (tc < x.l) x.b += x.l; x.l = tc; chSave(); chSend(); chStat();
}
function chSend(force) { if (Wod.role !== "coach") return; if (!force && Date.now() - chAt < 400) return; chAt = Date.now(); Wod.send("ch", chView() || { on: 0 }); }
function chHear(m) {                                                // everyone else: the event as the coach tells it
  if (!m || !m.on || typeof m.ev !== "string") CV = null;
  else CV = chFull({ on: 1, tu: m.tu === "kg" ? "kg" : "kcal", ev: m.ev.slice(0, 12), title: String(m.title || "").slice(0, 60), link: String(m.link || "").slice(0, 80), food: String(m.food || "").slice(0, 30), sponsor: String(m.sponsor || "").slice(0, 60), kind: FOODS[m.kind] ? m.kind : "kuula", goalK: chNum(m.goalK, 10, 1e7, 90000), g: chNum(m.g, .1, 1e4, 10), k: chNum(m.k, 1, 900, 359), eaten: chNum(m.eaten, 0, 1e7, 0), cal: chNum(m.cal, 0, 1e8, 0) });
  chStat();
}
const nf = (x, d) => x.toLocaleString(S.lang === "fi" ? "fi-FI" : "en-GB", { minimumFractionDigits: d, maximumFractionDigits: d });
function chLine(v) { const kg = chKg(v, v.cal), n = Math.floor(kg * 1000 / v.g + 1e-9); return { kg, n, left: Math.max(0, n - v.eaten), owe: Math.max(0, Math.ceil(v.eaten * v.g * v.k / 100 - v.cal)) }; }
function chStat() {
  const v = chView(), e = $("chStat"); if (!e || !v) return; const x = chLine(v);
  paint(e, `<div class="tiles"><div class="tile"><b>${nf(v.cal, 0)}</b><span>kcal / ${nf(v.goalK, 0)}</span></div><div class="tile"><b>${nf(x.kg, 2)}</b><span>kg / ${nf(v.goal, 1)}</span></div><div class="tile"><b>${nf(x.n, 0)}</b><span>${T("pieces")} / ${nf(v.goalK / v.k * 100 / v.g, 0)}</span></div></div><p class="note">${x.owe ? T("Eaten {0}, still to bike {1} kcal", nf(v.eaten, 0), nf(x.owe, 0)) : T("Eaten {0}, still to eat {1}", nf(v.eaten, 0), nf(x.left, 0))}</p>`);
}
function renderChar() {
  const c = $("charCard"); c.style.display = isCoach() ? "" : "none"; if (!isCoach()) return;
  const f = (id, l, v, mode) => `<div class="fld"><span>${l}</span><input type="text" id="${id}" ${mode ? 'inputmode="decimal"' : 'style="width:55%"'} value="${esc(v)}"></div>`;
  c.innerHTML = `<h2>${T("Charity stream")}</h2><label class="sw"><span>${T("Turn biked calories into food")}<br><span class="note">${T("All ergs count, in every workout and also without one.")}</span></span><input type="checkbox" id="chOn" ${CE.on ? "checked" : ""}></label>` + (CE.on ? `<div id="chStat"></div>
    <div class="row"><button class="p" data-eat="1">${T("+1 eaten")}</button><button data-eat="5">+5</button><button data-eat="-1">−1</button></div>
    <div class="row"><button id="chShare">${T("Share the stream link")}</button><button id="chOpen">${T("Open the stream view")}</button></div><p class="note">${T("Add the link as a web widget in PRISM Live or as a browser source in OBS.")}</p>
    <details><summary class="note">${T("Event settings")}</summary><div class="seg" id="chTu"><button data-v="kcal" class="${CE.tu === "kg" ? "" : "sel"}">${T("Target in kcal")}</button><button data-v="kg" class="${CE.tu === "kg" ? "sel" : ""}">${T("Target in kg")}</button></div>${CE.tu === "kg" ? f("chGoal", T("Target (kg)"), CE.goalKg, 1) : f("chGoal", T("Target (kcal)"), CE.goalK, 1)}<p class="note" id="chMeans"></p><div class="seg" id="chKind">${Object.keys(FOODS).map(k => `<button data-v="${k}" class="${CE.kind === k ? "sel" : ""}">${T(FOODS[k][0])}</button>`).join("")}</div><p class="note">${T("Weights and calories are estimates. Weigh a few pieces and check the package.")}</p>${f("chTitle", T("Title"), CE.title)}${f("chSponsor", T("Sponsor"), CE.sponsor)}${f("chLink", T("Donation link"), CE.link)}${f("chFood", T("Food"), CE.food || T(FOODS[CE.kind][0]))}${f("chG", T("One piece (g)"), CE.g, 1)}${f("chK", T("kcal in 100 g"), CE.k, 1)}${f("chBase", T("Add kcal by hand"), CE.base, 1)}<div class="row"><button class="stop" id="chNew">${T("Start from zero")}</button></div></details>` : "");
  const num = s => parseFloat(String(s).replace(/\s/g, "").replace(",", ".")), up = o => { Object.assign(CE, o); chSave(); chSend(true); chStat(); means(); };
  const means = () => { const e = $("chMeans"), v = chView(); if (e && v) e.textContent = T("{0} kcal = {1} kg = {2} pieces of {3}", nf(v.goalK, 0), nf(v.goal, 1), nf(v.goalK / v.k * 100 / v.g, 0), v.food); };
  $("chOn").onchange = e => { up({ on: e.target.checked, ev: CE.ev || Math.random().toString(36).slice(2, 10) }); renderChar(); myTick(true); };
  if (!CE.on) return;
  for (const [id, k, n] of [["chTitle", "title", 60], ["chSponsor", "sponsor", 60], ["chLink", "link", 80], ["chFood", "food", 30]]) $(id).onchange = e => up({ [k]: e.target.value.trim().slice(0, n) });
  for (const [id, k, a, b] of [CE.tu === "kg" ? ["chGoal", "goalKg", .01, 1e4] : ["chGoal", "goalK", 10, 1e7], ["chG", "g", .1, 1e4], ["chK", "k", 1, 900], ["chBase", "base", 0, 1e7]]) $(id).onchange = e => { up({ [k]: chNum(num(e.target.value), a, b, CE[k]) }); e.target.value = CE[k]; };
  $("chTu").onclick = e => { const b = e.target.closest("button"); if (!b || b.dataset.v === CE.tu) return; const v = chView(); up(b.dataset.v === "kg" ? { tu: "kg", goalKg: Math.round(v.goal * 10) / 10 } : { tu: "kcal", goalK: Math.round(v.goalK) }); renderChar(); c.querySelector("details").open = true; };
  $("chKind").onclick = e => { const b = e.target.closest("button"); if (!b) return; const k = b.dataset.v; up({ kind: k, food: "", g: FOODS[k][1], k: FOODS[k][2] }); renderChar(); c.querySelector("details").open = true; };
  c.querySelectorAll("[data-eat]").forEach(b => b.onclick = () => up({ eaten: Math.max(0, CE.eaten + +b.dataset.eat) }));
  const url = () => location.origin + location.pathname + "?stream=" + Wod.code + "&lang=" + S.lang + (LOCAL ? "&net=local" : "") + (qp.get("relay") ? "&relay=" + encodeURIComponent(qp.get("relay")) : "");
  const room = () => { if (Wod.role !== "coach") Wod.host(); };
  $("chShare").onclick = e => { room(); share(url(), e.target); }; $("chOpen").onclick = () => { room(); window.open(url(), "_blank"); };
  $("chNew").onclick = e => arm(e.target, () => { up({ ev: Math.random().toString(36).slice(2, 10), by: {}, base: 0, eaten: 0 }); renderChar(); myTick(true); });
  chStat(); means();
}

/* ---- the stream picture: transparent, a jar of kuulat that fills as people bike ---- */
const Pile = {
  shown: 0, n: 0, fall: [], spots: [], key: "",
  sprite(r, kind) {                                               // drawn here: sugar-coated green jelly, meat pie or cinnamon bun, four of each
    const px = Math.max(4, Math.ceil(r * 2 * this.dpr)), blob = (g, R, f) => { g.beginPath(); for (let i = 0; i <= 40; i++) { const a = i / 40 * Math.PI * 2, d = R * f(a); g.lineTo(R + Math.cos(a) * d, R + Math.sin(a) * d); } g.closePath(); };
    return [0, 1, 2, 3].map(s => {
      const c = document.createElement("canvas"); c.width = c.height = px; const g = c.getContext("2d"), R = px / 2, rad = (...st) => { const q = g.createRadialGradient(R * .7, R * .6, R * .1, R, R, R); st.forEach(([o, k]) => q.addColorStop(o, k)); return q; };
      if (kind === "kuula") {
        const h = 96 + s * 4, l = 34 + s * 2; g.fillStyle = rad([0, `hsl(${h - 10} 72% ${l + 32}%)`], [.55, `hsl(${h} 68% ${l + 6}%)`], [1, `hsl(${h + 8} 72% ${l - 16}%)`]); g.beginPath(); g.arc(R, R, R * .97, 0, 7); g.fill(); g.globalCompositeOperation = "source-atop"; g.fillStyle = "#ffffff70";
        for (let i = 0, m = Math.min(90, px * 1.5); i < m; i++) { const a = Math.random() * 7, d = Math.sqrt(Math.random()) * R; g.fillRect(R + Math.cos(a) * d, R + Math.sin(a) * d, Math.max(.7, px / 40), Math.max(.7, px / 40)); }
        return c;
      }
      g.translate(R, R); g.rotate([-.5, .35, -.1, .7][s]); g.translate(-R, -R); const l = s * 2;
      if (kind === "piirakka") {                                  // a half-moon meat pie, fried golden, with a crimped edge
        g.translate(0, R * .28); g.scale(1, .82); const half = (k, n) => { g.beginPath(); g.moveTo(R - R * k, R * 1.2); for (let i = 0; i <= 40; i++) { const a = Math.PI + i / 40 * Math.PI; g.lineTo(R + Math.cos(a) * R * k * (1 + n * Math.abs(Math.sin(i * .95))), R * 1.2 + Math.sin(a) * R * 1.15 * k * (1 + n * Math.abs(Math.sin(i * .95)))); } g.quadraticCurveTo(R, R * 1.55, R - R * k, R * 1.2); g.closePath(); };
        half(.93, .05); g.fillStyle = `hsl(28 66% ${32 + l}%)`; g.fill(); half(.8, 0); g.fillStyle = rad([0, `hsl(37 78% ${64 + l}%)`], [.6, `hsl(31 70% ${48 + l}%)`], [1, `hsl(26 66% ${36 + l}%)`]); g.fill();
        g.strokeStyle = "#5a2c0c80"; g.lineWidth = Math.max(.6, px / 45); for (let i = 1; i < 12; i++) { const a = Math.PI + i / 12 * Math.PI; g.beginPath(); g.moveTo(R + Math.cos(a) * R * .8, R * 1.2 + Math.sin(a) * R * .92); g.lineTo(R + Math.cos(a) * R * .92, R * 1.2 + Math.sin(a) * R * 1.06); g.stroke(); }
      } else {                                                    // a cinnamon bun: swirl and pearl sugar
        blob(g, R, a => .92 + .04 * Math.sin(a * 3 + s)); g.fillStyle = rad([0, `hsl(35 76% ${62 + l}%)`], [.65, `hsl(29 68% ${46 + l}%)`], [1, `hsl(24 64% ${32 + l}%)`]); g.fill();
        g.strokeStyle = "#5b2a0cc0"; g.lineWidth = Math.max(.8, px / 16); g.lineCap = "round"; g.beginPath(); for (let i = 0; i < 70; i++) { const a = i * .24, d = R * (.06 + i * .0105); g.lineTo(R + Math.cos(a) * d, R + Math.sin(a) * d); } g.stroke();
        g.fillStyle = "#fffdf6"; for (let i = 0; i < 16; i++) { const a = i * 2.4 + s, d = R * (.2 + (i % 5) * .13), k = Math.max(.9, px / 17); g.fillRect(R + Math.cos(a) * d, R + Math.sin(a) * d, k, k * .8); }
      }
      return c;
    });
  },
  setup(v) {                                                      // where each piece rests: rows from the bottom, sized so that the goal fills the jar
    const cv = $("pile"), W = cv.clientWidth, H = cv.clientHeight, goal = Math.max(1, Math.min(6000, Math.round(v.goal * 1000 / v.g))), key = [W, H, goal, v.kind].join(); if (key === this.key || !W || !H) return; this.key = key;
    this.dpr = Math.min(2, devicePixelRatio || 1); cv.width = W * this.dpr; cv.height = H * this.dpr; this.scale = v.goal * 1000 / v.g / goal;
    const big = { kuula: 1, pulla: 1.12, piirakka: 1.5 }[v.kind], pad = 7, w = W - pad * 2, top = H * .1; let r = Math.min(w / 2, Math.sqrt(w * (H - top) * .86 / (goal * Math.PI))); let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const lay = r => { const o = [], cols = Math.max(1, Math.floor(w / (2 * r))), gap = w / cols; for (let j = 0; H - pad - r - j * r * 1.74 > r; j++) { const odd = j % 2 && cols > 1; for (let i = 0; i < cols - (odd ? 1 : 0); i++) o.push({ x: pad + gap * (i + .5 + (odd ? .5 : 0)) + (rnd() - .5) * r * .2, y: H - pad - r - j * r * 1.74 + (rnd() - .5) * r * .2, o: j + rnd() * .9, s: rnd() * 4 | 0 }); } return o; };
    for (let i = 0; i < 90; i++) { const o = lay(r).map(p => Object.assign(p, { o: p.o + Math.min(26, H / r / 7) * Math.pow(Math.abs(p.x - W / 2) / (w / 2), 1.6) })).sort((a, b) => a.o - b.o); if (o.length >= goal && o.slice(0, goal).every(p => p.y > top)) { this.spots = o; break; } r *= .98; this.spots = o; }
    r *= big; this.r = r; this.img = this.sprite(r, v.kind); this.bg = document.createElement("canvas"); this.bg.width = cv.width; this.bg.height = cv.height; const had = Math.min(this.n, this.spots.length); this.n = had; this.fall = []; for (let i = 0; i < had; i++) this.put(this.spots[i]); this.draw();
  },
  put(p) { this.bg.getContext("2d").drawImage(this.img[p.s], (p.x - this.r) * this.dpr, (p.y - this.r) * this.dpr); },
  draw() { const cv = $("pile"), g = cv.getContext("2d"), k = this.dpr; g.clearRect(0, 0, cv.width, cv.height); g.drawImage(this.bg, 0, 0); for (const f of this.fall) g.drawImage(this.img[f.p.s], (f.p.x - this.r) * k, (f.y - this.r) * k); },
  step(v, dt) {
    this.setup(v); if (!this.bg) return; const want = Math.min(this.spots.length, Math.floor(chKg(v, this.shown) * 1000 / v.g / this.scale + 1e-9));
    if (want < this.n) { this.n = want; this.fall = []; this.bg.getContext("2d").clearRect(0, 0, this.bg.width, this.bg.height); for (let i = 0; i < want; i++) this.put(this.spots[i]); this.draw(); return; }
    this.due = Math.min(want - this.n, (this.due || 0) + dt * Math.max(8, (want - this.n) / 1.5)); while (this.due >= 1 && this.n < want && this.fall.length < 160) { this.due--; const p = this.spots[this.n++]; this.fall.push({ p, y: -this.r - Math.random() * 40, v: 60 }); }
    if (!this.fall.length) return; const H = $("pile").clientHeight;
    this.fall = this.fall.filter(f => { f.v += H * 2.4 * dt; f.y += f.v * dt; if (f.y >= f.p.y) { this.put(f.p); return false; } return true; }); this.draw();
  }
};
function streamDraw() {
  const v = CV, on = !!v && Wod.role; $("stream").classList.toggle("wait", !on); if (!on) { paint($("stMsg"), `<b>ERGGrind</b> ${T("Waiting for the coach's phone…")}`); return; }
  const cal = Pile.shown, kg = chKg(v, cal), x = chLine(v), one = chKg(v, 1) * 1000 / v.g, part = (kg * 1000 / v.g) % 1;
  paint($("stTitle"), esc(v.title)); paint($("stSponsor"), v.sponsor ? `${T("Sponsor")}: <b>${esc(v.sponsor)}</b>` : ""); $("stSponsor").style.display = v.sponsor ? "" : "none"; $("stTitle").style.display = v.title ? "" : "none";
  const inKg = v.tu === "kg", K = nf(cal, 0), KG = nf(kg, kg < 100 ? 3 : 2), tK = nf(v.goalK, 0), tKG = nf(v.goal, v.goal % 1 ? 1 : 0);
  paint($("stKg"), inKg ? `${KG}<small> / ${tKG} kg</small>` : `${K}<small> / ${tK} kcal</small>`); paint($("stEq"), inKg ? `= <b>${K}</b> / ${tK} kcal` : `= <b>${KG}</b> / ${tKG} kg`); paint($("stGoal"), `${Math.floor(Math.min(100, cal / v.goalK * 100))} %`);
  $("stBar").style.width = Math.min(100, cal / v.goalK * 100).toFixed(2) + "%";
  paint($("stSub"), `<span><b>${nf(x.n, 0)}</b> ${T("pieces")}</span><span><b>${nf(v.eaten, 0)}</b> ${T("eaten")}</span>${x.owe ? `<span><b>${nf(x.owe, 0)}</b> ${T("kcal to bike")}</span>` : `<span><b>${nf(x.left, 0)}</b> ${T("to eat")}</span>`}`);
  $("stream").classList.toggle("bake", v.kind !== "kuula"); paint($("stFood"), esc(v.food)); $("stNext").style.background = `conic-gradient(var(--fc) ${(part * 360).toFixed(0)}deg,#ffffff2e 0)`; $("stLink").textContent = v.link; $("stLink").style.display = v.link ? "" : "none";
  const ls = Object.values(lanes).filter(l => Date.now() - l.at < 8000 && l.s && l.s < 9).sort((a, b) => b.w - a.w || a.ci - b.ci).slice(0, 8);
  paint($("stWho"), ls.map(l => `<div><b>${esc(l.n)}</b><span>${l.w ? Math.round(l.w) + " W" : "–"}</span><span>${Math.round(l.nc || 0)} kcal</span></div>`).join(""));
}
function streamStart() {
  document.body.classList.add("stream"); if (qp.get("bg")) document.documentElement.style.background = document.body.style.background = { green: "#00ff00", dark: "#0b0d10" }[qp.get("bg")] || "#0b0d10"; if (["fi", "en"].includes(qp.get("lang"))) S.lang = qp.get("lang");
  Wod.join(STREAM); let last = performance.now(), first = true, slow = 0;
  const f = now => { const dt = Math.min(.1, (now - last) / 1000); last = now; if (CV) { if (first) { first = false; Pile.shown = CV.cal; } const d = CV.cal - Pile.shown; Pile.shown = Math.abs(d) < .02 || d < 0 ? CV.cal : Pile.shown + d * Math.min(1, dt * 1.5); Pile.step(CV, dt); } if (now - slow > 100) { slow = now; streamDraw(); } requestAnimationFrame(f); }; requestAnimationFrame(f);
}
