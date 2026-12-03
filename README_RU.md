# jslib

Общая часть команд banix на JScript и сборка, которая упаковывает их в `.bat`.

| field | value |
|---|---|
| kind | lib |
| version | 0.1.0 |
| category | lib |
| license | MIT |

Пакеты banix вроде [textutils][] написаны на JScript и работают на Windows Script Host. jslib даёт им то, что нужно каждой команде, а `build/jspkg.sh` превращает пакет в самораспаковывающийся `.bat` на каждую команду с помощью [batpak][].

Пакет [banix](https://github.com/slnknrr-dev/banix-system-in-batchfile-for-sysadmin) — Unix-подобного окружения для Windows на batch. batget его не ставит: пакеты везут его внутри своих паков.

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
├─ README.md      запись с bin и asset (<bin>.bat на каждый bin)
├─ src/<id>.js    var PKG = "<id>", VERSION = "x.y.z"; и function main(cmd) { jsMain(cmd, { ... }); }
├─ test/<имя>.cmd, test/<имя>.out
└─ .github/workflows/release.yml
```

```yaml
on: { push: { branches: [main] }, pull_request: {}, workflow_dispatch: {} }
permissions: { contents: write }
jobs:
  package:
    uses: slnknrr-dev/jslib-lib-in-jscript-for-pm_batget/.github/workflows/jspkg.yml@v0.1.0
    with: { jslib: v0.1.0 }
```

Сборка пишет `<id>.wsf` с заданием на каждую команду и обёртку `<bin>.cmd` для каждой, пакует `jslib.js`, исходники, `.wsf` и обёртку в `<bin>.bat`, гоняет тесты с `TU` (папка) и `X` (`.cmd` или `.bat`) на том и другом и выпускает паки с `SHA256SUMS`. `sample/` — пакет, который CI собирает на каждом push.

## Состояние

Работает; на нём собираются textutils и остальные пакеты на JScript.

## Лицензия

MIT, см. [LICENSE.md](LICENSE.md). English: [README.md](README.md).

[textutils]: https://github.com/slnknrr-dev/textutils-cli-in-jscript-for-pm_batget
[batpak]: https://github.com/slnknrr-dev/batpak-cli-in-batchfile-for-pm_batget
