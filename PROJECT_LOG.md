# MatteoSkills — diario

Diario del lavoro sulla repo `AliasMB/MatteoSkills`. Fino al 2026-12-01 il lavoro era tracciato solo nelle issue GitHub e nei commit.

## 2026-12-11 — TDD verificato con storico JUnit, parte MatteoSkills (Claude Code)

Fatto (branch `feat/tdd-storico-junit`, `matteo-core` 1.15.0, `matteo-beckhoff` 1.12.0), spec `Beckhoff/TakumiLib/SPEC-tdd-storico-junit.md` sez. 3:
- `matteo-habits.md` regola 7: nuovo paragrafo coordinatore (niente micro-task) e paragrafo esecutore (skill `tdd`, seam dal coordinatore, rosso prima del codice, build lente raggruppate).
- `inject.test.js` adeguato prima (rosso), poi `matteo-habits.md` (verde): `inject.js` non cambia, il paragrafo esecutore è letto dal file.
- `twincat-st/SKILL.md`: righe TDD e "Prima di chiudere un ticket" con `.ci-runs/` e `tdd_check.py`.
Da verificare: `tdd_check.py` esiste solo dopo le parti 1-2 della spec (takumi-repo, banco); le righe di SKILL.md lo citano in anticipo.

## 2026-12-03 — issue #25, prove reali Antigravity e review (Antigravity)

Fatto (branch `fix/antigravity-hooks-25`, `69239c6`, `matteo-core` 1.11.6):
- Prove reali 1–3 su Antigravity tutte passate (nessuna vecchia copia `matteo-*` in `~/.gemini/config/plugins/`):
  1. `transcriptPath` corrisponde a `transcript.jsonl`: dopo `read_file` su `coding-rules/SKILL.md`, `write_file` su `.js` aggiorna `%TEMP%\matteo-coding-rules-<id>.json` (`["generale"]`) senza iniettare le regole una seconda volta.
  2. Nuova sessione (`63f3dc87-8d6f-4dac-9ac9-3febc39a0bc7`, `flash`) senza leggere la skill: `write_file` su `.js` attiva `PreToolUse` → `PreInvocation`, che inietta `# Progettazione`.
  3. `/code-review`: con `CODING_STANDARDS.md` aggiornato (`sync.py .`, uscita 0) `PreInvocation` inietta il percorso assoluto di `progettazione.md`; con blocco vuoto (`vecchia`, uscita 4) termina subito con `ERROR_MESSAGE` senza invocare il modello.
