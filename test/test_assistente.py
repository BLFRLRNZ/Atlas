"""L'assistente di Atlas in un browser vero, con i dati di esempio.
Il ponte di Cosmos è finto (risposte scritte qui, come le darebbe Claude attraverso il ponte): domande con gli strumenti
di lettura, una consegna preparata e confermata con un tocco, poi annullata; articolo nuovo e carico nella stessa
risposta (il carico vede l'articolo che non c'è ancora); un'unità che l'articolo non conosce; eliminare solo con il
tasto rosso; il tetto del mese; a mani libere con la voce (riconoscimento e sintesi del telefono finti): la domanda
detta, la risposta letta, il «sì» che conferma, «basta» che chiude. Poi l'anteprima su claude.ai: senza servizio,
l'assistente passa dalla capacità «sample» (finta anche lei), con la dettatura e la voce di Claude.
Si lancia con: python3 test/test_assistente.py  (costruisce da sé una copia con CF_DEBUG=1, senza toccare index.html)"""
import http.server, json, os, pathlib, re, socketserver, subprocess, sys, threading
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
SHOTS = ROOT / "test" / "screenshot"; SHOTS.mkdir(exist_ok=True)
errors = []
def check(c, m):
    print(("ok   " if c else "FAIL ") + m)
    if not c: errors.append(m)

# la copia con le funzioni per guardare dentro i dati (window.__cf), servita dalla memoria; index.html resta com'era
subprocess.run([sys.executable, str(ROOT / "build.py")], env={**os.environ, "CF_DEBUG": "1"}, check=True, capture_output=True)
DEBUG = (ROOT / "index.html").read_bytes()
subprocess.run([sys.executable, str(ROOT / "build.py")], check=True, capture_output=True)
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
    def do_GET(self):
        if self.path.split("?")[0] in ("/", "/index.html"):
            self.send_response(200); self.send_header("Content-Type", "text/html; charset=utf-8"); self.send_header("Content-Length", str(len(DEBUG))); self.end_headers(); self.wfile.write(DEBUG); return
        return super().do_GET()
srv = socketserver.TCPServer(("127.0.0.1", 0), lambda *a, **k: Q(*a, directory=str(ROOT), **k)); threading.Thread(target=srv.serve_forever, daemon=True).start()
URL = f"http://127.0.0.1:{srv.server_address[1]}/index.html"
PONTE = "https://ponte.prova/macros/s/PROVA/exec"

CODA, RICHIESTE = [], []   # le risposte di Claude da dare, una per giro; le richieste arrivate al ponte
PIANO = {"assistente": True, "aiuto": False}   # cosa dice il ponte del piano dell'impresa
SERVIZIO = {"stato": "attivo", "fase": "regola", "coperto": "2027-01-31", "entro": "2027-02-01", "giorni": -50, "prossimo": None, "sola": "", "primo": False, "gratis": False, "manuale": False}
def testo(t, rimaste=99): return {"ok": True, "contenuto": [{"type": "text", "text": t}], "fine": "end_turn", "tetto": 100, "rimaste": rimaste}
def usa(nome, inp, t="", id="tu_1"): return {"ok": True, "contenuto": ([{"type": "text", "text": t}] if t else []) + [{"type": "tool_use", "id": id, "name": nome, "input": inp}], "fine": "tool_use", "tetto": 100, "rimaste": 99}
def ponte(ctx):
    def r(route):
        q = route.request
        if q.method == "GET":
            j = {"ok": True, "cliente": "Impresa Prova", "bar": "Impresa Prova", "prodotto": "atlas", "versione": 18, "servizio": SERVIZIO, "avvisi": [], "contatto": "Cosmos · 0966 123456",
                 "assistenteTetto": 100, "assistenteRimaste": 100, "aiutoTetto": 30, "aiutoRimaste": 30, **PIANO}
        else:
            b = json.loads(q.post_data or "{}"); RICHIESTE.append(b)
            if b.get("cosa") != "assistente": j = {"ok": True}
            else: x = CODA.pop(0) if CODA else testo("Va bene."); j = x(b) if callable(x) else x
        route.fulfill(status=200, content_type="application/json", headers={"Access-Control-Allow-Origin": "*"}, body=json.dumps(j))
    ctx.route("https://ponte.prova/**", r)
