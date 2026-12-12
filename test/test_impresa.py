"""Seconda prova: un'impresa vera che parte da zero. Registrazione con l'attivazione del servizio (qui un ponte finto
che risponde sempre «attivo»: il ponte vero si prova in test_servizio.py), cantiere, articolo, merce già presente,
consegna, una fattura XML caricata da file (fornitore nuovo, righe da abbinare, merce senza DDT), di nuovo la stessa
fattura (già importata), backup e ripristino."""
import http.server, json, pathlib, socketserver, sys, threading
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
SHOTS = ROOT / "test" / "screenshot"; SHOTS.mkdir(exist_ok=True)
errors = []
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = socketserver.TCPServer(("127.0.0.1", 0), lambda *a, **k: Q(*a, directory=str(ROOT), **k)); threading.Thread(target=srv.serve_forever, daemon=True).start()
URL = f"http://127.0.0.1:{srv.server_address[1]}/index.html"
def check(c, m):
    print(("ok   " if c else "FAIL ") + m)
    if not c: errors.append(m)
XML = """<?xml version="1.0" encoding="UTF-8"?>
<p:FatturaElettronica versione="FPR12" xmlns:p="http://ivaservizi.agenziaentrate.gov.it/docs/xsd/fatture/v1.2"><FatturaElettronicaHeader>
<CedentePrestatore><DatiAnagrafici><IdFiscaleIVA><IdPaese>IT</IdPaese><IdCodice>07654321009</IdCodice></IdFiscaleIVA><Anagrafica><Denominazione>Rivendita Edile Rossi S.r.l.</Denominazione></Anagrafica></DatiAnagrafici><Sede><Indirizzo>Via Po</Indirizzo><CAP>00100</CAP><Comune>Roma</Comune><Nazione>IT</Nazione></Sede></CedentePrestatore>
<CessionarioCommittente><DatiAnagrafici><IdFiscaleIVA><IdPaese>IT</IdPaese><IdCodice>01234567890</IdCodice></IdFiscaleIVA><Anagrafica><Denominazione>Edilizia Prova</Denominazione></Anagrafica></DatiAnagrafici></CessionarioCommittente></FatturaElettronicaHeader>
<FatturaElettronicaBody><DatiGenerali><DatiGeneraliDocumento><TipoDocumento>TD01</TipoDocumento><Divisa>EUR</Divisa><Data>2026-12-10</Data><Numero>77/A</Numero><ImportoTotaleDocumento>402.60</ImportoTotaleDocumento></DatiGeneraliDocumento></DatiGenerali>
<DatiBeniServizi>
<DettaglioLinee><NumeroLinea>1</NumeroLinea><CodiceArticolo><CodiceTipo>INT</CodiceTipo><CodiceValore>CEM-X</CodiceValore></CodiceArticolo><Descrizione>CEMENTO 32,5 SACCO 25 KG</Descrizione><Quantita>50.00</Quantita><UnitaMisura>NR</UnitaMisura><PrezzoUnitario>6.00</PrezzoUnitario><PrezzoTotale>300.00</PrezzoTotale><AliquotaIVA>22.00</AliquotaIVA></DettaglioLinee>
<DettaglioLinee><NumeroLinea>2</NumeroLinea><Descrizione>TRASPORTO</Descrizione><Quantita>1.00</Quantita><UnitaMisura>NR</UnitaMisura><PrezzoUnitario>30.00</PrezzoUnitario><PrezzoTotale>30.00</PrezzoTotale><AliquotaIVA>22.00</AliquotaIVA></DettaglioLinee>
<DatiRiepilogo><AliquotaIVA>22.00</AliquotaIVA><ImponibileImporto>330.00</ImponibileImporto><Imposta>72.60</Imposta><EsigibilitaIVA>I</EsigibilitaIVA></DatiRiepilogo></DatiBeniServizi></FatturaElettronicaBody></p:FatturaElettronica>"""
xmlp = SHOTS / "fattura-prova.xml"; xmlp.write_text(XML, encoding="utf-8")
PONTE = "https://ponte.prova/macros/s/PROVA/exec"
chiamate = []
def ponte(ctx):   # il servizio: abbonamento in regola, nessun avviso; l'anagrafica dell'impresa arriva
    def r(route):
        q = route.request; chiamate.append((q.method, q.url, q.post_data))
        j = {"ok": True} if q.method == "POST" else {"ok": True, "cliente": "Edilizia Prova", "bar": "Edilizia Prova", "prodotto": "atlas", "versione": 17,
            "servizio": {"stato": "attivo", "fase": "regola", "coperto": "2027-01-09", "entro": "2027-01-10", "giorni": -29, "prossimo": None, "sola": "", "primo": False, "gratis": False, "manuale": False},
            "avvisi": [], "contatto": "Cosmos · 0966 123456"}
        route.fulfill(status=200, content_type="application/json", headers={"Access-Control-Allow-Origin": "*"}, body=json.dumps(j))
    ctx.route("https://ponte.prova/**", r)
