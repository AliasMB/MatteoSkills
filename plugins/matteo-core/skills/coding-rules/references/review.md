# Review

Regole generali di giudizio per la review. Sorgente di `CODING_STANDARDS.md` nel repo.

## Regole di progettazione

Verifica che il codice rispetti le regole di progettazione elencate in `CODING_STANDARDS.md`, sezione "Regole di progettazione da verificare". Segnala ogni violazione con il nome della regola.

## Aggiunte ed eccezioni ai code smell di Fowler

La lista dei code smell di Fowler resta valida, con queste aggiunte:

- **Speculative Generality**: misurala con il caso (a), (b) o (c) di `progettazione.md`. Una struttura senza caso è uno smell.
- **Middle Man**: un involucro si toglie sempre, non caso per caso.
- **Mysterious Name**: segnala anche un nome diverso da quello del concetto in `GLOSSARY.md`.

Le eccezioni di un linguaggio stanno nel suo file `docs/standards/<linguaggio>.md` e valgono solo per quel linguaggio.

## Duplicazione

Confronta il codice nuovo anche con il codice del repo e delle librerie del progetto, non solo dentro la modifica. Se ripete una logica che esiste già, segnala dove sta l'originale e proponi di usarlo.

## Complessità

Giudica la complessità senza limiti numerici. Domanda: è il codice più semplice che si possa cambiare senza paura? Se no, proponi la forma più diretta.
