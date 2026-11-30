# Installazione e aggiornamento

Versione: tag `v4.5.0-hmi.1`, versione pacchetto `4.5.0-hmi.1`. Per un tag più recente sostituisci entrambi.

## 0. Chiedi all'utente

- `<DIR>`: cartella d'installazione su disco locale (non share di rete o cartella condivisa VM: i processi elevati non la vedono).
- `<AP21>`: percorso assoluto del progetto `.ap21` da collegare (una copia, non il progetto di lavoro).
- Modalità: `read-write` (default consigliato; ogni scrittura chiede conferma) o `read-only`.
- Cartella del progetto Claude Code in cui registrare il server (`<PROJ>`).

## 1. Prerequisiti (verifica, non installare senza chiedere)

| Requisito | Verifica |
|---|---|
| TIA Portal V21 con Openness | esiste `C:\Program Files\Siemens\Automation\Portal V21\PublicAPI\V21\net48\Siemens.Engineering.Base.dll` |
| Utente nel gruppo `Siemens TIA Openness` | `whoami /groups \| findstr /i Openness` |
| .NET SDK 10.0.400 o superiore | `dotnet --list-sdks` |
| .NET Framework 4.8 | presente su Windows 10/11 aggiornato |
| git | `git --version` |

SDK mancante: `winget install Microsoft.DotNet.SDK.10`, richiede UAC: lo lancia l'utente. Gruppo mancante: lo aggiunge un amministratore, poi serve logout/login.

## 2. Sorgente, pacchetto, tool

```powershell
git clone --depth 1 --branch v4.5.0-hmi.1 https://github.com/AliasMB/tia-portal-mcp.git "<DIR>\src"
dotnet pack "<DIR>\src\TiaMcpServer\TiaMcpServer.csproj" -m:1 -c Release -o "<DIR>\pkg" /p:Version=4.5.0-hmi.1 /p:PackageVersion=4.5.0-hmi.1 /p:InformationalVersion=4.5.0-hmi.1
dotnet tool install TiaMcpServer --tool-path "<DIR>\bin" --add-source "<DIR>\pkg" --version 4.5.0-hmi.1
"<DIR>\bin\tia-mcp.exe" doctor
```

- Il build usa le DLL Openness installate (stampa `TIA Openness compile references: ...`). TIA in un percorso non standard: aggiungi `/p:TiaPortalV21Dir="<cartella net48>"` al `dotnet pack`.
- `doctor` deve chiudere con `0 failures`. I WARN "TIA Portal process" e "Project binding" sono normali prima del collegamento. Un FAIL: riporta la riga e il suo "Fix" all'utente e fermati.
- Comandi in PowerShell: in Git Bash gli argomenti `/p:...` vengono convertiti in percorsi e `dotnet pack` fallisce con `MSB1008`.
- Non usare `tia-mcp install`: registra a livello utente e può prendere un `tia-mcp` globale diverso.

## 3. Registrazione nel progetto Claude Code

In `<PROJ>`:

```powershell
claude mcp add --scope project tia-czarnak -- "<DIR>\bin\tia-mcp.exe" --access-mode read-write --project "<AP21>"
```

- Progetto o `<PROJ>` su share di rete o cartella condivisa VM: aggiungi `-e DOTNET_hostBuilder__reloadConfigOnChange=false` dopo `tia-czarnak`.
- Scrive `<PROJ>\.mcp.json`. Claude Code lo legge solo all'avvio: l'utente riavvia la sessione e approva il server.

## 4. Primo collegamento

1. L'utente apre `<AP21>` in TIA Portal V21.
2. Avvisa del popup Openness, poi `bind_project` con `portalProcessId` del TIA che ha `<AP21>` nel titolo.
3. Conferma con `hmi_read` → `list_hmi_devices`.

## Aggiornamento a un tag nuovo

1. L'utente chiude la sessione Claude Code o i processi `TiaMcpServer*`: un exe in uso non si sovrascrive.
2. `git -C "<DIR>\src" fetch --depth 1 origin tag <TAG>` e `git -C "<DIR>\src" checkout <TAG>`.
3. `dotnet pack` come al punto 2 con la nuova versione, poi `dotnet tool update TiaMcpServer --tool-path "<DIR>\bin" --add-source "<DIR>\pkg" --version <VERSIONE>`.
4. `doctor`, riavvio sessione, popup Openness al primo bind.