# riconoscimento e sintesi della voce finti: la prova «parla» con __parla, e legge quello che l'app ha detto
VOCE = """
window.__voce = {parlato: [], rec: null, partiti: 0};
class FintoRec { start() { window.__voce.rec = this; window.__voce.partiti++; setTimeout(() => this.onstart && this.onstart(), 5); }
  stop() { const r = this; if (window.__voce.rec === r) window.__voce.rec = null; setTimeout(() => r.onend && r.onend(), 5); }
  abort() { const r = this; if (window.__voce.rec === r) window.__voce.rec = null; r.onerror && r.onerror({error: 'aborted'}); setTimeout(() => r.onend && r.onend(), 5); } }
window.SpeechRecognition = FintoRec; window.webkitSpeechRecognition = FintoRec;
window.__parla = t => { const r = window.__voce.rec; if (!r) return false; window.__voce.rec = null; const a = [{transcript: t}]; a.isFinal = true; r.onresult && r.onresult({results: [a]}); setTimeout(() => r.onend && r.onend(), 5); return true; };
window.SpeechSynthesisUtterance = class { constructor(t) { this.text = t; } };
Object.defineProperty(window, 'speechSynthesis', {configurable: true, value: {speaking: false, pending: false, paused: false, cancel() {}, resume() {}, getVoices() { return []; },
  speak(u) { if (String(u.text).trim()) window.__voce.parlato.push(u.text); setTimeout(() => u.onend && u.onend(), 15); }}});
"""
def attendi(pg, cond, ms=8000): pg.wait_for_function(cond, timeout=ms)
def chat(pg): return pg.locator(".sheet .ass-log").inner_text().replace(" ", " ").replace(" ", " ")
def docs(pg): return pg.evaluate("window.__cf.S.data.documenti.size")
def ultimo_tool_result(b):   # il risultato dello strumento che l'app manda al giro dopo
    c = b["messaggi"][-1]["content"]; return json.loads(c[-1]["content"]) if isinstance(c, list) and c and c[-1].get("type") == "tool_result" else None
def esempi(pg):   # l'impresa di esempio: si aspetta la fine (alla fine l'app torna su #oggi da sé)
    pg.goto(URL); pg.wait_for_selector(".welcome"); pg.click("[data-act=load-sample]")
    pg.wait_for_selector("#toast .toast:has-text('Ecco l’impresa di esempio')", timeout=30000); pg.wait_for_selector("#v-oggi #hero"); pg.wait_for_timeout(300)
def chiedi(pg, t):
    n = len(RICHIESTE); pg.fill("#ass-q", t); pg.press("#ass-q", "Enter")
    attendi(pg, "() => !window.__cf.AS.busy && document.querySelector('.sheet .ass-log')"); pg.wait_for_timeout(150)
    return RICHIESTE[n:]

