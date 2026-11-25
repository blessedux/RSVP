# RSVP - Local Speed Reader

A personal Mac app for reading DRM-free books offline using RSVP (Rapid Serial Visual Presentation). Built for the plane with no wifi.

## Features

- **Fullscreen RSVP Reading**: One word at a time, focal letter pinned on screen
- **Multiple Formats**: EPUB, PDF (text layer), plain text, Markdown, and paste
- **Offline First**: Everything stored locally, no network required
- **Resume Reading**: Automatically saves your position and speed per book
- **Customizable Speed**: 100-1000 words per minute in 25 WPM increments
- **Smart Pausing**: Longer pauses for punctuation and long words

## Controls

- **Space / Click**: Play / Pause
- **← →**: Previous / Next sentence
- **↑ ↓**: Increase / Decrease speed (25 WPM)
- **Esc**: Return to library

## Development

```bash
# Install dependencies
npm install

# Run tests
bun test src/reader/

# Start dev server
npm run tauri dev

# Build app
npm run tauri build
```

## Technical Stack

- **UI**: React + TypeScript + Vite
- **Desktop**: Tauri 2
- **Parsing**: fflate (EPUB), pdfjs-dist (PDF)
- **Storage**: Local filesystem via Tauri plugins

## Reading Algorithm

The app uses standard RSVP focal letter positioning (ORP - Optimal Recognition Point):
- 1 letter: 1st position
- 2-5 letters: 2nd position  
- 6-9 letters: 3rd position
- 10-13 letters: 4th position
- 14+ letters: 5th position

Timing adjusts for:
- Word length (longer words get slightly more time)
- Commas/semicolons (1.8× base duration)
- Periods/question marks/exclamation points (2.6× base duration)
- Paragraph breaks (2.6× base duration)

## Project Structure

```
src/
├── reader/
│   ├── tokenize.ts       # Word splitting and pause calculation
│   ├── orp.ts            # Optimal Recognition Point (focal letter)
│   ├── clock.ts          # WPM timing calculations
│   ├── Stage.tsx         # Fullscreen reading stage component
│   └── *.test.ts         # Core logic tests
├── import/
│   ├── epub.ts           # EPUB import
│   ├── pdf.ts            # PDF text extraction
│   └── text.ts           # Plain text and Markdown
├── library/
│   ├── store.ts          # Library persistence
│   └── Library.tsx       # Library UI
└── App.tsx               # Main app orchestration

src-tauri/
└── src/
    └── lib.rs            # Tauri window & plugins
```

## Storage

Books are stored in Application Support:
- `library/index.json` - Book metadata and positions
- `library/books/{id}/chapters.json` - Extracted chapter text
- `library/books/{id}/source.*` - Original file

## License

MIT
