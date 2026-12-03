# jslib

The common part of the banix commands written in JScript, and the build that packs them into `.bat` files.

| field | value |
|---|---|
| kind | lib |
| version | 0.1.1 |
| category | lib |
| license | MIT |

banix packages such as [textutils][] are written in JScript and run on Windows Script Host. jslib gives them what every command needs, and `build/jspkg.sh` turns a package into one self-extracting `.bat` per command with [batpak][].

A package of [banix](https://github.com/slnknrr-dev/banix-system-in-batchfile-for-sysadmin), a Unix-like userland for Windows written in batch. batget does not install it: packages carry it inside their packs.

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
├─ README.md      record with bin and asset (<bin>.bat for every bin)
├─ src/<id>.js    var PKG = "<id>", VERSION = "x.y.z"; and function main(cmd) { jsMain(cmd, { ... }); }
├─ test/<name>.cmd, test/<name>.out
└─ .github/workflows/release.yml
```

```yaml
on: { push: { branches: [main] }, pull_request: {}, workflow_dispatch: {} }
permissions: { contents: write }
jobs:
  package:
    uses: slnknrr-dev/jslib-lib-in-jscript-for-pm_batget/.github/workflows/jspkg.yml@v0.1.1
    with: { jslib: v0.1.1 }
```

The build writes `<id>.wsf` with one job per command and a `<bin>.cmd` wrapper for each, packs `jslib.js`, the sources, the `.wsf` and the wrapper into `<bin>.bat`, runs the tests with `TU` (the folder) and `X` (`.cmd` or `.bat`) against both, and releases the packs with `SHA256SUMS`. `sample/` is a package that CI builds on every push.

## Status

Works; textutils and the other JScript packages build with it.

## License

MIT, see [LICENSE.md](LICENSE.md). По-русски: [README_RU.md](README_RU.md).

[textutils]: https://github.com/slnknrr-dev/textutils-cli-in-jscript-for-pm_batget
[batpak]: https://github.com/slnknrr-dev/batpak-cli-in-batchfile-for-pm_batget
