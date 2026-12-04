# jslib

Общая часть команд banix на JScript и сборка, которая их проверяет, тестирует и выпускает.

| field | value |
|---|---|
| kind | lib |
| version | 0.2.0 |
| category | lib |
| lib | `jslib.js` |
| license | MIT |

Пакеты banix вроде [textutils][] написаны на JScript и работают на Windows Script Host. jslib даёт им то, что нужно каждой команде, а `build/jspkg.sh` проверяет пакет, тестирует его так, как его ставит batget, и как самораспаковывающийся `.bat` на каждую команду, собранный [batpak][], и выпускает его.

Пакет [banix](https://github.com/slnknrr-dev/banix-system-in-batchfile-for-sysadmin) — Unix-подобного окружения для Windows на batch. batget ставит его в `.balib\jslib\jslib.js` для каждого пакета, который от него зависит; паки везут свою копию.

## lib/jslib.js

| область | функции |
|---|---|
| программа | `jsMain(cmd, commands)`, `out`, `say`, `warn`, `Quit`, `usageError`, `printHelp`, `printVersion` |
| аргументы | `scriptArgs` (сырая командная строка, кавычки не теряются), `getopt` (короткие и длинные GNU, склейки, `--`, `-ЧИСЛО`), `num` |
| байты | `readInput`, `readStdin`, `readBytes`, `writeBytes`, `splitLines`, `charOf`, `byteOf`, `argBytes`, `nameBytes`, `recode` |
| шаблоны | `posixToJs` (базовые и расширенные регулярные выражения POSIX), `escapeRe`, `globRe`, регистр латиницы ASCII |
| система | `capture` (запустить команду и получить вывод), `run`, `wmiQuery`, `wmiDate`, `isAdmin`, `oemCharset`, `consoleCharset` |
| форматы | `strftime`, `human`, `padL`, `padR`, `pad0`, `joinPath`, `baseName` |

Текст — это байты: каждый байт — один символ, поэтому файлы сохраняют кодировку. Текст из командной строки превращается в байты UTF-8 или кодировки из `BANIX_CHARSET`; имена от Windows (файлы, процессы) пишутся в кодовой странице консоли или `BANIX_NAMES_CHARSET`.

## Пакет

```
<id>-cli-in-jscript-for-pm_batget/
├─ README.md      запись: bin, src (<id>.js, <id>.wsf и остальные файлы src/), depends jslib
├─ src/<id>.js    var PKG = "<id>", VERSION = "x.y.z"; и function main(cmd) { jsMain(cmd, { ... }); }
├─ src/<id>.wsf   пишет jspkg: задание на каждую команду, с ..\..\.balib\jslib\jslib.js и исходниками
├─ bin/<bin>.cmd  пишет jspkg: запускает своё задание <id>.wsf через cscript
├─ test/<имя>.cmd, test/<имя>.out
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

batget ставит пакет из исходников на теге релиза: `bin/<bin>.cmd` и файлы из `src` — в `.babin\<id>\`, jslib — в `.balib\jslib\`. Сборка проверяет, что закоммиченные `src/<id>.wsf` и `bin/<bin>.cmd` совпадают с теми, что она пишет (`JSPKG_WRITE=1 bash <jslib>/build/jspkg.sh` их пишет), раскладывает пакет в корне banix так же, как batget, пакует `jslib.js`, исходники, `.wsf` и обёртку в `<bin>.bat`, гоняет тесты с `TU` (папка) и `X` (`.cmd` или `.bat`) на том и другом и выпускает паки с `SHA256SUMS`. Релиз — доказательство, что CI прошёл; сам batget берёт только исходники. `sample/` — пакет, который CI собирает на каждом push.

## Состояние

Работает; на нём собираются textutils и остальные пакеты на JScript.

## Лицензия

MIT, см. [LICENSE.md](LICENSE.md). English: [README.md](README.md).

[textutils]: https://github.com/slnknrr-dev/textutils-cli-in-jscript-for-pm_batget
[batpak]: https://github.com/slnknrr-dev/batpak-cli-in-batchfile-for-pm_batget
