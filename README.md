# RSVP - Local Speed Reader

> Read books on your Mac one word at a time, with zero distractions and no internet required.

A native macOS app for reading DRM-free books using RSVP (Rapid Serial Visual Presentation). Built for the moments when you want to read but opening a laptop is awkward - like on a plane with no wifi, in a cramped space, or when you just want pure, distraction-free focus.

![RSVP in action](https://img.shields.io/badge/status-beta-blue)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)

## ✨ Features

- **📖 True RSVP Reading**: One word at a time with the focal letter pinned at the exact center
- **🎯 Smart Pacing**: Automatic pauses for punctuation and longer words
- **📚 Multiple Formats**: EPUB, PDF (text layer), plain text, Markdown, and direct paste
- **✈️ Fully Offline**: Everything stored locally - no cloud, no tracking, no internet needed
- **💾 Auto-Resume**: Saves your position and reading speed per book
- **⚡ Customizable Speed**: 100-1000 words per minute in 25 WPM increments
- **⌨️ Keyboard-First**: Space to pause, arrows to navigate, Esc to exit
- **🎥 Webcam teleprompter**: A floating strip under the MacBook camera for titles and short scripts

## 🎥 How It Works

RSVP displays one word at a time with the optimal recognition point (focal letter) highlighted in red at a fixed position. Your eyes never move, eliminating the mechanical overhead of traditional reading and letting you read 2-3x faster with the same comprehension.

**Perfect for:**
- Long flights without wifi
- Reading in cramped spaces
- Getting through that reading backlog
- Improving reading speed
- Maintaining focus

## 🚀 Quick Start

### Download & Install

1. Download the latest `RSVP.app` from [Releases](https://github.com/blessedux/RSVP/releases)
2. Right-click the app → **Open** (required for unsigned apps on first launch)
3. Import a book or paste text
4. Start reading!

### Controls

| Key | Action |
|-----|--------|
| `Space` / Click | Play / Pause |
| `←` `→` | Previous / Next sentence |
| `↑` `↓` | Increase / Decrease speed (±25 WPM) |
| `Esc` | Return to library |

## 🎥 Webcam teleprompter

Joaquín records to the built-in camera. The teleprompter is a slim, frameless strip centred under the lens so his eyes stay on the camera while he reads.

A WidgetKit widget cannot do this. Widgets live in Notification Center or on the desktop widget layer. They cannot float above other windows, sit on top of a full-screen call, or park themselves under the notch. This is a second Tauri window — the same shell as the reader — plus the Dock window and a menu-bar menu.

Open it from **Teleprompter** in the library, from **TELEPROMPTER** in the reader, or from the menu-bar icon (Open Controls, or Ctrl+Opt+,).

### Modes

- **RSVP** — the existing engine. One word at a time, punctuation pauses included, with the red focal letter pinned on the centre of the strip.
- **Scroll** — the same timing, drawn as one smooth line that passes the focal point under the lens.
- **Titles** — one non-empty line at a time. Ctrl+Opt+Down and Ctrl+Opt+Up step through the list. Play also advances them, using each title's length and the words-per-minute setting.

Blank lines in a script mark sections. In RSVP and scroll, the title keys jump to the next or previous section.

### Configure it

The Dock window is the control panel. The menu bar has show/hide, play, restart, previous/next title, mirror, and quit. Settings are saved locally and restored on the next launch:

`~/Library/Application Support/com.joaquinnam.rsvp/teleprompter.json`

| Setting | What it does |
|---|---|
| Script | Paste, or load a `.txt` / `.md` file. One title per line in Titles mode. |
| Words per minute | 100–1000, in steps of 25. Speaking pace starts at 150. |
| Font size | 18–84 pt |
| Strip width | 320–1400 pt, centred on the chosen display |
| Offset from the lens | Points below the notch or menu bar. Negative pulls the strip up. |
| Background opacity | `0` is a clear strip. The words keep a shadow so they stay readable. |
| Display | Built-in (the camera), primary, or a named display |
| Mirror | Off when you read the screen directly. On only if a glass or beamsplitter flips the image. |
| Hide from screen capture | Asks macOS not to include the strip in screenshots, screen recordings, or screen sharing. The camera recording of your face is separate and is not affected. |

The strip is click-through, so it does not steal clicks from the recording app. It is excluded from the Dock and from Cmd-Tab. Closing the control window while the strip is visible leaves the strip and the menu bar running. Quit from the menu bar. Closing the window while the strip is hidden quits, as before.

### Where the strip sits

On launch, and whenever width, offset, font size, or display changes, the app measures the screens:

- It prefers the built-in display, which is the one with the camera. External displays and non-notched Macs work the same way: the strip is centred on the display you pick.
- The vertical position is the top of that display, plus the taller of the menu-bar height and the screen's top safe area (the notch), plus your offset.
- On a notched MacBook the menu items stay to the left and right of the notch. The strip sits just underneath, so the red letter is as close to the lens as the bezel allows.
- A display arranged above or beside the built-in one is centred in that display's own coordinates, including negative positions.

### Shortcuts

These are global, so they work while QuickTime, Zoom, or another recorder is in front. They use Control and Option so they stay out of the way of the apps' own Command shortcuts.

| Shortcut | Action |
|---|---|
| Ctrl+Opt+Space | Play / Pause |
| Ctrl+Opt+R | Restart. Playback keeps going if it was already rolling. |
| Ctrl+Opt+Left / Right | Previous / next word. In Titles mode, previous / next title. Word steps pause so you can cue a line. |
| Ctrl+Opt+Up / Down | Previous / next title or section. These do not pause. |
| Ctrl+Opt+T | Show or hide the strip |
| Ctrl+Opt+M | Mirror on / off |
| Ctrl+Opt+, | Open the controls |

Pressing play at the end starts again from the first word or title.

The control window also accepts Space, arrows, and R while focus is not in a text field.

### What to check on your Mac

This environment is Linux, so the window server, notch, and capture APIs were type-checked for macOS but not run on one. After `npm run tauri dev`:

1. On the built-in display, the strip should be centred under the camera, just below the notch, and not cover the menu-bar clock or app menu. Change **Offset from the lens** if you want it tighter.
2. Plug in an external display, pick it in the Display menu, and confirm the strip centres on that screen instead. Unplug it and confirm it falls back to the built-in display.
3. Show the strip, then full-screen a video call or QuickTime. The strip should remain visible on that space without taking keyboard focus.
4. Turn on **Hide from screen capture**. Take a screenshot (⇧⌘4) and a short screen recording. The strip should be missing from both. A camera recording of your face should still look normal.
5. Start a recording and use Ctrl+Opt+Space, Ctrl+Opt+Down, and Ctrl+Opt+R without clicking the strip. The recording app should keep focus.
6. Quit from the menu bar, relaunch, and confirm the script, speed, size, opacity, width, offset, mirror, and display are still there.
7. Open a book and confirm the reader still plays, pauses, and returns to the library with Esc.

## 📦 Supported Formats

- **EPUB** - Standard ebook format (DRM-free only)
- **PDF** - Text layer required (no scanned images)
- **TXT** - Plain text files
- **Markdown** - Automatically flattened to prose
- **Paste** - Copy any text and paste directly

**Note:** DRM-protected files (Kindle, Apple Books with DRM) are not supported.

## 🏗️ Built With

- **Frontend**: React + TypeScript + Vite
- **Desktop**: Tauri 2 (Rust)
- **Parsing**: fflate (EPUB), pdfjs-dist (PDF)
- **Storage**: Local filesystem via Tauri plugins

## 🧠 The Science

The app uses the Optimal Recognition Point (ORP) algorithm for focal letter positioning:

| Word Length | Focal Position |
|-------------|----------------|
| 1 letter    | 1st position   |
| 2-5 letters | 2nd position   |
| 6-9 letters | 3rd position   |
| 10-13 letters | 4th position |
| 14+ letters | 5th position   |

**Timing adjustments:**
- Base timing: 60,000ms ÷ WPM
- Long words (>8 letters): +15%
- Commas/semicolons: +80%
- Periods/!/?/paragraph breaks: +160%

## 💻 Development

### Prerequisites

- Node.js 18+ or Bun
- Rust 1.70+
- Xcode Command Line Tools (macOS)

### Setup

```bash
# Clone the repo
git clone https://github.com/blessedux/RSVP.git
cd RSVP

# Install dependencies
npm install

# Run tests
bun test src/reader/

# Start dev server
npm run tauri dev

# Build release
npm run tauri build
```

### Project Structure

```
src/
├── reader/           # Core RSVP engine + tests
│   ├── tokenize.ts   # Word splitting & pause calculation
│   ├── orp.ts        # Optimal Recognition Point
│   ├── clock.ts      # WPM timing
│   └── Stage.tsx     # Fullscreen reader UI
├── teleprompter/     # Webcam strip, controls, placement
│   ├── playback.ts   # Play, pause, titles, section jumps
│   ├── geometry.ts   # Centre the strip under the notch
│   ├── Strip.tsx     # Frameless overlay
│   └── Panel.tsx     # Dock / menu-bar controls
├── import/           # Format parsers
│   ├── epub.ts       # EPUB extraction
│   ├── pdf.ts        # PDF text layer
│   └── text.ts       # Plain text & Markdown
├── library/          # Storage & UI
│   ├── store.ts      # Persistence layer
│   └── Library.tsx   # Library interface
└── App.tsx           # Main orchestration

src-tauri/            # Rust desktop shell
└── src/
    ├── lib.rs        # Window, plugins, file dialogs
    ├── prompter.rs   # Overlay window, tray, shortcuts, settings
    └── macos.rs      # Notch, fullscreen spaces, capture exclusion
```

## 📊 Testing

```bash
bun test src/reader/
```

**Coverage:**
- ✅ 18 tokenization tests
- ✅ 12 ORP (focal letter) tests
- ✅ 16 timing/clock tests
- **46 total tests passing**

## 🗄️ Storage

Books are stored in Application Support:

```
~/Library/Application Support/com.joaquinnam.rsvp/library/
├── index.json              # Book metadata & positions
└── books/{id}/
    ├── chapters.json       # Extracted text
    └── source.*            # Original file
```

## 🎯 Roadmap

### Current (v0.1)
- [x] RSVP reading with pinned focal letter
- [x] EPUB, PDF, text, Markdown support
- [x] Offline-first architecture
- [x] Per-book position & speed memory

### Planned
- [ ] Table of contents navigation
- [ ] Narration/TTS (optional)
- [ ] Highlights & bookmarks
- [ ] Reading stats & streaks
- [ ] Dark/light themes
- [ ] Custom fonts
- [ ] Export progress/notes

## 🤝 Contributing

Contributions welcome! Please feel free to submit a Pull Request.

## 📄 License

MIT License - see [LICENSE](LICENSE) for details.

## 🙏 Acknowledgments

Inspired by [readrrr.app](https://readrrr.app/) and years of wishing for a local, offline RSVP reader.

Built for everyone who's tried to read on a plane with no wifi and a cramped seat.

---

**Made for readers, by readers.** ✈️📚
