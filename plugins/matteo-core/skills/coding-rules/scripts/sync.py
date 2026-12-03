#!/usr/bin/env python3
"""Copia le regole di review di coding-rules nel repo, dentro il Blocco generato.

    python sync.py <repo>          scrive CODING_STANDARDS.md e docs/standards/<linguaggio>.md
    python sync.py <repo> --check  non scrive niente

Esiti e codici di uscita (vale il peggiore): aggiornata 0, mancante 3, vecchia 4,
modificata a mano 5, senza marcatori 6. Gli ultimi due non si sovrascrivono mai.
Le Regole del repo (fuori dal blocco) non si toccano mai. Una riga
`coding-rules linguaggi: a, b` fuori dal blocco di CODING_STANDARDS.md sostituisce
i linguaggi ricavati dalle estensioni. Il blocco di CODING_STANDARDS.md elenca anche i
file di progettazione da verificare (generale + `design` dei linguaggi), come nomi logici.
"""
import argparse, hashlib, json, re, sys
from collections import deque
from pathlib import Path

START, END = '<!-- coding-rules:start -->', '<!-- coding-rules:end -->'
HEAD = re.compile(r'<!-- skill: (\S+) · versione: (\S+) · sha256: ([0-9a-f]{64}) -->\n')
OVERRIDE = re.compile(r'^coding-rules linguaggi:[ \t]*(.*)$', re.M)
DESIGN_HEAD = 'Regole di progettazione da verificare'  # stesso titolo cercato da hooks/coding-rules.js
CODES = {'aggiornata': 0, 'mancante': 3, 'vecchia': 4, 'modificata a mano': 5, 'senza marcatori': 6}
HERE = Path(__file__).resolve().parent
PLUGIN = HERE.parents[2]  # scripts -> coding-rules -> skills -> <plugin>
CONF = json.loads((HERE / 'languages.json').read_text(encoding='utf-8'))


def read(path):
    raw = path.read_bytes().decode('utf-8')
    return raw.replace('\r\n', '\n'), '\r\n' if '\r\n' in raw else '\n'


MANIFESTS = (Path('.claude-plugin/plugin.json'), Path('.antigravity-plugin/plugin.json'), Path('plugin.json'))


def version_of(root):
    for rel in MANIFESTS:
        p = root / rel
        if p.is_file():
            return json.loads(p.read_text(encoding='utf-8'))
    raise FileNotFoundError(root / '.claude-plugin' / 'plugin.json')


def plugin_roots(plugin):
    """Questo plugin, poi layout della repo (plugins/<p>), poi cache (<p>/<versione>, la più alta prima)."""
    if version_of(PLUGIN).get('name') == plugin:
        return [PLUGIN]
    roots = [PLUGIN.parent / plugin]
    cache = PLUGIN.parent.parent / plugin
    if cache.is_dir():
        vers = [d for d in cache.iterdir() if re.fullmatch(r'\d+\.\d+\.\d+', d.name)]
        roots += sorted(vers, key=lambda d: tuple(map(int, d.name.split('.'))), reverse=True)
    return roots


def source(plugin, skill, name):
    """-> (skill, versione del plugin, corpo) oppure None."""
    for root in plugin_roots(plugin):
        p = root / 'skills' / skill / 'references' / name
        if p.is_file():
            body = read(p)[0]
            return f'{plugin}:{skill}', version_of(root)['version'], body if body.endswith('\n') else body + '\n'
    return None


# shortcut: visita in ampiezza (BFS) al massimo 8 livelli e 20000 voci, come l'hook SessionStart; codice più in profondità non viene visto.
def langs_in(repo):
    ext = {e: lang for lang, c in CONF['languages'].items() for e in c['ext']}
    skip = set(CONF['skip_dirs'])
    found, queue, seen = set(), deque([(repo, 0)]), 0
    while queue and seen < 20000:
        d, depth = queue.popleft()
        try:
            entries = list(d.iterdir())
        except OSError:
            continue
        for e in entries:
            seen += 1
            if e.is_dir():
                if depth < 8 and not e.name.startswith('.') and e.name not in skip:
                    queue.append((e, depth + 1))
            elif e.suffix.lower() in ext:
                found.add(ext[e.suffix.lower()])
    return sorted(found)