try:
    with sync_playwright() as p:
        try: b = p.chromium.launch()
        except Exception: b = p.chromium.launch(channel="chrome")
        ctx = b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, locale="it-IT", timezone_id="Europe/Rome")
        ponte(ctx); ctx.add_init_script(VOCE)
        pg = ctx.new_page()
        pg.on("console", lambda m: m.type == "error" and errors.append("console: " + m.text))
        pg.on("pageerror", lambda e: errors.append("pageerror: " + str(e)))
        esempi(pg)
        check(pg.locator("#assBtn").is_hidden(), "senza il servizio attivo il pulsante dell'assistente non c'è")
        pg.goto(URL + "#impostazioni/servizio"); pg.click("#servizio [data-act=serv-attiva]"); pg.wait_for_selector(".sheet [data-k=codice]")
        pg.fill(".sheet [data-k=url]", PONTE); pg.fill(".sheet [data-k=codice]", "AT-PROV-A001"); pg.click(".sheet [data-act=save]"); pg.wait_for_selector(".sheet", state="detached")
        pg.goto(URL + "#oggi"); pg.wait_for_selector("#v-oggi"); pg.wait_for_timeout(300)
        check(pg.locator("#assBtn").is_visible(), "con il servizio attivo e l'assistente nel piano: il microfono in alto")

        # ---------- una domanda scritta: lo strumento di lettura gira sul telefono ----------
        pg.click(".fab"); pg.wait_for_selector(".qa.ass"); check("Chiedi all’assistente" in pg.locator(".qa.ass").inner_text(), "nel + c'è «Chiedi all’assistente»")
        pg.click(".qa.ass"); pg.wait_for_selector(".sheet .ass-intro")
        check(pg.locator(".sheet .ass-parla").is_visible() and pg.locator(".sheet .ass-sugg .dchip").count() >= 4 and pg.evaluate("!window.__cf.VC.on"), "la chat: «Tocca e parla», i suggerimenti, e non ascolta finché non lo chiedi")
        pg.wait_for_timeout(600); pg.screenshot(path=str(SHOTS / "50-assistente.png"))
        CODA[:] = [usa("giacenze", {"articolo": "cemento"}), lambda b: testo(f"In magazzino ci sono {ultimo_tool_result(b)['totale']['quantita']:g} sacchi di cemento.")]
        rr = chiedi(pg, "Quanto cemento abbiamo?")
        tr = ultimo_tool_result(rr[1]) if len(rr) > 1 else {}
        check(len(rr) == 2 and rr[0]["domanda"] is True and rr[1]["domanda"] is False and rr[0]["prodotto"] == "atlas" and rr[0]["codice"] == "AT-PROV-A001", "due giri al ponte: la domanda, poi il risultato dello strumento (conta una domanda sola)")
        check(tr.get("articolo") == "Cemento Portland 32,5 R" and tr["totale"]["unita"] == "sacchi" and any(x["luogo"] == "Magazzino centrale" for x in tr["per_luogo"]), f"lo strumento giacenze legge i dati veri: {json.dumps(tr, ensure_ascii=False)[:160]}")
        check("Magazzino centrale" in rr[0]["sistema"] and "Palazzina Via Roma 12" in rr[0]["sistema"] and "Guida dell’app" in rr[0]["sistema"] and any(t["name"] == "registra_ddt_interno" for t in rr[0]["strumenti"]),
              "a Claude: oggi, i luoghi, le regole, la guida e gli strumenti (lettura e azioni)")
        check("sacchi di cemento" in chat(pg) and pg.locator(".sheet .ass-righe .row").count() == 1, "la risposta e, sotto, la riga vera dell'articolo")

        # ---------- una consegna: il riepilogo, Conferma, il PDF, Annulla ----------
        n0 = docs(pg)
        CODA[:] = [usa("registra_ddt_interno", {"a": "Via Roma", "righe": [{"articolo": "cemento", "quantita": 1, "unita": "bancale"}]}), lambda b: testo("Ecco la consegna: un bancale di cemento alla Palazzina di Via Roma.")]
        rr = chiedi(pg, "Porta un bancale di cemento a Via Roma")
        tr = ultimo_tool_result(rr[1]) if len(rr) > 1 else {}
        card = pg.locator(".sheet .ass-prop.s-attesa")
        check(tr.get("pronto") is True and "DDT interno" in tr.get("riepilogo", "") and card.count() == 1 and docs(pg) == n0, "preparata e non scritta: il riepilogo da confermare")
        t = card.inner_text().replace(" ", " ").replace(" ", " ")
        check("Consegna in cantiere: DDT interno n." in t and "Da Magazzino centrale a Palazzina Via Roma 12, oggi" in t and "1 bancale di Cemento Portland 32,5 R (60 sacchi)" in t, f"parte da dove c'è il cemento, converte il bancale: «{t[:200]}»")
        pg.screenshot(path=str(SHOTS / "51-assistente-riepilogo.png"))
        pg.click(".sheet .ass-prop [data-act=ass-conferma]"); attendi(pg, "() => document.querySelector('.sheet .ass-prop.s-fatta')")
        nuovo = pg.evaluate("[...window.__cf.S.data.documenti.values()].sort((a, b) => b.creato - a.creato)[0]")
        check(docs(pg) == n0 + 1 and nuovo["tipo"] == "trasferimento" and nuovo["righe"][0]["qta"] == 60 and nuovo["righe"][0]["uDoc"] == "bancale", "confermato: il DDT interno c'è, 60 sacchi (scritto come 1 bancale)")
        check(pg.locator(".sheet .ass-prop.s-fatta [data-act=ass-pdf]").count() == 1 and pg.locator(".sheet .ass-prop.s-fatta [data-act=ass-annulla]").count() == 1, "fatto: «Scarica il PDF» e «Annulla»")
        pg.screenshot(path=str(SHOTS / "52-assistente-fatto.png"))
        CODA[:] = [lambda b: testo("Ok.") if "[App] confermato e fatto" in json.dumps(b["messaggi"][-1], ensure_ascii=False) else testo("NOTA MANCANTE")]
        chiedi(pg, "Grazie")
        check("NOTA MANCANTE" not in chat(pg), "alla domanda dopo, l'app dice a Claude cosa è stato confermato ([App] …)")
        chiedi(pg, "annulla")
        check(docs(pg) == n0 and "Annullato" in chat(pg) and pg.locator(".sheet .ass-prop.s-annullata").count() == 1, "«annulla» lo fa l'app: il DDT interno non c'è più")

        # ---------- articolo nuovo e carico nella stessa risposta; un'unità che non conosce ----------
        na = pg.evaluate("window.__cf.S.data.articoli.size"); n0 = docs(pg)
        CODA[:] = [{"ok": True, "contenuto": [{"type": "tool_use", "id": "a1", "name": "nuovo_articolo", "input": {"nome": "Rete porta intonaco", "unita": "rotoli", "categoria": "ferro"}},
                                           {"type": "tool_use", "id": "a2", "name": "registra_carico", "input": {"fornitore": "Edilmateriali", "numero": "7781", "righe": [{"articolo": "Rete porta intonaco", "quantita": 10, "prezzo": 18.5}]}}], "fine": "tool_use", "tetto": 100, "rimaste": 99},
                   lambda b: testo("Creo l'articolo e registro il carico." if all(json.loads(x["content"]).get("pronto") for x in b["messaggi"][-1]["content"]) else "ERRORE")]
        chiedi(pg, "È arrivato il DDT 7781 di Edilmateriali con 10 rotoli di rete porta intonaco a 18,50")
        t = chat(pg)
        check("ERRORE" not in t and "Nuovo articolo: Rete porta intonaco" in t and "Carico da Edilmateriali Sud S.r.l.: DDT n. 7781" in t and "10 rotoli di Rete porta intonaco, 18,50 € a rotolo" in t,
              "il carico vede l'articolo nuovo della stessa risposta (si confermano insieme)" + ("" if "ERRORE" not in t and "Nuovo articolo: Rete porta intonaco" in t and "Carico da Edilmateriali Sud S.r.l.: DDT n. 7781" in t and "10 rotoli di Rete porta intonaco, 18,50 € a rotolo" in t else f": «{t[-900:]}»"))
        pg.locator(".sheet .ass-prop.s-attesa [data-act=ass-conferma]").last.click(); attendi(pg, "() => document.querySelectorAll('.sheet .ass-prop.s-fatta').length >= 1 && !document.querySelector('.sheet .ass-prop.s-attesa')")
        check(pg.evaluate("window.__cf.S.data.articoli.size") == na + 1 and docs(pg) == n0 + 1, "confermati insieme: l'articolo e il carico")
        CODA[:] = [usa("registra_ddt_interno", {"a": "Scuola", "righe": [{"articolo": "Rete porta intonaco", "quantita": 2, "unita": "bancali"}]}), lambda b: testo(ultimo_tool_result(b).get("errore", "nessun errore"))]
        chiedi(pg, "Porta due bancali di rete alla scuola")
        check("non sa quanti rotoli fa un bancale" in chat(pg), "un'unità che l'articolo non conosce: lo strumento lo dice, e Claude chiede la conversione")

        # ---------- eliminare: solo il tasto rosso ----------
        n0 = docs(pg)
        CODA[:] = [usa("elimina", {"cosa": "documento", "numero": "7781", "tipo": "ddt_fornitore"}), lambda b: testo("Vuoi eliminarlo per sempre?")]
        chiedi(pg, "Elimina il DDT 7781")
        chiedi(pg, "sì")
        check(docs(pg) == n0 and "tasto rosso" in chat(pg), "«sì» non elimina: per eliminare per sempre si tocca il tasto rosso")
        pg.click(".sheet .ass-prop.del [data-act=ass-elimina]"); attendi(pg, "() => document.querySelector('.sheet .ass-prop.del.s-fatta')")
        check(docs(pg) == n0 - 1, "il tasto rosso elimina")

        # ---------- il tetto del mese ----------
        CODA[:] = [{"ok": False, "errore": "tetto", "tetto": 100, "rimaste": 0}]
        chiedi(pg, "Cosa va sistemato?")
        check("di questo mese sono finite (100)" in chat(pg) and pg.locator(".sheet [data-act=ass-riprova]").count() == 1, "le richieste finite: lo dice, con «Riprova»")
        pg.click(".sheet [data-act=ass-nuova]"); pg.wait_for_selector(".sheet .ass-intro")
        pg.keyboard.press("Escape"); pg.wait_for_selector(".sheet", state="detached")

        # ---------- a mani libere ----------
        n0 = docs(pg)
        pg.click("#assBtn"); pg.wait_for_selector(".sheet .ass-intro")
        attendi(pg, "() => window.__voce.rec && window.__cf.VC.stato === 'ascolto'")
        check(pg.locator(".sheet #ass-voce").is_visible() and "Ti ascolto" in pg.locator(".sheet #ass-voce").inner_text(), "un tocco sul microfono in alto: si apre e ascolta subito")
        check(pg.locator(".sheet").count() == 1, f"un foglio solo ({pg.locator('.sheet').count()})")
        pg.wait_for_timeout(600); pg.screenshot(path=str(SHOTS / "53-assistente-ascolta.png"))
        CODA[:] = [usa("registra_ddt_interno", {"a": "Villetta Morabito", "righe": [{"articolo": "malta", "quantita": 10, "unita": "sacchi"}]}), lambda b: testo("Porto 10 sacchi di malta alla Villetta Morabito.")]
        pg.evaluate("window.__parla('porta dieci sacchi di malta alla villetta morabito')")
        attendi(pg, "() => window.__voce.parlato.length >= 1 && window.__voce.rec")
        detto = pg.evaluate("window.__voce.parlato")
        check(detto[-1].startswith("Porto 10 sacchi di malta") and detto[-1].rstrip().endswith("Confermi?") and docs(pg) == n0, f"la risposta letta ad alta voce, con «Confermi?»; poi riascolta: {detto[-1]!r}")
        pg.evaluate("window.__parla('sì')"); attendi(pg, "() => document.querySelector('.sheet .ass-prop.s-fatta') && window.__voce.parlato.length >= 2 && window.__voce.rec")
        check(docs(pg) == n0 + 1 and pg.evaluate("window.__voce.parlato")[-1] == "Fatto.", "«sì» a voce conferma; risponde «Fatto.» e riascolta")
        pg.evaluate("window.__parla('basta')"); attendi(pg, "() => !window.__cf.VC.on")
        check(pg.locator(".sheet #ass-voce").is_hidden(), "«basta» spegne la voce")
        pg.keyboard.press("Escape"); pg.wait_for_selector(".sheet", state="detached")

        # ---------- chi è del magazzino: Oggi con la voce, l'assistente senza soldi ----------
        pg.evaluate("""async () => { const c = window.__cf;
          await c.salvaPersone([{id: 'p-anna', nome: 'Anna Lico', ruolo: 'direzione', ...await c.pinNuovo('1234')}, {id: 'p-mario', nome: 'Mario Labate', ruolo: 'magazzino', ...await c.pinNuovo('2580')}], {attivo: true});
          c.accRicorda('', false); c.bump(); }""")
        pg.wait_for_selector("#v-accesso"); pg.click("#v-accesso .acc-p:has-text('Mario')"); pg.wait_for_selector(".sheet .pin-pad")
        for c in "2580": pg.click(f".sheet .pin-k[data-v='{c}']")
        pg.wait_for_selector("#v-oggi.op-oggi .op-mic")
        check(pg.evaluate("window.__cf.AS.vista.length") == 0, "entrando un'altra persona, la conversazione con l'assistente riparte da capo")
        check(pg.locator(".op-sugg .dchip").count() == 3 and pg.locator(".op-azioni .op-az").count() == 4 and "€" not in pg.locator("#main").inner_text(), "Oggi del magazzino con l'assistente: il microfono grande, gli esempi, le quattro registrazioni")
        pg.wait_for_timeout(400); pg.screenshot(path=str(SHOTS / "67-oggi-voce.png"))
        CODA[:] = [usa("giacenze", {"articolo": "cemento"}), lambda b: testo("In magazzino ci sono dei sacchi di cemento.")]
        n = len(RICHIESTE); pg.click(".op-sugg .dchip >> nth=1"); attendi(pg, f"() => window.__cf.AS.vista.length >= 2 && !window.__cf.AS.busy"); pg.wait_for_timeout(200)
        rr = RICHIESTE[n:]; nomi = {t["name"] for t in rr[0]["strumenti"]} if rr else set()
        check(len(rr) == 2 and len(rr[0]["messaggi"]) == 1 and "Quanto ne abbiamo in magazzino?" in json.dumps(rr[0]["messaggi"][-1], ensure_ascii=False), "un esempio di Oggi: si apre l'assistente e la domanda parte")
        check(not nomi & {"prezzi", "consumi", "elimina", "archivia", "modifica_impresa", "chiudi_cantiere", "nuovo_luogo"} and {"giacenze", "registra_ddt_interno", "registra_carico"} <= nomi, "a Claude gli strumenti del magazzino: niente prezzi, consumi, eliminare, archiviare")
        check("Parli con Mario Labate (magazzino)" in rr[0]["sistema"] and "non vede prezzi" in rr[0]["sistema"], "a Claude: chi parla, e che non vede prezzi")
        tr = ultimo_tool_result(rr[1]) if len(rr) > 1 else {}
        check(tr.get("articolo", "").startswith("Cemento") and not any(re.search(r"euro|prezz|valor", k) for k in json.dumps(tr)) , f"il risultato dello strumento senza prezzi né valori: {json.dumps(tr, ensure_ascii=False)[:160]}")
        CODA[:] = [usa("prezzi", {"articolo": "cemento"}), lambda b: testo(ultimo_tool_result(b).get("errore", "nessun errore"))]
        chiedi(pg, "Quanto costa il cemento?")
        check("lo fa la direzione" in chat(pg), "uno strumento della direzione: rifiutato, e Claude lo dice")
        n0 = docs(pg)
        CODA[:] = [usa("registra_carico", {"fornitore": "Edilmateriali", "numero": "9001", "righe": [{"articolo": "cemento", "quantita": 10, "prezzo": 99}]}), lambda b: testo("Ecco l'arrivo.")]
        chiedi(pg, "È arrivato il DDT 9001 di Edilmateriali con 10 sacchi di cemento a 99 euro")
        card = pg.locator(".sheet .ass-prop.s-attesa").last.inner_text()
        check("€" not in card and "10 sacchi di Cemento" in card, f"il riepilogo dell'arrivo: senza prezzo («{card[:120]}»)")
        pg.locator(".sheet .ass-prop.s-attesa [data-act=ass-conferma]").last.click(); attendi(pg, "() => !document.querySelector('.sheet .ass-prop.s-attesa')")
        d = pg.evaluate("[...window.__cf.S.data.documenti.values()].sort((a, b) => b.creato - a.creato)[0]")
        check(docs(pg) == n0 + 1 and d["numero"] == "9001" and d["righe"][0].get("prezzo") is None and d["chiNome"] == "Mario Labate", "confermato: l'arrivo senza prezzo, registrato da Mario")
        pg.keyboard.press("Escape"); pg.wait_for_selector(".sheet", state="detached")
        pg.evaluate("async () => { const c = window.__cf; await c.salvaPersone(c.persone(), {attivo: false}); c.accRicorda('', false); c.bump(); }"); pg.wait_for_timeout(300)

        # ---------- senza l'assistente nel piano: la sola chat Aiuto ----------
        PIANO.update(assistente=False, aiuto=True)
        pg.reload(); pg.wait_for_selector("#v-oggi"); attendi(pg, "() => document.querySelector('#assBtn')?.dataset.ic === 'chat'")
        check(pg.locator("#assBtn").is_visible() and "Aiuto" in pg.locator("#assBtn").get_attribute("aria-label"), "solo Aiuto: in alto il fumetto dell'Aiuto, non il microfono")
        pg.click(".fab"); pg.wait_for_selector(".sheet .qgrid"); check(pg.locator(".qa.ass").count() == 0, "nel + non c'è l'assistente"); pg.keyboard.press("Escape"); pg.wait_for_selector(".sheet", state="detached")
        pg.click("#assBtn"); pg.wait_for_selector(".sheet #ass-q")
        check(pg.locator(".sheet .sh-head h2").inner_text().strip() == "Aiuto" and pg.locator(".sheet .ass-mic").count() == 0 and pg.evaluate("!window.__cf.VC.on"), "la chat Aiuto: senza microfono, non ascolta")
        CODA[:] = [testo("Tocca + e poi «Rientro dal cantiere».")]
        rr = chiedi(pg, "Come registro un rientro?")
        check(len(rr) == 1 and rr[0].get("modo") == "aiuto" and rr[0]["strumenti"] == [] and "Guida dell’app" in rr[0]["sistema"] and "Rientro dal cantiere" in chat(pg), "la domanda va al ponte come Aiuto: la guida, nessuno strumento")
        pg.keyboard.press("Escape"); pg.wait_for_selector(".sheet", state="detached")
        ctx.close()

        # ---------- l'anteprima su claude.ai: sample, dictation e tts finti ----------
        ctx2 = b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, locale="it-IT", timezone_id="Europe/Rome")
        ctx2.add_init_script("""
window.__cl = {chiamate: [], detto: [], dict: null};
const dict = {_p: null, _f: null, _s: null, onPartial(f) { this._p = f; }, onFinal(f) { this._f = f; }, onState(f) { this._s = f; },
  start() { window.__cl.partiti = (window.__cl.partiti || 0) + 1; if (window.__cl.nega) return Promise.reject({code: 'not_granted'}); window.__cl.dict = this; this._s && this._s({state: 'listening'}); return Promise.resolve(); }, stop() { this._s && this._s({state: 'idle', reason: 'stopped'}); return Promise.resolve(); }};
window.__detta = t => { const d = window.__cl.dict; if (!d) return false; d._p && d._p({text: t}); d._f && d._f({text: t}); d._s && d._s({state: 'idle', reason: 'stopped'}); return true; };
const tts = {speak(t) { if (window.__cl.ttsNo) return Promise.reject({code: 'not_granted'}); window.__cl.detto.push(t); return new Promise(r => setTimeout(r, 10)); }, stop() {}, onState() {}};
async function sample(input, o) {
  window.__cl.chiamate.push({input, tools: o.tools.map(t => t.name)});
  const q = input[input.length - 1].content;
  if (/cemento/.test(q)) { const r = await o.tools.find(t => t.name === 'registra_ddt_interno').execute({a: 'Scuola', righe: [{articolo: 'cemento', quantita: 5}]}); return {text: r.pronto ? 'Preparo 5 sacchi per la scuola.' : 'Errore: ' + r.errore}; }
  return {text: 'Ciao!'};
}
window.claude = {use: async n => n === 'sample' ? sample : n === 'dictation' ? dict : n === 'tts' ? tts : n === 'downloads' ? null : null};
""")
        p2 = ctx2.new_page(); p2.on("pageerror", lambda e: errors.append("anteprima: " + str(e)))
        esempi(p2)
        check(p2.locator("#assBtn").is_visible(), "anteprima: l'assistente c'è anche senza servizio (passa da «sample»)")
        n0 = p2.evaluate("window.__cf.S.data.documenti.size")
        p2.click("#assBtn"); p2.wait_for_selector(".sheet .ass-intro"); attendi(p2, "() => window.__cl.dict")
        check(p2.evaluate("window.__cf.VC.stato") == "ascolto", "anteprima: il microfono usa la dettatura di claude.ai")
        p2.evaluate("window.__detta('porta 5 sacchi di cemento alla scuola')")
        try: attendi(p2, "() => document.querySelector('.sheet .ass-prop.s-attesa') && window.__cl.detto.length >= 1")
        except Exception:
            print("DEBUG anteprima:", p2.evaluate("JSON.stringify({chiamate: window.__cl.chiamate.length, detto: window.__cl.detto, stato: window.__cf.VC.stato, busy: window.__cf.AS.busy, msg: window.__cf.AS.msg.length})"))
            print(p2.locator(".sheet").inner_text()[:800]); raise
        c = p2.evaluate("window.__cl.chiamate[0]")
        check(c["input"][0]["content"].startswith("Oggi è") and c["input"][-1]["content"].endswith("---\n\nporta 5 sacchi di cemento alla scuola") and "registra_ddt_interno" in c["tools"], "a «sample»: le istruzioni in testa, la frase detta, gli strumenti della pagina")
        try: attendi(p2, "() => window.__cf.VC.stato === 'tocca'", 3000)
        except Exception: pass
        check(p2.evaluate("window.__cl.detto")[-1].startswith("Preparo 5 sacchi") and p2.evaluate("window.__cf.VC.stato") == "tocca", f"la risposta con la voce di Claude; nell'anteprima poi si tocca il microfono ({p2.evaluate('window.__cf.VC.stato')}, {p2.evaluate('window.__cl.detto')})")
        p2.click(".sheet .ass-prop [data-act=ass-conferma]"); attendi(p2, "() => document.querySelector('.sheet .ass-prop.s-fatta')")
        check(p2.evaluate("window.__cf.S.data.documenti.size") == n0 + 1, "anteprima: confermato, il DDT interno c'è")
        p2.screenshot(path=str(SHOTS / "54-assistente-anteprima.png"))
        # chi guarda spegne la voce di Claude, poi dice no al microfono: si scrive e basta, senza richiederlo
        p2.evaluate("window.__cl.ttsNo = true"); p2.fill("#ass-q", "ciao"); p2.press("#ass-q", "Enter")
        attendi(p2, "() => !window.__cf.AS.busy && !document.querySelector('.sheet .ass-leggi')")
        check(p2.locator(".sheet .ass-leggi").count() == 0 and "Ciao!" in p2.locator(".sheet .ass-log").inner_text(), "voce di Claude spenta da chi guarda: la risposta resta scritta, sparisce «Lettura ad alta voce»")
        p2.evaluate("window.__cl.nega = true; document.getElementById('toast')?.replaceChildren()"); n = p2.evaluate("window.__cl.partiti")
        p2.click(".sheet .ass-mic"); p2.wait_for_selector("#toast .toast")
        check("Il microfono è spento per questa pagina" in p2.locator("#toast").inner_text() and not p2.evaluate("window.__cf.VC.on"), "microfono negato: lo dice, si scrive")
        p2.evaluate("document.getElementById('toast')?.replaceChildren()"); p2.click(".sheet .ass-mic"); p2.wait_for_selector("#toast .toast")
        check("Qui il microfono non c’è" in p2.locator("#toast").inner_text() and p2.evaluate("window.__cl.partiti") == n + 1, "e non lo richiede più")
        b.close()
finally:
    srv.shutdown()
print("\n" + ("TUTTO OK" if not errors else "ERRORI:\n" + "\n".join(errors)))
sys.exit(1 if errors else 0)