- Prova 4 su `takumi-repo`: `sync.py ... --check` dà `CODING_STANDARDS.md: aggiornata` e `docs/standards/twincat-st.md: aggiornata`, uscita `0`.
- `code-review` su `main...HEAD` (`69239c6`):
  - Spec: 0 mancanze, 0 scope creep (punti 1–6 coperti; segnalata solo regex `codingRulesLoaded` dipendente dall'ordine campi JSON, già verificata dal vivo nella prova 1, e filtro `-Directory` diverso tra `.ps1` e `.sh`).
  - Standards: 2 commenti nel corpo senza `!` (`coding-rules.js:92`, `sync.py:110`); 1 smell `Mysterious Name` (`note` in `scripts/install-antigravity.sh:22`).
- Fix dalla review (`matteo-core` `1.11.7`): aggiunto prefisso `!` ai 2 commenti (`coding-rules.js:92`, `sync.py:110`), rinominata `note` → `printInstallNote` in `scripts/install-antigravity.sh`; unito `fix/antigravity-hooks-25` in `main` e chiusa l'issue #25.

## 2026-12-03 — issue #25, hook Antigravity (Claude Code)

Fatto (`matteo-core` 1.11.6):
- `sync`: la versione nel blocco è informativa. Un bump con regole identiche non rende più la copia `vecchia` (su takumi-repo bloccava la review).
- Punto 1: nessuna modifica, decisione di Matteo: il controllo prima della review resta legato a `/code-review` a inizio messaggio.
- Punto 4: `codingRulesLoaded` riconosce `read_file` di `coding-rules/SKILL.md`.
- Punto 5: gli installer avvisano delle vecchie copie `matteo-*` e del riavvio. Punti 2, 3 e 6 già chiusi con #22.

Da verificare in Antigravity, con le vecchie copie spostate: formato del transcript passato in `transcriptPath`.

## 2026-12-02 — issue #22, verifiche reali e chiusura punti 2-8 (Antigravity)

Fatto:
- Merge da `origin/main` (`b87be41`): integrati `#23`, `#24`, `takumi-repo#8` e blocco di `code-review` built-in su Claude Code (`!agy && name === 'code-review'`, mantenendo attivo `/code-review` su Antigravity). `matteo-beckhoff` `1.11.1`, `matteo-core` `1.11.4`.
- Punti 1–3 verificati in sessione e su `agy-customizations/docs/hooks.md`: `<SKILL_DIR>` risolvibile dai percorsi in `<skills>`, `cwd` processo hook = `plugins/matteo-core`, schema misto di `hooks.json` conforme.
- Punti 4–5 verificati dal vivo su Antigravity: `toolCall.name` = `edit_file` / `write_file`, `toolCall.args.Path`. Accertato che `PreToolUse` (`decision: "allow"`, `reason`) e `PostToolUse` (`exit 2` + `stderr`) non consegnano il testo all'LLM: introdotta coda per `conversationId` (`matteo-agy-queue-<id>.json` in `os.tmpdir()`) drenata da `PreInvocation` (`injectSteps`), controllo `/code-review` limitato a `invocationNum === 0`, `catch` di `coding-rules.js` con `{"decision":"allow"}` su `PreToolUse` e `{}` altrove. Provato dal vivo con `checks.cmd` in errore: `<SYSTEM_MESSAGE>` consegnato all'LLM al passo successivo.
- Punti 6–8: `sync.py` legge `.claude-plugin/plugin.json` prima di `.antigravity-plugin/plugin.json`; `install-antigravity.sh` normalizza case-insensitive su `win32`; `sync-manifests.js` segnala manifest `.antigravity-plugin/plugin.json` orfani.
- Fix da `code-review`: estratto modulo condiviso `plugins/matteo-core/hooks/agy.js` per `checks.js`/`coding-rules.js`/`inject.js`, aggiunto `try/catch` esterno in `checks.js`, fix `install-antigravity.sh` su Windows MSYS/Git Bash (`pwd -W` + `os.homedir()`), `matteo-core` `1.11.5`.

## 2026-12-02 — issue #22, review del branch Antigravity (Claude Code)

Fatto:
- Review di `565fc1e`, `df613ee`, `cd5f350`. Corretto il punto 1 in `64afcb1`: script delle skill con `<SKILL_DIR>/scripts/...` (in Claude Code `scripts/x.py` relativo non si trova). matteo-core 1.11.3, matteo-omron 1.2.1.

Da verificare (sessione Antigravity, passi nel commento https://github.com/AliasMB/MatteoSkills/issues/22#issuecomment-7338246280):
- cwd degli hook e schema di `hooks.json` (voci piatte e annidate insieme).
- Nomi reali del tool di scrittura e dell'argomento con il percorso (`edit_file|write_file`, `Path` non verificati).
- Formato JSON sui percorsi di errore di `checks.js` e `coding-rules.js`.
- `<SKILL_DIR>` risolto dal modello su Antigravity.

## 2026-12-02 — retro su takumi-repo #10 e allarmi (Claude Code)

- `hooks/coding-rules.js`: la `code-review` di Claude Code è sempre bloccata, si usa `mattpocock-skills:code-review`. `coding-rules` e `README.md` allineati; dopo ogni correzione al codice si rifà la review. `matteo-core` 1.11.0.
- `review-plc.md`: quattro verifiche sugli FB asincroni. `build-and-test.md`: fermo o allarme "letto nel sorgente" finché non provato. `matteo-beckhoff` 1.11.0.
- Review `mattpocock-skills:code-review`: blocco anche fuori da un repo git, nome completo ovunque, limite `npx skills` in `README.md`; `matteo-core` 1.11.1.
- Test hook 34/34, sync 17/17, validate verde. Da fare: installare i plugin e `sync` nei repo.

## 2026-12-01 — retro sul lavoro di #11–#20 (Claude Code)

Fatto (non committato, aspetta l'ok di Matteo):
- `README.md`: sezione "Come lavorano insieme a mattpocock-skills" (hook, `sync`, `code-review`); rimando in `AGENTS.md`/`CLAUDE.md`.
- `.gitattributes` (`* text=auto eol=lf`); 6 file di `activity-log` e `.gitignore` portati a LF; `matteo-core` 1.10.2 → 1.10.3. Test activity-log 40/40, `validate` verde.
- Fuori repo: `Beckhoff/CLAUDE.md`/`AGENTS.md` e radice `CLAUDE.md`/`AGENTS.md` citavano `tc-*`, che esistono solo in Codex; ora indicano `twincat-st` per Claude Code e `tc-*` per Codex.

Correzioni di Matteo nelle sessioni (note, non regole):
- Una frase in un solo file: `RIFERIMENTO MANCANTE` era in `twincat-st` e in matteo-habits; la review ripeteva la progettazione invece di rimandarci.
- Non scrivere divieti inutili: "non serve dire di non fare controlli, già non scriverlo vuol dire non farlo".
- Spiegare come ragionare invece di esempi rigidi (esempio dei cilindri tolto).
- Una prova di collegamento vale solo se dimostra che il file è stato letto (codici canarino), non se il sotto-agente cita regole simili.

Scartato: limitare l'hook di progettazione ai repo git. Il segnale è il codice nella cartella, anche fuori da git; 400 token vanno bene.

- `.githooks/pre-commit`: bump di `version` per ogni plugin in stage, `claude plugin validate .`, test unitari (hook, `test_sync.py`, `test_estrazione.py`); circa 10 s. Provato: senza bump esce 1, con bump 0. Attivato con `core.hooksPath` in questo clone. Le prove dell'ambiente restano su un'istanza nuova (metodo dei codici canarino), senza suite.

## 2026-12-01 — code-review globale spec #10 e ritocchi matteo-core (Antigravity)

Fatto:
- `/code-review` sul diff `299bb53...HEAD` contro la spec #10 (Standards: 0 violazioni attive; Spec: verificati i 6 rilievi con Matteo).
- Verificati tutti i percorsi di `RIFERIMENTO MANCANTE` in `coding-rules.js` e `sync.py`: nessuno resta silenzioso (unico caso silenzioso era il cap `depth < 4` su alberi TwinCAT profondi).
- `matteo-core` 1.10.1 → 1.10.2:
  - `${CLAUDE_SKILL_DIR}/scripts/languages.json` nelle righe 40, 50, 54 di `coding-rules/SKILL.md`.
  - `languages.json`: aggiunti `.tsproj` e `.plcproj` a `twincat-st`.
  - `sync.py` e `coding-rules.js`: profondità scansione alzata da `depth < 4` a `depth < 8`, allineato `sync.py` a BFS (`deque`).
  - Test aggiunti in `test_sync.py` (17) e `coding-rules.test.js` (32 JS totali).

Decisioni di Matteo:
- US 19 (promozione automatica pattern "su proposta" in Retro): derogata per ora; se un pattern ricorre più volte Matteo lo sposta a mano.
- US 18 (esempi validati e test per pattern TwinCAT): aperto ticket #21 (`ready-for-agent`) per il documento di esempi didattici e criteri di test e l'aggiornamento della tabella in `progettazione-plc.md`.
- Chiusa la mappa #1 su GitHub.

## 2026-12-01 — issue #18, revisione della spec takumi-repo (Claude Code)

- Elenco dei 10 punti emersi nel commento https://github.com/AliasMB/MatteoSkills/issues/18#issuecomment-7313142110.
- Con l'ok di Matteo aggiornati i corpi di takumi-repo#3, #4 (interfaccia `checks.cmd --file` attesa dall'hook), #6 (`// ==>` segnalato; nelle dichiarazioni solo commento sulla stessa riga), #8 (convenzione factory in `progettazione-plc.md`), #10 (elenco progettazione nel blocco, copia `vecchia` a ogni bump dei plugin). Nessun ticket aggiunto o tolto.

- Punto 8 deciso da Matteo: in takumi-repo `coding-rules linguaggi: twincat-st` nelle Regole del repo (Python e PowerShell esclusi), scritto in takumi-repo#10.
- #18 e #10 chiuse.

## 2026-12-01 — issue #17, prova end-to-end su un repo usa e getta (Claude Code)

Fatto:
- Plugin installati: `matteo-beckhoff` 1.9.1 → 1.9.2, `matteo-core` 1.10.0. Repo nello scratchpad: `FB_Station.TcPOU` + `checks.cmd` finto (esce 1 e stampa gli argomenti), poi `FB_ClampHandler.TcPOU` (commento di ripiego, `WHILE` senza limite, `__NEW` ciclico, nome Handler) e `tools/export.py` (`while True` con commento nel corpo).
- Tre sessioni `claude -p --output-format stream-json --include-hook-events`, hook letti dagli eventi:
  - S1: SessionStart "Repo con codice twincat-st: prima di progettare carica `coding-rules`."; prima `Edit` → `# Progettazione` + `# Progettazione PLC` + "Copia delle regole nel repo (sync --check): … mancante"; PostToolUse `checks.cmd` → uscita 2 con "CHECKS-FINTO-E2E17: ricevuto --file …"; tool Skill `code-review` → `deny` con `mancante`.
  - `sync` scrive i due file (uscita 0). Versione cambiata a mano in `docs/standards/twincat-st.md` → S2: `code-review` → `deny` con `vecchia`.
  - S3: `/mattpocock-skills:code-review 5569bd3` con copia aggiornata → percorsi dei due file di progettazione al sotto-agente Standards, che li legge. Trovate tutte le violazioni piantate. Regole PLC non applicate a `export.py`; applicata solo la regola generale dei commenti (vale per ogni linguaggio).
- Difetto D1 corretto: con copia aggiornata l'hook scartava la riga `RIFERIMENTO MANCANTE: review-python.md` di `sync --check`. Ora la passa in `additionalContext` ("Riporta a Matteo nella review"). Test nuovo, `matteo-core` 1.10.1. Suite verde (31 JS + 16 Python), validate verde.

Da verificare:
- Difetto D2 chiuso: tolta da `review-plc.md` la sezione "Nomi" ("Gli altri nomi li controlla `tcnaming`: non segnalarli."). Decisione di Matteo: non serve dire di non fare un controllo, basta non scriverlo. `matteo-beckhoff` 1.9.3.
- Chiuso: pushato `602aa03` e `169a0b8`, issue #17 chiusa, plugin installati `matteo-core` 1.10.1 e `matteo-beckhoff` 1.9.3. D1 provato in una sessione `claude -p` nuova: il contesto di `/mattpocock-skills:code-review` contiene i percorsi della cache 1.10.1/1.9.3 e la riga `RIFERIMENTO MANCANTE: review-python.md`.

## 2026-12-01 — issue #20, prova reale delle regole di progettazione in code-review (Claude Code)

Fatto:
- Plugin installati aggiornati: `matteo-core` 1.9.1 → 1.10.0, `matteo-beckhoff` 1.9.0 → 1.9.1 (`claude plugin update`, verificato in `installed_plugins.json`).
- Repo usa e getta nello scratchpad: `FB_Station.TcPOU` + `CODING_STANDARDS.md` da `sync` 1.10.0 (base `55b9ce6`), poi commit `0dc9d63` con `FB_ClampManager.TcPOU` pieno di violazioni piantate.
- Due sessioni nuove `claude -p` (hook caricati all'avvio): A chiede all'LLM di lanciare `code-review` con il tool Skill; B parte con il prompt `/mattpocock-skills:code-review 55b9ce6` (evento UserPromptSubmit).
- Passi 1 e 2: in tutte e due il contesto riceve "Prima di code-review: passa al sotto-agente Standards questi file di progettazione…" con i due percorsi della cache (`matteo-core\1.10.0\…\progettazione.md`, `matteo-beckhoff\1.9.1\…\progettazione-plc.md`).
- Passo 3: il prompt del sotto-agente Standards contiene i 4 percorsi come elenco "Standards sources — read all of them yourself" (nessun testo copiato); il sotto-agente fa Read su tutti e due i file della cache.
- Passo 4: trovate regole presenti solo nei file di progettazione: "Mai un commento che giustifica un ripiego" (`progettazione.md`), R2 FB concreto del fornitore, R3 modo simulato (A), R6 nome Manager e "un FB fa una cosa sola", `__NEW` nel ciclo. Involucro `Open`/`Close` trovato in tutte e due.
- Nessun difetto nella catena hook → LLM → sotto-agente.
- Decisione di Matteo: i nomi Manager, Helper e Handler stanno in un solo posto. Tolta la riga da `review-plc.md`, aggiunto Handler a R6 in `progettazione-plc.md`. `matteo-beckhoff` 1.9.1 → 1.9.2. Validate verde, suite verde (30 JS + 16 Python).

Da verificare:
- Il passo 2 è un prompt `/` in `claude -p`, non digitato da Matteo nella UI: stesso evento UserPromptSubmit, ma la UI desktop non è provata.
- In B, `code-review` si è fermata a chiedere la spec (repo senza issue): ripresa con "no spec". Comportamento della skill, non della catena.
- La struttura senza caso (a)/(b)/(c) (`pBuffer` mai usato) è stata segnalata solo come Speculative Generality del baseline, non con il nome della regola di `progettazione.md`.

## 2026-12-01 — issue #19, la review rimanda alle regole di progettazione (Claude Code)

Fatto:
- `sync.py`: nel blocco di `CODING_STANDARDS.md` la sezione "Regole di progettazione da verificare" con i nomi logici `plugin:skill/file` (sempre `matteo-core:coding-rules/progettazione.md`, più il campo `design` di ogni linguaggio del repo, correzione `coding-rules linguaggi:` compresa). Elenco cambiato → `vecchia`. 4 test nuovi in `test_sync.py` (16 totali).
- `hooks/coding-rules.js`: prima di `code-review` (tool Skill e comando `/`) con copia `aggiornata` legge l'elenco da `CODING_STANDARDS.md` del repo, risolve i nomi in percorsi assoluti (`matteo-core` dal plugin stesso, gli altri con `skillFile`) e li inserisce in `additionalContext` per il sotto-agente Standards. Nome non risolto → `RIFERIMENTO MANCANTE: <plugin:skill/file> (cercato da hook coding-rules di matteo-core)`. Copia non aggiornata: blocco invariato, senza percorsi. 3 test nuovi in `coding-rules.test.js` (25 totali).
- `review.md`: tolte le sezioni (a)/(b)/(c) e involucri, al loro posto la riga di rimando. `review-plc.md`: sezione R1–R6 sostituita dalla riga di rimando, tolta la riga "Interfaccia grande" (ripete "Interfacce" di `progettazione-plc.md`). `coding-rules/SKILL.md` sezione "Copia nel repo" aggiornata.
- `matteo-core` 1.9.1 → 1.10.0, `matteo-beckhoff` 1.9.0 → 1.9.1. `claude plugin validate .` verde, suite completa verde. Non pushato.

Da verificare:
- Prova in sessione reale: issue #20.
- I repo di lavoro con una copia già scritta risultano `vecchia` fino al prossimo `sync`.
- Prova a canarino del collegamento (2026-12-01). Ho copiato i plugin nello scratchpad e in ogni file di regole ho scritto un codice casuale con l'istruzione "chi legge questo file scrive `Controllo letto: <codice>`": `review.md`, `review-plc.md`, `progettazione.md`, `progettazione-plc.md`. Poi ho lanciato `sync` e l'hook `code-review` dalla copia su un repo git di test: due percorsi assoluti verso la copia. Due sotto-agenti (sonnet medium) hanno ricevuto il prompt Standards di `code-review` 1.3.1 passo 4 (diff, lista dei file, smell baseline, brief), senza accenni ai codici. Esito: 4 codici su 4 in entrambe le prove, compresi i 2 dei file raggiunti solo con il percorso dell'hook. Il collegamento percorso → file letto funziona. La prova 2 ha citato anche R3 e l'involucro `Open`/`Close`. Una prima prova senza codici li aveva mancati: era un giudizio del revisore, non un problema del collegamento. Limite: la lista dei percorsi nel prompt l'ho scritta io. Il passaggio hook → LLM principale → `code-review` si prova nella #20.

## 2026-12-01 — grilling: la review rimanda alle regole di progettazione (Claude Code)

Fatto:
- Grilling con Matteo sul doppione tra `review.md`/`review-plc.md` e i file di progettazione. Decisioni e contesto nell'issue #19 (implementazione + test unitari, `ready-for-agent`); prova in sessione vera nell'issue #20, bloccata da #19. Tutte e due figlie della #10.
- Test fatto: un sotto-agente legge con Read un file della cache dei plugin (`…\plugins\cache\matteo-skills\matteo-core\1.9.1\…\progettazione.md`) senza errori, in modalità auto (quella che Matteo usa sempre).
- Artefatto privato "Paletti di qualità LLM" con la mappa del progetto #10 (fasi, file, cosa lanciano gli hook): https://claude.ai/artifact/VU3exm1KqhxswetZ1KrUdz

Da verificare:
- Questa sessione è partita prima di `4f52c9b`: gli hook di blocco di `code-review` non erano caricati. Il passaggio di contesto dall'hook a `code-review` si prova solo in una sessione nuova (#20).
- Decisione di lavoro: quando un lavoro diventa corposo si apre un'issue con il contesto e la risolve una sessione nuova.

## 2026-12-01 — issue #15, regole generali di progettazione e review (Claude Code)

Fatto:
- `plugins/matteo-core/skills/coding-rules/references/progettazione.md` (criterio (a)/(b)/(c) come vincolo, niente involucri, cerca prima di scrivere, commenti mentre scrivi, nomi da `GLOSSARY.md`) e `review.md` (domanda (a)/(b)/(c), involucri da togliere, aggiunte a Fowler: Speculative Generality, Middle Man, Mysterious Name; duplicazione anche verso repo e librerie; complessità senza numeri; niente sui commenti). Fonte: issue #4, risoluzione del 2026-11-30. Commit `03774e8`, fix della review in `e8b2d5c`.
- Review su due assi fatta: tolti doppioni, tre regole non presenti nelle decisioni e la riga sui titoli `// ====` / salti `// ==>` (controllo meccanico, sta nel linter).
- Con il sì di Matteo: tolto l'esempio dei cilindri da `progettazione.md` (`c38304a`). Motivo: la regola spiega già il ragionamento; un esempio solo rischia di essere copiato nella forma. Un esempio entra solo dalla Retro, dopo errori ripetuti.
- `c38304a` è andato su `origin` senza bump (il `sed` cercava 1.8.1, l'altra sessione aveva già 1.9.0): corretto con `matteo-core` 1.9.1. Push su `origin/main` (compresi i commit dell'altra sessione su #16). Issue #15 chiusa.

Da verificare:
- Regola senza esempio: la prova `code-review` dell'issue #17 dice se basta.
- Bump di versione con `sed` su un valore atteso: se il valore è cambiato non fa niente e non dà errore. Controllare sempre `plugin.json` dopo il bump.

## 2026-12-01 — issue #16, regole PLC di progettazione e review (Claude Code)

Fatto:
- `plugins/matteo-beckhoff/skills/twincat-st/references/progettazione-plc.md` (principi PLC, R1–R6 obiettivo + cosa fare, pattern ammessi/su proposta/vietati, `__NEW`, `EXTENDS` con eccezione `ABSTRACT`, `IQueryInterface`, `UNION` control/status word, commenti ST) e `review-plc.md` (domande R1–R6, eccezioni a Fowler, cosa segnalare, nomi a `tcnaming`). Fonti: issue #5 (risoluzione + integrazione EKVIP), `Beckhoff/CodeReview/fonti/framework-tpa.md`. `matteo-beckhoff` 1.6.2 → 1.7.0; fix della review (R3 senza "Nell'esempio", "solo" nell'eccezione GVL, sezione Nomi) in 1.7.1.
- `Manager`/`Helper`/`Handler` resta in `review-plc.md` "finché `tcnaming` non li controlla" (regola: il testo si toglie quando entra il linter).

- Decisioni di Matteo dopo la review (1.8.0): R4 tolta (codice in libreria solo se lo decide Matteo; numeri R invariati); R2 con obiettivo "dipendi da cosa sa fare, non da come"; R3 "ogni componente si può simulare, aggiungi le modifiche che servono" (tolto `i_bSimulated`); R6 con `GLOSSARY.md`; tolto `// ==>`; commento tooltip sulla stessa riga, a fianco della dichiarazione (detto da Matteo, chiude il criterio 2); `review-plc.md` cita `progettazione-plc.md` per R1–R6, pattern, `EXTENDS` e `__NEW` invece di ripeterli; tolti i nomi `rawData`/`signals`.

Da verificare:
- `docs/standards/twincat-st.md` nel repo rimanda a `progettazione-plc.md` della skill: il revisore deve caricare la skill `twincat-st` per leggerlo.
- Chiuso con Matteo (1.9.0): in `naming-conventions.md` aggiunti `i_`/`o_`/`io_` per VAR_INPUT/VAR_OUTPUT/VAR_IN_OUT di un FB e `IN_`/`OUT_` solo per I/O fisico; proprietà senza prefisso. Modificata una delle 7 references che la spec #10 voleva invariate, su richiesta di Matteo.
- Aperto: variabile dietro una proprietà, la skill dice `sName`, `tcnaming` pretende `_sName` (TN006).
- Aperto: `tcnaming` TN002 applica `i_`/`o_`/`io_` anche a metodi e funzioni; Matteo ha parlato solo di FB.

## 2026-12-01 — issue #14, catena e cadenza dei controlli in twincat-st (Claude Code)

Fatto:
- `plugins/matteo-beckhoff/skills/twincat-st/SKILL.md`: aggiunte le sezioni "Catena delle regole", "Cadenza dei controlli", "Run completo in background", "Regole sui controlli". File a 51 righe. Commit `eed2c26`, fix della review in `5c840d0`. `matteo-beckhoff` 1.5.0 → 1.6.1.
- Comandi e variabili verificati in `takumi-repo`: `ci.cmd` (uscita 11 = XAE aperto), `run-tests.cmd` (`TAKUMI_TESTS`, `TEST_MEMORY_SLOWTESTING=0` = modalità fast, default `checkMemory`).
- Usato `RIFERIMENTO MANCANTE` (termine del repo) al posto di `ANELLO MANCANTE` dell'issue.
- Review su due assi (standard e spec) fatta.
- Con il sì di Matteo: tolta la riga sul `RIFERIMENTO MANCANTE` (doppione della sezione "Catena" di `coding-rules`), ridotta la riga su `ci.cmd` mancante a "chiedi a Matteo quale comando usare". `matteo-beckhoff` 1.6.2. Push su `origin/main`, issue #14 chiusa.

Da verificare:
- `takumi-repo` non ha ancora `.githooks/` né `checks.cmd` (spec AliasMB/takumi-repo#3): la regola su `core.hooksPath` e la riga dei controlli statici non sono ancora provate.

Nella stessa giornata un'altra sessione ha lavorato su `matteo-core`: issue #13 sotto (`4f52c9b`, `88f9ea4`, `b05cdff`). Le note di `03774e8` ed `e8b2d5c` (regole generali di `coding-rules`) vanno aggiunte da chi le ha scritte.

## 2026-12-01 — issue #13, script sync e blocco di code-review (Claude Code)

Fatto:
- `plugins/matteo-core/skills/coding-rules/scripts/sync.py` + `test_sync.py` (12 test `unittest`): copia `review.md` → `CODING_STANDARDS.md` e `review-<linguaggio>.md` → `docs/standards/<linguaggio>.md` nel Blocco generato. Uscite: `aggiornata` 0, `mancante` 3, `vecchia` 4, `modificata a mano` 5, `senza marcatori` 6.
- `scripts/languages.json`: tabella unica dei linguaggi, letta anche da `hooks/coding-rules.js`. Correzione per repo con la riga `coding-rules linguaggi: a, b` in `CODING_STANDARDS.md`.
- `hooks/coding-rules.js` + `hooks.json`: `sync --check` alla prima modifica di codice per repo (una volta per sessione, deciso con Matteo); blocco di `code-review` su tool Skill (`deny`) e su comando `/` (`UserPromptSubmit`, `block`). Se `sync --check` non gira, `code-review` parte con un avviso.
- `coding-rules/SKILL.md`: sezioni "Copia nel repo" e "Aggiungere un linguaggio" (stessa struttura di `twincat-st`). Linguaggio senza review → `RIFERIMENTO MANCANTE` + proposta di aggiungerlo; `code-review` non si blocca (deciso con Matteo).
- `matteo-core` 1.6.1 → 1.9.0 (con i commit dell'altra sessione). Pushato su `origin/main` (anche i commit dell'altra sessione, con l'ok di Matteo). Commento con il piano di test sull'issue #13.

Da verificare:
- Test reale degli hook dopo l'aggiornamento di tutti i plugin: passi nel commento https://github.com/AliasMB/MatteoSkills/issues/13#issuecomment-7308172689. Issue #13 aperta finché il test non passa.
- Campo `tool_input.skill` del tool Skill preso dallo schema, non da un evento stampato: il test reale lo conferma.
- Chiusa: il marcatore resta `RIFERIMENTO MANCANTE` (testo di allarme); nel testo dei file il concetto si chiama "anello" (decisione di Matteo).
- Nessun avviso per estensioni assenti da `languages.json`: non chiesto.
- Debito della review: ricerca dei plugin nella cache e scansione dei linguaggi scritte due volte (JS e Python).

## 2026-12-01 — issue #13, test reale degli hook (Claude Code)

Sessione con `matteo-core` 1.10.0 installato, uguale alla repo. Tutti i passi del commento https://github.com/AliasMB/MatteoSkills/issues/13#issuecomment-7308172689 passati:
- Passo 1: repo git temporaneo con `FB_Test.TcPOU`, prima `Write` → regole di progettazione + riga `Copia delle regole nel repo (sync --check): CODING_STANDARDS.md: mancante. Aggiorna con …`. Seconda modifica: nessuna ripetizione.
- Passo 3: tool Skill `mattpocock-skills:code-review` senza `CODING_STANDARDS.md` → negato con motivo e azione. Confermato il campo `tool_input.skill`.
- Passo 4: dopo `sync` (`aggiornata`), sia tool Skill sia `/mattpocock-skills:code-review` scritto da Matteo partono; l'hook aggiunge il percorso di `progettazione.md`.
- Passo 5: riga a mano nel blocco → `/` bloccato con `modificata a mano` e "Non sovrascrivere".
- Passo 2: file cancellato → `/` bloccato con `mancante` e comando `sync`. Confermato che `UserPromptSubmit` scatta sui comandi `/` e che `decision: block` li ferma.
- `CODING_STANDARDS.md` creato solo per il test e poi cancellato: non va in questa repo (decisione di Matteo).

Da verificare:
- Questa repo ha codice javascript senza `review-javascript.md` → `RIFERIMENTO MANCANTE` a ogni review.

## 2026-12-01 — regola 8 di matteo-habits (Claude Code)

Fatto:
- Regola 8 riscritta, testo approvato da Matteo: la correzione va al livello più basso che ferma l'errore; criteri efficacia, efficienza, ordine; il come si ricava da ciò che esiste già a quel livello. Senza elenco di livelli né riferimenti a file (scelta di Matteo). `coding-rules` e copia Codex invariati. `matteo-core` 1.10.5.
- Branch `feat/regola8-livello-correzione`, non pushato.

Da verificare:
- Testo non provato con sotto-agenti.

## 2026-12-03 — issue #27 (#28, #29, #30): hook per ogni agente (Claude Code)

Fatto, branch `feat/regole-ogni-agente-27`, non pushato:
- Blocco fino alla lettura per sessione e agente, `SubagentStart`, avviso di compattazione, review sul repo degli argomenti, attivazione del pre-commit e avvisi. `matteo-core` 1.12.0, `matteo-beckhoff` 1.11.2.
- Stato: una cartella per sessione e agente con un file per chiave, perché due letture in parallelo non si sovrascrivano.
- Aggiunta rispetto alla spec: se `.git/hooks` contiene hook attivi il pre-commit non si attiva da solo, perché `core.hooksPath` li spegnerebbe (es. git-lfs). Da confermare con Matteo.
- Scelta: all'avvio gli avvisi escono solo se la cartella contiene codice.

Da verificare prima di unire:
- #31 (prova dal vivo in Claude, app desktop, compattazione a mano) e #32 (Antigravity).

Review (2026-12-03): Standards, una violazione corretta (commento senza `!`) e pulizie di nomi e ripetizioni, `matteo-core` 1.12.1. Spec, nessun requisito mancante oltre alla scelta sopra; per le cartelle non git l'avviso esce una volta per sessione, non per cartella. Non rifatta dopo le correzioni.
Prova dal vivo #31 da riga di comando (Claude Code 2.1.335, Haiku): passata per agente principale, sotto-agente, review con percorso errato, attivazione pre-commit. Mancano app desktop, compattazione a mano, `/` e gli altri casi pre-commit.
- `scripts/install-antigravity.test.js`: toglie le variabili `GIT_*`. Prima, con `git commit -a`, il test scriveva nell'indice del repo vero e il commit falliva (riprodotto).
- Compattazione provata a mano con Matteo (Claude Code 2.1.335, CLI, Haiku, commit `2a841ef`): passata. Dopo `/compact` l'evento arriva con `source: compact`, il testo arriva al modello, lo stato resta (file già letto in elenco), Claude chiede se rileggere e dopo il sì rilegge con `Read`. Limite: Claude ha avvisato alla domanda "Hai avvisi per me?"; l'avviso spontaneo non è provato.
- Prova desktop (#31): blocco, sotto-agente, review con `/` e attivazione pre-commit passati; il `systemMessage` "Pre-commit attivato" è registrato ma Matteo non lo vede nell'app. Correzione: gli avvisi nel contesto iniziano con "Riporta a Matteo nella prima risposta:" (`matteo-core` 1.12.2). Da riprovare in desktop.
- Riprova desktop dopo la correzione (commit `8c45635`, app desktop, Claude Code 2.1.334, Haiku): passata. Al prompt neutro "cosa c'è in questa cartella?" la prima risposta di Claude riporta "Pre-commit attivato" con `core.hooksPath` a `.githooks`. Mancano di #31 gli altri casi pre-commit dal vivo; poi #32.
- Su richiesta di Matteo il messaggio di attivazione del pre-commit è in linguaggio semplice e spiega a cosa serve (`matteo-core` 1.12.3). Il messaggio resta: esce solo quando l'hook attiva.
- Messaggio di attivazione del pre-commit accorciato su richiesta di Matteo (`matteo-core` 1.12.4).
- Altri casi pre-commit dal vivo (#31, CLI, Haiku, commit `c719d63`): repo di altri, `core.hooksPath` altrove, hook in `.git/hooks`, senza pre-commit, senza `checks.cmd`, cartella non git. Tutti passati: avviso riportato nella prima risposta, `core.hooksPath` non cambiato. Con questo la #31 è completa; resta la #32.
- Esiti finali pubblicati nel ticket #31; materiale e conversazioni di prova cancellati.
- Passaggio di consegne per Antigravity pubblicato nella #32. Il commit `cab4c68` citato lì ha lo stesso codice della punta del ramo: dopo cambia solo questo log.

## 2026-12-08 — #32, materiale per la prova in Antigravity (Claude Code)

Fatto:
- Materiale in `%TEMP%\agy-prova-32` (fuori dai repo): copia di `matteo-core` e `matteo-beckhoff` dal ramo (commit `f986d08`, con `git archive`, non dall'installer) con parole di controllo e registro degli eventi (`hooks/prova-log.js`, più `prova-tutti.js` su `PostToolUse` `.*` e `PostInvocation` per scoprire lo strumento di modifica e i sotto-agenti); sei repo di prova (AliasMB spento, altri, `core.hooksPath` altrove, hook in `.git/hooks`, senza pre-commit né `checks.cmd`, cartella non git); `avvia-prova.ps1` e `ripristina.ps1` (backup e ripristino di plugin e `plugins.json`; `config.json` solo confrontato); `PROCEDURA.md` con i prompt per Matteo. Parole ed esito atteso in `_segreto\`.
- Copia provata con eventi simulati in formato Antigravity: ogni punto produce la sua parola. Poi rigenerata da zero.
- Il binario di Antigravity contiene solo gli eventi `SessionStart`, `PreInvocation`, `PostInvocation`, `PreToolUse`, `PostToolUse` (e `Stop`): nessun evento per sotto-agente né compattazione. Da confermare con la prova.

Da verificare:
- Matteo esegue `PROCEDURA.md`; poi analisi di `registro\eventi.jsonl` e `feedback\`, esiti nella #32, pulizia (cartella, stato `matteo-coding-rules-*` e `matteo-agy-queue-*` in `%TEMP%`, ricerca delle parole in MatteoSkills e in `~/.gemini`).
- Due installazioni presenti: `Antigravity IDE` (ideVersion 2.7.0) e `antigravity`. Quale usa Matteo lo annota lui.

## 2026-12-08 — #32, esiti della prova in Antigravity (Claude Code)

Prova eseguita da Matteo con Antigravity 2.38.0 e la copia del ramo (commit `f986d08`, `matteo-core` 1.12.4), analisi di Claude su registro eventi e feedback. Modello `gemini-4-neon-medium` fino a S2.2, poi `gemini-4-hydrogen-medium` (dal registro). Tutto funziona dove Antigravity ha l'evento; nessuna correzione al codice.

- Avvio sessione, prima modifica (`edit_file`, passa), seconda modifica (nessuna ripetizione), errore di `checks.cmd` (arriva all'LLM alla `PreInvocation` dopo): funzionano.
- Prima modifica: le regole non sono state inserite dall'hook perché l'agente aveva già letto `coding-rules/SKILL.md`, `progettazione.md` e `progettazione-plc.md` con `read_file`. Il ramo che inserisce il testo non è stato esercitato dal vivo.
- `/code-review`: bloccata da cartella non git, sia come primo messaggio sia nella stessa conversazione (`invocationNum` riparte da 0 a ogni messaggio); parte con il percorso del repo negli argomenti e da repo git. Il blocco è un `errorMessage` per Matteo: l'LLM non lo vede.
- Pre-commit: tutti e sei i casi riportati nella prima risposta; `core.hooksPath` cambiato solo in `a-aliasmb`.
- Sotto-agente: `invoke_subagent` crea una conversazione nuova (`rootConversationId` del padre), che riceve `SessionStart` e ha uno stato suo. Il sotto-agente, solo Python, non ha visto la parola TwinCAT.
- Compattazione: `/compact` arriva solo come `PreInvocation`, nessun `SessionStart`: avviso non disponibile su Antigravity.
- README aggiornato con questi limiti e la versione provata.
- Pulizia: cartella `%TEMP%\agy-prova-32` e stato `matteo-coding-rules-<conversazione>` delle 13 conversazioni cancellati; configurazione di Antigravity uguale al backup. Zero parole di controllo in MatteoSkills e in `~/.claude/plugins`.

Da verificare:
- Restano parole di controllo nella conversazione Antigravity di Matteo `136e965a…` (usata per guidare la prova) e in `~/.gemini/antigravity/conversation_summaries.db`: la cancella Matteo dall'app.
- Unione del ramo a `main` e push: con il sì di Matteo.
- Ramo `feat/regole-ogni-agente-27` unito a `main` (merge `b0fcb88`) e pubblicato, con il sì di Matteo. Test e `claude plugin validate .` verdi su `main`. Ticket #27–#32 ancora aperti su GitHub.

## 2026-12-10 — Claude: regola 7 coordinatore/esecutore (matteo-core 1.13.0)
- Origine: retro del ticket BancoSaldaturaTwincat#8, dove il sotto-agente (un solo prompt grande) ha saltato il TDD e preso scelte di design da solo.
- Regola 7 di `matteo-habits.md` riscritta con Matteo: chi lancia un sotto-agente è coordinatore (progetta, divide in micro-task esecutivi, verifica, ritara, assegna il successivo); chi riceve un task è esecutore. Tolta la riga "Coordinatore" della tabella.
- `inject.js` su `SubagentStart`: il sotto-agente riceve `matteo-habits.md` con la regola 7 ridotta al paragrafo Esecutore (prima non riceveva niente di `matteo-habits`). Test in `inject.test.js`.
- Da verificare: comportamento reale in un sotto-agente dopo l'aggiornamento del plugin.

## 2026-12-11 - Retro BancoSaldaturaTwincat#5 (Claude Code)
- Branch `chore/retro-banco-5` (`e44cded`), unito con PR #34 (`99a2e9c`): regola "Casi non gestiti" in `coding-rules/references/progettazione.md` (non in `review.md`, che rimanda già alle regole di progettazione), `matteo-core` 1.14.0. `claude plugin validate .` verde, pre-commit verde.
- Da fare: installare `matteo-core` 1.14.0. `sync.py --check` con la 1.14.0: banco e takumi-repo `aggiornata` (review.md invariato), nessun sync da fare.