def sha(body):
    return hashlib.sha256(body.encode('utf-8')).hexdigest()


def block(skill, version, body):
    return f'{START}\n<!-- skill: {skill} · versione: {version} · sha256: {sha(body)} -->\n{body}{END}'


def span(text):
    s, e = text.find(START), text.find(END)
    return (s, e) if s >= 0 and e > s else None


def status(text, skill, body):
    sp = span(text)
    if not sp:
        return 'senza marcatori'
    inner = text[sp[0] + len(START):sp[1]]
    if not inner.strip():
        return 'vecchia'  # blocco vuoto messo a mano: da riempire
    m = HEAD.match(inner, 1) if inner.startswith('\n') else None
    if not m or sha(inner[m.end():]) != m.group(3):
        return 'modificata a mano'
    # ! La versione nel blocco è solo informativa: un bump del plugin con regole identiche non blocca la review.
    if (m.group(1), inner[m.end():]) != (skill, body):
        return 'vecchia'
    return 'aggiornata'


def outside_block(text):
    sp = span(text)
    return text[:sp[0]] + text[sp[1] + len(END):] if sp else text


def main(argv=None):
    ap = argparse.ArgumentParser(description='Copia le regole di review nel repo.')
    ap.add_argument('repo')
    ap.add_argument('--check', action='store_true', help='non scrive, riporta solo gli esiti')
    a = ap.parse_args(argv)
    repo = Path(a.repo).resolve()
    if not repo.is_dir():
        print(f'repo non trovato: {repo}', file=sys.stderr)
        return 2

    std = repo / 'CODING_STANDARDS.md'
    m = OVERRIDE.search(outside_block(read(std)[0])) if std.is_file() else None
    langs = [x.strip() for x in m.group(1).split(',') if x.strip()] if m else langs_in(repo)

    general = source('matteo-core', 'coding-rules', 'review.md')
    if not general:
        print('RIFERIMENTO MANCANTE: review.md (cercato da coding-rules/scripts/sync.py)')
        return 2
    targets, notes = [], []
    for lang in langs:
        plugin, skill, name = CONF['languages'].get(lang, {}).get('review') or (None, None, f'review-{lang}.md')
        src = plugin and source(plugin, skill, name)
        if src:
            targets.append((f'docs/standards/{lang}.md', *src))
        else:
            notes.append(f'RIFERIMENTO MANCANTE: {name} (cercato da coding-rules/scripts/sync.py); '
                         f'proponi a Matteo di aggiungere il linguaggio {lang}: procedura in `coding-rules`')
    index = ''.join(f'- `{rel[len("docs/standards/"):-3]}`: leggi `{rel}`\n' for rel, *_ in targets) \
        or 'Nessun file per linguaggio.\n'
    # Nomi logici plugin:skill/file, mai percorsi: li risolve l'hook prima di code-review.
    design = [('matteo-core', 'coding-rules', 'progettazione.md')] + \
        [tuple(CONF['languages'][x]['design']) for x in langs if CONF['languages'].get(x, {}).get('design')]
    design = ''.join(f'- `{p}:{s}/{f}`\n' for p, s, f in design)
    skill, version, body = general
    body += f'\n## {DESIGN_HEAD}\n\n{design}\n## Per linguaggio\n\n{index}\nCiò che verifica il linter non segnalarlo.\n'
    targets.insert(0, ('CODING_STANDARDS.md', skill, version, body))

    worst = 0
    for rel, skill, version, body in targets:
        path = repo / rel
        text, nl = read(path) if path.is_file() else ('', '\n')
        st = status(text, skill, body) if path.is_file() else 'mancante'
        if not a.check and st in ('mancante', 'vecchia'):
            sp = span(text)
            new = text[:sp[0]] + block(skill, version, body) + text[sp[1] + len(END):] if sp \
                else block(skill, version, body) + '\n'
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(new.replace('\n', nl).encode('utf-8'))
            print(f'{rel}: {st}, scritta')
            continue
        print(f'{rel}: {st}')
        worst = max(worst, CODES[st])
    for n in notes:
        print(n)
    return worst


if __name__ == '__main__':
    sys.exit(main())