with sync_playwright() as p:
    try: b = p.chromium.launch()
    except Exception: b = p.chromium.launch(channel="chrome")
    ctx = b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, locale="it-IT", accept_downloads=True); ponte(ctx)
    pg = ctx.new_page()
    pg.on("console", lambda m: m.type == "error" and errors.append("console: " + m.text))
    pg.on("pageerror", lambda e: errors.append("pageerror: " + str(e)))
    pg.goto(URL); pg.wait_for_selector(".welcome")
    check("serve il codice dell’impresa" in pg.locator(".welcome").inner_text(), "nel benvenuto: per registrarla serve il codice")
    pg.click("[data-act=register]"); pg.wait_for_selector(".sheet [data-k=nome]")
    check(pg.locator(".sheet [data-k=url]").count() == 1 and pg.locator(".sheet [data-k=codice]").count() == 1 and pg.locator(".sheet [data-act=save]").inner_text() == "Attiva e registra", "registrando: prima il servizio, indirizzo e codice")
    pg.fill(".sheet [data-k=nome]", "Edilizia Prova"); pg.fill(".sheet [data-k=piva]", "01234567890"); pg.fill(".sheet [data-k=indirizzo]", "Via Garibaldi 3")
    pg.click(".sheet .sh-foot [data-act=save]"); pg.wait_for_timeout(200)
    check("indirizzo del servizio" in pg.locator(".sheet #ferr").inner_text() and not chiamate, "senza indirizzo non si registra niente")
    pg.fill(".sheet [data-k=url]", PONTE); pg.fill(".sheet [data-k=codice]", " at-prov-a001 ")
    pg.click(".sheet .sh-foot [data-act=save]"); pg.wait_for_selector(".steps"); pg.wait_for_timeout(300)
    check(any(m == "GET" and "codice=AT-PROV-A001" in u and "prodotto=atlas" in u for m, u, _ in chiamate), "attivato con il codice (in maiuscolo, senza spazi), chiedendo il servizio di Atlas")
    check(pg.locator("#bizName").inner_text() == "Edilizia Prova", "nome dell'impresa in alto")
    check(pg.locator(".steps .row").count() == 4, "primi passi")
    pg.wait_for_timeout(1800)   # l'anagrafica parte poco dopo la registrazione
    ana = [json.loads(d) for m, u, d in chiamate if m == "POST"]
    check(len(ana) == 1 and ana[0]["cosa"] == "anagrafica" and ana[0]["prodotto"] == "atlas" and ana[0]["codice"] == "AT-PROV-A001" and ana[0]["dati"]["piva"] == "01234567890", f"i dati dell’impresa vanno a chi gestisce il servizio: {ana}")
    pg.screenshot(path=str(SHOTS / "30-primi-passi.png"))
    # un cantiere
    pg.click(".steps [data-act=new-cant]"); pg.wait_for_selector(".sheet [data-k=commessa]")
    pg.fill(".sheet [data-k=nome]", "Casa Bianchi"); pg.fill(".sheet [data-k=commessa]", "C-01"); pg.fill(".sheet [data-k=budget]", "10.000")
    pg.click(".sheet .sh-foot [data-act=save]"); pg.wait_for_timeout(300)
    # un articolo
    pg.click(".steps [data-act=new-art]"); pg.wait_for_selector(".sheet [data-k=nome]")
    pg.fill(".sheet [data-k=nome]", "Cemento 32,5"); pg.select_option(".sheet [data-k=categoria]", "leganti"); pg.select_option(".sheet [data-k=unita]", "sacco")
    pg.click(".sheet [data-act=conv-add]"); pg.select_option(".sheet [data-k='conv.0.u']", "bancale"); pg.fill(".sheet [data-k='conv.0.k']", "60"); pg.fill(".sheet [data-k=scortaMin]", "20")
    pg.click(".sheet .sh-foot [data-act=save]"); pg.wait_for_timeout(300)
    # merce già presente
    pg.click(".steps [data-act=inv-start]"); pg.wait_for_selector(".sheet [data-k='righe.0.articoloId']")
    pg.select_option(".sheet [data-k='righe.0.articoloId']", label="Cemento 32,5"); pg.wait_for_timeout(150)
    pg.fill(".sheet [data-k='righe.0.q']", "2"); pg.select_option(".sheet [data-k='righe.0.u']", "bancale"); pg.fill(".sheet [data-k='righe.0.prezzo']", "330")
    pg.click(".sheet .sh-foot [data-act=save]"); pg.wait_for_timeout(300)
    pg.goto(URL + "#magazzino"); pg.wait_for_selector("#v-magazzino .row")
    t = pg.locator("#v-magazzino .row").first.inner_text(); print(t.replace("\n", " | "))
    check("120 sacchi" in t, "2 bancali = 120 sacchi in giacenza")
    check("660" in pg.locator("#valore-merce").inner_text(), "valore della merce: 120 sacchi a 5,50 € = 660 €")
    # consegna al cantiere
    pg.click("button.fab"); pg.click("[data-go=new-consegna]"); pg.wait_for_selector(".sheet [data-k=aId]")
    check(pg.locator(".sheet [data-k=aId]").input_value() != "", "con un solo cantiere aperto, è già scelto")
    pg.select_option(".sheet [data-k='righe.0.articoloId']", label="Cemento 32,5 — 120 sacchi"); pg.wait_for_timeout(150)
    pg.fill(".sheet [data-k='righe.0.q']", "30"); pg.click(".sheet .sh-foot [data-act=save]"); pg.wait_for_timeout(400)
    pg.goto(URL + "#cantieri"); pg.wait_for_selector("#v-cantieri .rowc")
    c = pg.locator("#v-cantieri .rowc").first.inner_text(); print(c.replace("\n", " | "))
    check("165" in c, "il cantiere ha 30 sacchi a 5,50 € = 165 €")
    # la fattura XML da file: fornitore nuovo, riga da abbinare, trasporto da saltare, merce senza DDT
    pg.goto(URL + "#documenti"); pg.wait_for_selector("#v-documenti"); pg.click("#v-documenti [data-act=fe-import]"); pg.wait_for_selector(".sheet input[data-file=fe]", state="attached")
    pg.set_input_files(".sheet input[data-file=fe]", str(xmlp)); pg.wait_for_selector(".sheet-wrap:last-child #fe-ctl", timeout=10000); pg.wait_for_timeout(300)
    s = pg.locator(".sheet-wrap:last-child").inner_text()
    check("Fornitore nuovo" in s, "fornitore nuovo riconosciuto")
    check("Non è merce" in s, "il trasporto non è merce")
    pg.screenshot(path=str(SHOTS / "31-fattura-nuova.png"))
    sel = pg.locator(".sheet-wrap:last-child select[data-k=a0]")
    print("proposto:", sel.input_value())
    pg.select_option(".sheet-wrap:last-child select[data-k=a0]", label="Cemento 32,5"); pg.wait_for_timeout(300)
    d = pg.locator(".sheet-wrap:last-child select[data-k^=dest_]")
    check(d.count() == 1, "senza DDT: si chiede dove è arrivata la merce")
    d.select_option(label="Magazzino"); pg.wait_for_timeout(300)
    pg.screenshot(path=str(SHOTS / "32-fattura-nuova-pronta.png"))
    pg.click(".sheet-wrap:last-child .sh-foot [data-act=save]"); pg.wait_for_timeout(600)
    print("toast:", pg.locator("#toast").inner_text().replace("\n", " | "))
    while pg.locator(".sheet-wrap").count(): pg.keyboard.press("Escape"); pg.wait_for_timeout(250)
    pg.goto(URL + "#magazzino"); pg.wait_for_selector("#v-magazzino .row")
    t = pg.locator("#v-magazzino .row").first.inner_text(); print(t.replace("\n", " | ")); check("140 sacchi" in t, "la fattura senza DDT carica 50 sacchi: 140 in giacenza")
    pg.goto(URL + "#fornitori"); pg.wait_for_selector("#v-fornitori"); check("Rivendita Edile Rossi" in pg.locator("#v-fornitori").inner_text(), "il fornitore nasce dalla fattura")
    # la stessa fattura di nuovo
    pg.goto(URL + "#documenti"); pg.wait_for_selector("#v-documenti"); pg.click("#v-documenti [data-act=fe-import]"); pg.wait_for_selector(".sheet input[data-file=fe]", state="attached")
    pg.set_input_files(".sheet input[data-file=fe]", str(xmlp)); pg.wait_for_timeout(800)
    check("Già importata" in pg.locator(".sheet-wrap:last-child").inner_text() or "Importata" in pg.locator(".sheet-wrap:last-child").inner_text(), "la stessa fattura non si importa due volte")
    while pg.locator(".sheet-wrap").count(): pg.keyboard.press("Escape"); pg.wait_for_timeout(250)
    # backup e ripristino in un altro browser
    pg.goto(URL + "#impostazioni/dati"); pg.wait_for_selector("[data-act=dl-backup]")
    with pg.expect_download() as dl: pg.click("[data-act=dl-backup]")
    bk = SHOTS / "backup.json"; dl.value.save_as(str(bk))
    ctx2 = b.new_context(viewport={"width": 390, "height": 844}, locale="it-IT"); ponte(ctx2); p2 = ctx2.new_page()
    p2.on("pageerror", lambda e: errors.append("pageerror2: " + str(e)))
    p2.goto(URL + "#impostazioni/dati"); p2.wait_for_selector("input[data-file=import]", state="attached")
    p2.set_input_files("input[data-file=import]", str(bk)); p2.wait_for_selector(".sheet [data-act=ask]"); p2.click(".sheet [data-act=ask][data-v='1']"); p2.wait_for_timeout(600)
    p2.goto(URL + "#magazzino"); p2.wait_for_selector("#v-magazzino .row")
    check("140 sacchi" in p2.locator("#v-magazzino .row").first.inner_text(), "il backup porta tutto su un altro dispositivo")
    b.close()
srv.shutdown()
print("\n" + ("TUTTO OK" if not errors else "ERRORI:\n" + "\n".join(errors)))
sys.exit(1 if errors else 0)
