# Oggetti pagina con hmi_write

Oggetto = `screenName` + `itemName` (il nome lo sceglie sempre il chiamante). Operazioni: `create_screen_item`, `update_screen_item`, `delete_screen_item`. Rilettura: `hmi_read` → `list_screen_items` con `screenName` restituisce gli stessi campi nella stessa forma.

## Campi per tipo

| Campo | Tipi | Note |
|---|---|---|
| `itemType` (solo create) | HmiButton, HmiText, HmiIOField, HmiToggleSwitch, HmiCircle, HmiRectangle, HmiGraphicView | |
| `left` `top` `width` `height` | tutti tranne HmiCircle | |
| `centerX` `centerY` `radius` | HmiCircle | |
| `visible` `enabled` | tutti | |
| `text` `[{culture,text}]` | HmiButton, HmiText, HmiToggleSwitch | testo semplice; culture = lingue del progetto (`list_project_languages`) |
| `style` | tutti (membri secondo la tabella sotto) | si cambiano solo i membri passati |
| `ioFieldType` | HmiIOField | `Output` o `InputOutput` (non esiste `Input`) |
| `outputFormat` | HmiIOField | es. `{F2}`, `{I}`; Portal non lo valida |
| `pressedStateTags` `[{tag,bitNumber}]` | HmiButton (non toggle) | bit a 1 finché premuto; sostituisce tutto, `[]` rimuove |
| `eventCommands` | HmiButton (non toggle) | vedi sotto |
| `tagDynamizations` | vedi sotto | |
| `graphic` | HmiGraphicView | nome di una grafica già nel progetto |

Stile: colori `#RRGGBB` o `#AARRGGBB`; `borderWidth` 0-255; `fontName` Arial, TimesNewRoman, SimSun, SiemensSans; `fontSize`; `bold`; `italic`; `horizontalAlignment` Left/Center/Right/Stretch; `verticalAlignment` Top/Center/Bottom/Stretch.

| Tipo | Membri di stile |
|---|---|
| HmiButton, HmiToggleSwitch | colori, bordo, font |
| HmiIOField | colori, bordo, font, allineamento |
| HmiText | foreColor, font, allineamento |
| HmiCircle, HmiRectangle | backColor, bordo |
| HmiGraphicView | backColor |

## eventCommands (un comando per evento)

- `{command:"navigate", screen, window}` → evento Down. `window:"."` = finestra corrente; per una screen window usa il suo nome.
- `{command:"set_tag", tag, value}` → evento Tapped.
- `{command:"script", event:"Down"|"Tapped", script, async?}` → script libero.

Sostituisce gli handler Down e Tapped, lascia gli altri. Gli eventi diversi si rileggono come `script` ma sono di sola lettura: se rimandi la lista letta, togli quelle voci. `[]` in update rimuove Down e Tapped.

## tagDynamizations

`[{property, tag}]` crea o ricollega; `[{property, remove:true}]` rimuove.

| property | Tipo |
|---|---|
| `ProcessValue` | HmiIOField |
| `Enabled` | HmiButton |
| `IsAlternateState` | HmiToggleSwitch |
| `BackColor` + `colors` | HmiCircle, HmiRectangle |
| `ForeColor` + `colors` | HmiText |

`colors`: `[{value, color}]` oppure `[{from, to, color}]`, tabella di tipo Range. Passare `colors` sostituisce la tabella; ricollegare il tag senza `colors` la mantiene. Su tag Bool usa `value` 0/1 (equivale a Single bit 0). Tabelle Single bit/Bitmask esistenti si rileggono `colors:null` + messaggio; scriverci `colors` le converte in Range.

## Esempio (lampada + campo + pulsante)

```json
{"operations":[
 {"operationId":"1","operation":"create_screen_item","screenName":"Pagina","itemType":"HmiCircle","itemName":"Lamp_1","centerX":40,"centerY":40,"radius":20,
  "tagDynamizations":[{"property":"BackColor","tag":"Stato","colors":[{"value":0,"color":"#808080"},{"value":1,"color":"#00FF00"},{"from":2,"to":9,"color":"#FF0000"}]}]},
 {"operationId":"2","operation":"create_screen_item","screenName":"Pagina","itemType":"HmiIOField","itemName":"Val_1","left":80,"top":25,"width":120,"height":30,
  "ioFieldType":"Output","outputFormat":"{F2}","tagDynamizations":[{"property":"ProcessValue","tag":"Valore"}]},
 {"operationId":"3","operation":"create_screen_item","screenName":"Pagina","itemType":"HmiButton","itemName":"Btn_Start","left":220,"top":20,"width":120,"height":40,
  "text":[{"culture":"it-IT","text":"START"},{"culture":"en-US","text":"START"}],"pressedStateTags":[{"tag":"Start","bitNumber":0}]}
]}
```

Il batch si ferma al primo errore senza rollback: gli oggetti creati prima restano. Un oggetto creato a metà viene cancellato (`cleanup:"deleted"`).
