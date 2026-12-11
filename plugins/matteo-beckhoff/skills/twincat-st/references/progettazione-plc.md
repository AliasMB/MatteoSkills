# Progettazione PLC

Regole di progettazione per TwinCAT 3 (ST/ExST). Si leggono dopo `progettazione.md` di `coding-rules`. Ogni struttura e ogni pattern di questo file valgono solo con un caso (a), (b) o (c) di `progettazione.md`.

Le references della skill restano il manuale: questo file le cita per nome, non le copia.

## Principi PLC

- **Determinismo**: niente allocazione nella parte ciclica, niente cicli di durata non limitata.
- **Online change sicuro**: sai quali modifiche lo rompono (layout di FB, interfacce, puntatori); `REFERENCE` e `POINTER` si riassegnano ogni ciclo o dopo un online change.
- **Safety fuori dal framework**: lo stato TwinSAFE si legge, non si decide.
- **Diagnostica uniforme**: ogni FB espone errore e stato nello stesso modo.

## Regole R1–R6

R4 non esiste più: i numeri restano quelli del framework.

### R1. Il nucleo non si tocca per una macchina

Obiettivo: una correzione o un miglioramento del framework deve arrivare a tutte le macchine.

Cosa fare: se una macchina ha bisogno di un comportamento diverso, lo si mette in un punto di estensione previsto (per esempio una strategia di azzeramento). Se il punto non esiste, si aggiunge al framework con una nuova versione, e poi lo si usa.

### R2. Ciò che può cambiare sta dietro un'interfaccia

Obiettivo: chi usa un componente dipende da cosa sa fare, non da come lo fa. Così pannello, assi, I/O e tipo di allarmi cambiano da cliente a cliente senza riscrivere chi li usa.

Cosa fare: una Unit o un Equipment usa un'interfaccia (I_Cylinder, I_AlarmSink), mai un FB concreto di un fornitore né un indirizzo AT %. Gli AT % stanno solo nella GVL degli I/O della macchina (IN_bClampExtended).

### R3. Ogni componente funziona anche simulato

Obiettivo: provare le sequenze senza la macchina e arrivare in cantiere con logica già provata.

Cosa fare: ogni componente ha un modo simulato che risponde come il reale: stessi stati, tempi plausibili, stessi errori. Se un componente non si può ancora simulare, aggiungi le modifiche che servono.

Un finto di test che sostituisce un'interfaccia di libreria (es. `I_PackML_Control` di SPT) si scrive dal sorgente della libreria e ne imita rifiuti e condizioni (stati in cui un comando è accettato). Un finto che accetta tutto fa passare un controllo che con i moduli veri si blocca.

### R5. Ogni macchina sa esattamente cosa contiene

Obiettivo: poter ricostruire, fra due anni, il software esatto di una macchina consegnata e sapere quali macchine hanno un certo bug.

Cosa fare: versioni di libreria esatte nei riferimenti, mai *; un tag git per ogni consegna; se la struttura dei dati persistenti (ricette, calibrazioni) cambia, cambia anche il suo numero di versione e si scrive la migrazione.

### R6. Si capisce senza chiedere a Matteo

Obiettivo: un junior deve poter mettere in servizio e modificare una macchina standard da solo.

Cosa fare: nomi standard, presi da `GLOSSARY.md` del repo; nomi presi dalla macchina (Gripper, Conveyor), non Manager, Helper o Handler; un FB fa una cosa sola; nessun pattern senza un esempio documentato.

## Pattern ammessi

Usali solo con un caso (a), (b) o (c). Codice nuovo in libreria, pattern compresi, solo se lo decide Matteo.

