# The visual editor

The visual editor lets you build a deck by filling in forms, with a live preview beside them.
It edits the same `deck.json` file that advanced users write by hand, so you can switch
between the editor and a text editor whenever you like.

```bash
deckforge edit my-talk            # a deck in decks/my-talk
deckforge edit path/to/folder     # any folder that contains a deck.json
```

![The visual editor: slide list, form for a metrics slide, live preview and the JSON panel](images/editor.png)

The editor opens in your browser at `http://127.0.0.1:8687/`. Keep the terminal open while
you work; press **Ctrl+C** in it to stop the editor. Add `--port 9000` to use a different
port, or `--no-open` if you'd rather open the page yourself.

## The three panes

**Slides (left).** Every slide in order, with its layout and headline. Click one to edit it.
Drag a slide onto another to move it there. A small circle next to a slide means the checks
found something on it (filled for errors, hollow for warnings). **Deck settings** at the top
holds the title, theme and other whole-deck options.

To add a slide, pick a layout at the bottom of the list and press **Add**. The new slide
goes after the one you have selected and starts with example text to replace.

**Form (middle).** The fields for the selected slide. Each one has a short hint below it. At
the top you can change the layout, move the slide, duplicate it or delete it. Changing the
layout keeps the text you've written.

Under the fields, **Animation and reveal.js** holds the presentation features: revealing
items one click at a time, auto-animate, transitions, backgrounds, backup slides and more.
These are covered in [themes and motion](themes-and-motion.md).

**Preview (right).** The real built deck, showing the selected slide. It updates a moment
after you stop typing. By default the preview shows each slide's final state, with every
step visible. Tick **Play animations** to see builds and transitions as your audience will;
click into the preview and use the arrow keys to step through. **Present ↗** opens the full
deck in a new tab.

## Saving

There's no save button. Changes save to `deck.json` half a second after you stop typing, and
the status at the top says **Saved to deck.json**. Cmd+S or Ctrl+S saves straight away.

If you edit `deck.json` in another program while the editor is open, the editor reloads it.
If you have unsaved changes at that moment, it asks which version to keep.

## The JSON panel: your bridge to the advanced features

Below the preview, the **JSON** tab shows the exact `deck.json` text for the selected slide,
and it updates as you type in the form. Watching it is the fastest way to learn the format.
For example, turning on "Reveal items one click at a time" adds one line:

```json
"steps": true
```

You can also type into the JSON panel and press **Apply JSON**. Use it for options the form
doesn't show, such as giving one point its own entrance style:

```json
{ "layout": "points", "headline": "Three reasons", "steps": true,
  "points": ["Faster", "Cheaper", { "text": "Already approved", "step": "highlight-green" }] }
```

Every option is listed in the [deck.json reference](deck-json.md).

## Checks

The **Checks** tab lists what `deckforge lint` finds: slides with too many words, more than
five points, headlines that are only a topic ("Results") rather than a point ("Results
doubled after the redesign"), settings that do nothing, and so on. Click an item to jump to
its slide. Warnings are advice; errors usually mean something won't display.

## Images

Put image files in an `images/` folder inside the deck's folder (next to `deck.json`). In a
**Split** slide, set **Show** to **Image** and pick the file. For a full-slide picture, open
**Animation and reveal.js** and set **Background** to `images/your-file.jpg`.

## Moving on from the editor

Once the JSON panel starts to look familiar, try editing `deck.json` directly with a live
preview:

```bash
deckforge serve my-talk --watch --open
```

Save the file in your text editor and the browser reloads on the same slide. From here you
have the whole of deckforge: [vertical stacks](themes-and-motion.md#vertical-stacks),
[auto-animate pairs](themes-and-motion.md#auto-animate), per-deck CSS, and
[generating decks from scripts](scripting.md).

## Security note

The editor can write to your `deck.json`, so it only listens on your own computer
(`127.0.0.1`). Don't use `--host 0.0.0.0` with `deckforge edit` on a network you don't trust.
