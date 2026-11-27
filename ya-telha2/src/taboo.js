/* 🤐 لعبة «الممنوع من الكلام» — اشرح الكلمة من غير ما تقول الكلمات الممنوعة. نظام فرق أو فردي */
(function () {
  "use strict";
  var Y = window.YTM, S = Y.S, AU = Y.AU, esc = Y.esc, av = Y.av, $ = Y.$;
  var BANK = window.TABOO, BCATS = window.TABOO_CATS, HIST = "ytm_hist_taboo";
  var TIMES = [30, 45, 60, 90], DIFFS = [["e", "سهل"], ["n", "عادي"], ["h", "صعب"], ["mix", "مكس"]];
  var TEAM = { A: { name: "البنفسجي", icon: "💜", cls: "tA" }, B: { name: "الفوشيا", icon: "🩷", cls: "tB" } };
  var cf = S.taboo = S.taboo || {};
  if (TIMES.indexOf(cf.time) < 0) cf.time = 60;
  cf.diff = cf.diff || "mix"; cf.forbid = cf.forbid >= 3 && cf.forbid <= 5 ? cf.forbid : 5;
  cf.rounds = cf.rounds || 2; cf.penalty = cf.penalty === "end" ? "end" : "minus"; cf.mode = cf.mode === "solo" ? "solo" : "teams";
  var T = null, tmr = null, cdT = null, lockUntil = 0;

  var ART = '<svg viewBox="0 0 120 120"><defs><linearGradient id="tbG" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffcf40"/><stop offset="1" stop-color="#ff9d1c"/></linearGradient></defs><rect x="18" y="20" width="62" height="80" rx="10" fill="#2a1a8a" stroke="#b866ff" stroke-width="3" transform="rotate(-10 49 60)"/><rect x="34" y="16" width="62" height="84" rx="10" fill="#1d1266" stroke="url(#tbG)" stroke-width="3.5"/><rect x="44" y="28" width="42" height="9" rx="4.5" fill="#ffcf40"/><g stroke="#ff4d6d" stroke-width="3.5" stroke-linecap="round"><path d="M46 50 H84"/><path d="M46 62 H80"/><path d="M46 74 H84"/><path d="M46 86 H76"/></g><g class="tb-ban"><circle cx="92" cy="88" r="17" fill="#07051a" stroke="#ff4d6d" stroke-width="5"/><path d="M80 76 L104 100" stroke="#ff4d6d" stroke-width="5" stroke-linecap="round"/></g></svg>';

  function P(id) { return Y.P(id); }
  function clearT() { if (tmr) { clearInterval(tmr); tmr = null; } if (cdT) { clearTimeout(cdT); cdT = null; } }
  function catOf(id) { for (var i = 0; i < BCATS.length; i++) if (BCATS[i].id === id) return BCATS[i]; return { name: "", icon: "" }; }
  function ids() { return S.players.map(function (p) { return p.id; }); }
  function canTeams() { return S.players.length >= 4; }

  /* balanced split (sizes differ by at most 1); kept between visits unless the players change */
  function teamsValid() {
    var t = cf.teams, all = ids();
    if (!t || !t.A || !t.B) return false;
    var both = t.A.concat(t.B);
    return both.length === all.length && all.every(function (id) { return both.indexOf(id) >= 0; }) && Math.abs(t.A.length - t.B.length) <= 1 && t.A.length >= 2 && t.B.length >= 2;
  }
  function splitTeams() { var s = Y.shuffle(ids()); cf.teams = { A: [], B: [] }; s.forEach(function (id, i) { cf.teams[i % 2 ? "B" : "A"].push(id); }); Y.persist(); }

  function buildDeck(diff, need) {
    var all = [];
    BCATS.forEach(function (c) {
      (BANK[c.id] || []).forEach(function (s, i) {
        var p = s.split("|"); if (p.length < 5) return;
        if (diff === "mix" || p[0] === diff) all.push({ id: c.id + ":" + i, c: c.id, d: p[0], w: p[1], f: p.slice(2) });
      });
    });
    var hist = Y.load(HIST, []), pool = all;
    for (var k = 0; k <= hist.length; k++) {
      var ex = {}; hist.slice(k).forEach(function (m) { m.forEach(function (id) { ex[id] = 1; }); });
      pool = all.filter(function (q) { return !ex[q.id]; });
      if (pool.length >= need) break;
    }
    var inPool = {}; pool.forEach(function (q) { inPool[q.id] = 1; });
    return Y.shuffle(pool).concat(Y.shuffle(all.filter(function (q) { return !inPool[q.id]; })));
  }

  /* ---------- settings ---------- */
  function settings() {
    var teams = cf.mode === "teams" && canTeams();
    if (cf.mode === "teams" && !canTeams()) cf.mode = "solo";
    if (teams && !teamsValid()) splitTeams();
    var n = BCATS.reduce(function (a, c) { return a + BANK[c.id].filter(function (s) { return cf.diff === "mix" || s.charAt(0) === cf.diff; }).length; }, 0);
    function col(k) { return '<div class="tcol ' + TEAM[k].cls + '"><b>' + TEAM[k].icon + " " + TEAM[k].name + "</b>" + cf.teams[k].map(function (id) { var p = P(id); return '<span class="tmem">' + av(p.av, "sm") + esc(p.name) + "</span>"; }).join("") + "</div>"; }
    Y.show("set_taboo",
      '<div class="top"><button class="ic" data-a="toPlayers" aria-label="رجوع">➜</button><h1 class="disp">الممنوع من الكلام</h1><span class="ic ghost"></span></div><div class="scroll">' +
      '<div class="card howcard"><h3>📜 إزاي نلعب</h3><ol class="steps"><li>اللي عليه الدور بس يشوف الكلمة والكلمات الممنوعة.</li><li>يشرحها لـ' + (teams ? "فريقه" : "الباقيين") + " من غير ما يقول الكلمة ولا أي كلمة ممنوعة.</li><li>" + (teams ? "واحد من الفريق التاني يقف جنبه ويراقب الممنوع." : "أول واحد يخمّن صح ياخد النقط.") + "</li></ol></div>" +
      '<div class="card"><h3>👥 نظام اللعب</h3><div class="seg two"><button data-a="t_mode" data-v="teams" class="' + (teams ? "on" : "") + (canTeams() ? "" : " off") + '">فرق<small>' + (canTeams() ? "فريقين ضد بعض" : "من 4 لاعيبة") + '</small></button><button data-a="t_mode" data-v="solo" class="' + (teams ? "" : "on") + '">فردي<small>كل واحد لنفسه</small></button></div>' +
      (teams ? '<div class="teams">' + col("A") + col("B") + '</div><button class="btn sec" style="margin-top:10px;min-height:46px;font-size:17px" data-a="t_split">🔀 قسّم الفرق تاني</button>' : "") + "</div>" +
      '<div class="card"><h3>⏳ وقت الدور</h3><div class="seg four">' + TIMES.map(function (t) { return '<button data-a="t_time" data-v="' + t + '" class="' + (cf.time === t ? "on" : "") + '">' + t + "<small>ثانية</small></button>"; }).join("") + "</div></div>" +
      '<div class="card"><h3>🎚 الصعوبة <span class="mut sm" style="margin-inline-start:auto;font-weight:600">' + n + ' كارت</span></h3><div class="seg four">' + DIFFS.map(function (d) { return '<button data-a="t_diff" data-v="' + d[0] + '" class="' + (cf.diff === d[0] ? "on" : "") + '">' + d[1] + "</button>"; }).join("") + "</div></div>" +
      '<div class="card"><h3>🚫 عدد الكلمات الممنوعة</h3><div class="seg">' + [3, 4, 5].map(function (k) { return '<button data-a="t_forbid" data-v="' + k + '" class="' + (cf.forbid === k ? "on" : "") + '">' + k + "<small>كلمات</small></button>"; }).join("") + "</div>" +
      '<button class="tgl ' + (cf.penalty === "end" ? "on" : "") + '" data-a="t_penalty"><span><b>⛔ الكلمة الممنوعة تنهي الدور</b><small>' + (cf.penalty === "end" ? "لو اتقالت كلمة ممنوعة الدور يخلص فورًا" : "مقفولة: الكلمة الممنوعة بتخصم 50 نقطة والدور يكمّل") + "</small></span><i></i></button></div>" +
      '<div class="card"><h3>🏁 عدد الجولات <span class="mut sm" style="margin-inline-start:auto;font-weight:600">' + (teams ? "كل فريق ياخد دور في كل جولة" : "كل لاعب يشرح مرة في كل جولة") + '</span></h3><div class="step"><button data-a="t_rounds" data-v="1">+</button><span class="val disp" id="trv">' + cf.rounds + '</span><button data-a="t_rounds" data-v="-1">−</button></div></div>' +
      '</div><button class="btn red" data-a="t_start">يلا نبدأ 🤐</button>', "", Y.cur() === "set_taboo");
  }

  /* ---------- match ---------- */
  function start() {
    var all = ids();
    if (all.length < 2) { Y.players(); return; }
    clearT();
    var teams = cf.mode === "teams" && canTeams();
    if (teams && !teamsValid()) splitTeams();
    T = { teams: teams, order: all, turn: 0, total: cf.rounds * (teams ? 2 : all.length), time: cf.time, forbid: cf.forbid, penalty: cf.penalty,
      deck: buildDeck(cf.diff, cf.rounds * (teams ? 2 : all.length) * 8), di: 0, used: [], scores: {}, idx: { A: 0, B: 0 }, phase: "", saved: false };
    if (teams) { T.tm = { A: cf.teams.A.slice(), B: cf.teams.B.slice() }; T.scores = { A: 0, B: 0 }; }
    else all.forEach(function (id) { T.scores[id] = 0; });
    AU.preload(["correct", "buzz", "beep", "go", "skip", "tick", "tock", "timeup", "win", "round_start", "turn"]);
    try { navigator.wakeLock && navigator.wakeLock.request("screen").catch(function () { }); } catch (e) { }
    nextTurn();
  }
  function setupTurn() {
    if (T.teams) {
      var team = T.turn % 2 === 0 ? "A" : "B", list = T.tm[team];
      T.cur = { team: team, explainer: list[T.idx[team] % list.length] }; T.idx[team]++;
    } else T.cur = { team: null, explainer: T.order[T.turn % T.order.length] };
  }
  function top() { return '<div class="top">' + Y.exitBtn + '<span class="pill">الدور ' + (T.turn + 1) + " / " + T.total + "</span>" + Y.muteBtn() + "</div>"; }
  function nextTurn() {
    clearT(); setupTurn();
    T.phase = "ready"; T.log = []; T.pts = 0; T.card = null;
    var p = P(T.cur.explainer), tm = T.cur.team, other = tm === "A" ? "B" : "A";
    Y.show("t_ready", top() + '<div class="grow center" style="gap:10px">' +
      (tm ? '<span class="pill ' + TEAM[tm].cls + 'p">' + TEAM[tm].icon + " الفريق " + TEAM[tm].name + "</span>" : "") +
      '<div class="mut" style="font-size:20px;font-weight:700">ادّي الموبايل لـ</div>' + av(p.av, "xl") + '<div class="disp" style="font-size:44px;line-height:1.1">' + esc(p.name) + "</div>" +
      '<div class="pill cy">🙈 ' + (tm ? "فريقه يخمّن.. وواحد من الفريق " + TEAM[other].name + " يقف جنبه يراقب" : "الباقيين يخمّنوا.. ومحدش يبص على الشاشة") + "</div>" +
      '<p class="mut sm">' + T.time + " ثانية • " + (T.penalty === "end" ? "الكلمة الممنوعة تنهي الدور" : "الكلمة الممنوعة بـ −50") + "</p></div>" +
      '<button class="btn red pulse" data-a="t_go">أنا ' + esc(p.name) + " — ابدأ ⏱</button>");
    AU.play("round_start");
  }
  function countdown() {
    T.phase = "count"; var n = 3;
    function step() {
      if (!T || T.phase !== "count") return;
      if (n === 0) { Y.overlay(""); live(); return; }
      var el = $("#cdnum");
      if (!el) Y.overlay('<div class="center"><div class="cdnum disp" id="cdnum">' + n + "</div></div>", "block");
      else { el.textContent = n; el.style.animation = "none"; void el.offsetWidth; el.style.animation = ""; }
      AU.play("beep", { gap: 0 }); n--; cdT = setTimeout(step, 750);
    }
    step();
  }
  function drawCard() {
    if (T.di >= T.deck.length) { T.di = 0; T.deck = Y.shuffle(T.deck); }
    T.card = T.deck[T.di++]; T.cardSeq = (T.cardSeq || 0) + 1;
    if (T.used.indexOf(T.card.id) < 0) T.used.push(T.card.id);
  }
  function cardHtml() {
    var c = T.card, cat = catOf(c.c), f = c.f.slice(0, T.forbid);
    return '<div class="tcard" id="tcard"><div class="tc-head"><span>' + cat.icon + " " + cat.name + '</span><span>' + (c.d === "e" ? "سهل" : c.d === "h" ? "صعب" : "عادي") + '</span></div><div class="tc-word disp">' + esc(c.w) + '</div><div class="tc-ban">🚫 ممنوع تقول</div><ul class="tc-list">' +
      f.map(function (w) { return "<li>" + esc(w) + "</li>"; }).join("") + "</ul></div>";
  }
  function scoreLine() {
    if (T.teams) return '<span class="pill tAp">' + TEAM.A.icon + ' <b class="disp" dir="ltr">' + T.scores.A + '</b></span><span class="pill tBp">' + TEAM.B.icon + ' <b class="disp" dir="ltr">' + T.scores.B + "</b></span>";
    return '<span class="pill">نقط الدور: <b class="disp" id="tpts" dir="ltr">' + T.pts + "</b></span>";
  }
  function live() {
    T.phase = "live"; T.left = T.time * 1000; T.paused = false; T.last = performance.now(); T.lastSec = -1;
    drawCard();
    Y.show("t_live", top() +
      '<div class="tbar"><i id="tfill"></i></div><div class="row sp"><div class="row" id="tscore">' + scoreLine() + '</div><div class="ttime disp" id="ttime">' + T.time + "</div></div>" +
      '<div class="grow center" id="tcwrap">' + cardHtml() + "</div>" +
      '<button class="btn go tapbig" data-a="t_ok">✔ إجابة صحيحة</button>' +
      '<div class="row trow"><button class="btn sec" data-a="t_skip">⏭ تخطي</button><button class="btn bad" data-a="t_foul">🚫 كلمة ممنوعة</button></div>' +
      '<button class="btn sec slim" data-a="t_end">⏹ إنهاء الدور</button>', "tlive");
    AU.play("go", { gap: 0 });
    tmr = setInterval(step, 100);
  }
  function step() {
    if (!T || T.phase !== "live") return;
    var now = performance.now(), dt = Math.min(1000, now - T.last); T.last = now;
    if (T.paused || document.hidden) return;
    T.left = Math.max(0, T.left - dt);
    var sec = Math.ceil(T.left / 1000), f = $("#tfill"), tt = $("#ttime");
    if (f) f.style.width = (100 * T.left / (T.time * 1000)).toFixed(2) + "%";
    if (sec !== T.lastSec) {
      T.lastSec = sec; if (tt) { tt.textContent = sec; tt.classList.toggle("hot", sec <= 10); }
      if (sec <= 10 && sec > 0) AU.play(sec % 2 ? "tick" : "tock", { gap: 0, vol: 0.5 + (10 - sec) * 0.05 });
    }
    if (T.left <= 0) { T.log.push({ w: T.card.w, r: "time" }); finishTurn("time"); }
  }
  function refreshLive(anim) {
    var w = $("#tcwrap"); if (w) { w.innerHTML = cardHtml(); var c = $("#tcard"); if (c && anim) c.classList.add(anim); }
    var s = $("#tscore"); if (s) s.innerHTML = scoreLine();
  }
  /* one outcome per card: ignore taps on a card that is already resolved or during the swap animation */
  function guard() {
    if (!T || T.phase !== "live") return false;
    var now = Date.now(); if (now < lockUntil) return false; lockUntil = now + 320; return true;
  }
  function addPts(who, n) { T.scores[who] = (T.scores[who] || 0) + n; }
  function correct(guesser) {
    var seq = T.cardSeq;
    if (T.log.some(function (l) { return l.seq === seq; })) return;
    T.log.push({ w: T.card.w, r: "ok", by: guesser || null, seq: seq });
    T.pts += 100; addPts(T.teams ? T.cur.team : guesser, 100);
    AU.play("correct", { gap: 0 }); Y.vib(25);
    drawCard(); refreshLive("in-ok");
  }
  function finishTurn(why) {
    clearT(); T.phase = "summary"; Y.closeOverlay && Y.hasOv() && Y.overlay("");
    AU.play(why === "time" ? "timeup" : why === "foul" ? "buzz" : "turn", { gap: 0 });
    if (why === "time") Y.vib([120, 60, 120]);
    var last = T.turn + 1 >= T.total, p = P(T.cur.explainer);
    var icon = { ok: "✔", skip: "⏭", foul: "🚫", time: "⌛" }, cls = { ok: "ok", skip: "sk", foul: "fo", time: "ti" };
    Y.show("t_sum", top() + '<div class="center" style="gap:2px"><div class="disp" style="font-size:40px;color:' + (why === "time" ? "var(--bad)" : "#fff") + '">' + (why === "time" ? "الوقت خلص!" : why === "foul" ? "كلمة ممنوعة! ⛔" : "الدور خلص") + "</div>" +
      '<div class="row">' + av(p.av, "sm") + "<b>" + esc(p.name) + (T.cur.team ? " • " + TEAM[T.cur.team].icon : "") + '</b><span class="delta disp ' + (T.pts >= 0 ? "ok" : "no") + '" dir="ltr" style="font-size:34px">' + (T.pts > 0 ? "+" : "") + T.pts + "</span></div></div>" +
      '<div class="scroll"><div class="card"><h3>📝 كلمات الدور <span class="mut sm" style="margin-inline-start:auto;font-weight:600">' + T.log.filter(function (l) { return l.r === "ok"; }).length + " صح</span></h3>" +
      (T.log.length ? '<div class="wlog">' + T.log.map(function (l) { return '<span class="wl ' + cls[l.r] + '">' + icon[l.r] + " " + esc(l.w) + (l.by ? ' <small>(' + esc(P(l.by).name) + ")</small>" : "") + "</span>"; }).join("") + "</div>" : '<p class="mut sm">ولا كلمة المرة دي 😅</p>') + "</div>" +
      board() + "</div>" +
      '<button class="btn ' + (last ? "gold" : "go") + '" data-a="t_next">' + (last ? "النتيجة النهائية 🏆" : "الدور اللي بعده ▶") + "</button>");
  }
  function board() {
    if (T.teams) {
      var a = T.scores.A, b = T.scores.B;
      return '<div class="board">' + ["A", "B"].sort(function (x, y) { return T.scores[y] - T.scores[x]; }).map(function (k, i) {
        return '<div class="brow ' + (T.scores[k] === Math.max(a, b) && a !== b ? "first " : "") + TEAM[k].cls + 'r"><span class="rk disp">' + (i + 1) + '</span><span style="font-size:24px">' + TEAM[k].icon + "</span><b>الفريق " + TEAM[k].name + ' <small class="mut">' + T.tm[k].map(function (id) { return esc(P(id).name); }).join("، ") + '</small></b><span class="sc disp ' + (T.scores[k] < 0 ? "neg" : "") + '" dir="ltr">' + T.scores[k] + "</span></div>";
      }).join("") + "</div>";
    }
    var r = S.players.filter(function (p) { return p.id in T.scores; }).sort(function (x, y) { return T.scores[y.id] - T.scores[x.id]; }), best = T.scores[r[0].id];
    return '<div class="board">' + r.map(function (p, i) {
      var sc = T.scores[p.id];
      return '<div class="brow ' + (sc === best && sc > 0 ? "first" : "") + '" style="animation-delay:' + i * 0.04 + 's"><span class="rk disp">' + (i + 1) + "</span>" + av(p.av, "sm") + "<b>" + esc(p.name) + '</b><span class="sc disp ' + (sc < 0 ? "neg" : "") + '" dir="ltr">' + sc + "</span></div>";
    }).join("") + "</div>";
  }
  function saveHist() { if (T && !T.saved) { Y.pushHist(HIST, T.used); T.saved = true; } }
  function end() {
    clearT(); T.phase = "end"; saveHist();
    var title, sub, avs = "";
    if (T.teams) {
      var a = T.scores.A, b = T.scores.B, w = a === b ? null : a > b ? "A" : "B";
      title = w ? TEAM[w].icon + " الفريق " + TEAM[w].name + " كسب!" : "تعادل! 🤝";
      sub = TEAM.A.icon + ' <b dir="ltr">' + a + "</b> — " + TEAM.B.icon + ' <b dir="ltr">' + b + "</b>";
      if (w) avs = T.tm[w].map(function (id) { return av(P(id).av, T.tm[w].length > 3 ? "" : "lg"); }).join("");
    } else {
      var r = S.players.filter(function (p) { return p.id in T.scores; }), best = Math.max.apply(null, r.map(function (p) { return T.scores[p.id]; })), ws = r.filter(function (p) { return T.scores[p.id] === best; });
      title = ws.map(function (p) { return esc(p.name); }).join(" و "); sub = (ws.length > 1 ? "تعادل على القمة" : "أشطر واحد في التخمين") + ' بـ <b class="gold" dir="ltr">' + best + "</b> نقطة";
      avs = ws.map(function (p) { return av(p.av, ws.length > 2 ? "" : "lg"); }).join("");
    }
    Y.show("t_end", '<div class="center" style="gap:4px;padding-top:8px"><div style="font-size:54px;line-height:1;filter:drop-shadow(0 0 20px var(--gold))">🏆</div><div class="row" style="justify-content:center;flex-wrap:wrap">' + avs + "</div>" +
      '<div class="disp gold" style="font-size:min(10vw,38px);text-shadow:0 0 24px rgba(255,207,64,.7);text-wrap:balance">' + title + '</div><div class="mut">' + sub + "</div></div>" +
      '<div class="scroll">' + board() + '</div><button class="btn go" data-a="t_again">ماتش جديد 🔁</button><button class="btn sec" data-a="home">الرئيسية</button>');
    AU.play("win", { gap: 0 }); Y.confetti(Y.C_GOLD.concat(Y.C_OK), 180);
  }
  function pickGuesser() {
    T.paused = true; var seq = T.cardSeq;
    var others = T.order.filter(function (id) { return id !== T.cur.explainer; });
    Y.overlay('<div class="modal"><h2 class="disp">مين خمّنها الأول؟</h2><div class="mut">«' + esc(T.card.w) + '»</div><div class="pgrid ' + (others.length <= 6 ? "big" : "") + '" style="margin-top:0">' +
      others.map(function (id) { var p = P(id); return '<button class="pb" data-a="t_by" data-v="' + id + '" data-seq="' + seq + '">' + av(p.av) + "<span>" + esc(p.name) + "</span></button>"; }).join("") +
      '</div><button class="btn sec" data-a="closeOv">رجوع</button></div>', "", function () { if (T && T.phase === "live") { T.paused = false; T.last = performance.now(); } });
  }
  function stop() { clearT(); saveHist(); T = null; }

  Y.register("taboo", {
    name: "الممنوع من الكلام", desc: "اشرح الكلمة لصحابك.. من غير ما تقول الممنوع", art: ART, btn: "red", min: 2,
    minMsg: "الممنوع من الكلام محتاجة لاعبين اتنين على الأقل 🤐",
    how: [
      ["🤐", "الفكرة", "اللي عليه الدور بيشوف كلمة وتحتها كلمات ممنوعة. يشرح الكلمة من غير ما يقولها ولا يقول أي كلمة ممنوعة."],
      ["👥", "فرق أو فردي", "في الفرق: فريقه بيخمّن، وواحد من الفريق التاني بيراقب الممنوع. في الفردي: أول واحد يخمّن صح ياخد النقط."],
      ["⏱", "الأزرار", "صح = 100 نقطة. تخطي = صفر. كلمة ممنوعة = −50 أو الدور يخلص (حسب الإعدادات). الوقت يخلص = الكلمة دي صفر."],
      ["🏆", "الكسبان", "الدور بيلف على الكل. في الآخر الفريق أو اللاعب صاحب أعلى نقط هو الكسبان."]
    ],
    openSettings: settings,
    isActive: function () { return !!T; }, atEnd: function () { return !!T && T.phase === "end"; },
    pause: function () { if (T && T.phase === "live") T.paused = true; },
    resume: function () { if (T && T.phase === "live" && !Y.hasOv()) { T.paused = false; T.last = performance.now(); } },
    stop: stop,
    actions: {
      t_mode: function (v) { if (v === "teams" && !canTeams()) { Y.toast("نظام الفرق محتاج 4 لاعيبة على الأقل"); return; } cf.mode = v; Y.persist(); settings(); },
      t_split: function () { splitTeams(); settings(); },
      t_time: function (v) { cf.time = +v; Y.persist(); settings(); },
      t_diff: function (v) { cf.diff = v; Y.persist(); settings(); },
      t_forbid: function (v) { cf.forbid = +v; Y.persist(); settings(); },
      t_penalty: function () { cf.penalty = cf.penalty === "end" ? "minus" : "end"; Y.persist(); settings(); },
      t_rounds: function (v) { cf.rounds = Math.max(1, Math.min(10, cf.rounds + +v)); Y.persist(); $("#trv").textContent = cf.rounds; },
      t_start: function () { start(); return "quiet"; },
      t_go: function () { if (T && T.phase === "ready") countdown(); return "quiet"; },
      t_ok: function () {
        if (!guard()) return "quiet";
        if (T.teams) correct(null); else pickGuesser();
        return "quiet";
      },
      t_by: function (v, el) {
        if (!T || T.phase !== "live" || T.order.indexOf(v) < 0 || v === T.cur.explainer) return "quiet";
        Y.overlay(""); T.paused = false; T.last = performance.now(); correct(v); return "quiet";
      },
      t_skip: function () {
        if (!guard()) return "quiet";
        T.log.push({ w: T.card.w, r: "skip", seq: T.cardSeq }); AU.play("skip", { gap: 0 }); drawCard(); refreshLive("in-skip"); return "quiet";
      },
      t_foul: function () {
        if (!guard()) return "quiet";
        T.log.push({ w: T.card.w, r: "foul", seq: T.cardSeq }); Y.vib([150, 50, 150]);
        if (T.penalty === "end") { finishTurn("foul"); return "quiet"; }
        T.pts -= 50; addPts(T.teams ? T.cur.team : T.cur.explainer, -50);
        AU.play("buzz", { gap: 0 }); drawCard(); refreshLive("in-foul"); return "quiet";
      },
      t_end: function () { if (T && T.phase === "live") finishTurn("end"); return "quiet"; },
      t_next: function () { if (!T || T.phase !== "summary") return "quiet"; T.turn++; if (T.turn >= T.total) end(); else nextTurn(); return "quiet"; },
      t_again: function () { stop(); start(); return "quiet"; }
    }
  });
  window.__ytm.taboo = function () { return T; };
})();
