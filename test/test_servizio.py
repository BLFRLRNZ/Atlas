"""Atlas e il servizio vero: il ponte di Cosmos (apps-script/claude-ponte.gs del repository della console) gira nel
Google finto di quel repository (test/fake_pannello.js). Attivazione registrando l'impresa (codice di un'altra app,
codice sconosciuto, codice giusto), anagrafica mandata al ponte, promemoria del primo canone, pagamento registrato nella
console, avvisi per le imprese di Atlas (non quelli dei bar) chiusi con la X, contatto dell'assistenza, sospeso a mano
(sola lettura) e di nuovo automatico, limitato (avviso rosso, l'app funziona), codice cambiato nella console, e
l'attivazione chiesta a chi ha già dei dati ma non il servizio.
Si lancia con: python3 test/test_servizio.py  (dopo build.py; il repository della console accanto, o COSMOS=percorso)"""
import datetime, http.server, json, os, pathlib, socket, socketserver, subprocess, sys, threading, urllib.request, zoneinfo
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
SHOTS = ROOT / "test" / "screenshot"; SHOTS.mkdir(exist_ok=True)
CAND = [os.environ.get("COSMOS", ""), ROOT.parent / "Barista-administration-", ROOT.parent / "barista-administration-", ROOT.parent / "blfrlrnz" / "barista-administration-"]
COSMOS = next((pathlib.Path(c) for c in CAND if c and (pathlib.Path(c) / "test" / "fake_pannello.js").exists()), None)
if not COSMOS:
    print("Serve il repository della console (Cosmos, Barista-administration-): accanto ad Atlas, o con COSMOS=percorso."); sys.exit(2)
errors = []
def check(c, m):
    print(("ok   " if c else "FAIL ") + m)
    if not c: errors.append(m)

class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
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
def riga(codice): return next((x for x in stato()["sheets"]["Bar"] if x[1] == codice), None)
OGGI = datetime.datetime.now(zoneinfo.ZoneInfo("Europe/Rome")).date()
iso = lambda d: d.isoformat()
giorni = lambda n: OGGI + datetime.timedelta(days=n)
MESI = ["gennaio", "febbraio", "marzo", "aprile", "maggio", "giugno", "luglio", "agosto", "settembre", "ottobre", "novembre", "dicembre"]
def data(d):   # come servData: 1° dicembre, 9 gennaio 2027
    s = f"{'1°' if d.day == 1 else d.day} {MESI[d.month - 1]}"
    return s if d.year == OGGI.year else f"{s} {d.year}"
def testo(pg, sel): return pg.locator(sel).inner_text().replace(" ", " ").replace(" ", " ")
def toast(pg):
    try: pg.wait_for_selector("#toast .toast", timeout=4000)
    except Exception: return ""
    return " | ".join(pg.locator("#toast .toast").all_inner_texts())
def svuota(pg): pg.evaluate("document.getElementById('toast')?.replaceChildren()")
def controlla(pg):   # Impostazioni → Il servizio → «Controlla adesso», poi Oggi
    pg.goto(URL + "#impostazioni/servizio"); pg.wait_for_selector("#servizio [data-act=serv-check]")
    svuota(pg); pg.click("#servizio [data-act=serv-check]"); pg.wait_for_selector("#servizio [data-act=serv-check]:not([disabled])")
    t = toast(pg); pg.goto(URL + "#oggi"); pg.wait_for_selector("#v-oggi"); pg.wait_for_timeout(150); return t
def shot(pg, n): pg.wait_for_timeout(500); pg.screenshot(path=str(SHOTS / f"{n}.png"))   # dopo il passaggio fra le viste

