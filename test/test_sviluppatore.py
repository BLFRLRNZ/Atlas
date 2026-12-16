"""La modalità sviluppatore di Atlas, con il ponte vero di Cosmos (apps-script/claude-ponte.gs del repository della console,
dalla versione 22) nel Google finto di quel repository (test/fake_pannello.js), con Claude finto.
Sette tocchi sulla versione in Impostazioni (dal terzo, quanti ne mancano); con l'archivio vuoto arrivano i dati di
esempio e le due persone di prova, Dirigenza e Dipendente, PIN 1234; l'assistente collegato con il codice sviluppatore
creato nella console (codice di un'impresa, codice sconosciuto, indirizzo e codice incollati insieme); la domanda arriva
a Claude con le regole di Atlas e si conta a parte; Dipendente vede il microfono grande, senza gli strumenti dei soldi,
e da lui la versione non si tocca; il codice cambiato nella console; scollegare; togliere e rimettere le persone di
prova; uscire dalla modalità; riaccenderla con gli esempi già caricati; registrando l'impresa le persone di prova se ne
vanno e l'assistente sviluppatore si spegne.
Si lancia con: python3 test/test_sviluppatore.py  (costruisce da sé una copia con CF_DEBUG=1, senza toccare index.html;
il repository della console accanto, o COSMOS=percorso)"""
import http.server, json, os, pathlib, re, socket, socketserver, subprocess, sys, threading, urllib.request
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
SHOTS = ROOT / "test" / "screenshot"; SHOTS.mkdir(exist_ok=True)
CAND = [os.environ.get("COSMOS", ""), ROOT.parent / "cosmos-tecnology-admin", ROOT.parent / "Cosmos-tecnology-admin", ROOT.parent / "barista-administration-"]
COSMOS = next((pathlib.Path(c) for c in CAND if c and (pathlib.Path(c) / "test" / "fake_pannello.js").exists()), None)
if not COSMOS:
    print("Serve il repository della console (Cosmos-tecnology-admin): accanto ad Atlas, o con COSMOS=percorso."); sys.exit(2)
if "SVILUPPO_K" not in (COSMOS / "apps-script" / "claude-ponte.gs").read_text(encoding="utf-8"):
    print("Il ponte di quel repository non ha ancora il codice sviluppatore (versione 22)."); sys.exit(2)
errors = []
def check(c, m):
    print(("ok   " if c else "FAIL ") + m)
    if not c: errors.append(m)

# la copia con le funzioni per guardare dentro (window.__cf), servita dalla memoria; index.html resta com'era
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
def libera():
    s = socket.socket(); s.bind(("127.0.0.1", 0)); n = s.getsockname()[1]; s.close(); return n
