// Zip the source (excluding node_modules, dist, rehearsal-build, .env files, the zip itself) -> standby-mvp.zip
// Uses Python's zipfile so no `zip` binary is needed.
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { dirname, resolve } from 'node:path'
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const py = `
import os, zipfile
root = os.getcwd()
skip_dirs = {'node_modules', 'dist', '.git', 'rehearsal-build'}
with zipfile.ZipFile('standby-mvp.zip', 'w', zipfile.ZIP_DEFLATED) as z:
    for d, dirs, files in os.walk(root):
        dirs[:] = [x for x in dirs if x not in skip_dirs]
        for f in files:
            if f == 'standby-mvp.zip' or f.endswith('.log') or f == '.DS_Store' or (f.startswith('.env') and f != '.env.example'):  # never ship secrets
                continue
            p = os.path.join(d, f)
            z.write(p, os.path.join('standby', os.path.relpath(p, root)))
`
execFileSync('python3', ['-c', py], { cwd: root, stdio: 'inherit' })
console.log('wrote', resolve(root, 'standby-mvp.zip'))
