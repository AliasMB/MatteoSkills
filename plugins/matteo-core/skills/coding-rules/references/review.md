# Review

Regole generali di giudizio per la review. Sorgente di `CODING_STANDARDS.md` nel repo.

## Ogni struttura ha un caso (a), (b) o (c)?

Per ogni struttura aggiunta (interfaccia, FB o classe base, metodo generico, parametro, elemento di libreria) chiedi: ha un caso (a), (b) o (c)? Se no, semplifica.

- (a) due o più usi reali, presenti oggi nel codice;
- (b) una variazione già presente nel codice, detta da Matteo o scritta nella spec o nel ticket;
- (c) serve a provare il codice senza macchina (simulazione nei test).

## Involucri da togliere

Un involucro inoltra le chiamate dietro un'interfaccia grande e aggiunge poca logica propria. Toglilo sempre: il chiamante chiama direttamente il codice che fa il lavoro.

## Aggiunte ed eccezioni ai code smell di Fowler

La lista dei code smell di Fowler resta valida, con queste aggiunte:

- **Speculative Generality**: misurala con il caso (a), (b) o (c). Una struttura senza caso è uno smell.
- **Middle Man**: un involucro si toglie sempre, non caso per caso.
- **Mysterious Name**: segnala anche un nome diverso da quello del concetto in `GLOSSARY.md`.

Le eccezioni di un linguaggio stanno nel suo file `docs/standards/<linguaggio>.md` e valgono solo per quel linguaggio.

## Duplicazione

Confronta il codice nuovo anche con il codice del repo e delle librerie del progetto, non solo dentro la modifica. Se ripete una logica che esiste già, segnala dove sta l'originale e proponi di usarlo.

## Complessità

Giudica la complessità senza limiti numerici. Domanda: è il codice più semplice che si possa cambiare senza paura? Se no, proponi la forma più diretta.