PP = libera(); BASE = f"http://127.0.0.1:{PP}"; PONTE = BASE + "/macros/s/PROVA/exec"
fake = subprocess.Popen(["node", str(COSMOS / "test" / "fake_pannello.js"), str(PP)], stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
assert fake.stdout.readline().strip() == "pronto"
def post(path, body): return json.loads(urllib.request.urlopen(urllib.request.Request(BASE + path, data=body.encode(), method="POST")).read())
def rpc(*args): return post("/__rpc", json.dumps({"fn": "pannello", "args": list(args)}))["r"]   # come la console, da proprietario
def stato(): return json.loads(urllib.request.urlopen(BASE + "/__state").read())
def testo(pg, sel): return pg.locator(sel).first.inner_text().replace(" ", " ").replace(" ", " ")
def toasts(pg): return " | ".join(pg.locator("#toast .toast").all_inner_texts()).replace(" ", " ")
def svuota(pg): pg.evaluate("document.getElementById('toast')?.replaceChildren()")
def shot(pg, n): pg.wait_for_timeout(450); pg.screenshot(path=str(SHOTS / f"{n}.png"))
def impostazioni(pg):
    pg.goto(URL + "#impostazioni"); pg.wait_for_selector("#v-impostazioni .setidx")
def sezione(pg):
    pg.goto(URL + "#impostazioni/sviluppo"); pg.wait_for_selector("#v-impostazioni[data-sez=sviluppo]")
def entra(pg, nome):   # «Chi lavora oggi?»: il nome, poi il PIN 1234 sul tastierino
    pg.wait_for_selector("#v-accesso .acc-p"); pg.locator("#v-accesso .acc-p", has_text=nome).click(); pg.wait_for_selector(".sheet .pin-pad")
    for k in "1234": pg.click(f".sheet [data-act=pin-k][data-v='{k}']")
    pg.wait_for_selector("#v-oggi")
def cambia_persona(pg):
    while pg.locator(".sheet").count(): pg.keyboard.press("Escape"); pg.wait_for_timeout(120)
    pg.click("#chiBtn"); pg.wait_for_selector(".sheet [data-act=acc-esci]"); pg.click(".sheet [data-act=acc-esci]"); pg.wait_for_selector("#v-accesso")
def chiedi(pg, domanda):   # l'assistente dal microfono in alto: la domanda scritta, poi la risposta (o l'errore)
    if not pg.locator(".sheet #ass-q").count(): pg.click("#assBtn"); pg.wait_for_selector(".sheet #ass-q")
    n = pg.locator(".sheet .ass-log .ass-ai:not(.ass-busy)").count()
    pg.fill(".sheet #ass-q", domanda); pg.press(".sheet #ass-q", "Enter")
    pg.wait_for_function(f"document.querySelectorAll('.sheet .ass-log .ass-ai:not(.ass-busy)').length > {n}", timeout=15000)
    return pg.locator(".sheet .ass-log .ass-ai:not(.ass-busy)").last.inner_text()
def chiamate_claude(n0): return [c for c in stato()["calls"][n0:] if "anthropic" in c.get("url", "")]

try:
    check(rpc("chiave", {"chiave": "sk-ant-api03-Buona0123456789abcdefghij-K7Qz"}).get("ok") is not False, "nella console: la chiave di Claude")
    DEV = rpc("sviluppo", {"fai": "crea"})["stato"]["sviluppo"]["codice"]
    check(re.fullmatch(r"DEV-[A-Z2-9]{4}-[A-Z2-9]{4}", DEV or "") is not None, f"nella console: il codice sviluppatore {DEV}")
    with sync_playwright() as p:
        try: b = p.chromium.launch()
        except Exception: b = p.chromium.launch(channel="chrome")
        ctx = b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, locale="it-IT", timezone_id="Europe/Rome")
        pg = ctx.new_page()
        pg.on("console", lambda m: m.type == "error" and errors.append("console: " + m.text))
        pg.on("pageerror", lambda e: errors.append("pageerror: " + str(e)))

        # ---------- sette tocchi sulla versione ----------
        pg.goto(URL); pg.wait_for_selector(".welcome")
        impostazioni(pg)
        check(pg.locator(".setidx [data-sez=sviluppo]").count() == 0 and pg.locator(".about .ver-tap").count() == 1, "all’inizio in Impostazioni non c’è Sviluppatore; in fondo la versione")
        pg.goto(URL + "#impostazioni/sviluppo"); pg.wait_for_selector("#v-impostazioni")
        check(pg.locator("#v-impostazioni .setidx").count() == 1 and pg.locator("[data-sez=sviluppo] #sviluppo").count() == 0, "l’indirizzo #impostazioni/sviluppo porta all’elenco, finché la modalità è spenta")
        svuota(pg)
        for i in range(2): pg.click(".ver-tap")
        check(pg.locator("#toast .toast").count() == 0, "due tocchi: niente")
        pg.click(".ver-tap")
        check("Ancora 4 tocchi per la modalità sviluppatore." in toasts(pg), "al terzo: «Ancora 4 tocchi»")
        for i in range(3): pg.click(".ver-tap")
        check(toasts(pg) == "Ancora un tocco per la modalità sviluppatore." and pg.locator("#toast .toast").count() == 1, "al sesto: «Ancora un tocco», e il conto alla rovescia non si accumula")
        shot(pg, "90-sviluppo-tocchi")
        pg.wait_for_timeout(1700); pg.click(".ver-tap")
        check(pg.evaluate("localStorage.getItem('cf-sviluppo')") is None, "fermarsi più di un secondo e mezzo fa ripartire il conto")
        for i in range(6): pg.click(".ver-tap")   # con quello di prima, sette di fila
        pg.wait_for_selector("#v-accesso .acc-p >> nth=1", timeout=15000)
        nomi = [x.replace("\n", " ") for x in pg.locator("#v-accesso .acc-p .m").all_inner_texts()]
        check(pg.evaluate("localStorage.getItem('cf-sviluppo')") == "1" and pg.evaluate("[...window.__cf.S.data.articoli.values()].filter(v => v.esempio).length") > 20,
              "al settimo: modalità sviluppatore, e con l’archivio vuoto i dati di esempio")
        check(nomi == ["Dipendente Magazzino", "Dirigenza Direzione"] and "PIN 1234" in testo(pg, "#sviluppo-pin") and "Dirigenza o Dipendente, PIN 1234" in toasts(pg),
              f"«Chi lavora oggi?»: Dirigenza e Dipendente, con il PIN 1234 ({nomi})")
        shot(pg, "91-sviluppo-chi-lavora")

        # ---------- Dirigenza: l'assistente da collegare ----------
        entra(pg, "Dirigenza")
        check((pg.locator("#chiBtn").get_attribute("aria-label") or "").startswith("Dirigenza, direzione") and pg.locator("#demo").count() == 1, "dentro come Dirigenza, con i dati di esempio")
        check(pg.locator("#sviluppo-nota").count() == 1 and pg.locator("#sviluppo-nota [data-act=svil-collega]").count() == 1, "in Oggi l’invito a collegare l’assistente")
        check(pg.locator("#assBtn").is_hidden(), "ancora niente microfono in alto")
        impostazioni(pg)
        riga = testo(pg, ".setidx [data-sez=sviluppo]")
        check("Sviluppatore" in riga and "Assistente da collegare · persone di prova, PIN 1234" in riga, f"in Impostazioni c’è Sviluppatore: «{riga}»")
        sezione(pg)
        check(pg.locator("#sviluppo [data-act=svil-collega]").count() == 1 and "Dirigenza (tu)" in testo(pg, "#sviluppo-persone") and "Dipendente" in testo(pg, "#sviluppo-persone")
              and "PIN 1234" in testo(pg, "#sviluppo-persone"), "Sviluppatore: il tasto per collegare l’assistente e le due persone, con il PIN")
        pg.click("#sviluppo [data-act=svil-collega]"); pg.wait_for_selector(".sheet [data-k=codice]")
        pg.fill(".sheet [data-k=url]", PONTE); pg.fill(".sheet [data-k=codice]", "AT-7KQ3-M9XT"); pg.click(".sheet [data-act=save]")
        pg.wait_for_function("document.querySelector('.sheet #ferr')?.textContent")
        check("codice di un cliente" in testo(pg, ".sheet #ferr"), "il codice di un’impresa: qui va quello sviluppatore")
        pg.fill(".sheet [data-k=codice]", "DEV-ZZZZ-ZZZZ"); pg.evaluate("document.querySelector('.sheet #ferr').textContent = ''"); pg.click(".sheet [data-act=save]")
        pg.wait_for_function("document.querySelector('.sheet #ferr')?.textContent")
        check("non riconosce questo codice" in testo(pg, ".sheet #ferr") and "ponte 22" in testo(pg, ".sheet #ferr"), "un codice DEV che il ponte non conosce: lo dice, con il ponte 22")
        pg.fill(".sheet [data-k=codice]", ""); pg.fill(".sheet [data-k=url]", f"{PONTE} {DEV.lower()}")
        check(pg.locator(".sheet [data-k=url]").input_value() == PONTE and pg.locator(".sheet [data-k=codice]").input_value() == DEV, "indirizzo e codice incollati insieme si dividono da soli")
        svuota(pg); pg.click(".sheet [data-act=save]"); pg.wait_for_selector(".sheet", state="detached")
        cfg = json.loads(pg.evaluate("localStorage.getItem('cf-sviluppo-ponte')") or "{}")
        check("Assistente collegato" in toasts(pg) and cfg.get("url") == PONTE and cfg.get("codice") == DEV and DEV in testo(pg, "#sviluppo") and pg.locator("#assBtn").is_visible(),
              "collegato: il codice resta in questo browser, e in alto compare il microfono")
        check(pg.evaluate("window.__cf.S.data.impostazioni.get('servizio')") is None and "sviluppo" not in json.dumps(pg.evaluate("[...window.__cf.S.data.impostazioni.values()].filter(x => x.id !== 'persone')")),
              "il collegamento non va nell’archivio né nel backup, e il servizio dell’impresa resta da attivare")
        svuota(pg); pg.evaluate("window.scrollTo(0, 0)"); shot(pg, "92-sviluppo-impostazioni")

        # ---------- la domanda, attraverso il ponte vero ----------
        n0 = len(stato()["calls"])
        r = chiedi(pg, "Quanto cemento abbiamo?")
        cl = chiamate_claude(n0)
        sy = " ".join(x.get("text", "") for x in (cl[-1]["body"].get("system") or [])) if cl else ""
        tools = [t["name"] for t in cl[-1]["body"].get("tools", [])] if cl else []
        check(len(cl) == 1 and "assistente di Atlas" in sy and "dati di esempio" in sy and "registra_ddt_interno" in tools and "prezzi" in tools, "la domanda arriva a Claude con le regole di Atlas, i dati di esempio e tutti gli strumenti della direzione")
        check("sacchi di Cemento" in r and pg.locator(".sheet .ass-log .hint", has_text="questo mese").count() == 0, "la risposta torna nella chat, senza «richieste rimaste»")
        st = stato()
        u = json.loads(st["props"].get("sviluppo|uso", "{}"))
        ult = st["sheets"]["Letture"][-1]
        check(u.get("n") == 1 and u.get("costo", 0) > 0 and ult[1] == "Sviluppo · Atlas" and ult[2] == "" and ult[3] == "sviluppo" and not [k for k in st["props"] if k.startswith("aiuto|")],
              "nel ponte si conta a parte: «Sviluppo · Atlas» nelle Letture, nessun cliente toccato")
        svuota(pg); shot(pg, "93-sviluppo-assistente")

        # ---------- Dipendente: il microfono grande, senza i soldi ----------
        cambia_persona(pg); entra(pg, "Dipendente")
        check(pg.locator(".op-voce .op-mic").count() == 1 and "Ciao Dipendente" in testo(pg, "#v-oggi h1"), "Dipendente: Oggi del magazzino con il microfono grande")
        shot(pg, "94-sviluppo-dipendente")
        n0 = len(stato()["calls"])
        pg.click(".op-sugg .dchip >> nth=1"); pg.wait_for_selector(".sheet .ass-log .ass-ai:not(.ass-busy)", timeout=15000)
        cl = chiamate_claude(n0); tools = [t["name"] for t in cl[-1]["body"].get("tools", [])] if cl else []
        check(len(cl) == 1 and "registra_ddt_interno" in tools and "prezzi" not in tools and "elimina" not in tools, "la sua domanda va a Claude senza gli strumenti di prezzi ed eliminazioni")
        while pg.locator(".sheet").count(): pg.keyboard.press("Escape"); pg.wait_for_timeout(120)
        pg.goto(URL + "#impostazioni"); pg.wait_for_selector("#v-impostazioni #chi-sei")
        check(pg.locator(".ver-tap").count() == 0 and pg.locator(".setidx").count() == 0, "da Dipendente la versione non si tocca, e Sviluppatore non c’è")

        # ---------- il codice cambiato nella console ----------
        cambia_persona(pg); entra(pg, "Dirigenza")
        DEV2 = rpc("sviluppo", {"fai": "crea"})["stato"]["sviluppo"]["codice"]
        r = chiedi(pg, "E il ferro da 12?")
        check("codice sviluppatore non vale più" in r and "Cosmos → Impostazioni → Sviluppatore" in r, "codice cambiato nella console: l’assistente lo dice, e dove prendere quello nuovo")
        pg.keyboard.press("Escape"); pg.wait_for_selector(".sheet", state="detached")
        sezione(pg); pg.click("#sviluppo [data-act=svil-collega]"); pg.wait_for_selector(".sheet [data-k=codice]")
        check(pg.locator(".sheet [data-k=url]").input_value() == PONTE and pg.locator(".sheet [data-k=codice]").input_value() == DEV, "«Cambia»: indirizzo e codice di prima già scritti")
        pg.fill(".sheet [data-k=codice]", DEV2); pg.click(".sheet [data-act=save]"); pg.wait_for_selector(".sheet", state="detached")
        r = chiedi(pg, "E il ferro da 12?")
        check("sacchi di Cemento" in r, "con il codice nuovo l’assistente risponde di nuovo")
        pg.keyboard.press("Escape"); pg.wait_for_selector(".sheet", state="detached")
        svuota(pg); pg.click("#sviluppo [data-act=svil-scollega]"); pg.wait_for_timeout(150)
        check("scollegato" in toasts(pg) and pg.locator("#assBtn").is_hidden() and pg.locator("#sviluppo [data-act=svil-collega].pri").count() == 1 and not pg.evaluate("localStorage.getItem('cf-sviluppo-ponte')"),
              "«Scollega»: via il codice da questo browser e il microfono")

        # ---------- togliere e rimettere le persone di prova ----------
        svuota(pg); pg.click("#sviluppo-persone [data-act=svil-togli-persone]"); pg.wait_for_timeout(250)
        check("tolte" in toasts(pg) and pg.locator("#v-accesso").count() == 0 and pg.locator("#sviluppo-persone [data-act=svil-persone]").count() == 1 and pg.evaluate("window.__cf.persone().length") == 0,
              "via le persone di prova: si torna all’accesso libero, com’era prima")
        pg.click("#sviluppo-persone [data-act=svil-persone]"); pg.wait_for_selector("#v-accesso .acc-p >> nth=1")
        check(pg.evaluate("window.__cf.devProva().length") == 2, "«Metti le persone di prova»: di nuovo Dirigenza e Dipendente, si sceglie chi entra")
        entra(pg, "Dirigenza")

        # ---------- uscire dalla modalità sviluppatore ----------
        sezione(pg); pg.click("[data-act=svil-esci]"); pg.wait_for_selector(".sheet [data-act=ask][data-v='1']"); svuota(pg); pg.click(".sheet [data-act=ask][data-v='1']")
        pg.wait_for_selector("#v-impostazioni .setidx")
        check("spenta" in toasts(pg) and pg.locator(".setidx [data-sez=sviluppo]").count() == 0 and pg.evaluate("window.__cf.persone().length") == 0 and pg.locator("#chiBtn").is_hidden()
              and not pg.evaluate("localStorage.getItem('cf-sviluppo')"), "uscita: niente più Sviluppatore né persone di prova, l’accesso libero; i dati di esempio restano")
        check(pg.evaluate("[...window.__cf.S.data.articoli.values()].filter(v => v.esempio).length") > 20, "i dati di esempio restano")

        # ---------- riaccesa con gli esempi già caricati; poi l'impresa registrata ----------
        for i in range(7): pg.click(".ver-tap")
        pg.wait_for_selector("#v-accesso .acc-p >> nth=1")
        check(pg.evaluate("window.__cf.devProva().length") == 2, "riaccesa: gli esempi c’erano già, tornano le due persone")
        entra(pg, "Dirigenza")
        sezione(pg); pg.click("#sviluppo [data-act=svil-collega]"); pg.wait_for_selector(".sheet [data-k=codice]")
        pg.fill(".sheet [data-k=url]", PONTE); pg.fill(".sheet [data-k=codice]", DEV2); pg.click(".sheet [data-act=save]"); pg.wait_for_selector(".sheet", state="detached")
        AT = rpc("aggiungi", {"nome": "Edilizia Morabito", "prodotto": "atlas", "piano": "mensile", "canone": "89", "inizio": "2026-12-16", "assistente": "no"})["codice"]
        pg.goto(URL + "#oggi"); pg.wait_for_selector("#demo"); pg.click("#demo [data-act=register]"); pg.wait_for_selector(".sheet [data-k=nome]")
        pg.fill(".sheet [data-k=url]", PONTE); pg.fill(".sheet [data-k=codice]", AT)
        pg.fill(".sheet [data-k=nome]", "Edilizia Morabito"); pg.fill(".sheet [data-k=piva]", "02345678901"); pg.fill(".sheet [data-k=indirizzo]", "Via Roma 12, Cittanova")
        pg.click(".sheet [data-act=save]"); pg.wait_for_selector(".steps", timeout=15000); pg.wait_for_timeout(300)
        check(pg.evaluate("window.__cf.persone().length") == 0 and pg.locator("#v-accesso").count() == 0 and pg.locator("#chiBtn").is_hidden(),
              "registrata l’impresa: via le persone di prova, si entra senza PIN come prima")
        check(not pg.evaluate("window.__cf.devAss()") and pg.locator("#assBtn").get_attribute("data-ic") == "chat", "e l’assistente sviluppatore si spegne: senza l’assistente nel piano c’è solo la chat Aiuto")
        sezione(pg)
        check("Risponde solo con i dati di esempio" in testo(pg, "#sviluppo") and "solo con i dati di esempio" in testo(pg, "#sviluppo-persone"), "in Sviluppatore lo dice: solo con i dati di esempio")
finally:
    fake.terminate()

print("\nTUTTO OK" if not errors else f"\n{len(errors)} ERRORI:\n- " + "\n- ".join(errors))
sys.exit(1 if errors else 0)