try:
    AT = rpc("aggiungi", {"nome": "Edilizia Morabito", "prodotto": "atlas", "piano": "mensile", "canone": "89", "inizio": iso(OGGI)})["codice"]
    BF = rpc("aggiungi", {"nome": "Bar Centrale", "piano": "mensile", "canone": "39", "inizio": iso(OGGI)})["codice"]
    check(AT.startswith("AT-") and BF.startswith("BF-"), f"nella console: un’impresa di Atlas ({AT}) e un bar di Hestia ({BF})")
    with sync_playwright() as p:
        try: b = p.chromium.launch()
        except Exception: b = p.chromium.launch(channel="chrome")
        ctx = b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, locale="it-IT", timezone_id="Europe/Rome")
        pg = ctx.new_page()
        pg.on("console", lambda m: m.type == "error" and errors.append("console: " + m.text))
        pg.on("pageerror", lambda e: errors.append("pageerror: " + str(e)))

        # ---------- registrando l'impresa si attiva il servizio ----------
        pg.goto(URL); pg.wait_for_selector(".welcome")
        pg.click("[data-act=register]"); pg.wait_for_selector(".sheet [data-k=codice]")
        pg.fill(".sheet [data-k=nome]", "Edilizia Morabito"); pg.fill(".sheet [data-k=piva]", "02345678901"); pg.fill(".sheet [data-k=indirizzo]", "Via Roma 12, Cittanova")
        pg.fill(".sheet [data-k=url]", PONTE); pg.fill(".sheet [data-k=codice]", BF)
        pg.click(".sheet [data-act=save]"); pg.wait_for_function("document.querySelector('.sheet #ferr')?.textContent")
        check("un’altra app (Hestia)" in testo(pg, ".sheet #ferr") and pg.locator(".welcome").count() == 1, "il codice di un bar: «è di un’altra app (Hestia)», e non si registra niente")
        pg.fill(".sheet [data-k=codice]", "AT-ZZZZ-ZZZZ"); pg.evaluate("document.querySelector('.sheet #ferr').textContent = ''")
        pg.click(".sheet [data-act=save]"); pg.wait_for_function("document.querySelector('.sheet #ferr')?.textContent")
        check("non è riconosciuto" in testo(pg, ".sheet #ferr"), "un codice che il servizio non conosce: non riconosciuto")
        pg.fill(".sheet [data-k=codice]", AT.lower())
        pg.click(".sheet [data-act=save]"); pg.wait_for_selector(".steps")
        check(testo(pg, "#bizName") == "Edilizia Morabito" and pg.locator(".fab").is_visible(), "codice giusto: impresa registrata, e si lavora")
        nota = testo(pg, "#serv-nota")
        check(nota.startswith("Primo canone") and "Va pagato oggi." in nota and "Senti chi ti ha installato Atlas." in nota, f"in Oggi il promemoria del primo canone: «{nota}»")
        shot(pg, "40-servizio-primo-canone")
        pg.wait_for_timeout(2500)   # l'anagrafica parte poco dopo la registrazione
        r = riga(AT)
        check(r[8] == "'02345678901" and r[12] == "Via Roma 12, Cittanova" and json.loads(r[18])["dati"]["piva"] == "02345678901", "nella console: partita IVA e sede arrivate dall’impresa")
        vis = json.loads(urllib.request.urlopen(BASE + "/__state").read())["props"].get("visto|" + AT)
        check(vis and json.loads(vis)["v"] == pg.evaluate("document.querySelector('meta[name=cantiere-versione]').content"), "il servizio sa quando Atlas si è fatto vivo, e con quale versione")

        # ---------- il pagamento registrato nella console ----------
        rpc("pagamento", {"codice": AT, "importo": "89", "fino": iso(giorni(30))})
        t = controlla(pg)
        check("Abbonamento in regola." in t and pg.locator("#serv-nota").count() == 0, f"pagato: in regola, sparisce il promemoria ({t})")
        pg.goto(URL + "#impostazioni/servizio"); pg.wait_for_selector("#servizio")
        s = testo(pg, "#servizio")
        check(f"Attivo per Edilizia Morabito, con il codice {AT}." in s and f"Abbonamento in regola fino al {data(giorni(30))}." in s and "Controllato oggi alle" in s, "Impostazioni → Il servizio: attivo, il codice, in regola fino a quando")
        shot(pg, "41-servizio-impostazioni")

        # ---------- gli avvisi: quelli per le imprese di Atlas e quelli per lei, non quelli dei bar ----------
        rpc("avviso", {"a": "tutti", "app": "atlas", "testo": "Lunedì mattina il servizio si aggiorna: Atlas funziona lo stesso."})
        rpc("avviso", {"a": "tutti", "app": "baristaflow", "testo": "Solo per i bar: nuova lettura delle etichette."})
        rpc("avviso", {"a": AT, "testo": "Mandaci la visura camerale, per favore.", "importante": True})
        rpc("impostazioni", {"contatto": "Luca · 333 1234567 · assistenza@cosmos.it"})
        pg.goto(URL + "#oggi"); pg.reload(); pg.wait_for_selector(".note.avviso")   # riaprendo l'app si chiede al servizio
        av = [x.replace(" ", " ") for x in pg.locator(".note.avviso").all_inner_texts()]
        check(len(av) == 2 and any("visura camerale" in x for x in av) and any("Lunedì mattina" in x for x in av) and not any("Solo per i bar" in x for x in av), f"in Oggi gli avvisi per Atlas e per l’impresa, non quelli dei bar: {av}")
        check(pg.locator(".note.avviso.bad", has_text="visura").count() == 1, "quello importante, in rosso")
        shot(pg, "42-servizio-avvisi")
        pg.locator(".note.avviso", has_text="Lunedì").locator("[data-act=avviso-letto]").click(); pg.wait_for_timeout(150)
        pg.reload(); pg.wait_for_selector(".note.avviso"); pg.wait_for_timeout(600)
        check(pg.locator(".note.avviso").count() == 1 and pg.locator(".note.avviso", has_text="Lunedì").count() == 0, "chiuso con la X, resta chiuso anche riaprendo l’app")
        pg.goto(URL + "#impostazioni"); pg.wait_for_selector("#aiuto")
        check(pg.locator("#aiuto a[href='tel:3331234567']").count() == 1 and pg.locator("#aiuto a[href^='mailto:assistenza@cosmos.it']").count() == 1, "Aiuto: chiamare o scrivere all’assistenza, dal contatto della console")

        # ---------- sospeso a mano: sola lettura ----------
        rpc("servizio", {"codice": AT, "modo": "sospeso"})
        controlla(pg)
        nota = testo(pg, "#serv-nota")
        check("Atlas è in sola lettura" in nota and "Il servizio è sospeso." in nota and "Per informazioni: Luca · 333 1234567" in nota, f"sospeso: «{nota}»")
        check(pg.evaluate("document.body.classList.contains('ro')") and not pg.locator(".fab").is_visible() and pg.locator(".qacts").count() == 0, "sola lettura: niente pulsanti per registrare")
        svuota(pg); pg.evaluate("const b = document.createElement('button'); b.dataset.act = 'new-carico'; document.body.append(b); b.click(); b.remove()")
        check("Atlas è in sola lettura" in toast(pg), "e se si prova lo stesso, lo dice")
        shot(pg, "43-servizio-sospeso")
        pg.goto(URL + "#impostazioni"); pg.wait_for_selector(".setidx")
        check("Atlas è in sola lettura" in testo(pg, ".setidx [data-sez=servizio]") and pg.locator(".setidx [data-sez=servizio] .av.red").count() == 1, "nelle Impostazioni, il servizio in rosso")
        rpc("servizio", {"codice": AT, "modo": "automatico"})
        controlla(pg)
        check(not pg.evaluate("document.body.classList.contains('ro')") and pg.locator(".fab").is_visible() and pg.locator("#serv-nota").count() == 0, "di nuovo automatico: si lavora come prima")

        # ---------- limitato: in ritardo da più di 10 giorni, l'app funziona con l'avviso rosso ----------
        pid = next(x[0] for x in stato()["sheets"]["Pagamenti"][1:] if x[2] == AT)
        rpc("togli-pagamento", {"id": pid})
        rpc("cliente", {"codice": AT, "nome": "Edilizia Morabito", "piano": "mensile", "canone": "89", "inizio": iso(giorni(-15))})
        controlla(pg)
        nota = testo(pg, "#serv-nota")
        check("Abbonamento scaduto" in nota and f"andava pagato entro il {data(giorni(-15))}." in nota and f"Dal {data(giorni(16))} l’app va in sola lettura." in nota, f"limitato: «{nota}»")
        check(pg.locator("#serv-nota.bad").count() == 1 and not pg.evaluate("document.body.classList.contains('ro')") and pg.locator(".fab").is_visible(), "in rosso, ma l’app funziona")
        shot(pg, "44-servizio-limitato")

        # ---------- il codice cambiato nella console: il vecchio non vale più, si mette il nuovo ----------
        AT2 = rpc("codice", {"codice": AT})["codice"]
        t = controlla(pg)
        check("non è riconosciuto" in t and pg.locator("#serv-nota").count() == 1, f"il codice vecchio: «non riconosciuto», e l’ultimo stato resta ({t})")
        pg.goto(URL + "#impostazioni/servizio"); pg.click("#servizio [data-act=serv-attiva]"); pg.wait_for_selector(".sheet [data-k=codice]")
        check(pg.locator(".sheet [data-k=url]").input_value() == PONTE and pg.locator(".sheet [data-k=codice]").input_value() == AT, "Cambia codice: indirizzo e codice di prima già scritti")
        pg.fill(".sheet [data-k=codice]", AT2); svuota(pg); pg.click(".sheet [data-act=save]"); pg.wait_for_selector(".sheet", state="detached")
        check("Servizio attivo: Edilizia Morabito." in toast(pg) and f"con il codice {AT2}." in testo(pg, "#servizio"), "con il codice nuovo il servizio torna attivo")

        # ---------- l'assistente acceso nella console, attraverso il ponte vero (Claude finto) ----------
        ponte18 = "atlas: {nome: 'Atlas', sigla: 'AT', cliente: 'impresa', assistente: true" in (COSMOS / "apps-script" / "claude-ponte.gs").read_text()   # dalla 22 anche «sviluppo: true»
        if ponte18:
            check(rpc("chiave", {"chiave": "sk-ant-api03-Buona0123456789abcdefghij-K7Qz"}).get("ok") is not False, "nella console: la chiave di Claude")
            rpc("pagamento", {"codice": AT2, "importo": "89", "fino": iso(giorni(30))})
            rpc("cliente", {"codice": AT2, "nome": "Edilizia Morabito", "piano": "mensile", "canone": "89", "inizio": iso(giorni(-15)), "assistente": "si"})
            controlla(pg)
            check(pg.locator("#assBtn").is_visible() and pg.locator("#assBtn").get_attribute("data-ic") == "mic", "acceso l’assistente nella console: in Atlas il microfono in alto")
            pg.click(".fab"); pg.wait_for_selector(".qa.ass"); pg.click(".qa.ass"); pg.wait_for_selector(".sheet #ass-q")
            n = len(stato()["calls"])
            pg.fill("#ass-q", "Quanto cemento abbiamo?"); pg.press("#ass-q", "Enter"); pg.wait_for_selector(".sheet .ass-log .ass-ai:not(.ass-busy)", timeout=15000)
            cl = [c for c in stato()["calls"][n:] if "anthropic" in c.get("url", "")]
            sy = " ".join(x.get("text", "") for x in (cl[-1]["body"].get("system") or [])) if cl else ""
            check(len(cl) == 1 and "assistente di Atlas" in sy and "Magazzino" in sy and any(t["name"] == "registra_ddt_interno" for t in cl[-1]["body"].get("tools", [])), "la domanda arriva a Claude con le regole di Atlas, i dati dell’impresa e gli strumenti")
            check("sacchi di Cemento" in testo(pg, ".sheet .ass-log"), "e la risposta torna nella chat di Atlas" + ("" if "sacchi di Cemento" in testo(pg, ".sheet .ass-log") else f": «{testo(pg, '.sheet .ass-log')[:300]}» chiamate {[c.get('url') for c in stato()['calls'][n:]]}"))
            pg.keyboard.press("Escape"); pg.wait_for_selector(".sheet", state="detached")
        else: print("(il ponte di quel repository non ha ancora l’assistente di Atlas: salto la prova)")

        # ---------- chi ha già i suoi dati ma non il servizio: sola lettura finché non lo attiva ----------
        ctx2 = b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, locale="it-IT", timezone_id="Europe/Rome"); p2 = ctx2.new_page()
        p2.on("pageerror", lambda e: errors.append("pageerror2: " + str(e)))
        p2.goto(URL + "#impostazioni/impresa"); p2.wait_for_selector("#cfg-nome")
        p2.fill("#cfg-nome", "Edilizia Morabito"); p2.click("#cfgForm [type=submit]"); p2.wait_for_timeout(300)
        p2.goto(URL + "#oggi"); p2.wait_for_selector("#attiva-servizio")
        check(p2.evaluate("document.body.classList.contains('ro')") and not p2.locator(".fab").is_visible(), "un’impresa con il nome ma senza servizio: in sola lettura, con l’invito ad attivarlo")
        shot(p2, "45-servizio-da-attivare")
        p2.goto(URL + "#impostazioni"); p2.wait_for_selector(".setidx")
        check("Da attivare" in testo(p2, ".setidx [data-sez=servizio]") and p2.locator("#attiva-servizio").count() == 1, "nelle Impostazioni: il servizio da attivare")
        p2.click("#attiva-servizio [data-act=serv-attiva]"); p2.wait_for_selector(".sheet [data-k=codice]")
        p2.fill(".sheet [data-k=url]", PONTE); p2.fill(".sheet [data-k=codice]", AT2); p2.click(".sheet [data-act=save]"); p2.wait_for_selector(".sheet", state="detached")
        p2.goto(URL + "#oggi"); p2.wait_for_selector("#v-oggi"); p2.wait_for_timeout(200)
        check(not p2.evaluate("document.body.classList.contains('ro')") and p2.locator(".fab").is_visible() and p2.locator("#attiva-servizio").count() == 0, "attivato: si registra di nuovo")
        b.close()
finally:
    fake.terminate(); srv.shutdown()
print("\n" + ("TUTTO OK" if not errors else "ERRORI:\n" + "\n".join(errors)))
sys.exit(1 if errors else 0)
