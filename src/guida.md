# Atlas: come si usa

Atlas tiene il magazzino materiali di un'impresa edile: magazzini e officine con la loro giacenza, i cantieri con la loro commessa, gli articoli, i fornitori e i documenti (DDT dei fornitori, DDT interni, inventari e rettifiche, fatture). I dati stanno sul dispositivo e si salvano subito, anche senza rete.

## La regola del cantiere

- Magazzini e officine tengono la merce: la giacenza si conta lì.
- Il cantiere no: quello che gli arriva, dal magazzino o direttamente dal fornitore, è consumato e va sulla sua commessa. Gli avanzi rientrano con un DDT interno e tornano a credito della commessa.
- Così il capocantiere non registra ogni sacco usato: registra le bolle che arrivano in cantiere e segna i rientri. Chiudendo il cantiere si contano gli avanzi, che rientrano in magazzino, e la commessa si chiude con il costo vero dei materiali.

## Le sezioni

- In basso: Oggi, Magazzino, Cantieri, Documenti, e il tasto + (Nuova registrazione). Le impostazioni sono l'icona in alto a destra (sul computer, nella colonna a sinistra).
- Oggi: il materiale arrivato nei cantieri nel mese, giorno per giorno; le azioni di tutti i giorni; gli avvisi di cosa va sistemato (giacenze sotto zero, fatture che non tornano, DDT senza fattura da troppi giorni); gli articoli sotto la scorta minima da ordinare; i cantieri aperti; i movimenti del giorno.
- Magazzino: gli articoli con la giacenza per luogo, la ricerca, i filtri per categoria, Inventario, Esporta le giacenze in CSV, Nuovo articolo.
- Cantieri: i cantieri aperti e chiusi. Nel cantiere: il materiale arrivato rispetto al previsto, la parte di costo ancora provvisoria, il costo per tipo di materiale e per articolo, i documenti, il riepilogo in PDF, Chiudi il cantiere.
- Documenti: tutti i documenti, con la ricerca e i filtri; Importa fatture.

## Nuova registrazione (il tasto +)

- Consegna in cantiere: dal magazzino o dall'officina al cantiere, con il DDT interno numerato (per esempio 12/2026) e il PDF da scaricare.
- Carico da fornitore: è arrivato un DDT del fornitore, in magazzino, in officina o direttamente in cantiere. Si scrivono fornitore, numero e data del DDT, dove è arrivata la merce e le righe. Il prezzo si scrive se è sul DDT, altrimenti arriva con la fattura.
- Rientro dal cantiere: gli avanzi tornano in magazzino o in officina, con il DDT interno.
- Trasferimento: fra magazzino e officina, o da un cantiere all'altro.
- Inventario o rettifica: Inventario (si scrive quanto si conta, l'app registra la differenza), Rotto o scartato, Perso, Merce già presente (quando si comincia, con il prezzo pagato).
- Importa fatture: i file XML delle fatture elettroniche (anche .p7m o zip).

## Le quantità e le unità

- Ogni articolo si conta nella sua unità (sacchi, kg, metri, m², m³, pezzi, litri…). Le conversioni dell'articolo dicono quanto fa un'altra unità: 1 bancale = 60 sacchi, 1 barra di ø12 = 10,66 kg, 1 rotolo = 50 m. Kg, tonnellate e quintali si convertono da soli.
- Nei documenti la quantità si scrive nell'unità del DDT (bancali, barre, rotoli…) e l'app la converte. Se l'articolo non conosce un'unità, la conversione si aggiunge nell'articolo (Magazzino → l'articolo → Modifica → Altre unità).
- Il ferro tondo pesa 0,00617 × ø² kg al metro: ø8 0,395 kg/m, ø12 0,888 kg/m, ø16 1,578 kg/m.

## Articoli, luoghi e fornitori

