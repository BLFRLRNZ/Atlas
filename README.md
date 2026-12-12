# Atlas

Atlas fa parte di **Cosmos**, la linea di gestionali di **Cosmos Technology**.

**L'app: <https://blfrlrnz.github.io/Atlas/>** (GitHub Pages, dal ramo `main`). Si apre dal browser; sul telefono si aggiunge alla schermata Home e funziona anche senza rete.

Web app per il magazzino materiali di un'impresa edile con magazzino, officine e cantieri. Tiene le giacenze, le consegne e i rientri dei cantieri, i DDT dei fornitori e quelli interni, e controlla le fatture elettroniche con i DDT. Funziona dal browser, sul telefono come sul computer, anche senza rete.

È nata dal motore di [Barista Flow](https://github.com/BLFRLRNZ/BaristaFlow): archivio sul dispositivo, fogli e moduli, PDF senza librerie, lettura delle fatture elettroniche (XML, .p7m, zip), stile e lavoro offline. Il magazzino edile ha però le sue regole, scritte da capo.

## Il modello: il cantiere consuma all'arrivo

- **Magazzini e officine tengono la merce**: la giacenza si conta lì.
- **Il cantiere no**: quello che gli arriva, dal magazzino o direttamente dal fornitore, è consumato e va sulla sua commessa. Gli avanzi rientrano con un DDT interno e tornano a credito della commessa.
- **Chiudendo il cantiere** si contano gli avanzi: rientrano in magazzino e la commessa si chiude con il costo vero dei materiali.

Così il capocantiere non deve registrare ogni sacco usato: registra le bolle che arrivano in cantiere e segna i rientri.

## Cosa fa

- **Articoli** con l'unità in cui si contano (sacchi, kg, metri, m², pezzi…) e le conversioni: 1 bancale = 60 sacchi, 1 barra di ø12 = 10,66 kg, 1 rotolo = 50 m. Kg, tonnellate e quintali si convertono da soli. Ogni quantità si scrive nell'unità del DDT e l'app la converte.
- **Luoghi**: magazzini e officine con la loro giacenza; cantieri con commessa, cliente, responsabile, data di apertura e, se c'è, l'importo previsto per i materiali.
- **Carico da fornitore**: il DDT arrivato, in magazzino, in officina o direttamente in cantiere. Il prezzo si può scrivere se è sul DDT, altrimenti arriva con la fattura.
- **DDT interni**: consegne in cantiere, rientri, trasferimenti fra sedi o fra cantieri, con numerazione per anno (12/2026, con lettere davanti se servono) e il **PDF del DDT** con mittente, luoghi, causale, trasporto, righe e spazio per colli, peso e firme.
- **Inventario e rettifiche**: si scrive quanto si conta e l'app registra la differenza; materiale rotto o perso; la merce già presente quando si comincia, con il prezzo pagato.
- **Fatture elettroniche abbinate ai DDT**: si caricano i file XML (anche .p7m o zip). La fattura differita cita i DDT che paga: l'app li trova fra quelli registrati dello stesso fornitore e confronta, articolo per articolo, quanto è fatturato con quanto è arrivato, e il prezzo con l'ultimo pagato. Importandola, i DDT prendono i prezzi veri. Se non torna resta **da controllare** (con quanto si pagherebbe in più) finché non la segni controllata o contestata al fornitore. Un DDT citato e mai registrato si registra dove è arrivata la merce; se la merce non è arrivata, la fattura si contesta. Ogni fornitore ricorda come si leggono le sue righe (codice o descrizione → articolo e conversione).
- **Prezzo provvisorio**: finché la fattura non arriva, un DDT vale l'ultimo prezzo pagato; nei cantieri si vede quanta parte del costo è ancora provvisoria.
- **Oggi**: il materiale arrivato nei cantieri nel mese, giorno per giorno, contro il mese prima allo stesso punto; le quattro azioni di tutti i giorni (consegna, arrivo, rientro, conta); un avviso con quello che va sistemato (fatture che non tornano, giacenze negative, DDT senza fattura da troppi giorni) e uno con gli articoli da ordinare; i cantieri aperti con l'anello del previsto e le consegne delle ultime otto settimane; i movimenti del giorno.
- **Cantiere**: il contagiri del materiale arrivato sul previsto (con la parte ancora provvisoria), arrivati, provvisori e previsto, il costo per tipo di materiale e per articolo, i documenti, il riepilogo in PDF.
- **Esportazioni**: giacenze e costi dei cantieri in CSV, backup completo in JSON (serve anche a portare i dati su un altro dispositivo).

## Primo avvio

- **Prova con i dati d’esempio**: un'impresa con magazzino centrale, officina del ferro, quattro cantieri (uno chiuso), sette fornitori e trentadue articoli. Due mesi e mezzo di consegne, getti di calcestruzzo e ferro consegnati in cantiere, riordini, rientri, un inventario e le fatture differite dei mesi chiusi, importate con la stessa lettura delle fatture vere: una di Acciai Meridionali fa pagare sei barre in più. In Documenti → Importa fatture c'è **la fattura di esempio** di Edilmateriali da provare: un DDT mai registrato, la colla più cara del 6% e due sacchi in più.
- **Registra la tua impresa**: nome, partita IVA (serve anche a riconoscere le fatture intestate a voi), sede e il primo magazzino, insieme all'attivazione del servizio (vedi sotto). Poi i primi passi: cantieri, articoli, merce già presente, primo DDT.

## Il servizio (Cosmos)

Atlas si attiva come Barista Flow: con l'**indirizzo del servizio** e il **codice dell'impresa** (`AT-…`) che crea **Cosmos**, la console delle app di Cosmos Technology ([Barista-administration-](https://github.com/BLFRLRNZ/Barista-administration-)), dalla versione 17 del suo ponte. Il codice vale solo in Atlas: quello di un bar (`BF-…`) viene rifiutato.

- **Attivazione**: registrando l'impresa, o da Impostazioni → Il servizio. Finita la prova con i dati di esempio serve: senza, Atlas resta in sola lettura (si vede tutto e si esporta, non si registra niente).
- **Abbonamento**: all'avvio, ogni dieci minuti e quando l'app torna in primo piano Atlas chiede al ponte come sta l'abbonamento. Prima della scadenza c'è un promemoria in Oggi; in ritardo un avviso rosso con il giorno in cui l'app andrà in sola lettura (limitato: l'app funziona); sospeso, sola lettura. Senza rete vale l'ultima risposta.
- **Avvisi**: quelli che chi gestisce il servizio scrive in Cosmos per le imprese di Atlas, o per questa impresa, compaiono in Oggi e si chiudono con la X.
- **Anagrafica**: nome, ragione sociale, partita IVA, sede e contatti dell'impresa vanno al ponte, per l'anagrafica dei clienti in Cosmos. Magazzino, cantieri e documenti restano sul dispositivo.
- **Aiuto**: il contatto scritto nella console (telefono, email) in fondo alle Impostazioni.

Il servizio vale dove il ponte si raggiunge: l'app pubblicata sul sito. Nell'anteprima su claude.ai non c'è, e non serve.

## Come è fatta

Un solo file, `index.html`, con HTML, CSS e JavaScript insieme: si apre dal browser o si pubblica com'è (GitHub Pages). I dati stanno sul dispositivo, in IndexedDB; ogni modifica si salva subito, anche senza rete. Installata sulla schermata Home funziona offline (`sw.js`).

- `src/`: i pezzi dell'app. `build.py` li unisce in `index.html` (con il carattere Geist incorporato e l'impronta della versione).
  - `base.js` utilità, icone, unità di misura, categorie · `core.js` stato, scrittura, giacenze, consumi dei cantieri e prezzi · `archivio.js` archivio sul dispositivo (da Barista Flow)
  - `views.js` le pagine · `forms.js` i moduli · `dettagli.js` articolo, cantiere, documento · `fogli.js` e `righe.js` fogli e righe (da Barista Flow)
  - `fe-lettura.js` lettura delle fatture elettroniche (da Barista Flow) · `fatture.js` abbinamento ai DDT e controllo · `pdf.js` DDT interno e riepilogo del cantiere
  - `esempi.js` l'impresa di esempio · `servizio.js` il servizio: attivazione, abbonamento, avvisi, anagrafica · `main.js` azioni, avvio
- `test/`: prove in un browser vero con Playwright. `python3 build.py && python3 test/test_app.py && python3 test/test_impresa.py && python3 test/test_servizio.py`. L'ultima prova Atlas con il ponte vero, nel Google finto del repository della console: va messo accanto (o indicato con `COSMOS=percorso`).

## Prossimi passi

- **Più dispositivi**: magazziniere, capocantieri e ufficio con gli stessi dati, con lo script Google dell'impresa (come la sincronizzazione di Barista Flow). L'archivio è già pronto: ogni elemento sa quando è cambiato.
- **La bolla in foto**: il capocantiere fotografa il DDT del fornitore e Claude lo legge (fornitore, numero, righe, indirizzo di consegna → cantiere), passando dal ponte di Cosmos.
- **L'ecosistema**: attrezzature con QR e «chi ce l'ha», noleggi in scadenza, officina con le lavorazioni, mezzi, consegna dei DPI.

## Aspetto

Stile «Grafite»: fondo scuro color grafite con un alone ambra in alto, superfici morbide e arrotondate, un solo carattere (Geist, licenza OFL in `fonts/`, dentro il file), l'ambra del cantiere per le azioni e l'attenzione, il rosso solo per quello che non torna. Il tema chiaro, o come il telefono, si sceglie in Impostazioni → Aspetto.

L'archivio sul dispositivo si chiama ancora `cantiere-flow` (il primo nome dell'app): così chi la usava già non perde i dati. I backup di prima si importano.
