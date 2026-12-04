"""End-to-end tests for «مين الكداب؟» and «الممنوع من الكلام» (mobile-size headless Chromium, fake clock)."""
import sys, pathlib, json
from playwright.sync_api import sync_playwright
R = pathlib.Path(sys.argv[1]); SHOT = R/"tests/shots"; SHOT.mkdir(exist_ok=True)
errs = []; checks = []
def ok(name, cond, extra=""):
    checks.append((name, bool(cond))); print(("PASS " if cond else "FAIL ")+name, "" if cond and extra == "" else extra)
def A(pg, a, v=None):
    pg.locator(f'[data-a="{a}"]' + (f'[data-v="{v}"]' if v is not None else "")).first.click(force=True)
def scr(pg): return pg.evaluate("__ytm.screen()")
def L(pg, e): return pg.evaluate(f"(()=>{{const L=__ytm.liar();return {e}}})()")
def T(pg, e): return pg.evaluate(f"(()=>{{const T=__ytm.taboo();return {e}}})()")
def shot(pg, n, ms=600): pg.clock.run_for(ms); pg.screenshot(path=str(SHOT/f"{n}.png"))
def fits(pg): return pg.evaluate("[...document.querySelectorAll('.screen>*')].every(e=>{const r=e.getBoundingClientRect();return r.bottom<=innerHeight+1&&r.left>=-1&&r.right<=innerWidth+1})")
def set_players(pg, n):
    pg.evaluate(f"(()=>{{const s=__ytm.state;s.players.length=0;const N=['بيجاد','منة','كريم','سلمى','عمر','نور','يوسف','هنا','علي','ليلى','زياد','فرح'];for(let i=0;i<{n};i++)s.players.push({{id:'p'+i,name:N[i],av:i}});}})()")
def names(pg): return pg.evaluate("__ytm.state.players.map(p=>p.name)")

def liar_deal(pg):
    """walk the phone through every player; returns {pid: question text seen}, and the html skeleton of each screen"""
    seen, skel = {}, set()
    for pid in L(pg, "L.order"):
        assert scr(pg) == "l_pass", scr(pg)
        A(pg, "l_show"); assert scr(pg) == "l_q"
        seen[pid] = pg.inner_text(".lq")
        skel.add(pg.evaluate("document.querySelector('.rolecard').innerHTML.replace(document.querySelector('.lq').textContent,'Q').replace(/<div class=\"mut sm\">[^<]*<\\/div>/,'')"))
        A(pg, "l_hide")
    return seen, skel
def liar_vote(pg, choose):
    """choose(voter, options)->target. returns list of (voter, options)"""
    A(pg, "l_vote"); log = []
    for voter in L(pg, "L.order"):
        assert scr(pg) == "l_vpass", scr(pg); A(pg, "l_ballot")
        opts = pg.evaluate("[...document.querySelectorAll('.pb.vote')].map(b=>b.dataset.v)")
        assert pg.locator('[data-a="l_confirm"]').is_disabled()
        A(pg, "l_pick", choose(voter, opts)); A(pg, "l_confirm"); log.append((voter, opts))
    assert scr(pg) == "l_wait", scr(pg)
    return log
def reveal(pg): A(pg, "l_reveal"); pg.clock.run_for(2600)