- Nuovo articolo: da Magazzino → Nuovo articolo, oppure dentro una riga di un documento (+ Nuovo articolo). Nome, codice, categoria, unità, conversioni, scorta minima (Oggi avvisa quando magazzino e officine insieme scendono sotto), fornitore abituale.
- Un articolo già usato nei documenti non cambia unità e non si elimina: si archivia (non compare più nei moduli, resta nei documenti). Dal menu ⋮ di una riga, o trascinando la riga a sinistra: Modifica, Archivia, Elimina.
- Cantieri: da Cantieri → Nuovo cantiere, con commessa, cliente, responsabile, data di apertura e importo previsto per i materiali. Magazzini e officine: da Impostazioni → Magazzini e officine.
- Fornitori: si creano dal Carico da fornitore (+ Nuovo fornitore) o dalle fatture; si aprono dai documenti.

## Fatture

- Le fatture differite citano i DDT che pagano: Atlas li trova fra quelli dello stesso fornitore e confronta, articolo per articolo, quantità e prezzi. Importandola, i DDT prendono i prezzi veri.
- Se non torna, la fattura resta da controllare (con quanto si pagherebbe in più) finché non la si segna controllata o contestata. Un DDT citato e mai registrato si registra dove è arrivata la merce.
- Finché la fattura non arriva, un DDT vale l'ultimo prezzo pagato: nei cantieri si vede quanta parte del costo è provvisoria.

## Documenti: modificare, eliminare, PDF

- Si tocca un documento per aprirlo; dal menu ⋮: Modifica, Scarica il PDF (DDT interni), Elimina. Eliminare un documento cambia giacenze e costi.
- Il PDF del DDT interno ha mittente, luoghi, causale, trasporto, righe e spazio per colli, peso e firme.

## Impostazioni

- L'impresa: nome, ragione sociale, partita IVA, sede, telefono, email.
- Il servizio: l'attivazione con l'indirizzo del servizio e il codice dell'impresa, lo stato dell'abbonamento.
- Magazzini e officine; DDT interni e avvisi (lettere davanti al numero, trasporto di partenza, dopo quanti giorni un DDT senza fattura va segnalato, soglia di rincaro dei prezzi).
- Dati e backup: esporta il backup (tutti i dati, serve anche per portarli su un altro dispositivo) e importalo; esporta i costi dei cantieri.
- Aspetto: grafite scuro, chiaro, o come il dispositivo.
- Aiuto: chiama o scrivi all'assistenza.

## Persone e PIN

- Impostazioni → Persone e PIN (solo la direzione): «Attiva l'accesso con il PIN» crea prima la persona della direzione, poi si aggiungono le altre con nome, ruolo e PIN di 4 cifre. Da lì si cambia il PIN di una persona, il suo ruolo, la si toglie, o si spegne l'accesso.
- Con l'accesso acceso, l'app si apre su «Chi lavora oggi?»: si tocca il proprio nome e si mette il PIN. «Ricordami su questo telefono» tiene dentro anche alla prossima apertura; senza, dopo 10 minuti senza usarla l'app chiede di nuovo chi lavora. In alto c'è il nome di chi è dentro: da lì «Cambia persona» e «Cambia il PIN».
- Direzione: vede tutto. Magazzino: giacenze, cantieri (indirizzo, responsabile da chiamare, materiale arrivato) e DDT; registra consegne, arrivi, rientri, trasferimenti e inventari; non vede prezzi, valori, costi dei cantieri né fatture, e corregge o elimina solo i documenti registrati da lui. L'arrivo dal fornitore lo registra senza prezzi: arrivano con la fattura.
- Per chi è del magazzino, Oggi ha il microfono grande dell'assistente, le quattro registrazioni (Consegna, Arrivo, Rientro, Conta) e quello che ha fatto oggi.
- Ogni documento ricorda chi l'ha registrato («Registrato da»). PIN dimenticato: chi è del magazzino lo chiede alla direzione; la direzione lo rifà da «Ho dimenticato il PIN» con il codice dell'impresa (o la partita IVA).

## L'assistente

- Si apre dal pulsante dell'assistente in alto (o dal +). Si scrive o si parla: il microfono ascolta, l'assistente risponde anche a voce.
- Cerca nei dati e prepara registrazioni e modifiche: niente si scrive finché non si conferma con un tocco su Conferma, o dicendo «sì». «No» lascia stare, «annulla» torna indietro dopo aver confermato. Eliminare per sempre si conferma solo con il tasto rosso.
