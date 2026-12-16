"""Assembla src/ in un unico file index.html (HTML, CSS e JavaScript insieme), pronto da aprire o pubblicare."""
import base64, hashlib, pathlib, re, sys, urllib.parse

root = pathlib.Path(__file__).resolve().parent
src = root / "src"
shell = (src / "shell.html").read_text(encoding="utf-8")
css = (src / "style.css").read_text(encoding="utf-8")
# il carattere (Geist, licenza OFL in fonts/) entra nel file come data URI:
# l'app resta un solo file, funziona senza rete e non chiede nulla a server esterni
def font_uri(m):
    data = (root / m.group(1)).read_bytes()
    return "url(data:font/woff2;base64," + base64.b64encode(data).decode("ascii") + ")"
css, nfont = re.subn(r"url\((fonts/[\w.-]+\.woff2)\)", font_uri, css)
assert nfont == 1, "atteso 1 carattere in style.css"
FILE = ["base.js", "core.js", "archivio.js", "fogli.js", "accesso.js", "views.js", "righe.js", "forms.js", "dettagli.js", "operatore.js",
        "fe-lettura.js", "fatture.js", "pdf.js", "esempi.js", "servizio.js", "sviluppo.js", "assistente.js", "azioni.js", "voce.js", "main.js"]
js = "\n".join((src / f).read_text(encoding="utf-8") for f in FILE)
# la guida dell'app (src/guida.md) entra nelle istruzioni dell'assistente e della chat Aiuto
import json
guida = (src / "guida.md").read_text(encoding="utf-8").strip()
assert js.count("/*GUIDA*/''") == 1, "atteso un posto per la guida"
js = js.replace("/*GUIDA*/''", json.dumps(guida, ensure_ascii=False))
logo = re.search(r"const LOGO = `(.*?)`;", js, re.S).group(1)
if re.search(r"</script|<!--", js, re.I):
    sys.exit("Il JavaScript contiene una sequenza che romperebbe l'HTML")
# per le prove (CF_DEBUG=1): alcune funzioni raggiungibili da fuori, per guardare dentro i dati
import os
if os.environ.get("CF_DEBUG"):
    js += "\nwindow.__cf = {S, drv, FE, fePiano, feBytes, feImporta, feStato, esFatturePassate, consDi, giac, docValore, AS, VC, assStrumenti, assEsegui, ACC, accPausa, persone, io, ruolo, assSistema, salvaPersone, pinNuovo, accRicorda, bump, devOn, devCfg, devProva, devAss};"
script = '"use strict";\n{\n' + js + "\n}\n"
fav = "data:image/svg+xml," + urllib.parse.quote(" ".join((root / "icone" / "icon.svg").read_text(encoding="utf-8").split()), safe=" =:/,;'")
out = shell.replace("/*FAVICON*/", fav).replace("/*STYLE*/", css).replace("/*LOGO*/", logo).replace("/*SCRIPT*/", script)
# impronta della versione: l'app la confronta con quella pubblicata per proporre l'aggiornamento
out = out.replace("/*VERSIONE*/", hashlib.sha256(out.encode("utf-8")).hexdigest()[:12])
(root / "index.html").write_text(out, encoding="utf-8")
print("index.html:", len(out), "byte,", out.count("\n"), "righe")
