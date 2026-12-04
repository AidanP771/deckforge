# Troubleshooting

Start with `deckforge doctor`. It checks most of what can go wrong and tells you how to fix
each problem.

## Installing

### `deckforge: command not found`

`npm link` didn't run, or your terminal can't find npm's global commands.

- Run `npm link` again from inside the `deckforge` folder, then open a new terminal.
- Check where npm puts global commands with `npm prefix -g`. The `bin` folder inside it
  (on Windows, the folder itself) must be on your `PATH`.
- Or skip the global command: from inside the `deckforge` folder, run
  `node bin/deckforge.js demo` (and so on) wherever the docs say `deckforge`.

### `npm link` fails with EACCES

Your Node install keeps global packages in a system folder you can't write to. Pick one fix:

- **Recommended:** install Node with [nvm](https://github.com/nvm-sh/nvm)
  (`nvm install --lts`), which keeps everything in your home folder, then run
  `npm install` and `npm link` again.
- Point npm at a folder you own:
  ```bash
  mkdir -p ~/.npm-global
  npm config set prefix ~/.npm-global
  echo 'export PATH="$HOME/.npm-global/bin:$PATH"' >> ~/.zshrc   # or ~/.bashrc
  ```
  Open a new terminal and run `npm link` again.
- Use `node bin/deckforge.js` as described above.

Avoid `sudo npm link`; it causes permission problems later.

### Windows: "running scripts is disabled on this system"

PowerShell blocks npm's `.ps1` launchers by default. Run this once, then open a new window:

```powershell
Set-ExecutionPolicy -Scope CurrentUser RemoteSigned
```

Or use Command Prompt (`cmd`) instead of PowerShell.

### `npm install` warnings

Lines starting with `npm warn deprecated` come from libraries deeper in the dependency tree
and are safe to ignore. If `npm install` ends with `npm error`, check that `node -v` is 18 or
higher.

## Presenting

### Port already in use

```
deckforge: Port 8686 is already in use. Try another one with --port 8687.
```

Another DeckForge (or another program) is using that port. Stop it with Ctrl+C in its
terminal, or add `--port 8690`.

### The browser didn't open

`--open` and `edit` try your default browser. If nothing happens, copy the URL that the
terminal prints (such as `http://127.0.0.1:8686/`) into your browser.

### Speaker view (S) shows a blank window

Your browser blocked the popup. Allow popups for `127.0.0.1`, then press S again. Speaker view
also needs the deck to be served (`deckforge serve`) rather than opened as a file.

### Live reload doesn't pick up my changes

- Make sure you started with `--watch` (`deckforge demo` and `deckforge edit` always watch).
- A red bar at the bottom of the page means the deck didn't build. It's usually a JSON
  mistake, such as a missing comma or an extra one before `}`. The message says where.
- Changes outside the deck folder (for example to `.deckforge/config.json`) need a restart.

### A slide looks crowded or text runs off the edge

Run `deckforge check my-talk` and open `decks/my-talk/build/snaps/`. `snap` reports content
that overflows. Cut words, split the slide, or use a layout with more room (`points`
instead of `cards`, `diagram` instead of `split`).

## Diagrams and charts

### "PlantUML could not render"

PlantUML diagrams render on the public PlantUML server unless you've set up the jar. You're
probably offline, or the server is down. Either connect and rebuild, switch the diagram to
Mermaid (which always works offline), or set up
[offline PlantUML](configuration.md#offline-plantuml).

### "Mermaid error: …" on a slide

The diagram source has a syntax error. Paste it into the
[Mermaid live editor](https://mermaid.live) to see where. In `deck.json`, line breaks inside
the source are written `\n`.

### A diagram is too small to read

`snap` warns when a diagram is scaled below about 55%. Split it in two, remove detail, or
change its direction (`flowchart TD` instead of `flowchart LR` for tall diagrams).

## PDF and screenshots

### "Playwright is not installed" or "No browser found"

PDF export and screenshots need a browser that DeckForge can control.

```bash
npx playwright install chromium     # run inside the deckforge folder
```

Or use a Chrome you already have:

```bash
export DECKFORGE_CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"   # macOS
export DECKFORGE_CHROME=/usr/bin/google-chrome                                          # Linux
$env:DECKFORGE_CHROME = "C:\Program Files\Google\Chrome\Application\chrome.exe"         # Windows PowerShell
```

On Linux servers, `npx playwright install --with-deps chromium` also installs the system
libraries Chromium needs.

### Exporting a PDF without `deckforge pdf`

Open the deck with `?print-pdf` at the end of the URL
(`http://127.0.0.1:8686/?print-pdf`), then print to PDF from Chrome or Edge with
margins set to None and background graphics turned on.

## Still stuck?

[Open an issue](https://github.com/AidanP771/deckforge/issues) with the output of
`deckforge doctor`, the command you ran, and what you saw.
