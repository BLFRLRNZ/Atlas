# Atlas

Atlas fa parte di **Cosmos**, la linea di gestionali di **Cosmos Technology**.

**L'app: <https://blfrlrnz.github.io/Atlas/>** (GitHub Pages, dal ramo `main`). Si apre dal browser; sul telefono si aggiunge alla schermata Home e funziona anche senza rete.

Web app per il magazzino materiali di un'impresa edile con magazzino, officine e cantieri. Tiene le giacenze, le consegne e i rientri dei cantieri, i DDT dei fornitori e quelli interni, e controlla le fatture elettroniche con i DDT. Funziona dal browser, sul telefono come sul computer, anche senza rete. Con l'**assistente** si usa anche a voce: «porta dieci sacchi di malta alla villetta», e Atlas prepara il DDT interno da confermare.

È nata dal motore di [Hestia](https://github.com/BLFRLRNZ/BaristaFlow) (allora Barista Flow), l'app della linea per i bar: archivio sul dispositivo, fogli e moduli, PDF senza librerie, lettura delle fatture elettroniche (XML, .p7m, zip), stile e lavoro offline. Il magazzino edile ha però le sue regole, scritte da capo.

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

Atlas si attiva come Hestia: con l'**indirizzo del servizio** e il **codice dell'impresa** (`AT-…`) che crea **Cosmos**, la console delle app di Cosmos Technology ([Barista-administration-](https://github.com/BLFRLRNZ/Barista-administration-)), dalla versione 17 del suo ponte. Il codice vale solo in Atlas: quello di un bar (`BF-…`) viene rifiutato.

- **Attivazione**: registrando l'impresa, o da Impostazioni → Il servizio. Finita la prova con i dati di esempio serve: senza, Atlas resta in sola lettura (si vede tutto e si esporta, non si registra niente).
- **Abbonamento**: all'avvio, ogni dieci minuti e quando l'app torna in primo piano Atlas chiede al ponte come sta l'abbonamento. Prima della scadenza c'è un promemoria in Oggi; in ritardo un avviso rosso con il giorno in cui l'app andrà in sola lettura (limitato: l'app funziona); sospeso, sola lettura. Senza rete vale l'ultima risposta.
- **Avvisi**: quelli che chi gestisce il servizio scrive in Cosmos per le imprese di Atlas, o per questa impresa, compaiono in Oggi e si chiudono con la X.
- **Anagrafica**: nome, ragione sociale, partita IVA, sede e contatti dell'impresa vanno al ponte, per l'anagrafica dei clienti in Cosmos. Magazzino, cantieri e documenti restano sul dispositivo.
- **Aiuto**: il contatto scritto nella console (telefono, email) in fondo alle Impostazioni.
- **Assistente**: se in Cosmos l'impresa ha l'assistente nel piano (dalla versione 18 del ponte). Senza, la chat **Aiuto** risponde su come si usa l'app (vedi sotto).

Il servizio vale dove il ponte si raggiunge: l'app pubblicata sul sito. Nell'anteprima su claude.ai non c'è, e non serve.

## L'assistente, anche a voce

Pensato per chi è in cantiere o in magazzino, magari con i guanti. Il **microfono in alto** apre l'assistente e ascolta subito; c'è anche nel + («Chiedi all'assistente»). Si parla o si scrive, in italiano normale: risponde Claude attraverso il ponte di Cosmos, con il conteggio delle richieste del mese.

- **Legge i dati**: giacenze per luogo, un cantiere e la sua commessa, documenti, movimenti, prezzi, consumi, cosa va sistemato. Sotto la risposta compaiono le righe vere, da toccare.
- **Prepara le registrazioni**: consegne in cantiere, rientri e trasferimenti (DDT interno, anche il PDF), carichi da fornitore, inventario e rettifiche, articoli, luoghi, fornitori, chiusura e riapertura dei cantieri, correzioni ai documenti, archivio, dati dell'impresa. Le quantità si dicono come vengono («un bancale», «due barre del 12»): l'app converte, e se un articolo non conosce l'unità l'assistente chiede la conversione. Più cose nella stessa frase si confermano insieme («è arrivato il DDT di Edilmateriali con dieci rotoli di rete nuova»: articolo nuovo e carico).
- **Niente si scrive senza conferma**: ogni registrazione è un riepilogo con «Conferma», che si tocca o si dice («sì»; «no» la lascia stare). Dopo, «annulla» rimette i dati com'erano. Eliminare per sempre si fa solo con il tasto rosso, mai a voce. Le fatture si importano e si eliminano dall'app.
- **A mani libere**: a fine frase la domanda parte da sola, la risposta si legge ad alta voce e Atlas si rimette ad ascoltare. Toccando il microfono mentre parla lo si interrompe; «basta» chiude. La lettura ad alta voce si spegne dalla chat. Usa il riconoscimento e la voce del browser del telefono, dove ci sono (Chrome su Android li ha); dove mancano, il microfono porta alla dettatura della tastiera.
- **Aiuto**: senza l'assistente nel piano, in alto c'è il fumetto della chat Aiuto, che risponde solo su come si usa Atlas (con la guida dell'app), senza vedere i dati.
- **Nell'anteprima su claude.ai** l'assistente funziona senza servizio, con Claude della pagina («sample»), la dettatura e la voce di Claude: lì il microfono si tocca a ogni turno.

## Persone e PIN: la direzione e il magazzino

Di partenza Atlas si apre e mostra tutto, come sempre. In **Impostazioni → Persone e PIN** la direzione accende l'accesso con il PIN: prima crea sé stessa (direzione), poi aggiunge chi lavora in magazzino, ognuno con il suo PIN di 4 cifre.

- **Chi lavora oggi?** Con l'accesso acceso l'app si apre sui nomi: si tocca il proprio e si mette il PIN. «Ricordami su questo telefono» tiene dentro anche alla prossima apertura (per il telefono personale); senza, dopo 10 minuti senza usarla l'app torna ai nomi (per il tablet di tutti). In alto le iniziali di chi è dentro: da lì «Cambia persona» e «Cambia il PIN». Dopo 5 PIN sbagliati si aspetta mezzo minuto.
- **Direzione**: vede tutto, come prima, e in più chi ha registrato ogni documento.
- **Magazzino**: vede le quantità, dove sta la merce, i cantieri (indirizzo con «Portami lì» e il responsabile da chiamare, il materiale arrivato), i DDT e i fornitori con il telefono. Registra consegne, arrivi, rientri, trasferimenti e inventari; l'arrivo dal fornitore senza prezzi, che arrivano con la fattura. Non vede prezzi, valori, costi dei cantieri, fatture, backup né le impostazioni dell'impresa; corregge ed elimina solo i documenti registrati da lui.
- **Oggi del magazzino**, prima la voce: il microfono grande dell'assistente con tre esempi, sotto le quattro registrazioni (Consegna, Arrivo, Rientro, Conta) e «Fatti oggi da te». Senza assistente, le quattro registrazioni diventano tasti grandi.
- **L'assistente** segue chi parla: a chi è del magazzino non dice prezzi né costi (gli strumenti glieli tolgono già prima di Claude), non prepara eliminazioni, archivi, chiusure di cantieri o modifiche a luoghi, fornitori e impresa.
- **PIN dimenticato**: chi è del magazzino lo chiede alla direzione; la direzione lo rifà con il codice dell'impresa (quello del servizio) o, senza servizio, con la partita IVA.

Il PIN separa il lavoro, non è una cassaforte: tutti i dati, prezzi compresi, restano nell'archivio di questo dispositivo, e chi sa usare gli strumenti del browser ci arriva. La separazione vera, con il telefono del magazziniere che i prezzi non li riceve proprio, verrà con l'archivio condiviso fra i dispositivi.

## La modalità sviluppatore

Per provare Atlas e il suo assistente con i dati di esempio, senza registrare un'impresa. Chi usa l'app non la vede: si accende su un dispositivo con **sette tocchi sul numero della versione**, in fondo alle Impostazioni (dal terzo tocco l'app dice quanti ne mancano; da chi è del magazzino la versione non si tocca).

- **Accendendola**, se l'archivio è vuoto arrivano i dati di esempio, e con i dati di esempio due **persone di prova**: **Dirigenza** (direzione) e **Dipendente** (magazzino), con il PIN **1234** per tutti e due, e l'accesso con il PIN acceso. Si prova l'app con gli occhi di tutti e due: in alto il proprio nome, poi «Cambia persona».
- **L'assistente** passa dal ponte di Cosmos, che ha la chiave di Claude. In **Impostazioni → Sviluppatore** si scrivono l'indirizzo del servizio e il **codice sviluppatore** (DEV-…), che Cosmos dà in Impostazioni → Sviluppatore (dal ponte 22). Copiati insieme da Cosmos, si incollano nell'indirizzo e si dividono da soli. Il ponte conta queste richieste a parte, senza un cliente nel foglio.
- Il codice resta in questo browser, non nell'archivio né nel backup. Con il codice sviluppatore l'assistente risponde **solo con i dati di esempio**: registrando l'impresa torna quello del suo piano, e le persone di prova se ne vanno (anche cancellando gli esempi o importando un backup).
- **Esci dalla modalità sviluppatore** toglie le persone di prova e il collegamento dell'assistente; i dati restano. Le persone di prova si possono anche togliere e rimettere da sole.

## Come è fatta

Un solo file, `index.html`, con HTML, CSS e JavaScript insieme: si apre dal browser o si pubblica com'è (GitHub Pages). I dati stanno sul dispositivo, in IndexedDB; ogni modifica si salva subito, anche senza rete. Installata sulla schermata Home funziona offline (`sw.js`).

- `src/`: i pezzi dell'app. `build.py` li unisce in `index.html` (con il carattere Geist incorporato e l'impronta della versione).
  - `base.js` utilità, icone, unità di misura, categorie · `core.js` stato, scrittura, giacenze, consumi dei cantieri e prezzi · `archivio.js` archivio sul dispositivo (da Hestia)
  - `views.js` le pagine · `forms.js` i moduli · `dettagli.js` articolo, cantiere, documento · `fogli.js` e `righe.js` fogli e righe (da Hestia)
  - `fe-lettura.js` lettura delle fatture elettroniche (da Hestia) · `fatture.js` abbinamento ai DDT e controllo · `pdf.js` DDT interno e riepilogo del cantiere
  - `esempi.js` l'impresa di esempio · `servizio.js` il servizio: attivazione, abbonamento, avvisi, anagrafica · `sviluppo.js` la modalità sviluppatore · `main.js` azioni, avvio
  - `accesso.js` persone, PIN, «Chi lavora oggi?» e cosa può fare chi · `operatore.js` l'app di chi è del magazzino: Oggi con la voce, cantieri, DDT e fornitori senza soldi
  - `assistente.js` la chat, gli strumenti di lettura e i due modi di chiedere a Claude (il ponte, o «sample» nell'anteprima) · `azioni.js` gli strumenti che preparano le registrazioni, la conferma e l'annullamento · `voce.js` ascoltare e leggere ad alta voce · `guida.md` la guida dell'app che l'assistente e la chat Aiuto conoscono
- `test/`: prove in un browser vero con Playwright. `python3 build.py && python3 test/test_app.py && python3 test/test_impresa.py && python3 test/test_assistente.py && python3 test/test_accesso.py && python3 test/test_servizio.py && python3 test/test_sviluppatore.py`. `test_accesso` prova le persone, il PIN e l'app del magazzino. `test_assistente` usa un ponte finto, la voce finta del telefono e l'anteprima finta di claude.ai. `test_servizio` e `test_sviluppatore` provano Atlas con il ponte vero, nel Google finto del repository della console: va messo accanto (o indicato con `COSMOS=percorso`); `test_sviluppatore` prova i sette tocchi, le persone di prova e l'assistente con il codice sviluppatore.

## Prossimi passi

- **Più dispositivi**: magazziniere, capocantieri e ufficio con gli stessi dati, con lo script Google dell'impresa (come la sincronizzazione di Hestia). L'archivio è già pronto: ogni elemento sa quando è cambiato. Con i dati condivisi, al telefono di chi è del magazzino i prezzi non arrivano proprio.
- **Il capocantiere**: un terzo profilo, con i suoi cantieri, gli arrivi e i rientri, e le richieste di materiale al magazzino.
- **La bolla in foto**: il capocantiere fotografa il DDT del fornitore e Claude lo legge (fornitore, numero, righe, indirizzo di consegna → cantiere), passando dal ponte di Cosmos.
- **L'ecosistema**: attrezzature con QR e «chi ce l'ha», noleggi in scadenza, officina con le lavorazioni, mezzi, consegna dei DPI.

## Aspetto

Stile «Grafite»: fondo scuro color grafite con un alone ambra in alto, superfici morbide e arrotondate, un solo carattere (Geist, licenza OFL in `fonts/`, dentro il file), l'ambra del cantiere per le azioni e l'attenzione, il rosso solo per quello che non torna. Il tema chiaro, o come il telefono, si sceglie in Impostazioni → Aspetto.

L'archivio sul dispositivo si chiama ancora `cantiere-flow` (il primo nome dell'app): così chi la usava già non perde i dati. I backup di prima si importano.
