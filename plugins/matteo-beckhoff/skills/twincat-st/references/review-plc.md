# Review PLC

Regole di giudizio per la review di codice TwinCAT 3. Sorgente di `docs/standards/twincat-st.md` nel repo. Valgono in aggiunta a `CODING_STANDARDS.md`.

## Regole di progettazione

Verifica che il codice rispetti le regole di progettazione elencate in `CODING_STANDARDS.md` (per TwinCAT anche `progettazione-plc.md`: R1–R6, pattern, `EXTENDS`, `__NEW`). Segnala ogni violazione con il nome della regola.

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
- `FUNCTION` che restituisce `REFERENCE`, `POINTER` o interfaccia a dati propri (locali o `VAR_OUTPUT`). È ammesso se il dato arriva come parametro. Una `FUNCTION` non usa `VAR_STAT` né GVL.
- `CASE` senza `ELSE`: un enum può essere esteso o non strict.
- `BOOL` con un nome che non descrive lo stato `TRUE` (`bEStopOk`, non `bEStopNotPressed`). Il segnale grezzo resta dentro il FB che lo interpreta.
- Metodo con tipo di ritorno che non assegna il valore di ritorno in modo esplicito.
- `VAR_OUTPUT` nuovo non in fondo al blocco.
- Assegnazione dentro un'espressione. È ammessa `A := B := 0`.
- `JMP`: usa `RETURN`.
- FB asincrono (dura più cicli: ADS, motion, file, es. `PLC_Stop`) senza una di queste quattro cose: istanza permanente chiamata ogni ciclo (non locale in un metodo); errore gestito; nuovo fronte per ritentare; effetto accettabile se parte a macchina in marcia.
- FB derivato, o che implementa un'interfaccia, che al posto della base cambia il comportamento per il chiamante.
