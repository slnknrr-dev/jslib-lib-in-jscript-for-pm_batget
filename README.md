# jslib

The common part of the banix commands written in JScript, and the build that checks, tests and releases them.

| field | value |
|---|---|
| kind | lib |
| version | 0.2.1 |
| category | lib |
| lib | `jslib.js` |
| license | MIT |

banix packages such as [textutils][] are written in JScript and run on Windows Script Host. jslib gives them what every command needs, and `build/jspkg.sh` checks a package, tests it as batget installs it and as one self-extracting `.bat` per command made with [batpak][], and releases it.

A package of [banix](https://github.com/slnknrr-dev/banix-system-in-batchfile-for-sysadmin), a Unix-like userland for Windows written in batch. batget installs it as `.balib\jslib\jslib.js` for every package that depends on it; the packs carry their own copy.

## lib/jslib.js

| area | functions |
|---|---|
| program | `jsMain(cmd, commands)`, `out`, `say`, `warn`, `Quit`, `usageError`, `printHelp`, `printVersion` |
| arguments | `scriptArgs` (the raw command line, so quotes survive), `getopt` (GNU short, long, bundled, `--`, `-NUM`), `num` |
| bytes | `readInput`, `readStdin`, `readBytes`, `writeBytes`, `splitLines`, `charOf`, `byteOf`, `argBytes`, `nameBytes`, `recode` |
| patterns | `posixToJs` (basic and extended POSIX regular expressions), `escapeRe`, `globRe`, ASCII case folding |
| system | `capture` (run a command, get its output), `run`, `wmiQuery`, `wmiDate`, `isAdmin`, `oemCharset`, `consoleCharset` |
| formats | `strftime`, `human`, `padL`, `padR`, `pad0`, `joinPath`, `baseName` |

Text is bytes: every byte is one character, so files keep their encoding. Text typed on the command line becomes UTF-8 bytes, or bytes of `BANIX_CHARSET`; names Windows gives (files, processes) are written in the code page of the console, or `BANIX_NAMES_CHARSET`.

## A package

```
<id>-cli-in-jscript-for-pm_batget/
├─ README.md      record: bin, src (<id>.js, <id>.wsf and every other file of src/), depends jslib
├─ src/<id>.js    var PKG = "<id>", VERSION = "x.y.z"; and function main(cmd) { jsMain(cmd, { ... }); }
├─ src/<id>.wsf   written by jspkg: one job per command, with ..\..\.balib\jslib\jslib.js and the sources
├─ bin/<bin>.cmd  written by jspkg: runs its job of <id>.wsf with cscript
├─ test/<name>.cmd, test/<name>.out
└─ .github/workflows/release.yml
```

```yaml
on: { push: { branches: [main] }, pull_request: {}, workflow_dispatch: {} }
permissions: { contents: write }
jobs:
  package:
    uses: slnknrr-dev/jslib-lib-in-jscript-for-pm_batget/.github/workflows/jspkg.yml@v0.2.0
    with: { jslib: v0.2.0 }
```

batget installs the package from its sources at the release tag: `bin/<bin>.cmd` and the files of `src` go into `.babin\<id>\`, and jslib into `.balib\jslib\`. The build checks that the committed `src/<id>.wsf` and `bin/<bin>.cmd` are the ones it writes (`JSPKG_WRITE=1 bash <jslib>/build/jspkg.sh` writes them), lays the package out in a banix root the way batget does, packs `jslib.js`, the sources, the `.wsf` and the wrapper into `<bin>.bat`, runs the tests with `TU` (the folder) and `X` (`.cmd` or `.bat`) against both, and releases the packs with `SHA256SUMS`. The release is the proof that CI passed; batget itself takes only the sources. `sample/` is a package that CI builds on every push.

## Status

Works; textutils and the other JScript packages build with it.

## License

MIT, see [LICENSE.md](LICENSE.md). По-русски: [README_RU.md](README_RU.md).

[textutils]: https://github.com/slnknrr-dev/textutils-cli-in-jscript-for-pm_batget
[batpak]: https://github.com/slnknrr-dev/batpak-cli-in-batchfile-for-pm_batget