with sync_playwright() as p:
    b = p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
    ctx = b.new_context(viewport={"width":390,"height":844}, device_scale_factor=2, has_touch=True, is_mobile=True, locale="ar-EG")
    pg = ctx.new_page(); pg.clock.install()
    pg.on("pageerror", lambda e: errs.append(str(e))); pg.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)
    pg.goto((R/"dist/single/index.html").as_uri()); pg.clock.run_for(600)

    # ---------- banks ----------
    bank = pg.evaluate("""(()=>{let lp=0,lv={e:0,n:0,h:0};for(const c in LIAR_Q)for(const s of LIAR_Q[c]){lp++;lv[s[0]]++}
      let tc=0,tv={e:0,n:0,h:0},bad=0;for(const c in TABOO)for(const s of TABOO[c]){tc++;tv[s[0]]++;const n=s.split('|').length-2;if(n<3||n>5)bad++}
      return {lp,lv,lc:LIAR_CATS.length,tc,tv,tcats:TABOO_CATS.length,bad}})()""")
    ok("liar bank >= 300 pairs, 3 levels, several categories", bank["lp"] >= 300 and min(bank["lv"].values()) >= 50 and bank["lc"] >= 6, bank)
    ok("taboo bank >= 500 cards, 3-5 forbidden words each, 3 levels", bank["tc"] >= 500 and bank["bad"] == 0 and min(bank["tv"].values()) >= 100 and bank["tcats"] >= 10, bank)
    isl = pg.evaluate("""({a:(QUESTIONS.islamic||[]).length, ac:CATEGORIES.some(c=>c.id==='islamic'), l:(LIAR_Q.islamic||[]).length, lc:LIAR_CATS.some(c=>c.id==='islamic'), t:(TABOO.islamic||[]).length, tc:TABOO_CATS.some(c=>c.id==='islamic'), total:Object.values(QUESTIONS).flat().length})""")
    ok("Islamic category in auction/bomb, liar and taboo banks", isl["ac"] and isl["lc"] and isl["tc"] and isl["a"] >= 40 and isl["l"] >= 30 and isl["t"] >= 80, isl)
    ok("v1.3 bank sizes: auction >= 640, liar >= 400, taboo >= 800", isl["total"] >= 640 and bank["lp"] >= 400 and bank["tc"] >= 800, (isl["total"], bank["lp"], bank["tc"]))
    ok("home lists the two new games", pg.locator(".g-liar").count() == 1 and pg.locator(".g-taboo").count() == 1)
    shot(pg, "60-home-5games")
    for g in ("liar", "taboo"):
        A(pg, "howto", g); k = 1
        while pg.locator('[data-a="howNext"]').count(): A(pg, "howNext"); k += 1
        A(pg, "closeOv"); ok(f"how-to for {g} (4 pages)", k == 4, k)

    # ================= LIAR =================
    set_players(pg, 2); A(pg, "play", "liar"); ok("liar needs 3 players", pg.locator('[data-a="toSettings"]').is_disabled())
    A(pg, "add"); pg.fill("#pname", "كريم"); A(pg, "saveP"); A(pg, "add"); pg.fill("#pname", "سلمى"); A(pg, "saveP")
    A(pg, "del", pg.evaluate("__ytm.state.players[3].id")); ok("add/remove players in liar flow", pg.evaluate("__ytm.state.players.length") == 3)
    set_players(pg, 5); A(pg, "toSettings"); ok("liar settings screen + instructions", scr(pg) == "set_liar" and pg.locator(".howcard").count() == 1)
    A(pg, "l_rounds", "-1"); A(pg, "l_rounds", "-1"); A(pg, "l_diff", "h"); A(pg, "l_talk", "60")
    st = pg.evaluate("__ytm.state.liar"); ok("liar settings saved (rounds/diff/talk)", st == {"rounds": 3, "diff": "h", "talk": 60}, st)
    shot(pg, "61-liar-settings")
    ids = pg.evaluate("__ytm.state.players.map(p=>p.id)")
    # round 1: liar caught
    pg.evaluate("window.__liarPick='p2'"); A(pg, "l_start"); ok("liar round intro", scr(pg) == "l_intro" and L(pg, "L.round") == 1)
    ok("hard level -> hard question pair", L(pg, "L.pair.d") == "h")
    shot(pg, "62-liar-intro"); A(pg, "l_deal"); shot(pg, "63-liar-pass")
    pair = L(pg, "[L.pair.q, L.pair.lq]")
    A(pg, "l_show"); shot(pg, "64-liar-question"); pg.locator('[data-a="exit"]').first.click(force=True); A(pg, "closeOv")
    A(pg, "l_hide")  # p0 done; continue the rest manually through helper (starts at p1)
    seen = {"p0": pair[0]}; skel = set()
    for pid in L(pg, "L.order")[1:]:
        A(pg, "l_show"); seen[pid] = pg.inner_text(".lq")
        skel.add(pg.evaluate("document.querySelector('.rolecard').innerHTML.replace(document.querySelector('.lq').textContent,'Q').replace(/<div class=\"mut sm\">[^<]*<\\/div>/,'')"))
        ok_txt = "الكداب" not in pg.inner_text(".screen"); A(pg, "l_hide")
        if not ok_txt: break
    ok("everyone got the group question except the liar", all(seen[i] == pair[0] for i in ids if i != "p2") and seen["p2"] == pair[1] and pair[0] != pair[1], seen)
    ok("liar's screen looks exactly like the others (no hint)", len(skel) == 1 and ok_txt)
    ok("discussion starts after the last player", scr(pg) == "l_talk")
    ok("the questions are NOT shown during discussion", pair[0] not in pg.inner_text(".screen") and pair[1] not in pg.inner_text(".screen"))
    shot(pg, "65-liar-talk", 3000)
    A(pg, "exit"); pg.clock.run_for(120000); ok("discussion timer pauses on the exit dialog", L(pg, "L.left") > 50000, L(pg, "L.left")); A(pg, "closeOv")
    pg.clock.run_for(60000); ok("discussion timer runs out", L(pg, "L.left") == 0 and "الوقت خلص" in pg.inner_text("#lvote"))
    A(pg, "l_more"); pg.clock.run_for(1200); ok("+30 seconds restarts the timer", 27000 < L(pg, "L.left") <= 30000, L(pg, "L.left"))
    log = liar_vote(pg, lambda v, o: "p2" if v != "p2" else "p0")
    ok("nobody can vote for himself", all(v not in o and len(o) == 4 for v, o in log))
    wt = pg.inner_text(".screen"); ok("no vote revealed before everyone voted", not any(n in wt for n in names(pg)))
    reveal(pg); ok("result screen", scr(pg) == "l_result" and L(pg, "L.res.caught") is True)
    txt = pg.inner_text(".screen"); ok("result reveals liar + both questions", "كريم" in pg.inner_text(".liarbox") and pair[0] in txt and pair[1] in txt)
    sc = L(pg, "L.scores"); ok("caught: each voter for the liar +100, liar 0", sc == {"p0": 100, "p1": 100, "p2": 0, "p3": 100, "p4": 100}, sc)
    shot(pg, "66-liar-caught", 900)
    A(pg, "l_board"); ok("scoreboard after the round", scr(pg) == "l_board"); shot(pg, "67-liar-board")
    A(pg, "l_next"); ok("round 2", L(pg, "L.round") == 2 and L(pg, "L.pair.id") != L(pg, "L.used[0]"))
    # round 2: wrong accusation -> liar +300
    pg.evaluate("window.__liarPick='p4'"); pg.evaluate("__ytm.liar().liar='p4'")
    A(pg, "l_deal"); liar_deal(pg)
    liar_vote(pg, lambda v, o: "p1" if v != "p1" else "p0"); reveal(pg)
    sc = L(pg, "L.scores"); ok("not caught: liar +300, nobody else", L(pg, "L.res.caught") is False and sc["p4"] == 400 and sc["p0"] == 100 and sc["p1"] == 100, sc)
    shot(pg, "68-liar-escaped", 900); A(pg, "l_board"); A(pg, "l_next")
    # round 3: tie -> runoff (restricted to tied players) -> still tie -> no detection points, liar +300
    pg.evaluate("__ytm.liar().liar='p0'"); before = L(pg, "Object.assign({},L.scores)")
    A(pg, "l_deal"); liar_deal(pg)
    cyc = {"p0": "p1", "p1": "p2", "p2": "p3", "p3": "p4", "p4": "p0"}
    liar_vote(pg, lambda v, o: cyc[v]); reveal(pg)
    ok("first tie -> tie screen + runoff", scr(pg) == "l_tie" and sorted(L(pg, "L.runoff")) == ids)
    shot(pg, "69-liar-tie"); A(pg, "l_retalk"); ok("extra discussion round (max 60s)", scr(pg) == "l_talk" and L(pg, "L.full") == 60000)
    liar_vote(pg, lambda v, o: cyc[v]); reveal(pg)
    sc = L(pg, "L.scores"); ok("tie again: no detection points, liar +300", L(pg, "L.res.tie") is True and L(pg, "L.res.caught") is False and sc["p0"] == before["p0"] + 300 and all(sc[k] == before[k] for k in sc if k != "p0"), (before, sc))
    A(pg, "l_board"); A(pg, "l_next"); ok("final screen after 3 rounds", scr(pg) == "l_end")
    sc = L(pg, "L.scores"); best = max(sc.values()); wn = [pg.evaluate(f"__ytm.state.players.find(p=>p.id==='{k}').name") for k, v in sc.items() if v == best]
    ok("liar winner = highest score", all(n in pg.inner_text(".screen .gold") for n in wn), (sc, wn))
    shot(pg, "70-liar-end", 1200)
    used = L(pg, "L.used"); ok("no question pair repeated inside the match", len(used) == len(set(used)) == 3)
    A(pg, "l_again"); ok("liar replay resets scores", L(pg, "L.round") == 1 and sum(L(pg, "L.scores").values()) == 0)
    ok("replay avoids last match's questions", L(pg, "L.pair.id") not in used)
    # runoff resolved
    A(pg, "l_deal"); pg.evaluate("__ytm.liar().liar='p3'"); liar_deal(pg)
    liar_vote(pg, lambda v, o: {"p0": "p3", "p1": "p3", "p2": "p1", "p3": "p1", "p4": "p0"}[v]); reveal(pg)
    ok("tie (p1 vs p3) -> runoff", scr(pg) == "l_tie" and sorted(L(pg, "L.runoff")) == ["p1", "p3"]); A(pg, "l_retalk")
    log = liar_vote(pg, lambda v, o: "p3" if "p3" in o else o[0]); reveal(pg)
    ok("runoff ballot only lists the tied players (minus yourself)", all(set(o) <= {"p1", "p3"} and v not in o for v, o in log), log)
    sc = L(pg, "L.scores"); ok("runoff decides: liar caught, his voters +100", L(pg, "L.res.caught") is True and sc["p3"] == 0 and sc["p0"] == 100 and sc["p1"] == 100, sc)
    A(pg, "exit"); A(pg, "exitYes"); ok("exit liar -> home, game cleared", scr(pg) == "home" and L(pg, "L") is None)
    # random liar: never the same player twice in a row
    pg.evaluate("delete window.__liarPick"); set_players(pg, 4); A(pg, "play", "liar"); A(pg, "toSettings"); A(pg, "l_rounds", "1"); A(pg, "l_start")
    pg.evaluate("__ytm.liar().total=99"); seq = [L(pg, "L.liar")]
    for _ in range(9):
        A(pg, "l_deal"); liar_deal(pg); liar_vote(pg, lambda v, o: o[0]); reveal(pg)
        if scr(pg) == "l_tie": A(pg, "l_retalk"); liar_vote(pg, lambda v, o: o[0]); reveal(pg)
        A(pg, "l_board"); A(pg, "l_next"); seq.append(L(pg, "L.liar"))
    ok("liar is random and never the same player twice in a row", len(set(seq)) >= 3 and all(a != b for a, b in zip(seq, seq[1:])), seq)
    # 12 players + small phone
    set_players(pg, 12); A(pg, "exit"); A(pg, "exitYes"); A(pg, "play", "liar"); A(pg, "toSettings"); A(pg, "l_start"); A(pg, "l_deal"); liar_deal(pg); A(pg, "l_vote"); A(pg, "l_ballot")
    shot(pg, "71-liar-ballot-12"); ok("12-player liar ballot fits", fits(pg))
    pg.set_viewport_size({"width":320,"height":568}); pg.clock.run_for(300); ok("liar ballot fits 320x568", fits(pg))
    A(pg, "exit"); A(pg, "exitYes"); set_players(pg, 5); A(pg, "play", "liar"); A(pg, "toSettings"); A(pg, "l_start"); A(pg, "l_deal"); A(pg, "l_show"); ok("liar question fits 320x568", fits(pg)); shot(pg, "72-liar-q-small", 300)
    A(pg, "exit"); A(pg, "exitYes"); pg.set_viewport_size({"width":390,"height":844})

    # ================= TABOO =================
    set_players(pg, 3); A(pg, "play", "taboo"); A(pg, "toSettings")
    ok("teams mode unavailable with 3 players -> solo", pg.evaluate("__ytm.state.taboo.mode") == "solo" and pg.locator(".teams").count() == 0)
    A(pg, "t_mode", "teams"); ok("teams refused below 4 players", pg.evaluate("__ytm.state.taboo.mode") == "solo")
    pg.clock.run_for(2000); ok("refusal toast disappears", pg.locator(".toast").count() == 0)
    A(pg, "toPlayers"); set_players(pg, 5); A(pg, "toSettings"); A(pg, "t_mode", "teams")
    tm = pg.evaluate("__ytm.state.taboo.teams"); ok("balanced teams for 5 players (3/2)", sorted([len(tm["A"]), len(tm["B"])]) == [2, 3] and set(tm["A"] + tm["B"]) == set(ids))
    splits = set()
    for _ in range(8): A(pg, "t_split"); t2 = pg.evaluate("__ytm.state.taboo.teams"); splits.add(tuple(sorted(t2["A"])))
    ok("re-split shuffles teams", len(splits) > 1)
    A(pg, "t_time", "30"); A(pg, "t_diff", "e"); A(pg, "t_forbid", "3"); A(pg, "t_rounds", "-1")
    st = pg.evaluate("__ytm.state.taboo"); ok("taboo settings saved", st["time"] == 30 and st["diff"] == "e" and st["forbid"] == 3 and st["rounds"] == 1 and st["penalty"] == "minus", st)
    shot(pg, "73-taboo-settings")
    tA, tB = st["teams"]["A"], st["teams"]["B"]
    A(pg, "t_start"); ok("turn 1: team A explainer, word hidden", scr(pg) == "t_ready" and T(pg, "T.cur.team") == "A" and T(pg, "T.cur.explainer") == tA[0] and T(pg, "T.card") is None)
    shot(pg, "74-taboo-ready"); A(pg, "t_go"); pg.clock.run_for(800); shot(pg, "75-taboo-count", 0); pg.clock.run_for(1600)
    ok("3-2-1 then live", scr(pg) == "t_live")
    ok("card: word + exactly 3 forbidden words, easy level", pg.locator(".tc-list li").count() == 3 and T(pg, "T.card.d") == "e")
    w1 = T(pg, "T.card.w"); A(pg, "t_ok"); A(pg, "t_ok")
    ok("double tap counts the answer once", T(pg, "T.scores.A") == 100 and T(pg, "T.log.length") == 1, T(pg, "T.log"))
    pg.clock.run_for(400); shot(pg, "76-taboo-live", 0)
    A(pg, "t_skip"); pg.clock.run_for(400); ok("skip = 0", T(pg, "T.scores.A") == 100)
    A(pg, "t_foul"); pg.clock.run_for(400); ok("forbidden word = -50 (minus mode)", T(pg, "T.scores.A") == 50 and T(pg, "T.scores.B") == 0)
    A(pg, "t_ok"); pg.clock.run_for(400)
    A(pg, "exit"); pg.clock.run_for(60000); ok("turn timer pauses on the exit dialog", scr(pg) == "t_live"); A(pg, "closeOv")
    pg.clock.run_for(31000); ok("time up -> turn summary", scr(pg) == "t_sum" and T(pg, "T.log[T.log.length-1].r") == "time")
    ok("time-up card scores 0", T(pg, "T.scores.A") == 150 and T(pg, "T.pts") == 150, T(pg, "T.scores"))
    words = T(pg, "T.log.map(l=>l.w)"); ok("every card used once in the turn", len(set(words)) == len(words) == 5)
    shot(pg, "77-taboo-summary", 900)
    A(pg, "t_next"); ok("turn 2: team B, its first player", T(pg, "T.cur.team") == "B" and T(pg, "T.cur.explainer") == tB[0])
    A(pg, "t_go"); pg.clock.run_for(2400); A(pg, "t_ok"); pg.clock.run_for(400); A(pg, "t_end")
    ok("'إنهاء الدور' ends the turn", scr(pg) == "t_sum" and T(pg, "T.scores.B") == 100)
    A(pg, "t_next"); ok("1 round x 2 teams -> final", scr(pg) == "t_end" and "البنفسجي" in pg.inner_text(".screen .gold"))
    shot(pg, "78-taboo-end-teams", 1200)
    used = T(pg, "T.used"); ok("no card repeated inside the match", len(used) == len(set(used)))
    A(pg, "t_again"); ok("replay resets", T(pg, "T.turn") == 0 and T(pg, "T.scores.A") == 0)
    A(pg, "exit"); A(pg, "exitYes")
    # rotation inside teams across rounds + end-turn penalty
    A(pg, "play", "taboo"); A(pg, "toSettings"); A(pg, "t_rounds", "1"); A(pg, "t_rounds", "1"); A(pg, "t_penalty")
    ok("penalty toggle -> forbidden word ends the turn", pg.evaluate("__ytm.state.taboo.penalty") == "end")
    A(pg, "t_start"); order = []
    for k in range(6):
        order.append(T(pg, "T.cur.explainer")); A(pg, "t_go"); pg.clock.run_for(2400)
        if k == 0: A(pg, "t_ok"); pg.clock.run_for(400); A(pg, "t_foul"); ok("forbidden word ends the turn (end mode)", scr(pg) == "t_sum" and T(pg, "T.scores.A") == 100)
        else: A(pg, "t_end")
        A(pg, "t_next")
    tA, tB = pg.evaluate("__ytm.state.taboo.teams")["A"], pg.evaluate("__ytm.state.taboo.teams")["B"]
    ok("explainers alternate teams and rotate inside each team", order == [tA[0], tB[0], tA[1], tB[1], tA[2 % len(tA)], tB[2 % len(tB)]], order)
    ok("3 rounds x 2 teams = 6 turns -> final", scr(pg) == "t_end")
    A(pg, "home")
    # solo mode
    set_players(pg, 4); A(pg, "play", "taboo"); A(pg, "toSettings"); A(pg, "t_mode", "solo"); A(pg, "t_penalty"); A(pg, "t_rounds", "-1"); A(pg, "t_rounds", "-1"); A(pg, "t_forbid", "5")
    A(pg, "t_start"); ex = T(pg, "T.cur.explainer"); A(pg, "t_go"); pg.clock.run_for(2400)
    ok("5 forbidden words shown", pg.locator(".tc-list li").count() == 5)
    left = T(pg, "T.left"); A(pg, "t_ok"); ok("solo: correct asks who guessed", pg.locator('.ov [data-a="t_by"]').count() == 3)
    opts = pg.evaluate("[...document.querySelectorAll('.ov [data-a=\"t_by\"]')].map(b=>b.dataset.v)")
    ok("explainer not in the guesser list", ex not in opts)
    shot(pg, "79-taboo-solo-pick", 400); pg.clock.run_for(5000); ok("timer paused while choosing", T(pg, "T.left") == left, (left, T(pg, "T.left")))
    A(pg, "t_by", opts[1]); pg.clock.run_for(400)
    sc = T(pg, "T.scores"); ok("first correct guesser gets 100 (explainer 0)", sc[opts[1]] == 100 and sc[ex] == 0, sc)
    A(pg, "t_ok"); A(pg, "closeOv"); pg.clock.run_for(400); ok("cancelling the picker scores nothing", T(pg, "T.scores")[opts[1]] == 100 and sum(T(pg, "T.scores").values()) == 100)
    A(pg, "t_foul"); pg.clock.run_for(400); ok("solo forbidden word: explainer -50", T(pg, "T.scores")[ex] == -50)
    A(pg, "t_end"); A(pg, "t_next"); ok("solo: next player explains", T(pg, "T.cur.explainer") == pg.evaluate("__ytm.state.players[1].id"))
    for k in range(3):
        A(pg, "t_go"); pg.clock.run_for(2400); A(pg, "t_end"); A(pg, "t_next")
    ok("solo: every player explains once per round -> final", scr(pg) == "t_end")
    shot(pg, "80-taboo-end-solo", 1200)
    # back button + small screens + 12 players
    A(pg, "home"); set_players(pg, 12); A(pg, "play", "taboo"); A(pg, "toSettings"); A(pg, "t_mode", "teams")
    tm = pg.evaluate("__ytm.state.taboo.teams"); ok("balanced teams for 12 (6/6)", len(tm["A"]) == 6 == len(tm["B"]))
    ok("12-player settings fit", fits(pg))
    A(pg, "t_start"); A(pg, "t_go"); pg.clock.run_for(2400)
    ok("android back during a turn asks to exit", pg.evaluate("__back()") is True and pg.locator(".ov .modal").count() == 1); A(pg, "closeOv")
    for w, h in [(320, 568), (360, 640), (375, 667), (430, 932)]:
        pg.set_viewport_size({"width": w, "height": h}); pg.clock.run_for(200)
        ok(f"taboo live screen fits {w}x{h}", fits(pg))
    shot(pg, "81-taboo-live-small", 0)
    pg.set_viewport_size({"width":390,"height":844})
    # reopen
    pg.reload(); pg.clock.run_for(500)
    ok("reopen: settings of both games kept", pg.evaluate("__ytm.state.liar.diff") == "h" and pg.evaluate("__ytm.state.taboo.mode") == "teams" and pg.evaluate("__ytm.state.taboo.forbid") == 5)
    ok("reopen lands on home with 5 games", scr(pg) == "home" and pg.locator(".gcard2").count() == 5)
    ctx.close(); b.close()
ok("no JS/console errors", not errs, errs[:5])
bad = [n for n, c in checks if not c]
print(f"\n{len(checks)-len(bad)}/{len(checks)} checks passed"); sys.exit(1 if bad else 0)
