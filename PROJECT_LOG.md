# MatteoSkills — diario

Diario del lavoro sulla repo `AliasMB/MatteoSkills`. Fino al 2026-12-01 il lavoro era tracciato solo nelle issue GitHub e nei commit.

## 2026-12-01 — issue #14, catena e cadenza dei controlli in twincat-st (Claude Code)

Fatto:
- `plugins/matteo-beckhoff/skills/twincat-st/SKILL.md`: aggiunte le sezioni "Catena delle regole", "Cadenza dei controlli", "Run completo in background", "Regole sui controlli". File a 51 righe. Commit `eed2c26`, fix della review in `5c840d0`. `matteo-beckhoff` 1.5.0 → 1.6.1.
- Comandi e variabili verificati in `takumi-repo`: `ci.cmd` (uscita 11 = XAE aperto), `run-tests.cmd` (`TAKUMI_TESTS`, `TEST_MEMORY_SLOWTESTING=0` = modalità fast, default `checkMemory`).
- Usato `RIFERIMENTO MANCANTE` (termine del repo) al posto di `ANELLO MANCANTE` dell'issue.
- Review su due assi (standard e spec) fatta; issue #14 ancora aperta su GitHub.

Da verificare:
- Proposta aperta (in attesa del sì di Matteo): togliere da `twincat-st/SKILL.md` la riga 25 sul `RIFERIMENTO MANCANTE`, doppione della sezione "Catena" di `coding-rules`, e ridurre la riga 37 a "Se il repo non ha `ci.cmd`, chiedi a Matteo quale comando usare". Bump a 1.6.2.
- `takumi-repo` non ha ancora `.githooks/` né `checks.cmd` (spec AliasMB/takumi-repo#3): la regola su `core.hooksPath` e la riga dei controlli statici non sono ancora provate.
- Commit non pushati.

Nella stessa giornata un'altra sessione ha lavorato su `matteo-core` (`88f9ea4`, `03774e8`, `e8b2d5c`, `b05cdff`): le sue note vanno aggiunte qui da chi l'ha fatto.
