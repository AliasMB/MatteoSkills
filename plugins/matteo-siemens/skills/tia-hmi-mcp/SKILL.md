---
name: tia-hmi-mcp
description: "Installa, aggiorna e usa il server MCP tia-portal-mcp con le estensioni HMI (fork AliasMB) su TIA Portal V21: legge e scrive oggetti delle pagine WinCC Unified (pulsanti, campi I/O, interruttori, lampade, testi, immagini) e compila l'HMI. Usa quando Matteo chiede di installare o configurare il server MCP di TIA, collegarlo a un progetto, oppure creare o modificare oggetti di una pagina HMI Unified."
---

# Server MCP TIA con estensioni HMI

Fork `AliasMB/tia-portal-mcp`, tag `v4.5.0-hmi.1` (base Czarnak v4.5.0). Solo TIA Portal V21 e WinCC Unified.

## Regole sempre valide

- **Progetto di lavoro intoccabile.** Lavora su una copia. Ogni `bind_project` ha `portalProcessId` esplicito; ricava il PID dal titolo finestra (`Get-Process Siemens.Automation.Portal | Select Id,MainWindowTitle`).
- **Popup Openness.** Ogni exe nuovo o ricompilato fa comparire il popup in TIA: avvisa l'utente prima del bind; deve rispondere "Sì a tutti".
- **Solo l'utente** salva o chiude il progetto, fa download su PLC o pannello, fa push. `hmi_write` non salva mai.
- **Nessun errore non vuol dire corretto.** Dopo ogni scrittura: `hmi_read` → `validate` categoria `screenItems` con `name` = pagina, poi `compile_check` con `hmiName`. Alcuni errori li vede solo il compile, altri nessuno dei due: vedi `v21-facts.md`.
- Batch grandi o su pagine reali: prima `dryRun:true`.
- Il server non crea né cancella pagine e non importa grafiche: la pagina la crea l'utente in TIA.
- Lo schema dei parametri sta nella descrizione dei tool: non ricopiarlo, leggilo da lì.

## Leggi solo il file che serve

I file stanno nella cartella `references/` di questa skill:

| Compito | File |
|---|---|
| Installare, aggiornare, registrare il server per un progetto, primo collegamento | `references/install.md` |
| Creare o modificare oggetti pagina (forme JSON, esempi) | `references/hmi-write.md` |
| Capire cosa Portal accetta, rifiuta o ignora; Simulazione | `references/v21-facts.md` |
