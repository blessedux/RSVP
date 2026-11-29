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
├── reader/           # Core RSVP engine + tests (46 tests)
│   ├── tokenize.ts   # Word splitting & pause calculation
│   ├── orp.ts        # Optimal Recognition Point
│   ├── clock.ts      # WPM timing
│   └── Stage.tsx     # Fullscreen reader UI
├── import/           # Format parsers
│   ├── epub.ts       # EPUB extraction
│   ├── pdf.ts        # PDF text layer
│   └── text.ts       # Plain text & Markdown
├── library/          # Storage & UI
│   ├── store.ts      # Persistence layer
│   └── Library.tsx   # Library interface
└── App.tsx           # Main orchestration

src-tauri/            # Rust desktop shell
└── src/lib.rs        # Window, plugins, file dialogs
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
