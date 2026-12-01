---
name: coding-rules
description: "Mappa dei controlli sul codice scritto da un LLM: dice per ogni fase (progettazione, controlli, test, review, retro) quale regola vale e dove sta il prossimo anello. Usa prima di progettare, scrivere o rivedere codice (TwinCAT, Siemens, Omron, C#, Python…)."
---

# Regole di codice — mappa dei controlli

## Principio

Scrivi il codice più semplice che si possa cambiare senza paura. Misura ogni scelta con due domande:

1. Se cambio questo comportamento, quanti posti tocco?
2. Dopo la modifica, come so di non aver rotto niente?

## Mappa dei controlli

Carica solo l'anello del passo in corso.

| Livello | Fase | Dove sta l'anello | Chi lo attiva |
|---|---|---|---|
| 0, 1 (e 3 pensato) | Progettazione | `progettazione.md` di questa skill + file di progettazione del linguaggio (`twincat-st` → `progettazione-plc.md`) | hook di `matteo-core` alla prima modifica di un file di codice |
| 2 | Dopo ogni modifica e a ogni commit | linter del repo (`checks.cmd`), comandi nella skill del linguaggio | hook `PostToolUse`, hook git `pre-commit`, CI al push |
| 3 | Test | test del linguaggio (TwinCAT: TF1140 per categoria), `/mattpocock-skills:tdd` | skill del linguaggio |
| 4 | Fine task | `CODING_STANDARDS.md` + `docs/standards/<linguaggio>.md` nel repo, `code-review` poi `ponytail-review` (in conflitto vincono gli standard) | fine del task |
| 5 | Dopo la review | Matteo, solo modifiche rischiose | resoconto della review |
| Retro | Chiusura | `/mattpocock-skills:retro` + riga di miglioramento continuo in matteo-habits | Matteo; l'LLM la propone |

I file di regole sono in `${CLAUDE_SKILL_DIR}/references/`: `progettazione.md` (progettazione) e `review.md` (sorgente di `CODING_STANDARDS.md`).

## Commenti: la verità sta nel codice

Ricava il significato solo dal codice. Leggi solo i commenti che iniziano con `!` e verificali sempre sul codice, in ogni fase: scrittura, review, diagnosi. Gli altri commenti possono essere vecchi: non usarli come prova.

## Catena

Ogni file cita il prossimo anello per nome di skill o di file, mai con un percorso assoluto. Cercalo con il tool Skill o nella cartella di lavoro. Se non lo trovi, fermati e scrivi:

`ANELLO MANCANTE: <nome> (cercato da <file>)`

Non sostituire l'anello mancante con un ripiego.

## Fine ticket

Se nel ticket Matteo ha corretto un tuo risultato, proponi `/mattpocock-skills:retro`. Non lanciarla: decide Matteo.
