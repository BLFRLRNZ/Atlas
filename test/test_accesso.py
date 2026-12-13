"""Persone e PIN in un browser vero, con i dati di esempio.
La direzione accende l'accesso e aggiunge chi lavora in magazzino; poi «Chi lavora oggi?», il PIN (sbagliato e giusto),
l'app del magazzino senza prezzi né fatture (Oggi con le quattro registrazioni, Magazzino, articolo, cantiere, DDT,
fornitori, impostazioni), le azioni della direzione rifiutate, una consegna che ricorda chi l'ha fatta, i documenti degli
altri che non si correggono, il blocco dopo la pausa, «Ricordami», troppi PIN sbagliati, il PIN dimenticato della
direzione, e l'accesso spento. Si lancia con: python3 test/test_accesso.py"""
import http.server, json, os, pathlib, re, socketserver, subprocess, sys, threading
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
SHOTS = ROOT / "test" / "screenshot"; SHOTS.mkdir(exist_ok=True)
errors = []
def check(c, m):
    print(("ok   " if c else "FAIL ") + m)
    if not c: errors.append(m)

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

def testo(pg, sel="#main"): return pg.locator(sel).inner_text().replace(" ", " ").replace(" ", " ")
def senza_euro(pg, sel, cosa):
    t = testo(pg, sel); check("€" not in t, f"{cosa}: nessun euro" + ("" if "€" not in t else f" («{t[max(0, t.index('€') - 80):t.index('€') + 20]}»)"))
def vai(pg, h): pg.evaluate(f"location.hash = '{h}'"); pg.wait_for_timeout(350)
def toast(pg): return pg.locator("#toast").inner_text()
def pin(pg, cifre):
    for c in cifre: pg.click(f".sheet .pin-k[data-v='{c}']"); pg.wait_for_timeout(60)
    pg.wait_for_timeout(250)
def entra(pg, nome, cifre, ricorda=False):
    pg.click(f"#v-accesso .acc-p:has-text('{nome}')"); pg.wait_for_selector(".sheet .pin-pad")
    if ricorda: pg.check(".sheet [data-k=ricorda]")
    pin(pg, cifre)
def esci(pg):
    pg.click("#chiBtn"); pg.wait_for_selector(".sheet [data-act=acc-esci]"); pg.click(".sheet [data-act=acc-esci]"); pg.wait_for_selector("#v-accesso")
def chiudi(pg):
    while pg.locator(".sheet").count(): pg.keyboard.press("Escape"); pg.wait_for_timeout(250)

