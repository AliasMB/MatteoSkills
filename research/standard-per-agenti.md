# Come altri organizzano gli standard di codice per agenti

Ticket: AliasMB/MatteoSkills#3 (mappa #1). Data: 2026-11-30. Domanda: esempi reali di `CODING_STANDARDS.md` / `CONTRIBUTING.md` / file per tema scritti per agenti LLM: come li dividono, quanto sono lunghi, come rimandano a linter e controlli automatici.

Già coperti altrove (non ripetuti): Matt Pocock e Lauren Tan, in `Beckhoff/CodeReview/fonti/ricerca-anti-slop.md`.

Metodo: fonti primarie (documentazione dei produttori degli strumenti, paper, file dei repo letti direttamente con `gh api` su HEAD il 2026-11-30). Righe e parole dei file dei repo sono misurate da me; i repo cambiano, quindi sono ordini di grandezza.

## Sintesi (5 punti)

1. **Nessuno usa un `CODING_STANDARDS.md` monolitico per gli agenti.** I repo grandi hanno un file radice corto/medio più file per tema caricati solo quando servono: VS Code usa 40 file in `.github/instructions/` con `applyTo` (glob); Next.js usa un `AGENTS.md` radice più `AGENTS.md` nelle sottocartelle e skill; Cursor e Claude Code offrono regole con glob. Conferma la decisione 2 (più file per tema).
2. **La divisione prevalente è per ambito (percorso) e per tema, non per livello di controllo.** Un file = un tema (`testing`, `disposable`, `telemetry`); l'ambito si dichiara con un glob nel frontmatter. La divisione per fase (scrivere / testare / committare / rivedere) esiste come sezioni o skill, non come cartelle (Next.js: build, test, lint, PR, commit; Home Assistant: commit, PR, review, comandi, test).
3. **Lunghezza: la guida ufficiale è sotto 200 righe per file** (Claude Code) o sotto 500 righe per regola (Cursor). I file reali sono più lunghi alla radice (Next.js 532 righe, VS Code 179, Ruff 242, Home Assistant 77) e spostano il dettaglio altrove (Next.js: 103 righe in `test/AGENTS.md`, 14 skill). Mediana in 2.303 file di contesto: 335-535 parole a seconda dello strumento.
4. **I controlli automatici si citano come comando eseguibile e si lasciano al linter, non si ripetono come prosa.** Cursor: evita di copiare guide di stile complete, usa un linter. Claude Code: una regola senza eccezioni, o che l'agente ignora, va in un hook, non in CLAUDE.md. I repo reali scrivono il comando esatto (`pnpm lint`, `prek run --files ...`, `cargo clippy`) e dicono *quando* lanciarlo.
5. **Evidenza di efficacia: file lunghi e panoramiche non aiutano.** Lo studio ETH (arXiv 2602.11988) trova che i file di contesto di solito non migliorano il tasso di successo e alzano il costo di oltre il 20%; le istruzioni vengono seguite, le panoramiche del repo no. Utili: pratiche non standard, cioè "cosa non si deduce dal codice". Il pattern "Learnings" di VS Code è un esempio concreto del ciclo di retro (decisione 17).

## 1. Come dividono i file

