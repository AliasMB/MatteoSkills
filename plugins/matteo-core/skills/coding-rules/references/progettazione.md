# Progettazione

Regole generali di progettazione: valgono per ogni linguaggio. Le regole del linguaggio stanno nel suo file di progettazione.

## Una struttura nuova solo con un caso (a), (b) o (c)

Una struttura in più è un'interfaccia, un FB o classe base, un metodo generico, un parametro o un elemento di libreria. Aggiungila solo se oggi riduce i posti da toccare per un cambiamento già noto:

- (a) due o più usi reali, presenti oggi nel codice;
- (b) una variazione già presente nel codice, detta da Matteo o scritta nella spec o nel ticket;
- (c) serve a provare il codice senza macchina (simulazione nei test).

Senza (a), (b) o (c) scrivi il codice diretto.

Esempio: con un solo cilindro niente `FB_GenericActuator` con 12 parametri; con due cilindri uguali un `FB_Cylinder`; con azzeramenti diversi tra due macchine un'interfaccia `I_Homing`.

Non scrivere un involucro che inoltra le chiamate dietro un'interfaccia grande: chiama direttamente il codice che fa il lavoro.

## Cerca prima di scrivere

Prima di scrivere un elemento nuovo, cerca nel repo e nelle librerie usate dal progetto un elemento che fa già la stessa cosa. Se esiste, usalo.

## Commenti mentre scrivi

- Commento sulla dichiarazione (variabile, metodo, proprietà, FB, classe, tipo, ogni elemento che l'IDE mostra come tooltip): ammesso, non obbligatorio.
- Nel corpo del codice: solo un commento che inizia con `!`, per una relazione o un funzionamento che il codice non mostra subito.
- Mai un commento che giustifica un ripiego. Un ripiego si segnala a Matteo nella risposta, non nel codice.

## Nomi dal glossario

Un nome per concetto, preso da `GLOSSARY.md` del repo. Un termine nuovo va prima nel glossario, poi nel codice.
