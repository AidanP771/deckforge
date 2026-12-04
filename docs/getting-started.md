# Getting started

This guide takes you from nothing installed to presenting your own deck. It assumes no
experience with Node.js, the command line or reveal.js. If you already have Node 18+ and git,
skip to [step 3](#3-download-deckforge).

Plan on about 15 minutes.

## 1. Open a terminal

Every command in this guide is typed into a terminal (also called a command line or shell).

- **macOS:** open **Terminal** (press Cmd+Space, type "Terminal", press Enter).
- **Windows:** open **PowerShell** from the Start menu.
- **Linux:** open your distribution's terminal app.

Type each command exactly as shown and press Enter. Lines that start with `#` are comments
that explain the command; you don't need to type those.

## 2. Install Node.js and git

deckforge runs on **Node.js** (version 18 or newer). You'll use **git** to download it.

Check whether you already have them:

```bash
node -v    # should print v18.x or higher, e.g. v22.11.0
git --version
```

If either command says "not found" or Node prints a version below 18:

- **Node.js:** download the **LTS** installer from [nodejs.org](https://nodejs.org) and run it.
  On macOS or Linux you can use [nvm](https://github.com/nvm-sh/nvm) instead
  (`nvm install --lts`). Using nvm avoids permission problems later.
- **git:** download it from [git-scm.com](https://git-scm.com/downloads). On macOS, running
  `git --version` offers to install it for you.

Close the terminal, open a new one, and run the two check commands again.

## 3. Download deckforge

Choose where to keep deckforge (your home folder is fine), then:

```bash
git clone https://github.com/AidanP771/deckforge.git
cd deckforge
npm install
```

`npm install` downloads the libraries deckforge uses: reveal.js, Mermaid, Chart.js, fonts and
Playwright. It takes a minute and prints a summary like `added 180 packages`. Warnings about
deprecated packages are normal.

## 4. Make the `deckforge` command available

```bash
npm link
```

This lets you type `deckforge` from any folder. Check that it worked:

```bash
deckforge --version
```

If you see a permissions error (`EACCES`) on macOS or Linux, either install Node with nvm
(step 2) or skip `npm link` and run `node /path/to/deckforge/bin/deckforge.js` wherever
this guide says `deckforge`. [Troubleshooting](troubleshooting.md#npm-link-fails-with-eacces)
has more options.

## 5. Check your setup

```bash
deckforge doctor
```

You'll see something like:

```
✓ Node.js              v22.11.0
✓ Packages             reveal.js, mermaid, chart.js and fonts are installed
– Browser (pdf, snap)  No browser found. Run `npx playwright install chromium`, …
✓ PlantUML             uses https://www.plantuml.com/plantuml (needs internet; only for PlantUML diagrams)
✓ git                  v2.45.0
– GitHub CLI           not found; `collect` will skip pull requests and issues
– Project              no .deckforge/config.json here or above, so defaults are used
```

- **✓** means the item works.
- **–** means an optional feature is off. deckforge still builds and presents decks without it.
- **✗** means something deckforge needs is missing. The line below it says how to fix it.

To turn on PDF export and slide screenshots, download a browser for Playwright once:

```bash
npx playwright install chromium
```

## 6. Open the demo

```bash
deckforge demo
```

This copies a sample deck into a new `deckforge-demo/` folder, builds it, and opens it in
your browser. The terminal stays busy while the demo runs; that's the local server showing
the slides. Press **Ctrl+C** in the terminal when you're done.

### Presenting with reveal.js

The deck is a reveal.js presentation, so these keys work in every deck you make:

| Key | What it does |
|---|---|
| **→** or **Space** | Next slide or next step |
| **←** | Previous slide or step |
| **↓** / **↑** | Move through a vertical stack of extra slides |
| **S** | Speaker view: your notes, a timer and the next slide, in a new window |
| **Esc** or **O** | Overview of all slides; click one to jump to it |
| **F** | Fullscreen |
| **B** or **.** | Black out the screen; press again to come back |
| **Alt + click** | Zoom into part of a slide (Ctrl + click on Linux) |
| **Ctrl + Shift + F** | Search the slides |

Some slides build step by step: each click shows the next point. That's a reveal.js
**fragment**, and deckforge calls it `steps`.

### Change something

Open `deckforge-demo/deck.json` in any text editor (VS Code, Notepad, TextEdit in plain-text
mode). Find `"headline": "Students check four systems to answer one simple question"`,
change the words, and save. The browser reloads with your change.

## 7. Make your own deck

Stop the demo with **Ctrl+C**. Go to the folder where you want your presentations to live. A
project folder works well, because deckforge can read its git history for status decks.

```bash
cd ~/Documents/my-project
deckforge init
deckforge new my-talk
```

- `init` creates `.deckforge/config.json` (project settings) and a `decks/` folder.
- `new my-talk` creates `decks/my-talk/deck.json` from a short starter template.

Other templates: `deckforge new sprint-3 --type standup` for a team status update, or
`--type present` for a longer system presentation.

### Edit it

The easy way is the visual editor:

```bash
deckforge edit my-talk
```

Read the [visual editor guide](visual-editor.md) for a tour. To edit the JSON yourself with
a live preview next to your text editor, use:

```bash
deckforge serve my-talk --watch --open
```

The [deck.json reference](deck-json.md) lists every layout and field.

### Check it

```bash
deckforge check my-talk
```

This builds the deck, lints it (too many words? a headline that's only a topic label?), and
saves a screenshot of every slide to `decks/my-talk/build/snaps/`. Fix what it reports, or
ignore the warnings that don't matter to you.

### Present it

```bash
deckforge serve my-talk --open
```

Or share it. `decks/my-talk/build/` is a complete, offline copy of your presentation: zip it,
put it on a USB stick or upload it to any static host, and open `index.html`.

### Export a PDF

```bash
deckforge pdf my-talk
```

This saves `decks/my-talk/my-talk.pdf`, one page per slide with every step shown. Add
`--steps` to give each click its own page instead.

## Where to go next

- [Visual editor](visual-editor.md): build slides without writing JSON.
- [deck.json reference](deck-json.md): every layout and field.
- [Themes and motion](themes-and-motion.md): change the look and add animation.
- [Troubleshooting](troubleshooting.md): if something goes wrong.
