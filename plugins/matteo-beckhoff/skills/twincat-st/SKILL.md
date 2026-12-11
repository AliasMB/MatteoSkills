---
name: twincat-st
description: "Regole ST/ExST e procedura di verifica per Beckhoff TwinCAT 3. Usa per scrivere, nominare o correggere codice, compilare un PLC o eseguire test su UmRT, con ADS o TF1140 oppure sviluppare e collaudare una HMI TwinCAT TE2000."
---

# TwinCAT 3 — ST/ExST e HMI

Leggi il riferimento adatto prima di scrivere codice o avviare un collaudo. I file sono in `references/` (nella cartella di questa skill).

| Quando | Leggi |
|---|---|
| Crei o rinomini variabili, FB, DUT, funzioni, metodi, proprietà, interfacce (sempre, prima di dare un nome) | `naming-conventions.md` |
| Tipi, array, STRUCT, ENUM, POINTER, REFERENCE, NEW/DELETE, allineamento `pack_mode` | `datatypes-memory.md` |
| Operatori, precedenze, IF/CASE/FOR/WHILE, MOD/SHL/ADR/BITADR, parole riservate IEC | `syntax-control-flow.md` |
| Proprietà GET/SET, metodi, FB_init/FB_reinit/FB_exit, accesso a istanze FB dall'esterno (C0037), classi evento `TC_EVENTS` e `.tmc`, state machine, pragma, PlcTaskSystemInfo | `advanced-patterns.md` |
| Errori di build, warning del compilatore, `CheckPlcSyntaxAsync` fallito | `troubleshooting.md` |
| Compilazione PLC, test su UmRT o collaudo tramite ADS o TF1140 | `build-and-test.md` |
| Sviluppo e collaudo di TwinCAT HMI TE2000 | `hmi-test.md` |

## Catena delle regole

- Prima di progettare: skill `coding-rules`, poi `progettazione-plc.md`.
- Review: `review-plc.md`, sorgente di `docs/standards/twincat-st.md` nel repo (lo scrive `sync` di `coding-rules`).
## Cadenza dei controlli

| Quando | Controllo |
|---|---|
| Dopo ogni modifica e a ogni commit | controlli statici del repo (`checks.cmd`, hook git `pre-commit`), se il repo li ha. Gli hook li lanciano da soli. |
| Prima del build | sintassi ST con la skill `plctools:plc-tools` |
| Durante il TDD (`/mattpocock-skills:tdd`) | `ci.cmd` filtrato (`TAKUMI_TESTS=<categoria>`, `TEST_MEMORY_SLOWTESTING=0`) salva ogni run in `.ci-runs/` (`tdd_check.py save`); per il primo run rosso il codice nuovo ha solo le dichiarazioni e i corpi vuoti; il coordinatore lancia `Monitor` su `tdd_check.py watch .ci-runs` (una riga per run: test nuovi, regressioni, nato verde) |
| Prima di chiudere un ticket | `ci.cmd` completo in modalità `checkMemory` (`TEST_MEMORY_SLOWTESTING` non impostata), in background (procedura sotto); poi `tdd_check.py clean .ci-runs` |
| Al push | CI sul runner |

Se il repo non ha `ci.cmd`, chiedi a Matteo quale comando usare.

## Run completo in background

1. Fai un commit locale del lavoro.
2. Lancia un sotto-agente `haiku`: crea un worktree su quel commit, lancia `ci.cmd` completo, riporta esito e test falliti, cancella il worktree.
3. Mentre gira: niente altro `ci.cmd`, niente XAE aperto durante il build, niente attivazione su UmRT.
4. Se l'esito è rosso, metti in pausa il lavoro in corso e correggi sul ramo del ticket in chiusura.

## Regole sui controlli

- Mai `--no-verify`.
- XAE aperto (`ci.cmd` esce con 11): chiedi a Matteo di chiuderlo. Non chiuderlo tu e non saltare il controllo.
- Merge o push su `main` solo con `ci.cmd` completo verde sullo stesso codice.
- Pre-commit: l'hook di `matteo-core` lo attiva da solo nei repo di AliasMB e lo comunica. Se l'hook chiede conferma, imposta `core.hooksPath` solo dopo il sì di Matteo. Se è già impostato altrove, non cambiarlo.
