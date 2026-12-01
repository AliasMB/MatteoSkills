# MatteoSkills

Marketplace di plugin per Claude Code.

| Plugin | Contenuto |
|---|---|
| `matteo-core` | Contratto di lavoro e attivazione di `coding-rules` e `checks.cmd` del repo dopo ogni modifica (hook), `coding-rules` con `sync` delle regole di review nel repo e blocco di `code-review` su copia non aggiornata, `activity-log` |
| `matteo-siemens` | `tia-portal-scl-blocks` |
| `matteo-beckhoff` | `twincat-st` |
| `matteo-omron` | `omron-sysmac` |
| `matteo-setup` | `llm-env-setup` |

```
claude plugin marketplace add AliasMB/MatteoSkills
claude plugin install matteo-core@matteo-skills
```
