# Comportamento di TIA Portal V21 verificato dal vivo

Fonte: prove sulla copia di un progetto reale, V21 Upd2 HF1, WinCC Unified, novembre 2026.

## Portal accetta in silenzio: chi lo scopre

| Caso | Scrittura | validate screenItems | compile_check hmiName |
|---|---|---|---|
| Tag inesistente in `tagDynamizations` | accettato | errore | errore |
| Tag inesistente in `pressedStateTags` | accettato | niente | errore |
| `outputFormat` senza senso | accettato | niente | niente |

L'ultimo caso si vede solo in Simulazione: controlla il formato a vista.

## Portal o il server rifiutano

- Riga `colors` con decimali su tag intero: `engineering_rejected` "The type of the argument 'From' (System.Double) is invalid." Usa interi.
- `pressedStateTags` ed `eventCommands` su HmiToggleSwitch: il server li rifiuta (errore di validazione o `target_kind_unsupported`); in V21 il toggle deriva da HmiButton ma Openness non li supporta.
- Grafica inesistente: `target_not_found`. Il nome non distingue maiuscole; si rilegge nella forma di Portal.
- Cultura non presente nel progetto: `target_not_found` con l'elenco delle lingue.

## Forme che Portal crea

- Script creati da TIA: a capo `\r\n`, `async:true`, finestra `"."`. Si rileggono come `navigate` / `set_tag`.
- Un toggle nuovo ha testo vuoto: si rilegge `""`.
- Colori con alfa e `fontSize` decimale accettati.

## Simulazione HMI (Unified)

- La avvia l'utente da TIA. Browser su `https://<nome-pc>/`, non `localhost` (il certificato vale per il nome del PC). Senza licenza parte in demo e mostra un avviso.
- Cambio lingua in runtime: funziona solo con la lingua abilitata nelle impostazioni runtime del dispositivo (`hmi_read` → `get_runtime_settings`, `languageAndFonts`).
- Gli eventi sintetici del browser non premono davvero un pulsante con `pressedStateTags`: per provarlo serve una pressione reale dell'utente.
- Per far cambiare stato senza PLC: tag interni (`create_tag` con `dataType`) e pulsanti `set_tag`.
