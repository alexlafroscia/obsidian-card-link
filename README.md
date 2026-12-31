# Card Link

Render rich, card-styled embeds in your Obsidian notes, both for links to websites and for other notes in your vault.

Cards are described with plain Markdown (a code block or a callout) instead of HTML, so your notes stay readable in any editor.

<p align="center">
    <img src="demo.gif">
</p>

## Ways to create a card

There are three ways to put a card in a note. They all render the same card and understand the same [card properties](#card-properties). They differ in where those properties live.

| Syntax                                                 | Properties come from               | Clicking the card opens | Shows in backlinks |
| ------------------------------------------------------ | ---------------------------------- | ----------------------- | ------------------ |
| [`cardlink` code block](#1-cardlink-code-block)        | The code block itself              | The `url`               | No                 |
| [`cardlink` code block with `file`](#2-file-reference) | The frontmatter of a linked note   | The linked note         | No                 |
| [`cardlink` callout](#3-cardlink-callout)              | The frontmatter of the linked note | The linked note         | Yes                |

### 1. `cardlink` code block

The card's details are written directly in the code block as YAML:

````markdown
```cardlink
url: https://obsidian.md/
title: "Obsidian"
description: "Obsidian: A knowledge base that works on local Markdown files."
favicon: https://obsidian.md/favicon.ico
image: https://obsidian.md/images/banner.png
```
````

You rarely need to write this by hand. When you paste a URL with one of the [commands](#commands), the plugin fetches the page's title, description, favicon and preview image and writes the code block for you. Because the details are saved in your note, the card still renders offline, and it keeps showing what the page looked like when you saved it.

### 2. File reference

A `cardlink` code block can also point at a note in your vault with the `file` property. The card is then built from that note's frontmatter:

````markdown
```cardlink
file: "[[Some Other Note]]"
```
````

This lets you keep a link's details in one place. A note for a book, an article or a project can hold its `url`, `description` and `image` in its frontmatter, and every card that references it stays up to date when you edit them.

- Clicking the card opens the linked note. If the note has a `url`, buttons on the card open or copy it.
- If the note has no `title`, the note's name is used.
- Use `file: self` to render a card from the current note's own frontmatter. Clicking that card opens its `url`, since opening the note you are already in isn't useful.

Obsidian doesn't treat a link inside a code block as a real link, so the linked note won't list this one in its backlinks. Use a [callout](#3-cardlink-callout) if you want that.

### 3. `cardlink` callout

A callout of type `cardlink` with a link to a note in its title is replaced by a card for that note:

```markdown
> [!cardlink] [[Some Other Note]]
```

It renders the same card as `file: "[[Some Other Note]]"`, built from the linked note's frontmatter. Since it's an ordinary link as far as Obsidian is concerned, it also:

- appears in the linked note's backlinks and in the graph view
- updates when the linked note is renamed
- autocompletes like any other link while you type

A `cardlink` callout without a link to a note in its title is left as a normal callout.

## Bases view

The plugin adds a **File Card List** view to [Bases](https://help.obsidian.md/bases). It shows every note in the base as a card, built from the same properties as a [file reference](#2-file-reference). Clicking a card opens the note.

By default each card reads the note's `description`, `url`, `image` and `favicon` properties and uses the file name as the title. You can map any of them to a different property under **Card Properties** in the view's settings.

## Card properties

| Property      | Description                                       |
| ------------- | ------------------------------------------------- |
| `url`         | The link the card points to                       |
| `title`       | The card's title                                  |
| `description` | A short description shown under the title         |
| `image`       | A preview image shown beside or above the details |
| `favicon`     | A small icon shown next to the URL's host         |

All properties are optional. If a property can't be read, the rest of the card still renders, and a warning button on the card lists the problem.

`image` and `favicon` accept any of these:

- An absolute URL: `https://obsidian.md/images/banner.png`
- A path relative to the card's `url`: `/images/banner.png`
- A link to an image in your vault: `"[[banner.png]]"`

## Commands

| Command                            | Default hotkey | Description                                                           |
| ---------------------------------- | -------------- | --------------------------------------------------------------------- |
| Paste URL and enhance to card link | None           | Pastes the URL on your clipboard as a `cardlink` code block           |
| Enhance selected URL to card link  | `Mod+Shift+E`  | Replaces the URLs or Markdown links in the selection with code blocks |

Both commands are also in the editor's right-click menu, unless you turn them off in the settings.

## Settings

- **Enhance Default Paste**: turns any URL you paste with the normal paste shortcut into a `cardlink` code block. Off by default.
- **Add commands in menu item**: shows the commands in the editor's right-click menu. On by default.

## Customizing style

Cards use Obsidian's theme variables, so they follow your theme. To change them further, add a [CSS snippet](https://help.obsidian.md/snippets).
