/* 🤥 لعبة «مين الكداب؟» — سؤال سري لكل لاعب، والكداب سؤاله مختلف شوية. منطق مستقل فوق النواة المشتركة (YTM) */
(function () {
  "use strict";
  var Y = window.YTM, S = Y.S, AU = Y.AU, esc = Y.esc, av = Y.av, $ = Y.$;
  var BANK = window.LIAR_Q, BCATS = window.LIAR_CATS, HIST = "ytm_hist_liar";
  var DIFFS = [["e", "سهل"], ["n", "عادي"], ["h", "صعب"], ["mix", "مكس"]], TALKS = [60, 90, 120, 180, 0];
  var cf = S.liar = S.liar || {};
  cf.rounds = cf.rounds || 5; cf.diff = cf.diff || "n"; if (TALKS.indexOf(cf.talk) < 0) cf.talk = 90;
  var L = null, tmr = null, timerT = null;

  var ART = '<svg viewBox="0 0 120 120"><defs><linearGradient id="lzG" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff3fd8"/><stop offset="1" stop-color="#8f2bff"/></linearGradient></defs><path d="M18 30 Q18 16 32 16 H88 Q102 16 102 30 V66 Q102 80 88 80 H54 L36 98 V80 H32 Q18 80 18 66 Z" fill="#241a5c" stroke="url(#lzG)" stroke-width="4"/><g class="lz-eyes"><ellipse cx="45" cy="46" rx="7" ry="9" fill="#fff"/><ellipse cx="75" cy="46" rx="7" ry="9" fill="#fff"/><circle cx="48" cy="47" r="4" fill="#120a38"/><circle cx="78" cy="47" r="4" fill="#120a38"/></g><path d="M38 33 L52 37 M82 33 L68 37" stroke="#ff3fd8" stroke-width="4" stroke-linecap="round"/><path d="M46 64 Q60 72 74 62" fill="none" stroke="#ffcf40" stroke-width="4" stroke-linecap="round"/><text x="96" y="30" font-size="28" font-weight="900" fill="#ffcf40" font-family="sans-serif" class="lz-q">?</text></svg>';

  function P(id) { return Y.P(id); }
  function top(label) { return '<div class="top">' + Y.exitBtn + '<span class="pill">' + label + "</span>" + Y.muteBtn() + "</div>"; }
  function rlabel() { return "الجولة " + L.round + " / " + L.total; }
  function clearT() { if (tmr) { clearInterval(tmr); tmr = null; } if (timerT) { clearTimeout(timerT); timerT = null; } }
  function catOf(id) { for (var i = 0; i < BCATS.length; i++) if (BCATS[i].id === id) return BCATS[i]; return { name: "", icon: "" }; }
  function dname(d) { return d === "e" ? "سهل" : d === "h" ? "صعب" : "عادي"; }

  /* deck of question pairs for the chosen level, avoiding the last 3 matches where possible */
  function buildDeck(diff, need) {
    var all = [];
    BCATS.forEach(function (c) {
      (BANK[c.id] || []).forEach(function (s, i) {
        var p = s.split("|"); if (p.length !== 3) return;
        if (diff === "mix" || p[0] === diff) all.push({ id: c.id + ":" + i, c: c.id, d: p[0], q: p[1], lq: p[2] });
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
    var n = BCATS.reduce(function (a, c) { return a + BANK[c.id].filter(function (s) { return cf.diff === "mix" || s.charAt(0) === cf.diff; }).length; }, 0);
    Y.show("set_liar",
      '<div class="top"><button class="ic" data-a="toPlayers" aria-label="رجوع">➜</button><h1 class="disp">مين الكداب؟</h1><span class="ic ghost"></span></div><div class="scroll">' +
      '<div class="card howcard"><h3>📜 إزاي نلعب</h3><ol class="steps"><li>كل واحد ياخد الموبايل لوحده ويشوف سؤاله في السر.</li><li>الكل سؤالهم واحد.. إلا الكداب سؤاله مختلف شوية (وممكن ميعرفش إنه الكداب!).</li><li>كل واحد يقول إجابته واتناقشوا، وبعدين صوّتوا في السر على الكداب.</li></ol></div>' +
      '<div class="card"><h3>🏁 عدد الجولات</h3><div class="step"><button data-a="l_rounds" data-v="1">+</button><span class="val disp" id="lrv">' + cf.rounds + '</span><button data-a="l_rounds" data-v="-1">−</button></div></div>' +
      '<div class="card"><h3>🎚 الصعوبة <span class="mut sm" style="margin-inline-start:auto;font-weight:600">' + n + ' سؤال</span></h3><div class="seg four">' + DIFFS.map(function (d) { return '<button data-a="l_diff" data-v="' + d[0] + '" class="' + (cf.diff === d[0] ? "on" : "") + '">' + d[1] + "</button>"; }).join("") + "</div>" +
      '<p class="mut sm" style="margin-top:8px">' + (cf.diff === "e" ? "سؤال الكداب بعيد شوية.. إجابته غالبًا هتبان." : cf.diff === "h" ? "السؤالين قريبين جدًا.. الكداب هيعرف يستخبى." : cf.diff === "mix" ? "خليط من كل المستويات." : "توازن بين السهل والصعب.") + "</p></div>" +
      '<div class="card"><h3>⏳ وقت النقاش</h3><div class="seg five">' + TALKS.map(function (t) { return '<button data-a="l_talk" data-v="' + t + '" class="' + (cf.talk === t ? "on" : "") + '">' + (t ? (t >= 60 && t % 60 === 0 ? t / 60 + "<small>دقيقة</small>" : t + "<small>ثانية</small>") : "∞<small>مفتوح</small>") + "</button>"; }).join("") + "</div></div>" +
      '<div class="card"><h3>🏆 النقط</h3><p class="sm">لو الكداب اتكشف: كل واحد صوّت عليه ياخد <b class="gold">100</b>.<br>لو نجا: الكداب ياخد <b class="gold">300</b>.<br>تعادل؟ نقاش وتصويت إضافي، ولو التعادل فضل محدش ياخد نقط اكتشاف.</p></div>' +
      '</div><button class="btn red" data-a="l_start">ابدأ الجولة 🤥</button>', "", Y.cur() === "set_liar");
  }

  /* ---------- match ---------- */
  function start() {
    var ids = S.players.map(function (p) { return p.id; });
    if (ids.length < 3) { Y.toast("مين الكداب محتاجة 3 لاعيبة على الأقل"); Y.players(); return; }
    clearT();
    L = { round: 0, total: cf.rounds, talk: cf.talk, order: ids, scores: {}, deck: buildDeck(cf.diff, cf.rounds), di: 0, used: [], prevLiar: null, phase: "", saved: false };
    ids.forEach(function (id) { L.scores[id] = 0; });
    AU.preload(["reveal", "pass", "vote", "drumroll", "eliminate", "tie", "evil", "win", "round_start", "tick", "tock", "mystery"]);
    try { navigator.wakeLock && navigator.wakeLock.request("screen").catch(function () { }); } catch (e) { }
    nextRound();
  }
  function nextRound() {
    clearT();
    L.round++; L.i = 0; L.votes = {}; L.pick = null; L.runoff = null; L.tieRun = 0; L.res = null;
    if (L.di >= L.deck.length) L.di = 0;
    L.pair = L.deck[L.di++]; if (L.used.indexOf(L.pair.id) < 0) L.used.push(L.pair.id);
    var cands = L.order.filter(function (id) { return id !== L.prevLiar || L.order.length < 3; });
    L.liar = window.__liarPick && L.order.indexOf(window.__liarPick) >= 0 ? window.__liarPick : cands[Math.floor(Math.random() * cands.length)];
    L.prevLiar = L.liar;
    L.starter = L.order[Math.floor(Math.random() * L.order.length)];
    L.phase = "intro";
    var c = catOf(L.pair.c);
    Y.show("l_intro", top(rlabel()) + '<div class="grow center" style="gap:12px"><div class="mut" style="font-size:22px;font-weight:700">الجولة</div>' +
      '<div class="disp" style="font-size:120px;line-height:.9;color:#fff;text-shadow:0 0 30px var(--pink),0 0 80px var(--violet)">' + L.round + "</div>" +
      '<div class="row" style="justify-content:center"><span class="pill cy">' + c.icon + " " + c.name + '</span><span class="pill">' + dname(L.pair.d) + "</span></div>" +
      '<p class="mut" style="max-width:300px">في واحد فيكم سؤاله مختلف.. ومحدش عارف مين — ولا حتى هو نفسه!</p></div>' +
      '<button class="btn red pulse" data-a="l_deal">وزّع الأسئلة 🤫</button>');
    AU.play("round_start"); AU.music("mystery");
  }
  function handoff(id, label, line, btn, action) {
    var p = P(id);
    return top(label) + '<div class="grow center" style="gap:10px"><div class="mut" style="font-size:20px;font-weight:700">ادّي الموبايل لـ</div>' + av(p.av, "xl") +
      '<div class="disp" style="font-size:44px;line-height:1.1">' + esc(p.name) + '</div><div class="pill cy">🙈 ' + line + "</div></div>" +
      '<button class="btn pulse" data-a="' + action + '">أنا ' + esc(p.name) + " — " + btn + "</button>";
  }
  function passQ() { L.phase = "pass"; Y.show("l_pass", handoff(L.order[L.i], "الأسئلة " + (L.i + 1) + " / " + L.order.length, "محدش غيره يبص على الشاشة", "اكشف سؤالي 👀", "l_show")); }
  function showQ() {
    var id = L.order[L.i], p = P(id), q = id === L.liar ? L.pair.lq : L.pair.q, last = L.i === L.order.length - 1;
    L.phase = "q";
    /* identical layout, sound and wording for everyone: the liar's screen gives nothing away */
    Y.show("l_q", top("الأسئلة " + (L.i + 1) + " / " + L.order.length) +
      '<div class="grow center"><div class="rolecard"><div class="mut sm">' + esc(p.name) + '، سؤالك هو</div><div style="font-size:64px;line-height:1.3">❓</div>' +
      '<div class="disp lq">' + esc(q) + '</div><p class="sm mut">فكّر في إجابتك ومتقولهاش دلوقتي.. ومتورّيش السؤال لحد.</p></div></div>' +
      '<button class="btn go" data-a="l_hide">' + (last ? "إخفاء السؤال وبدء النقاش" : "إخفاء السؤال وتسليم الموبايل") + "</button>");
    AU.play("reveal", { gap: 0 });
  }

  /* ---------- discussion (with optional timer) ---------- */
  var CIRC = 2 * Math.PI * 54;
  function talk(extra) {
    clearT(); L.phase = "talk";
    var runoff = L.runoff, timed = L.talk > 0;
    L.left = timed ? (runoff ? Math.min(60, L.talk) : L.talk) * 1000 : 0; L.full = L.left; L.paused = false; L.last = performance.now(); L.lastSec = -1;
    Y.show("l_talk", top(rlabel()) + '<div class="scroll"><div class="qcard"><div class="lead">🗣 ' + (runoff ? "نقاش إضافي — تعادل!" : "وقت النقاش") + "</div>" +
      (runoff ? '<div class="q" style="font-size:24px">التعادل بين ' + runoff.map(function (id) { return esc(P(id).name); }).join(" و ") + "</div><div class=\"mut sm\" style=\"margin-top:6px\">التصويت الجاي على دول بس</div>"
        : '<div class="q" style="font-size:24px">كل واحد يقول إجابته بصوت عالي</div><div class="mut sm" style="margin-top:6px">يبدأ <b style="color:#fff">' + esc(P(L.starter).name) + "</b> ويلف الدور.. وبعدين اتناقشوا: إجابة مين غريبة؟</div>") + "</div>" +
      '<div class="grow center">' + (timed ? '<div class="ring" id="lring"><svg viewBox="0 0 120 120"><circle class="tr" cx="60" cy="60" r="54"/><circle class="pr" id="lpr" cx="60" cy="60" r="54" stroke-dasharray="' + CIRC + '" stroke-dashoffset="0"/></svg><div class="t disp" id="ltt">' + Math.ceil(L.left / 1000) + "</div></div>"
        : '<div class="disp" style="font-size:96px;line-height:1;color:var(--cyan);text-shadow:0 0 30px var(--cyan)">∞</div><div class="mut">نقاش مفتوح.. خدوا وقتكم</div>') + "</div></div>" +
      (timed ? '<button class="btn sec" data-a="l_more">⏱ +30 ثانية</button>' : "") +
      '<button class="btn red" id="lvote" data-a="l_vote">🗳 نبدأ التصويت</button>', "", !!extra);
    if (timed) tmr = setInterval(stepTalk, 200);
  }
  function stepTalk() {
    if (!L || L.phase !== "talk") return;
    var now = performance.now(), dt = Math.min(1000, now - L.last); L.last = now;
    if (L.paused || document.hidden || L.left <= 0) return;
    L.left = Math.max(0, L.left - dt);
    var sec = Math.ceil(L.left / 1000), pr = $("#lpr"), tt = $("#ltt");
    if (pr) pr.setAttribute("stroke-dashoffset", String(CIRC * (1 - L.left / L.full)));
    if (sec !== L.lastSec) {
      L.lastSec = sec; if (tt) tt.textContent = sec;
      if (sec <= 10 && sec > 0) { AU.play(sec % 2 ? "tick" : "tock", { gap: 0, vol: 0.7 }); if (sec <= 5) { var r = $("#lring"); if (r) r.classList.add("warn"); } }
    }
    if (L.left <= 0) {
      clearInterval(tmr); tmr = null; AU.play("tie", { gap: 0 }); Y.vib([80, 40, 80]);
      var b = $("#lvote"); if (b) { b.classList.add("pulse"); b.innerHTML = "⏰ الوقت خلص — نبدأ التصويت"; }
    }
  }

  /* ---------- secret vote ---------- */
  function voters() { return L.order; }
  function passVote() { L.phase = "vpass"; L.pick = null; Y.show("l_vpass", handoff(voters()[L.i], "التصويت " + (L.i + 1) + " / " + voters().length, "التصويت سري.. خبّي الشاشة", "هصوّت 🗳", "l_ballot")); }
  function ballot(noAnim) {
    var me = voters()[L.i], pool = (L.runoff || L.order).filter(function (id) { return id !== me; });
    L.phase = "ballot";
    Y.show("l_ballot", top("التصويت " + (L.i + 1) + " / " + voters().length) + '<div class="scroll"><div class="qcard red"><div class="lead">🗳 ' + esc(P(me).name) + '، صوتك سر</div><div class="q">مين الكداب؟</div>' + (L.runoff ? '<div class="mut sm">تصويت الإعادة</div>' : "") + "</div>" +
      '<div class="pgrid ' + (pool.length <= 6 ? "big" : "") + '" style="margin-top:0">' + pool.map(function (id) { var p = P(id); return '<button class="pb vote ' + (L.pick === id ? "on" : "") + '" data-a="l_pick" data-v="' + id + '">' + av(p.av) + "<span>" + esc(p.name) + "</span></button>"; }).join("") + "</div></div>" +
      '<button class="btn go" data-a="l_confirm"' + (L.pick ? "" : " disabled") + ">تأكيد التصويت ✔</button>", "", noAnim);
  }
  function allVoted() {
    L.phase = "wait";
    Y.show("l_wait", top(rlabel()) + '<div class="grow center" style="gap:12px"><div style="font-size:84px;line-height:1">🗳</div><div class="disp" style="font-size:38px">كل الأصوات اتسجلت</div><div class="mut">اتجمّعوا حوالين الموبايل..</div></div><button class="btn gold pulse" data-a="l_reveal">اكشف الكداب 🥁</button>');
  }
  function tally() {
    var c = {}, best = 0, lead = [];
    L.order.forEach(function (id) { var t = L.votes[id]; if (t) c[t] = (c[t] || 0) + 1; });
    for (var id in c) { if (c[id] > best) { best = c[id]; lead = [id]; } else if (c[id] === best) lead.push(id); }
    return { counts: c, lead: lead, n: best };
  }
  function suspense() {
    L.phase = "suspense";
    Y.overlay('<div class="center" style="gap:18px"><div class="drum">🥁</div><div class="disp" style="font-size:40px;text-shadow:0 0 24px var(--pink)">الكداب هو..</div></div>', "block");
    AU.play("drumroll", { gap: 0 });
    timerT = setTimeout(function () { timerT = null; Y.overlay(""); decide(); }, 2400);
  }
  function decide() {
    var t = tally();
    if (t.lead.length > 1 && L.tieRun === 0) {           /* first tie -> extra discussion + runoff vote */
      L.tieRun = 1; L.runoff = t.lead.slice(); L.phase = "tie";
      Y.show("l_tie", top(rlabel()) + '<div class="grow center" style="gap:10px"><div style="font-size:84px;line-height:1">⚖️</div><div class="disp" style="font-size:52px;color:var(--gold)">تعادل!</div>' +
        '<div class="row" style="justify-content:center;flex-wrap:wrap">' + t.lead.map(function (id) { return av(P(id).av, "lg"); }).join("") + "</div>" +
        '<div class="mut" style="font-size:19px">' + t.lead.map(function (id) { return esc(P(id).name); }).join(" و ") + " خدوا " + t.n + (t.n === 1 ? " صوت" : t.n === 2 ? " صوتين" : " أصوات") + ' كل واحد</div><div class="pill cy">نقاش إضافي وتصويت إعادة بينهم</div></div>' +
        '<button class="btn go" data-a="l_retalk">نرجع للنقاش 🗣</button>');
      AU.play("tie", { gap: 0 });
      return;
    }
    result(t);
  }
  function result(t) {
    var caught = t.lead.length === 1 && t.lead[0] === L.liar, stillTie = t.lead.length > 1, gain = {};
    if (caught) L.order.forEach(function (id) { if (L.votes[id] === L.liar) gain[id] = 100; });
    else gain[L.liar] = 300;
    for (var id in gain) L.scores[id] += gain[id];
    L.res = { caught: caught, tie: stillTie, accused: t.lead.length === 1 ? t.lead[0] : null, counts: t.counts, gain: gain };
    L.phase = "result";
    var lp = P(L.liar), acc = L.res.accused ? P(L.res.accused) : null;
    var head = caught ? '<div class="verdict disp ok" style="font-size:min(13vw,60px)">اتكشف!</div>'
      : '<div class="verdict disp no" style="font-size:min(13vw,60px)">' + (stillTie ? "التعادل فضل!" : "الكداب نجا!") + "</div>";
    var sub = caught ? "القرية.. قصدي الشلة كشفته 😎" : stillTie ? "مفيش نقط اكتشاف المرة دي.. والكداب كسب 300" : "اتهمتوا " + esc(acc.name) + " غلط.. والكداب كسب 300";
    Y.show("l_result", top(rlabel()) + '<div class="scroll"><div class="center" style="gap:4px">' + head + '<div class="mut">' + sub + "</div></div>" +
      '<div class="liarbox"><div class="row" style="gap:12px">' + av(lp.av, "lg") + '<div style="text-align:right;flex:1"><div class="mut sm">الكداب كان</div><b class="disp" style="font-size:32px;color:var(--bad)">' + esc(lp.name) + "</b></div>" + (gain[L.liar] ? '<span class="delta disp ok" dir="ltr">+300</span>' : "") + "</div>" +
      '<div class="qpair"><div><span class="pill gr">👥 سؤال الجماعة</span><p>' + esc(L.pair.q) + '</p></div><div><span class="pill rd">🤥 سؤال الكداب</span><p>' + esc(L.pair.lq) + "</p></div></div></div>" +
      '<div class="card"><h3>🗳 الأصوات</h3><div class="board">' + L.order.slice().sort(function (a, b) { return (t.counts[b] || 0) - (t.counts[a] || 0); }).map(function (id) {
        var p = P(id), v = L.votes[id] ? P(L.votes[id]) : null, g = gain[id] || 0;
        return '<div class="brow ' + (id === L.liar ? "thief" : "") + '">' + av(p.av, "sm") + "<b>" + esc(p.name) + ' <small class="mut">← ' + (v ? esc(v.name) : "—") + (L.votes[id] === L.liar ? " ✔" : "") + "</small></b>" +
          '<span class="sm mut">' + (t.counts[id] || 0) + ' 🗳</span><span class="sc disp ' + (g ? "" : "mut") + '" dir="ltr" style="font-size:20px;min-width:52px;text-align:left">' + (g ? "+" + g : "0") + "</span></div>";
      }).join("") + "</div></div></div>" +
      '<button class="btn go" data-a="l_board">لوحة النتايج 📊</button>');
    if (caught) { AU.play("eliminate", { gap: 0 }); Y.confetti(Y.C_OK, 140); Y.vib([60, 40, 160]); }
    else { AU.play("evil", { gap: 0 }); Y.vib([200, 80, 200]); }
  }
  function ranked() { return S.players.filter(function (p) { return p.id in L.scores; }).sort(function (a, b) { return L.scores[b.id] - L.scores[a.id]; }); }
  function board(hl) {
    var r = ranked(), best = L.scores[r[0].id];
    return '<div class="board">' + r.map(function (p, i) {
      var sc = L.scores[p.id], g = hl && hl[p.id];
      return '<div class="brow ' + (sc === best && sc > 0 ? "first " : "") + (g ? "hit" : "") + '" style="animation-delay:' + i * 0.05 + 's"><span class="rk disp">' + (i + 1) + "</span>" + av(p.av, "sm") + "<b>" + esc(p.name) + "</b>" + (g ? '<span class="sm" style="color:var(--ok)" dir="ltr">+' + g + "</span>" : "") + '<span class="sc disp">' + sc + "</span></div>";
    }).join("") + "</div>";
  }
  function boardScreen() {
    L.phase = "board"; var last = L.round >= L.total;
    Y.show("l_board", top(rlabel()) + '<div class="center" style="gap:2px"><div style="font-size:44px">📊</div><div class="disp" style="font-size:34px">لوحة النتايج</div><div class="mut sm">بعد ' + L.round + " من " + L.total + " جولات</div></div>" +
      '<div class="scroll">' + board(L.res && L.res.gain) + "</div>" +
      '<button class="btn ' + (last ? "gold" : "go") + '" data-a="l_next">' + (last ? "النتيجة النهائية 🏆" : "الجولة الجاية ▶") + "</button>");
  }
  function saveHist() { if (L && !L.saved) { Y.pushHist(HIST, L.used); L.saved = true; } }
  function end() {
    clearT(); L.phase = "end"; saveHist(); AU.stopMusic(0.4);
    var r = ranked(), best = L.scores[r[0].id], w = r.filter(function (p) { return L.scores[p.id] === best; });
    Y.show("l_end", '<div class="center" style="gap:4px;padding-top:8px"><div style="font-size:54px;line-height:1;filter:drop-shadow(0 0 20px var(--gold))">🏆</div>' +
      '<div class="row" style="justify-content:center;flex-wrap:wrap">' + w.map(function (p) { return av(p.av, w.length > 2 ? "" : "lg"); }).join("") + "</div>" +
      '<div class="disp gold" style="font-size:38px;text-shadow:0 0 24px rgba(255,207,64,.7);text-wrap:balance">' + w.map(function (p) { return esc(p.name); }).join(" و ") + "</div>" +
      '<div class="mut">' + (w.length > 1 ? "تعادل على القمة" : "أشطر واحد في كشف الكدابين") + ' بـ <b class="gold">' + best + "</b> نقطة</div></div>" +
      '<div class="scroll">' + board() + '</div><button class="btn go" data-a="l_again">ماتش جديد 🔁</button><button class="btn sec" data-a="home">الرئيسية</button>');
    AU.play("win", { gap: 0 }); Y.confetti(Y.C_GOLD.concat(Y.C_OK), 180);
  }
  function stop() { clearT(); saveHist(); L = null; }

  Y.register("liar", {
    name: "مين الكداب؟", desc: "كلكم سؤالكم واحد.. إلا واحد. اكشفوه من إجابته", art: ART, btn: "red", min: 3,
    minMsg: "مين الكداب محتاجة 3 لاعيبة على الأقل 🤥",
    how: [
      ["🤫", "سؤال سري", "الموبايل بيلف على الكل، وكل واحد يشوف سؤاله لوحده. كلكم نفس السؤال.. إلا الكداب، سؤاله مختلف شوية — وممكن ميعرفش إنه الكداب!"],
      ["🗣", "النقاش", "كل واحد يقول إجابته بصوت عالي، وبعدين اتناقشوا: مين إجابته مش راكبة على السؤال؟"],
      ["🗳", "التصويت السري", "كل واحد يصوّت لوحده على اللي شاكك فيه، ومحدش يقدر يصوّت لنفسه. النتيجة مش بتظهر غير لما الكل يصوّت."],
      ["🏆", "النقط", "اتكشف الكداب؟ كل اللي صوّتوا عليه ياخدوا 100. نجا؟ ياخد هو 300. التعادل يعمل نقاش وتصويت إعادة."]
    ],
    openSettings: settings,
    isActive: function () { return !!L; }, atEnd: function () { return !!L && L.phase === "end"; },
    pause: function () { if (L && L.phase === "talk") L.paused = true; },
    resume: function () { if (L && L.phase === "talk") { L.paused = false; L.last = performance.now(); } },
    stop: stop,
    actions: {
      l_rounds: function (v) { cf.rounds = Math.max(1, Math.min(15, cf.rounds + +v)); Y.persist(); $("#lrv").textContent = cf.rounds; },
      l_diff: function (v) { cf.diff = v; Y.persist(); settings(); },
      l_talk: function (v) { cf.talk = +v; Y.persist(); settings(); },
      l_start: function () { start(); return "quiet"; },
      l_deal: function () { if (L && L.phase === "intro") { L.i = 0; AU.play("pass", { gap: 0 }); passQ(); } return "quiet"; },
      l_show: function () { if (L && L.phase === "pass") showQ(); return "quiet"; },
      l_hide: function () {
        if (!L || L.phase !== "q") return "quiet";
        AU.play("pass", { gap: 0 }); L.i++;
        if (L.i < L.order.length) passQ(); else { L.i = 0; talk(); }
        return "quiet";
      },
      l_more: function () { if (L && L.phase === "talk" && L.talk > 0) { L.left += 30000; L.full = Math.max(L.full, L.left); var r = $("#lring"); if (r) r.classList.remove("warn"); if (!tmr) talkResume(); AU.play("turn", { gap: 0 }); } return "quiet"; },
      l_vote: function () { if (!L || L.phase !== "talk") return "quiet"; clearT(); L.votes = {}; L.i = 0; AU.play("pass", { gap: 0 }); passVote(); return "quiet"; },
      l_ballot: function () { if (L && L.phase === "vpass") ballot(); return "quiet"; },
      l_pick: function (v) {
        var me = L && voters()[L.i];
        if (!L || L.phase !== "ballot" || v === me || (L.runoff || L.order).indexOf(v) < 0) return;
        L.pick = v; ballot(true);
      },
      l_confirm: function () {
        if (!L || L.phase !== "ballot" || !L.pick) return "quiet";
        L.votes[voters()[L.i]] = L.pick; L.pick = null; AU.play("vote", { gap: 0 }); Y.vib(30); L.i++;
        if (L.i < voters().length) passVote(); else allVoted();
        return "quiet";
      },
      l_reveal: function () { if (L && L.phase === "wait") suspense(); return "quiet"; },
      l_retalk: function () { if (L && L.phase === "tie") talk(); return "quiet"; },
      l_board: function () { if (L && L.phase === "result") boardScreen(); return "quiet"; },
      l_next: function () { if (!L || L.phase !== "board") return "quiet"; if (L.round >= L.total) end(); else nextRound(); return "quiet"; },
      l_again: function () { stop(); start(); return "quiet"; }
    }
  });
  function talkResume() { L.last = performance.now(); tmr = setInterval(stepTalk, 200); var b = $("#lvote"); if (b) { b.classList.remove("pulse"); b.innerHTML = "🗳 نبدأ التصويت"; } }
  window.__ytm.liar = function () { return L; };
})();
