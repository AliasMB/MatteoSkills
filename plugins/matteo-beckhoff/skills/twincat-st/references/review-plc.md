# Review PLC

Regole di giudizio per la review di codice TwinCAT 3. Sorgente di `docs/standards/twincat-st.md` nel repo. Valgono in aggiunta a `CODING_STANDARDS.md`.

## Domande di review R1–R6

- **R1** Il nucleo non si tocca per una macchina: questa modifica poteva stare in un punto di estensione?
- **R2** Ciò che può cambiare sta dietro un'interfaccia: l'interfaccia ha già due implementazioni, almeno una reale e una simulata?
- **R3** Ogni Equipment funziona anche simulato: il simulato produce gli stessi errori del reale?
- **R4** In libreria solo codice provato e usato due volte: serve davvero a due macchine, e ha i suoi test?
- **R5** Ogni macchina sa esattamente cosa contiene: se la struttura dei dati persistenti è cambiata, ci sono la migrazione e il suo test?
- **R6** Si capisce senza chiedere a Matteo: un FB fa una cosa sola, e un junior lo capisce senza spiegazioni?

## Eccezioni PLC ai code smell di Fowler

Questi casi non sono smell in ST. Valgono solo per TwinCAT.

- Stato mutabile che resta tra un ciclo e il successivo.
- `FOR` su un array fisso: in ST non esistono map e filter.
- Dati globali, solo nella GVL degli I/O e nelle costanti.
- STRUCT di soli dati.
- Molti `BOOL` di I/O.
- Un `CASE` lungo, da solo.

## Cosa segnalare

- Stato che si ramifica: `IF`/`CASE` annidati, più azioni indipendenti nello stesso FB.
- Macchina a stati con salti avanti e indietro, flusso non lineare. Non contano l'uscita verso errore o reset e il ritorno al primo stato. Proponi sotto-sequenze o una tabella di transizioni chiara. È un giudizio, senza un numero.
- GVL letta o scritta dentro un FB. Le costanti sono escluse.
- `EXTENDS` oltre il limite di `progettazione-plc.md`: 3° livello senza un caso (a), (b) o (c), oppure 4° livello. Si conta dalla prima base, anche in librerie esterne. Un livello `ABSTRACT` non conta solo se ha 2 FB concreti nel codice che lo estendono direttamente, è l'unico escluso nella catena e Matteo ha detto sì.
- Nomi `Manager`, `Helper`, `Handler`, finché `tcnaming` non li controlla.
- `FUNCTION` che restituisce `REFERENCE`, `POINTER` o interfaccia a dati propri (locali o `VAR_OUTPUT`). È ammesso se il dato arriva come parametro. Una `FUNCTION` non usa `VAR_STAT` né GVL.
- Interfaccia grande: proponi un'interfaccia piccola per ogni client.
- `CASE` senza `ELSE`: un enum può essere esteso o non strict.
- `BOOL` con un nome che non descrive lo stato `TRUE` (`bEStopOk`, non `bEStopNotPressed`). Il segnale grezzo resta dentro il FB che lo interpreta.
- Metodo con tipo di ritorno che non assegna il valore di ritorno in modo esplicito.
- `VAR_OUTPUT` nuovo non in fondo al blocco.
- Assegnazione dentro un'espressione. È ammessa `A := B := 0`.
- `JMP`: usa `RETURN`.
- FB derivato, o che implementa un'interfaccia, che al posto della base cambia il comportamento per il chiamante.
- `__NEW` fuori da una factory approvata, o senza le condizioni di `progettazione-plc.md`.
- Pattern su proposta usato senza il sì di Matteo; pattern vietato.

## Nomi

Gli altri nomi li controlla `tcnaming`: non segnalarli.
