# Review

Regole generali di giudizio per la review. Sorgente di `CODING_STANDARDS.md` nel repo.

## Ogni struttura ha un caso (a), (b) o (c)?

Per ogni struttura aggiunta (interfaccia, FB o classe base, metodo generico, parametro, elemento di libreria) chiedi: ha un caso (a), (b) o (c)? Se no, semplifica.

- (a) due o più usi reali, presenti oggi nel codice;
- (b) una variazione già presente nel codice, detta da Matteo o scritta nella spec o nel ticket;
- (c) serve a provare il codice senza macchina (simulazione nei test).

Un cambiamento solo possibile in futuro non è un caso.

## Involucri da togliere

Una struttura che nasconde poco dietro un'interfaccia grande, o che inoltra le chiamate a un altro elemento, va sempre tolta: il chiamante chiama direttamente il codice che fa il lavoro.

## Aggiunte ed eccezioni ai code smell di Fowler

La lista dei code smell di Fowler resta valida. Queste righe la completano:

- **Speculative Generality**: la misura è il caso (a), (b) o (c), non l'intuito. Struttura senza caso = smell.
- **Middle Man**: non è un giudizio caso per caso. Un involucro senza logica propria si toglie sempre.
- **Mysterious Name**: anche un nome diverso da quello del concetto in `GLOSSARY.md`, o un termine che non è nel glossario.
- **Duplicated Code**: confronta anche con il codice già presente nel repo e nelle librerie del progetto, non solo dentro la modifica.

Le eccezioni di un linguaggio stanno nel suo file `docs/standards/<linguaggio>.md` e valgono solo per quel linguaggio.

## Duplicazione

Codice che ripete una logica già presente nel repo o in una libreria usata: segnala dove sta l'originale e proponi di usarlo.

## Complessità

Giudica la complessità senza limiti numerici. Domanda: è il codice più semplice che si possa cambiare senza paura? Se no, proponi la forma più diretta.