| Pattern | Dove serve | Forma TwinCAT |
|---|---|---|
| State | macchina a stati della macchina e delle sequenze | `CASE` su `E_State` dentro un metodo, una transizione per stato (`advanced-patterns.md`, State Machine Pattern) |
| Strategy | azzeramento, reset, modi di lavoro sostituibili | interfaccia (`I_HomeStrategy`) assegnata in init |
| Command | comandi asincroni con esito | FB comando con Start, Busy, Done, Error e token di esecuzione |
| Observer | allarmi che salgono verso Unit e Application, sink HMI | lista fissa di `I_AlarmListener` registrati in init |
| Composite | albero Application → Unit → Equipment | array fisso di interfacce figlie, ciclo `FOR` |
| Adapter | pannello, assi NC o drive diversi, I/O | FB che implementa l'interfaccia del framework sopra la libreria esterna |
| Template Method | sequenza base con passi da riempire | FB `ABSTRACT` con metodi astratti |

## Pattern su proposta

Proponi il pattern a Matteo con il caso (a), (b) o (c). Usalo solo dopo il suo sì.

- Factory: scelta tra istanze dichiarate, oppure `__NEW` alle condizioni sotto.
- Decorator di un livello.
- Chain of Responsibility corta.
- Visitor sull'albero Application → Unit → Equipment.
- Mediator.
- Singleton come FB unico in una GVL.

## Pattern vietati

- `__NEW` fuori da una factory.
- Builder.
- Prototype.

## `__NEW` e factory

Una factory è un blocco la cui responsabilità è creare e restituire istanze concrete dietro un'interfaccia o un tipo base, separando la scelta del tipo concreto da chi lo usa. Quando creiamo una factory mettiamo il suffisso `Factory` nel nome dell'FB (es. `FB_AxisFactory`); per riconoscere una factory cerca il suffisso `Factory` (oppure, su codice non nostro, il ruolo sopra).

`__NEW` si usa solo dentro una factory approvata da Matteo, con tutte queste condizioni:

- alloca solo in `FB_init`, mai in altri metodi né nella parte ciclica;
- controlla il risultato `<> 0` subito dopo e, se è 0, espone l'errore;
- libera con `__DELETE` in `FB_exit`;
- il layout di un tipo creato con `__NEW` cambia solo con un download: l'online change non è possibile.

Motivo: online change bloccato, memory leak nel pool del router con sistema instabile, allocazione fallita che ritorna 0. Sintassi in `datatypes-memory.md`, `FB_init`/`FB_exit` in `advanced-patterns.md`.

## `EXTENDS`

Prima scelta: interfaccia più composizione.

- Fino a 2 livelli: libero.
- 3° livello: solo con un caso (a), (b) o (c).
- Dal 4° livello: vietato.
- Si conta dalla prima base, anche se sta in una libreria esterna. Una base di libreria esterna conta come 1 livello (non si conta la sua gerarchia interna).

Non contano nel limite:

- ogni FB `ABSTRACT`, anche più di uno nella catena e con qualsiasi numero di figli; un FB `ABSTRACT` nuovo si propone a Matteo e si crea solo dopo il suo sì;
- `__System.IQueryInterface`.

## Interfacce

Ogni interfaccia eredita da `__System.IQueryInterface`, in modo diretto o indiretto. Così funziona `__QUERYINTERFACE`: per esempio la Unit comanda il reset solo ai figli che implementano `I_Resettable`. Una interfaccia piccola per ogni client, non una grande per tutti. Forma in `advanced-patterns.md`, Interface Implementation.

## Control e status word

Control word e status word di un azionamento: `UNION` con la word intera e una STRUCT di `BIT`. Non usare maschere di bit. I nomi seguono `naming-conventions.md`.

## Commenti in ST

Le regole generali sui commenti stanno in `progettazione.md`. In ST:

- `// ====` titolo di sezione: serve a Matteo per navigare. Lascialo dove è e ignoralo.
- `// !` commento nel corpo per una relazione che il codice non mostra subito. Leggilo e verificalo sempre sul codice.
- `(* *)` nel corpo conta come commento: valgono le stesse regole.
- Commento di dichiarazione: sulla stessa riga, a fianco della dichiarazione. Così l'IDE lo mostra come tooltip.
