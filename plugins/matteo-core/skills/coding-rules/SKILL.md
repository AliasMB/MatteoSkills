---
name: coding-rules
description: "Mappa dei controlli sul codice scritto da un LLM: per ogni fase dice quale regola vale e dove sta il prossimo anello. Usa quando progetti, scrivi o rivedi codice."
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
| 0, 1 | Progettazione | `progettazione.md` di questa skill + file di progettazione del linguaggio (`twincat-st` → `progettazione-plc.md`); test pensati prima con `/mattpocock-skills:tdd` (seam concordati con Matteo) | hook di `matteo-core`: nega la prima modifica di codice di ogni agente finché non ha letto i file con `Read`, per intero (in Antigravity passa e il testo arriva al passo dopo) |
| 2 | Dopo ogni modifica e a ogni commit | linter del repo (`checks.cmd`), comandi nella skill del linguaggio | hook `PostToolUse`, hook git `pre-commit`, CI al push |
| 3 | Test | test del linguaggio (TwinCAT: TF1140 per categoria), `/mattpocock-skills:tdd` | skill del linguaggio |
| 4 | Fine task | `CODING_STANDARDS.md` + `docs/standards/<linguaggio>.md` nel repo, `mattpocock-skills:code-review` (nome completo: l'hook blocca quella di Claude Code) poi `ponytail-review` (in conflitto vincono gli standard). Dopo ogni correzione al codice rifai la review | fine del task |
| 5 | Dopo la review | Matteo, solo modifiche rischiose | resoconto della review |
| Retro | Chiusura | `/mattpocock-skills:retro` + riga di miglioramento continuo in matteo-habits | Matteo; l'LLM la propone |

I file di regole sono in `references/` (nella cartella di questa skill): `progettazione.md` (progettazione) e `review.md` (sorgente di `CODING_STANDARDS.md`).

## Copia nel repo

`python <SKILL_DIR>/scripts/sync.py <repo>` scrive `CODING_STANDARDS.md` (da `review.md`) e `docs/standards/<linguaggio>.md` (dal file di review del linguaggio, es. `twincat-st` → `review-plc.md`) nel Blocco generato tra `<!-- coding-rules:start -->` e `<!-- coding-rules:end -->`. Le Regole del repo fuori dal blocco non si toccano. Con `--check` non scrive niente. `<SKILL_DIR>` è la cartella di questo `SKILL.md` (in Claude Code: "Base directory for this skill"). Lancia gli script con questo percorso assoluto: la shell parte dalla cartella del progetto, non da quella della skill.

| Esito | Uscita | Cosa fai |
|---|---|---|
| `aggiornata` | 0 | niente |
| `mancante`, `vecchia` | 3, 4 | lancia `sync`, mostra il diff a Matteo, commit solo con il suo ok |
| `modificata a mano`, `senza marcatori` | 5, 6 | non sovrascrivere: mostra il file a Matteo e proponi dove spostare il contenuto |

I linguaggi vengono dalle estensioni (tabella in `scripts/languages.json` nella cartella di questa skill, condivisa con gli hook). Per correggerli scrivi fuori dal blocco di `CODING_STANDARDS.md` una riga `coding-rules linguaggi: twincat-st, scl`. Un linguaggio senza file di review dà `RIFERIMENTO MANCANTE`: `mattpocock-skills:code-review` parte lo stesso. Proponi a Matteo di aggiungere il linguaggio e, dopo il suo sì, segui la procedura sotto.

Nel blocco di `CODING_STANDARDS.md` `sync` scrive anche la sezione "Regole di progettazione da verificare": `matteo-core:coding-rules/progettazione.md` e il file `design` di ogni linguaggio del repo (es. `matteo-beckhoff:twincat-st/progettazione-plc.md`), come nomi logici `plugin:skill/file`, mai percorsi. Un cambio dell'elenco rende la copia `vecchia`; un cambio della sola versione del plugin no. Chi legge il file senza i plugin di Matteo vede solo i nomi.

Questa skill contiene solo la mappa: caricarla non sblocca la modifica.

Gli hook di `matteo-core` lanciano `sync --check` alla prima modifica di codice in un repo e prima di `mattpocock-skills:code-review` (tool Skill o comando `/`): copia non `aggiornata` → `mattpocock-skills:code-review` bloccata con motivo e azione. Il repo da rivedere viene dal percorso negli argomenti della review; senza percorso, dalla cartella corrente. Repo non trovato o più di uno → bloccata: rilanciala con un solo percorso, tra virgolette se contiene spazi. Copia `aggiornata` → l'hook risolve i nomi dell'elenco in percorsi assoluti (repo dei plugin, poi cache con la versione più alta) e li inserisce nel contesto. Passa questi percorsi al sotto-agente Standards di `mattpocock-skills:code-review` insieme ai file degli standard del repo: il sotto-agente li legge da solo, non ricopiarne il testo. Nome non risolto → `RIFERIMENTO MANCANTE: <nome> (cercato da hook coding-rules di matteo-core)`.

## Aggiungere un linguaggio

Costruisci la stessa struttura di `twincat-st`. Esempio per un linguaggio `<x>` con skill `<skill>` nel plugin `<plugin>`:

1. `scripts/languages.json`: voce `<x>` con le estensioni (`"ext"`), se manca.
2. `<skill>/references/progettazione-<x>.md`: regole di progettazione del linguaggio. Prima riga: "Si leggono dopo `progettazione.md` di `coding-rules`".
3. `<skill>/references/review-<x>.md`: regole di review. Prima riga: "Sorgente di `docs/standards/<x>.md` nel repo".
4. `<skill>/SKILL.md`: due righe di catena, "Prima di progettare: skill `coding-rules`, poi `progettazione-<x>.md`" e "Review: `review-<x>.md`, sorgente di `docs/standards/<x>.md` nel repo (lo scrive `sync` di `coding-rules`)".
5. `scripts/languages.json`: voci `"design": ["<plugin>", "<skill>", "progettazione-<x>.md"]` e `"review": ["<plugin>", "<skill>", "review-<x>.md"]`.
6. Bump di `version` in `plugin.json` di ogni plugin toccato, `claude plugin validate .`, commit.
7. Nel repo di lavoro: `sync`, diff a Matteo, commit solo con il suo ok.

I contenuti dei file di regole li decide Matteo: proponi, non inventare regole.

## Commenti: la verità sta nel codice

Ricava il significato solo dal codice. Leggi solo i commenti che iniziano con `!` e verificali sempre sul codice, in ogni fase: scrittura, review, diagnosi. Gli altri commenti possono essere vecchi: non usarli come prova.

## Catena

Ogni file cita il prossimo anello per nome di skill o di file, mai con un percorso assoluto. Cercalo con il tool Skill o nella cartella di lavoro. Se non lo trovi, fermati e scrivi:

`RIFERIMENTO MANCANTE: <nome> (cercato da <file>)`

Non sostituire l'anello mancante con un ripiego.

## Fine ticket

Se nel ticket Matteo ha corretto un tuo risultato, proponi `/mattpocock-skills:retro`. Non lanciarla: decide Matteo.
