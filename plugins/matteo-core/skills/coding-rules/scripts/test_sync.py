#!/usr/bin/env python3
"""Test di sync.py su repo temporanei con sorgenti finte.

    python test_sync.py
"""
import json, shutil, subprocess, sys, tempfile, unittest
from pathlib import Path

HERE = Path(__file__).resolve().parent


class Sync(unittest.TestCase):
    def setUp(self):
        self.tmp = Path(tempfile.mkdtemp(prefix='sync-test-'))
        self.addCleanup(shutil.rmtree, self.tmp, True)
        plugins = self.tmp / 'plugins'
        core = plugins / 'matteo-core'
        scripts = core / 'skills' / 'coding-rules' / 'scripts'
        scripts.mkdir(parents=True)
        for f in ('sync.py', 'languages.json'):
            shutil.copy(HERE / f, scripts / f)
        self.sync = scripts / 'sync.py'
        self.plugin(core, 'matteo-core', '1.0.0')
        self.write(core / 'skills' / 'coding-rules' / 'references' / 'review.md', '# Review\n\nregola generale\n')
        self.beckhoff = plugins / 'matteo-beckhoff'
        self.plugin(self.beckhoff, 'matteo-beckhoff', '2.0.0')
        self.write(self.beckhoff / 'skills' / 'twincat-st' / 'references' / 'review-plc.md', '# Review PLC\n\nregola plc\n')
        self.repo = self.tmp / 'repo'
        self.write(self.repo / 'PLC' / 'FB_Motor.TcPOU', '')

    def write(self, p, text):
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_text(text, encoding='utf-8', newline='')

    def plugin(self, root, name, version):
        self.write(root / '.claude-plugin' / 'plugin.json', json.dumps({'name': name, 'version': version}))

    def new_rules(self):
        self.plugin(self.beckhoff, 'matteo-beckhoff', '2.1.0')
        self.write(self.beckhoff / 'skills' / 'twincat-st' / 'references' / 'review-plc.md', '# Review PLC\n\naltra\n')

    def run_sync(self, *args):
        return subprocess.run([sys.executable, str(self.sync), str(self.repo), *args],
                              capture_output=True, text=True, encoding='utf-8')

    def text(self, rel):
        return (self.repo / rel).read_text(encoding='utf-8')

    def snapshot(self):
        return {p: p.read_bytes() for p in self.repo.rglob('*') if p.is_file()}

    def test_repo_vuoto_scrive_standard_e_file_del_linguaggio(self):
        r = self.run_sync()
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        std = self.text('CODING_STANDARDS.md')
        self.assertIn('<!-- coding-rules:start -->', std)
        self.assertIn('<!-- coding-rules:end -->', std)
        self.assertRegex(std, r'skill: matteo-core:coding-rules · versione: 1\.0\.0 · sha256: [0-9a-f]{64}')
        self.assertIn('regola generale', std)
        self.assertIn('docs/standards/twincat-st.md', std)
        self.assertIn('Ciò che verifica il linter non segnalarlo', std)
        plc = self.text('docs/standards/twincat-st.md')
        self.assertRegex(plc, r'skill: matteo-beckhoff:twincat-st · versione: 2\.0\.0')
        self.assertIn('regola plc', plc)

    def test_seconda_esecuzione_non_cambia_niente(self):
        self.run_sync()
        before = self.snapshot()
        r = self.run_sync()
        self.assertEqual(r.returncode, 0)
        self.assertEqual(self.snapshot(), before)
        self.assertEqual(self.run_sync('--check').returncode, 0)

    def test_riga_a_mano_fuori_blocco_resta_dopo_aggiornamento(self):
        self.run_sync()
        p = self.repo / 'CODING_STANDARDS.md'
        self.write(p, '# Regole del repo\n\ncompany MB\n\n' + self.text('CODING_STANDARDS.md') + '\nriga finale\n')
        core = self.tmp / 'plugins' / 'matteo-core'
        self.plugin(core, 'matteo-core', '1.1.0')
        self.write(core / 'skills' / 'coding-rules' / 'references' / 'review.md', '# Review\n\naltra regola\n')
        self.assertEqual(self.run_sync().returncode, 0)
        std = self.text('CODING_STANDARDS.md')
        self.assertTrue(std.startswith('# Regole del repo\n\ncompany MB\n\n<!-- coding-rules:start -->'))
        self.assertTrue(std.endswith('<!-- coding-rules:end -->\n\nriga finale\n'))
        self.assertIn('versione: 1.1.0', std)

    def test_nuova_versione_con_regole_identiche_resta_aggiornata(self):
        self.run_sync()
        self.plugin(self.beckhoff, 'matteo-beckhoff', '2.1.0')
        r = self.run_sync('--check')
        self.assertEqual(r.returncode, 0)
        self.assertIn('docs/standards/twincat-st.md: aggiornata', r.stdout)

    def test_regole_nuove_vecchia_poi_riscritto_con_la_versione(self):
        self.run_sync()
        self.new_rules()
        r = self.run_sync('--check')
        self.assertEqual(r.returncode, 4)
        self.assertIn('docs/standards/twincat-st.md: vecchia', r.stdout)
        self.assertEqual(self.run_sync().returncode, 0)
        self.assertIn('versione: 2.1.0', self.text('docs/standards/twincat-st.md'))

    def test_sorgente_cambiata_senza_versione_nuova_vecchia(self):
        self.run_sync()
        self.write(self.beckhoff / 'skills' / 'twincat-st' / 'references' / 'review-plc.md', '# Review PLC\n\naltra\n')
        self.assertIn('vecchia', self.run_sync('--check').stdout)

    def test_modifica_nel_blocco_modificata_a_mano_nessuna_scrittura(self):
        self.run_sync()
        p = self.repo / 'docs' / 'standards' / 'twincat-st.md'
        self.write(p, self.text('docs/standards/twincat-st.md').replace('regola plc', 'regola mia'))
        self.new_rules()
        before = p.read_bytes()
        r = self.run_sync()
        self.assertNotEqual(r.returncode, 0)
        self.assertIn('docs/standards/twincat-st.md: modificata a mano', r.stdout)
        self.assertEqual(p.read_bytes(), before)

    def test_file_senza_marcatori_stop(self):
        self.write(self.repo / 'CODING_STANDARDS.md', '# Standard scritti a mano\n')
        r = self.run_sync()
        self.assertNotEqual(r.returncode, 0)
        self.assertIn('CODING_STANDARDS.md: senza marcatori', r.stdout)
        self.assertEqual(self.text('CODING_STANDARDS.md'), '# Standard scritti a mano\n')

    def test_scl_senza_review_siemens_riferimento_mancante(self):
        self.write(self.repo / 'TIA' / 'FB_Pump.scl', '')
        r = self.run_sync()
        self.assertIn('RIFERIMENTO MANCANTE: review-scl.md', r.stdout)
        self.assertFalse((self.repo / 'docs' / 'standards' / 'scl.md').exists())
        self.assertIn('aggiungere il linguaggio scl: procedura in `coding-rules`', r.stdout)
        self.assertEqual(r.returncode, 0)

    def test_check_mancante_e_vecchia_codice_non_zero_e_distinto(self):
        mancante = self.run_sync('--check').returncode
        self.run_sync()
        self.new_rules()
        vecchia = self.run_sync('--check').returncode
        self.assertNotIn(mancante, (0, vecchia))
        self.assertNotEqual(vecchia, 0)

    def test_check_non_scrive_mai(self):
        before = self.snapshot()
        self.run_sync('--check')
        self.assertEqual(self.snapshot(), before)
        self.run_sync()
        self.new_rules()
        before = self.snapshot()
        self.run_sync('--check')
        self.assertEqual(self.snapshot(), before)

    def test_riga_nelle_regole_del_repo_corregge_i_linguaggi(self):
        self.write(self.repo / 'CODING_STANDARDS.md',
                   'coding-rules linguaggi: twincat-st, scl\n\n<!-- coding-rules:start -->\n<!-- coding-rules:end -->\n')
        self.write(self.repo / 'tools' / 'x.py', '')
        r = self.run_sync()
        self.assertIn('RIFERIMENTO MANCANTE: review-scl.md', r.stdout)
        self.assertNotIn('review-python.md', r.stdout)
        self.assertTrue((self.repo / 'docs' / 'standards' / 'twincat-st.md').exists())

    def design(self):
        std = self.text('CODING_STANDARDS.md')
        sec = std.split('## Regole di progettazione da verificare\n', 1)[1].split('\n## ', 1)[0]
        return [l for l in sec.splitlines() if l.startswith('- ')]

    def test_elenco_progettazione_con_twincat_st(self):
        self.run_sync()
        self.assertEqual(self.design(), ['- `matteo-core:coding-rules/progettazione.md`',
                                         '- `matteo-beckhoff:twincat-st/progettazione-plc.md`'])

    def test_elenco_progettazione_senza_twincat_st(self):
        (self.repo / 'PLC' / 'FB_Motor.TcPOU').unlink()
        self.write(self.repo / 'main.py', '')
        self.run_sync()
        self.assertEqual(self.design(), ['- `matteo-core:coding-rules/progettazione.md`'])

    def test_elenco_progettazione_segue_la_correzione_dei_linguaggi(self):
        self.write(self.repo / 'CODING_STANDARDS.md',
                   'coding-rules linguaggi: python\n\n<!-- coding-rules:start -->\n<!-- coding-rules:end -->\n')
        self.run_sync()
        self.assertEqual(self.design(), ['- `matteo-core:coding-rules/progettazione.md`'])

    def test_elenco_progettazione_cambiato_vecchia(self):
        self.write(self.repo / 'main.py', '')
        self.run_sync()
        # Cambia solo l'elenco: python riceve un file di progettazione.
        conf = self.sync.parent / 'languages.json'
        data = json.loads(conf.read_text(encoding='utf-8'))
        data['languages']['python']['design'] = ['matteo-core', 'coding-rules', 'progettazione-python.md']
        conf.write_text(json.dumps(data), encoding='utf-8')
        r = self.run_sync('--check')
        self.assertIn('CODING_STANDARDS.md: vecchia', r.stdout)
        self.assertIn('docs/standards/twincat-st.md: aggiornata', r.stdout)
        self.run_sync()
        self.assertIn('- `matteo-core:coding-rules/progettazione-python.md`', self.design())

    def test_crlf_dopo_checkout_resta_aggiornata(self):
        self.run_sync()
        for p in self.repo.rglob('*.md'):
            p.write_bytes(p.read_bytes().replace(b'\n', b'\r\n'))
        self.assertEqual(self.run_sync('--check').returncode, 0)

    def test_albero_twincat_profondo_e_tsproj(self):
        (self.repo / 'PLC' / 'FB_Motor.TcPOU').unlink()
        self.write(self.repo / 'Sol' / 'Proj' / 'PLC' / 'POUs' / 'Unit' / 'Sub' / 'FB_Deep.TcPOU', '')
        self.run_sync()
        self.assertTrue((self.repo / 'docs' / 'standards' / 'twincat-st.md').is_file())
        (self.repo / 'Sol' / 'Proj' / 'PLC' / 'POUs' / 'Unit' / 'Sub' / 'FB_Deep.TcPOU').unlink()
        (self.repo / 'docs' / 'standards' / 'twincat-st.md').unlink()
        (self.repo / 'CODING_STANDARDS.md').unlink()
        self.write(self.repo / 'Machine.tsproj', '')
        self.run_sync()
        self.assertTrue((self.repo / 'docs' / 'standards' / 'twincat-st.md').is_file())

    def test_manifest_precedenza_claude_e_fallback(self):
        self.write(self.beckhoff / '.antigravity-plugin' / 'plugin.json',
                   json.dumps({'name': 'matteo-beckhoff', 'version': '2.5.0'}))
        self.write(self.beckhoff / 'plugin.json',
                   json.dumps({'name': 'matteo-beckhoff', 'version': '3.0.0'}))
        r = self.run_sync()
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        self.assertIn('versione: 2.0.0', self.text('docs/standards/twincat-st.md'))

        (self.beckhoff / '.claude-plugin' / 'plugin.json').unlink()
        (self.repo / 'docs' / 'standards' / 'twincat-st.md').unlink()
        self.run_sync()
        self.assertIn('versione: 2.5.0', self.text('docs/standards/twincat-st.md'))

        (self.beckhoff / '.antigravity-plugin' / 'plugin.json').unlink()
        (self.repo / 'docs' / 'standards' / 'twincat-st.md').unlink()
        self.run_sync()
        self.assertIn('versione: 3.0.0', self.text('docs/standards/twincat-st.md'))


if __name__ == '__main__':
    unittest.main()