| Fonte | Struttura | Criterio di divisione |
|---|---|---|
| Claude Code, documentazione memoria | `CLAUDE.md` + `.claude/rules/*.md`, ricorsivo, `paths:` nel frontmatter per caricarli solo con file corrispondenti; `@import` per organizzare ma senza ridurre il costo di contesto | un tema per file, nome descrittivo (`testing.md`, `api-design.md`); ambito per percorso |
| Cursor, documentazione regole | `.cursor/rules/*.mdc`, 4 tipi: sempre, "applica in modo intelligente" (decide l'agente dalla descrizione), per file (glob), manuale | per ambito e per modalità di attivazione |
| AGENTS.md (agents.md) | un `AGENTS.md` per sottoprogetto, vince il più vicino al file; sezioni suggerite: panoramica, build e test, stile, test, sicurezza, commit/PR | per sottoprogetto (monorepo) |
| VS Code | `.github/copilot-instructions.md` (179 righe) + 40 file `.github/instructions/*.instructions.md` con `description` e `applyTo` + `.github/skills/` + `AGENTS.md` locale in `.eslint-plugin-local/` | per tema (accessibilità, `disposable`, telemetria, test, commit, CSS...) e per percorso |
| Next.js | `AGENTS.md` radice (532 righe), `AGENTS.md` in `test/`, `crates/`, `turbopack/`, `evals/`...; sezione "Specialized Skills" con 14 skill per i flussi condizionali ("Keep baseline iteration/build/test policy in this file") | per cartella, più skill per procedure approfondite |
| Home Assistant | un `AGENTS.md` (77 righe) con sezioni Git, PR, Code review, Comandi, Python, Test, Workflow, Buone pratiche, Policy AI; la conoscenza per componenti sta in una skill (`ha-integration-knowledge`) | per fase/attività, più una skill per ambito |
| Ruff | `AGENTS.md` (242 righe) con Prima di contribuire, Convenzioni PR, Regole di review, Test, Clippy, Debug, Linee guida; riferimenti in `.agents/references/` (threat model); `CLAUDE.md` di una riga | per fase (PR, review, test, lint) |
| Pydantic | `AGENTS.md` di una riga: leggi `CONTRIBUTING.md`, in particolare le sezioni Pull Requests, Writing tests, Commit and push | nessuna copia: l'agente legge il file per umani, con le sezioni indicate |

Osservazioni:

- **Frontmatter con descrizione + glob** è il meccanismo comune (VS Code, Cursor, Claude Code). La descrizione dice "quando consultare": VS Code scrive "Reference when writing or reviewing code".
- **Più fasi stanno nello stesso file radice**, divise per sezione. Nessuno dei repo guardati ha cartelle per fase. L'unica divisione esplicita per fase è nelle skill (Next.js: `$create-pr`, `$rebase-pr`, `$run-tests`).
- **Meta-file sulle regole**: VS Code ha `learnings.instructions.md` (come aggiungere un apprendimento), Next.js ha `$authoring-skills` (come creare e mantenere le skill).
- **Il puntatore è breve**: Next.js elenca ogni skill in una riga con "usa quando"; Pydantic rimanda con una frase.

## 2. Livelli di regola (controllo / giudizio / principio)

Nessuna fonte usa tre livelli espliciti. Si trovano però due distinzioni equivalenti.

- **Deterministico vs guida.** Documentazione Claude Code (best practices): CLAUDE.md e skill sono non deterministici; hook, regole di blocco, test, typecheck, CI sono deterministici. Se qualcosa deve succedere ogni volta, è un hook; CLAUDE.md è per le linee guida, e Claude può decidere che una linea non si applica. Se una riga ignorata, anche rinforzata, continua a essere ignorata, va in un hook; se un hook copre solo una preferenza, va tolto.
- **Cosa l'agente non può dedurre.** Claude Code: scrivi solo ciò che Claude non trova da solo (vale anche per le skill). Lo studio ETH conclude lo stesso: i file servono per le pratiche non standard.

Si accorda con la decisione 12 (ogni regola al livello più basso possibile) e con la retro.

## 3. Lunghezza

| Fonte | Numero |
|---|---|
| Claude Code | file `CLAUDE.md` sotto 200 righe; oltre, consumano più contesto e riducono l'aderenza; il resto in regole con `paths` |
| Cursor | regole sotto 500 righe, da dividere in regole piccole e componibili |
| Studio su 2.303 file di contesto (1.925 repo, arXiv 2511.12884) | parole mediane: Copilot 535, Claude Code 485, Codex 335; 6-7 titoli H2 a mediana; leggibilità "difficile" (Flesch 42-51) |
| Repo misurati | Next.js radice 532 righe / 4.329 parole (outlier lungo); `test/AGENTS.md` 103 / 872; Ruff 242 / 2.964; VS Code radice 179 / 2.276; Home Assistant 77 / 1.491; Pydantic 1 / 18; `packages/next/AGENTS.md` 7 / 45; i `.instructions.md` di VS Code vanno da 20 a 308 righe (`disposable` 20, `writing-tests` 57, `telemetry` 308) |

Il GitHub Blog (oltre 2.500 repo) non dà un limite di righe: consiglia di partire minimi e aggiungere dettaglio quando l'agente sbaglia.

## 4. Come rimandano a linter e controlli automatici

Pattern osservati nei file reali:

- **Comando esatto, con flag e ambito.** Next.js: `pnpm lint` (types, prettier, eslint, ast-grep), `pnpm lint-fix`, `pnpm types`. VS Code: `pnpm run oxlint <file modificati>` per il lint mirato, `valid-layers-check` solo se cambia la stratificazione dei moduli. Home Assistant: a fine sessione, un comando `prek run --files` su file committati, modificati e non tracciati.
- **Dire quando lanciarlo, non solo che esiste.** VS Code: scegli la validazione in base a portata e rischio, niente build o type check larghi come rito di completamento; riusa la validazione riuscita finché gli input non cambiano.
- **Avvisare dei falsi verdi.** Next.js: un `tsconfig` fatto a mano su un solo file segnala pulito mentre la CI fallisce; usare i comandi del repo.
- **Le regole imposte da lint personalizzati si descrivono dove sono implementate.** Next.js: `@next/internal/no-as-any` e `@next/internal/require-disable-reason` rifiutano i disable senza motivo; l'AGENTS.md spiega solo il formato del motivo. VS Code: la cartella dei lint locali ha un proprio `AGENTS.md` ("Writing lint rules": velocità, misura, verifica).
- **Il linter sostituisce la prosa.** Cursor: evita guide di stile complete, usa un linter. Home Assistant, sezione Code review: non commentare stile, formattazione o lint (li fa il controllo automatico).
- **Parità con la CI.** Next.js: esegui esattamente ciò che esegue il pre-commit hook sui file cambiati. agents.md: l'agente tenta i controlli programmatici e corregge i fallimenti prima di finire.
- **Enforcement fuori dal file.** Claude Code: hook `Stop` che esegue il typecheck e rimanda al lavoro l'agente con exit code 2 (si ferma comunque dopo 8 blocchi di fila); hook `PostToolUse` per il formatter.
- **Lo studio su 2.303 file** trova poco su linting e sicurezza: DevOps nel 18,4% dei file, sicurezza 14,8%, performance 14,5%; test 75,9%, dettagli implementativi (incluso lo stile) 70,8%.

## 5. Contenuto tipico di un file di standard

- Sei aree dall'analisi del GitHub Blog: comandi, test, struttura del progetto, stile del codice, flusso git, confini. Confini in tre fasce: *sempre* (rispettare i nomi, eseguire i test), *chiedere prima* (schema DB, dipendenze, CI), *mai* (segreti, `node_modules`). "Mai committare segreti" è il vincolo più utile.
- Esempio buono / cattivo di codice nel template del blog.
- Regole concise e specifiche, con il perché solo dove non è ovvio. Home Assistant: i commenti spiegano il perché, mai il cosa; niente commenti divisori di sezione, diventano obsoleti. Nota: in Takumi la decisione 5 mantiene invece i titoli di sezione MAIUSCOLI: è una scelta PLC, non la norma altrove.
- Regole "non segnalare questo" contro i falsi positivi (Home Assistant: la sintassi di Python 3.14 non va segnalata).
- Sezione "Learnings" in fondo (VS Code).
- Limiti d'uso degli agenti: Home Assistant ha una policy AI (nessun contributo autonomo); Next.js vieta il footer "Generated with Claude Code".

## 6. Spunti per "Struttura della skill coding-standards"

Spunti, non decisioni.

1. File radice corto che indica *quando* leggere ciascun file per tema, con `description` + ambito nel frontmatter (VS Code, Cursor, Claude Code). Il formato `description` di VS Code ("Reference when writing or reviewing code") è un modello per le descrizioni.
2. File di tema sotto 200 righe. I file VS Code sono di 20-60 righe tranne uno di 308: tema stretto, il resto fuori.
3. Per ogni regola: livello (principio, struttura, controllo statico, test, review) e comando che la verifica; una regola con controllo deterministico non si ripete in prosa oltre al puntatore. Coincide con "al livello più basso possibile".
4. Fasi: le fonti non usano cartelle per fase. Se i file vanno legati alle fasi (decisione 13), farlo con un campo "quando leggerlo" nel frontmatter o nel file radice, e tenere le procedure (PR, rebase) come skill separate.
5. Un meta-file su come aggiungere una regola (Learnings di VS Code) copre la retro: formula in 1-4 frasi, generalizza, mostra all'utente, aggiungi al file più adatto.
6. Puntare a un file esistente invece di duplicarlo (Pydantic, Ruff `.agents/references/`) riduce il rischio di copie divergenti: rilevante per la decisione 9.

## Limiti e cosa manca

- Nessun esempio pubblico trovato di `CODING_STANDARDS.md` scritto *specificamente* per agenti: i repo usano `AGENTS.md`, `copilot-instructions.md`, `.instructions.md`. Il nome `CODING_STANDARDS.md` è quello cercato da `/mattpocock-skills:code-review` (decisione 4), non una convenzione diffusa.
- Nessun esempio di struttura per livelli di qualità (0-5) né per cartelle di fase.
- Nessun esempio PLC/IEC 61131: tutte le fonti sono software generale (TypeScript, Python, Rust).
- Il dato "2.500 repo" del GitHub Blog è un articolo di sintesi, non uno studio controllato. I due paper arXiv: il primo descrive l'uso, il secondo (ETH 2602.11988) misura l'efficacia, ma ne ho letto solo l'abstract.
- Non letti: file `.mdc` di Cursor in repo reali, regole di altri strumenti (Windsurf, Gemini CLI, Aider), `script/hassfest/AGENTS.md` e la skill `ha-integration-knowledge` di Home Assistant (possibile esempio di controlli automatici con quality scale).

## Fonti

Documentazione dei produttori:
- Claude Code, memoria e regole: https://code.claude.com/docs/en/memory
- Claude Code, best practices (hook vs CLAUDE.md, hook `Stop`): https://code.claude.com/docs/en/best-practices
- Cursor, regole: https://cursor.com/docs/context/rules
- AGENTS.md (formato aperto): https://agents.md/
- GitHub Blog, "How to write a great agents.md: lessons from over 2,500 repositories": https://github.blog/ai-and-ml/github-copilot/how-to-write-a-great-agents-md-lessons-from-over-2500-repositories/

Studi:
- "Agent READMEs: An Empirical Study of Context Files for Agentic Coding": https://arxiv.org/abs/2511.12884 (testo: https://arxiv.org/html/2511.12884v2)
- "Evaluating AGENTS.md: Are Repository-Level Context Files Helpful for Coding Agents?": https://arxiv.org/abs/2602.11988

Repo (file letti il 2026-11-30):
- https://github.com/vercel/next.js : `AGENTS.md`, `test/AGENTS.md`, `packages/next/AGENTS.md`
- https://github.com/microsoft/vscode : `.github/copilot-instructions.md`, `.github/instructions/` (in particolare `coding-guidelines`, `best-practices`, `learnings`), `.eslint-plugin-local/AGENTS.md`
- https://github.com/home-assistant/core : `AGENTS.md`
- https://github.com/astral-sh/ruff : `AGENTS.md`
- https://github.com/pydantic/pydantic : `AGENTS.md`