try:
    with sync_playwright() as p:
        try: b = p.chromium.launch()
        except Exception: b = p.chromium.launch(channel="chrome")
        ctx = b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, locale="it-IT", timezone_id="Europe/Rome")
        pg = ctx.new_page()
        pg.on("console", lambda m: m.type == "error" and errors.append("console: " + m.text))
        pg.on("pageerror", lambda e: errors.append("pageerror: " + str(e)))
        pg.goto(URL); pg.wait_for_selector(".welcome"); pg.click("[data-act=load-sample]")
        pg.wait_for_selector("#toast .toast:has-text('Ecco l’impresa di esempio')", timeout=30000); pg.wait_for_selector("#v-oggi #hero"); pg.wait_for_timeout(300)
        check(pg.locator("#chiBtn").is_hidden() and "€" in testo(pg), "di partenza niente PIN: si vede tutto, come prima")

        # ---------- la direzione accende l'accesso ----------
        vai(pg, "#impostazioni")
        check("Accesso libero, senza PIN" in testo(pg, "[data-sez=persone]"), "in Impostazioni: Persone e PIN, accesso libero")
        vai(pg, "#impostazioni/persone"); pg.click("[data-act=acc-attiva]"); pg.wait_for_selector(".sheet [data-k=nome]")
        check(pg.locator(".sheet [data-act=fseg][data-k=ruolo]").count() == 0, "il primo è della direzione: il ruolo non si sceglie")
        pg.fill(".sheet [data-k=nome]", "Anna Lico"); pg.fill(".sheet [data-k=pin]", "1234"); pg.fill(".sheet [data-k=pin2]", "1243")
        pg.click(".sheet .sh-foot [data-act=save]"); pg.wait_for_timeout(300)
        check("I due PIN non sono uguali" in testo(pg, ".sheet"), "due PIN diversi: lo dice")
        pg.fill(".sheet [data-k=pin2]", "1234"); pg.click(".sheet .sh-foot [data-act=save]"); pg.wait_for_selector(".sheet", state="detached")
        cfgp = pg.evaluate("window.__cf.S.data.impostazioni.get('persone')")
        check(cfgp["attivo"] is True and len(cfgp["lista"]) == 1 and "1234" not in json.dumps(cfgp) and cfgp["lista"][0]["hash"].startswith("s") and len(cfgp["lista"][0]["hash"]) == 65, "salvata la direzione, con il PIN cifrato (mai in chiaro)")
        check(pg.locator("#chiBtn").is_visible() and "AL" in pg.locator("#chiBtn").inner_text() and "Anna Lico" in pg.locator("#chiBtn").get_attribute("aria-label"), "Anna resta dentro: in alto le sue iniziali")
        pg.click("[data-act=acc-nuova]"); pg.wait_for_selector(".sheet [data-k=nome]")
        check(pg.locator(".sheet [data-act=fseg][data-k=ruolo][aria-pressed=true]").inner_text() == "Magazzino", "una persona nuova è del magazzino, di partenza")
        pg.fill(".sheet [data-k=nome]", "Mario Labate"); pg.fill(".sheet [data-k=pin]", "2580"); pg.fill(".sheet [data-k=pin2]", "2580")
        pg.click(".sheet .sh-foot [data-act=save]"); pg.wait_for_selector(".sheet", state="detached")
        check(pg.locator("#persone .row").count() == 2 and "Mario Labate" in testo(pg, "#persone"), "Mario aggiunto, nell'elenco delle persone")
        pg.wait_for_timeout(500); pg.screenshot(path=str(SHOTS / "60-persone.png"))

        # ---------- «Chi lavora oggi?» ----------
        esci(pg)
        check(pg.locator("#tabs").is_hidden() and pg.locator(".fab").is_hidden() and pg.locator("#cfgLink").is_hidden() and pg.locator("#v-accesso .acc-p").count() == 2, "Chi lavora oggi?: i nomi, e niente altro dell'app")
        pg.wait_for_timeout(500); pg.screenshot(path=str(SHOTS / "61-chi-lavora.png"))
        vai(pg, "#magazzino"); check(pg.locator("#v-accesso").count() == 1 and pg.locator("#v-magazzino").count() == 0, "senza PIN non si va da nessuna parte")
        pg.evaluate("document.body.insertAdjacentHTML('beforeend', '<button id=finto data-act=dl-backup>x</button>')"); pg.click("#finto")
        check(pg.locator(".sheet").count() == 0, "nemmeno le azioni")
        pg.evaluate("document.getElementById('finto').remove()")
        pg.click("#v-accesso .acc-p:has-text('Mario')"); pg.wait_for_selector(".sheet .pin-pad")
        pin(pg, "1111")
        check("PIN sbagliato" in testo(pg, ".sheet") and pg.locator(".sheet .pin-dots i.on").count() == 0, "PIN sbagliato: lo dice e si riparte")
        pg.wait_for_timeout(500); pg.screenshot(path=str(SHOTS / "62-pin.png"))
        pin(pg, "2580"); pg.wait_for_selector(".sheet", state="detached")
        check(pg.evaluate("window.__cf.ruolo()") == "magazzino" and "Ciao Mario" in toast(pg), "PIN giusto: dentro come Mario, del magazzino")

        # ---------- l'app del magazzino ----------
        pg.wait_for_selector("#v-oggi.op-oggi")
        check("Ciao Mario" in testo(pg, "#v-oggi h1") and pg.locator(".op-tasti .op-tasto").count() == 4 and pg.locator("#hero").count() == 0, "Oggi del magazzino: Consegna, Arrivo, Rientro, Conta (senza servizio niente microfono)")
        check(pg.locator("#tabs a[data-tab=documenti]").inner_text().strip() == "DDT", "in basso «DDT» al posto di «Documenti»")
        senza_euro(pg, "#main", "Oggi")
        pg.wait_for_timeout(500); pg.screenshot(path=str(SHOTS / "63-oggi-magazzino.png"))
        vai(pg, "#magazzino"); pg.wait_for_selector("#v-magazzino")
        check(pg.locator("#valore-merce").count() == 0 and pg.locator("[data-act=dl-csv]").count() == 0, "Magazzino: niente valore della merce né CSV")
        senza_euro(pg, "#main", "Magazzino")
        primo = pg.locator("#v-magazzino .list .row").first.inner_text()
        check(re.search(r"\d+ (sacchi|pz|kg|m|rotoli|pannelli|l|m²|m³|t|conf|cartucce|bombole)", primo) is not None, f"a destra la quantità: «{primo[:80]}»")
        pg.wait_for_timeout(500); pg.screenshot(path=str(SHOTS / "64-magazzino-op.png"))
        pg.click("#v-magazzino .tabsec [data-v=articoli]"); pg.wait_for_timeout(300); senza_euro(pg, "#main", "Articoli")
        pg.click("#v-magazzino .tabsec [data-v=giacenze]"); pg.wait_for_timeout(300)
        pg.locator("#v-magazzino .list .row").filter(has_text="Blocco porizzato").first.click(); pg.wait_for_selector(".sheet .kv")
        t = testo(pg, ".sheet")
        check("€" not in t and "Ultimo prezzo" not in t and "Prezzi pagati" not in t and "In giacenza" in t, "l'articolo: giacenza, dove si trova, movimenti; niente prezzi")
        check(pg.locator(".sheet .sh-acts [data-act=azioni]").count() == 1, "sull'articolo si può solo modificare (⋮)")
        chiudi(pg)
        vai(pg, "#cantieri"); pg.wait_for_selector("#v-cantieri")
        check(pg.locator("#valore-cantieri").count() == 0 and pg.locator("[data-act=new-cant]").count() == 0, "Cantieri: niente costi, niente cantiere nuovo")
        senza_euro(pg, "#main", "Cantieri")
        pg.locator("#v-cantieri .row").filter(has_text="Villetta Morabito").first.click(); pg.wait_for_selector(".sheet #op-dove")
        t = testo(pg, ".sheet")
        check("€" not in t and "Arrivato in cantiere" in t and pg.locator(".sheet .op-vai").get_attribute("href").startswith("https://www.google.com/maps/") and pg.locator(".sheet [data-act=pdf-cant]").count() == 0, "il cantiere: indirizzo con «Portami lì», il responsabile, il materiale arrivato; niente costi né PDF")
        check(pg.locator(".sheet .sh-foot [data-act=new-consegna]").count() == 1 and pg.locator(".sheet [data-act=chiudi-cant]").count() == 0, "dal cantiere si porta materiale; chiuderlo è della direzione")
        pg.wait_for_timeout(500); pg.screenshot(path=str(SHOTS / "65-cantiere-op.png"))
        chiudi(pg)
        vai(pg, "#documenti"); pg.wait_for_selector("#v-documenti")
        check(testo(pg, "#v-documenti h1") == "DDT" and pg.locator("#v-documenti [data-act=seg][data-v=fattura]").count() == 0 and pg.locator("[data-act=fe-import]").count() == 0, "DDT: niente fatture né importazione")
        check(pg.locator("#v-documenti .row:has-text('Fattura')").count() == 0, "nell'elenco nessuna fattura")
        senza_euro(pg, "#main", "DDT")
        pg.locator("#v-documenti .row").filter(has_text="DDT ").first.click(); pg.wait_for_selector(".sheet .tbl")
        check("€" not in testo(pg, ".sheet") and pg.locator(".sheet .tbl th").count() == 2 and pg.locator(".sheet [data-act=edit-doc]").count() == 0, "un DDT degli altri: articoli e quantità, e non si modifica")
        chiudi(pg)
        vai(pg, "#fornitori"); pg.wait_for_selector("#v-fornitori")
        check(pg.locator("[data-act=new-forn]").count() == 0 and "0965 312480" in testo(pg), "Fornitori: nome e telefono")
        pg.locator("#v-fornitori .row").filter(has_text="Edilmateriali").first.click(); pg.wait_for_selector(".sheet")
        check(pg.locator(".sheet a[href^='tel:']").count() == 1 and "€" not in testo(pg, ".sheet"), "un fornitore: si chiama con un tocco")
        chiudi(pg)
        vai(pg, "#impostazioni"); pg.wait_for_selector("#chi-sei")
        check("Mario Labate" in testo(pg, "#chi-sei") and pg.locator("[data-sez=dati]").count() == 0 and pg.locator("[data-sez=persone]").count() == 0, "Impostazioni: chi sei, il PIN, l'aspetto; niente dati né persone")
        vai(pg, "#impostazioni/dati"); check("la vede la direzione" in testo(pg), "anche andandoci diretto: è della direzione")
        vai(pg, "#oggi"); pg.wait_for_selector("#v-oggi.op-oggi")
        pg.evaluate("document.body.insertAdjacentHTML('beforeend', '<button id=finto data-act=dl-backup>x</button>')"); pg.click("#finto"); pg.wait_for_timeout(200)
        check("Questo lo fa la direzione" in toast(pg), "un'azione della direzione: «Questo lo fa la direzione»")
        pg.evaluate("document.getElementById('finto').remove()")

        # ---------- i moduli e chi ha registrato ----------
        pg.click(".op-tasto[data-act=new-carico]"); pg.wait_for_selector(".sheet [data-k=fornitoreId]")
        check(pg.locator(".sheet [data-k$='.prezzo']").count() == 0 and "Il prezzo lo mette la fattura" in testo(pg, ".sheet"), "Arrivo: niente prezzi, li mette la fattura")
        pg.keyboard.press("Escape"); pg.wait_for_timeout(300); chiudi(pg)
        pg.click(".op-tasto[data-act=inventario]"); pg.wait_for_selector(".sheet [data-k=luogoId]")
        check(pg.locator(".sheet [data-act=fseg][data-v=iniziale]").count() == 0, "Conta: la merce già presente (con il prezzo) è della direzione")
        chiudi(pg)
        n0 = pg.evaluate("window.__cf.S.data.documenti.size")
        pg.click(".op-tasto[data-act=new-consegna]"); pg.wait_for_selector(".sheet [data-k=aId]")
        pg.select_option(".sheet [data-k=aId]", label=[o for o in pg.locator(".sheet [data-k=aId] option").all_inner_texts() if "Via Roma" in o][0]); pg.wait_for_timeout(200)
        cem = [o for o in pg.locator(".sheet [data-k='righe.0.articoloId'] option").all_inner_texts() if o.startswith("Cemento")][0]
        pg.select_option(".sheet [data-k='righe.0.articoloId']", label=cem); pg.wait_for_timeout(200)
        pg.fill(".sheet [data-k='righe.0.q']", "10"); pg.wait_for_timeout(200)
        check(pg.locator(".sheet #tot-di").count() == 0, "DDT interno: in fondo nessun totale in euro")
        pg.click(".sheet .sh-foot [data-act=save]"); pg.wait_for_timeout(600)
        if pg.locator(".sheet [data-act=ask]").count(): pg.click(".sheet [data-act=ask][data-v='1']"); pg.wait_for_timeout(500)
        d = pg.evaluate("[...window.__cf.S.data.documenti.values()].sort((a, b) => b.creato - a.creato)[0]")
        check(pg.evaluate("window.__cf.S.data.documenti.size") == n0 + 1 and d["tipo"] == "trasferimento" and d["chiNome"] == "Mario Labate" and d["chi"] == pg.evaluate("window.__cf.ACC.chi"), "la consegna ricorda chi l'ha registrata")
        vai(pg, "#oggi"); pg.wait_for_timeout(300)
        check(pg.locator("#v-oggi .list .row").count() == 1 and "Via Roma" in testo(pg, "#v-oggi .list"), "in Oggi: «Fatti oggi da te»")
        pg.locator("#v-oggi .list .row-main, #v-oggi .list > .row").first.click(); pg.wait_for_selector(".sheet .chi-reg")
        check("Registrato da Mario Labate" in testo(pg, ".sheet") and pg.locator(".sheet .sh-foot [data-act=pdf-ddt]").count() == 1, "il DDT: «Registrato da Mario Labate», e il PDF")
        chiudi(pg)
        pg.wait_for_timeout(500); pg.screenshot(path=str(SHOTS / "66-fatto-oggi.png"))

        # ---------- la pausa, «Ricordami», troppi PIN sbagliati ----------
        pg.evaluate("window.__cf.ACC.mosso = Date.now() - 11 * 60e3; window.__cf.accPausa()"); pg.wait_for_selector("#v-accesso")
        check("chiede di nuovo chi lavora" in toast(pg), "dopo 10 minuti fermi si torna a «Chi lavora oggi?»")
        entra(pg, "Anna", "1234", ricorda=True); pg.wait_for_selector("#v-oggi #hero")
        check(pg.evaluate("window.__cf.ruolo()") == "direzione" and "€" in testo(pg), "Anna (direzione) rivede tutto")
        pg.evaluate("window.__cf.ACC.mosso = Date.now() - 11 * 60e3; window.__cf.accPausa()"); pg.wait_for_timeout(200)
        check(pg.locator("#v-accesso").count() == 0, "con «Ricordami» la pausa non la manda fuori")
        p2 = ctx.new_page(); p2.goto(URL); p2.wait_for_selector("#v-oggi #hero", timeout=30000)
        check(p2.evaluate("window.__cf.io()?.nome") == "Anna Lico", "«Ricordami»: aprendo di nuovo l'app è ancora Anna")
        p2.close()
        vai(pg, "#documenti"); pg.wait_for_selector("#v-documenti")
        pg.locator("#v-documenti .row").filter(has_text="Via Roma").first.click(); pg.wait_for_selector(".sheet .chi-reg")
        check("Registrato da Mario Labate" in testo(pg, ".sheet") and "€" in testo(pg, ".sheet"), "la direzione vede chi ha fatto la consegna, e i suoi valori")
        chiudi(pg)
        esci(pg)
        pg.click("#v-accesso .acc-p:has-text('Mario')"); pg.wait_for_selector(".sheet .pin-pad")
        for _ in range(5): pin(pg, "9999")
        check("Troppi tentativi" in testo(pg, ".sheet") and pg.locator(".sheet .pin-k[data-v='5']").is_disabled(), "5 PIN sbagliati: si aspetta mezzo minuto")
        chiudi(pg)

        # ---------- il PIN dimenticato della direzione, e l'accesso spento ----------
        pg.evaluate("window.__cf.ACC.fermo = 0")
        pg.click("#v-accesso .acc-p:has-text('Anna')"); pg.wait_for_selector(".sheet .pin-pad"); pg.click(".sheet [data-act=acc-dimenticato]")
        ult = ".sheet-wrap:last-child"; pg.wait_for_selector(f"{ult} [data-k=pin2]")
        piva = pg.evaluate("String(window.__cf.S.data.impostazioni.get('generale')?.piva || '').replace(/\\D/g, '')")
        pg.fill(f"{ult} [data-k=pin]", "4321"); pg.fill(f"{ult} [data-k=pin2]", "4321")
        if pg.locator(f"{ult} [data-k=prova]").count():
            pg.fill(f"{ult} [data-k=prova]", "000"); pg.click(f"{ult} .sh-foot [data-act=save]"); pg.wait_for_timeout(300)
            check("non è" in testo(pg, ult), "la prova sbagliata non basta")
            pg.fill(f"{ult} [data-k=prova]", piva)
        pg.click(f"{ult} .sh-foot [data-act=save]"); pg.wait_for_selector("#v-oggi #hero")
        check(pg.evaluate("window.__cf.io()?.nome") == "Anna Lico", f"PIN rifatto{' con la partita IVA' if piva else ''}: Anna è dentro")
        esci(pg); entra(pg, "Anna", "4321"); pg.wait_for_selector("#v-oggi #hero"); check(True, "e il PIN nuovo funziona")
        vai(pg, "#impostazioni/persone"); pg.click("[data-act=acc-spegni]"); pg.wait_for_selector(".sheet [data-act=ask][data-v='1']"); pg.click(".sheet [data-act=ask][data-v='1']"); pg.wait_for_timeout(400)
        check(pg.evaluate("window.__cf.ruolo()") == "direzione" and pg.locator("#chiBtn").is_hidden() and "Attiva l’accesso" in testo(pg) and len(pg.evaluate("window.__cf.persone()")) == 2, "accesso spento: niente PIN, si vede tutto; le persone restano per riaccenderlo")
        b.close()
finally:
    srv.shutdown()
print("\n" + ("TUTTO OK" if not errors else "ERRORI:\n" + "\n".join(errors)))
sys.exit(1 if errors else 0)
