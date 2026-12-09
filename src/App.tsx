import { useState, useEffect } from 'react';
import { open } from '@tauri-apps/plugin-dialog';
import { readFile } from '@tauri-apps/plugin-fs';
import { Library } from './library/Library';
import { Stage } from './reader/Stage';
import { subscribe } from './teleprompter/bridge';
import { TeleprompterPanel } from './teleprompter/Panel';
import { 
  initLibrary, 
  readLibrary, 
  addBook, 
  loadChapters,
  deleteBook,
  Book
} from './library/store';
import { tokenizeChapters } from './reader/tokenize';
import { importText, importMarkdown, importPaste } from './import/text';
import { importEPUB } from './import/epub';
import { importPDF } from './import/pdf';

type View = 'library' | 'reader' | 'teleprompter';

function initialView(): View {
  if (typeof window === 'undefined') return 'library';
  const preview = new URLSearchParams(window.location.search).get('preview');
  return preview === 'panel' ? 'teleprompter' : 'library';
}

interface ReaderState {
  book: Book;
  chapters: string[];
  currentChapter: number;
}

function App() {
  const [view, setView] = useState<View>(initialView);
  const [books, setBooks] = useState<Book[]>([]);
  const [readerState, setReaderState] = useState<ReaderState | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Load library on mount
  useEffect(() => {
    const init = async () => {
      try {
        await initLibrary();
        const library = await readLibrary();
        setBooks(library.books);
        
        // Auto-resume last book if it exists
        if (library.books.length > 0) {
          const lastBook = library.books.reduce((latest, book) => 
            book.addedAt > latest.addedAt ? book : latest
          );
          
          // Only auto-resume if there's progress
          if (lastBook.position.word > 0 || lastBook.position.chapter > 0) {
            await openBook(lastBook);
          }
        }
      } catch (err) {
        console.error('Failed to initialize:', err);
        setError('Failed to load library');
      } finally {
        setLoading(false);
      }
    };
    
    init();
  }, []);

  useEffect(() => {
    return subscribe('teleprompter://action', payload => {
      if (payload === 'show-controls') setView('teleprompter');
    });
  }, []);

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Cmd+I (Mac) or Ctrl+I (Windows/Linux) to import
      if ((e.metaKey || e.ctrlKey) && e.key === 'i') {
        e.preventDefault();
        if (view === 'library') {
          handleImport();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [view]);

  // Import file
  const handleImport = async () => {
    try {
      const selected = await open({
        multiple: false,
        filters: [
          {
            name: 'Books',
            extensions: ['epub', 'pdf', 'txt', 'md']
          }
        ]
      });

      if (!selected || typeof selected !== 'string') return;

      setLoading(true);
      setError(null);

      const fileData = await readFile(selected);
      const filename = selected.split('/').pop() || 'Unknown';
      const ext = filename.split('.').pop()?.toLowerCase();

      let importResult;
      let format: Book['format'];

      // Clone the buffer to prevent detachment issues
      const clonedBuffer = fileData.buffer.slice(0);

      if (ext === 'epub') {
        importResult = await importEPUB(clonedBuffer);
        format = 'epub';
      } else if (ext === 'pdf') {
        importResult = await importPDF(clonedBuffer, filename);
        format = 'pdf';
      } else if (ext === 'md') {
        const text = new TextDecoder().decode(fileData);
        importResult = importMarkdown(text, filename);
        format = 'md';
      } else {
        const text = new TextDecoder().decode(fileData);
        importResult = importText(text, filename);
        format = 'txt';
      }

      // Use original fileData.buffer for storage (not the cloned one used for parsing)
      const book = await addBook(importResult, fileData.buffer, format);
      const library = await readLibrary();
      setBooks(library.books);
      
      await openBook(book);
    } catch (err) {
      console.error('Import failed:', err);
      setError(err instanceof Error ? err.message : 'Failed to import file');
    } finally {
      setLoading(false);
    }
  };

  // Handle paste
  const handlePaste = async () => {
    try {
      // Get clipboard text
      const text = await navigator.clipboard.readText();
      if (!text.trim()) {
        setError('Clipboard is empty');
        return;
      }

      setLoading(true);
      setError(null);

      const importResult = importPaste(text);
      const book = await addBook(importResult, null, 'paste');
      const library = await readLibrary();
      setBooks(library.books);
      
      await openBook(book);
    } catch (err) {
      console.error('Paste failed:', err);
      setError(err instanceof Error ? err.message : 'Failed to paste text');
    } finally {
      setLoading(false);
    }
  };

  // Delete book
  const handleDeleteBook = async (bookId: string) => {
    try {
      await deleteBook(bookId);
      const library = await readLibrary();
      setBooks(library.books);
    } catch (err) {
      console.error('Failed to delete book:', err);
      setError('Failed to delete book');
    }
  };

  // Open book for reading
  const openBook = async (book: Book) => {
    try {
      setLoading(true);
      const chapters = await loadChapters(book.id);
      setReaderState({
        book,
        chapters,
        currentChapter: book.position.chapter
      });
      setView('reader');
    } catch (err) {
      console.error('Failed to open book:', err);
      setError('Failed to open book');
    } finally {
      setLoading(false);
    }
  };

  // Exit reader
  const handleExitReader = async () => {
    if (!readerState) return;

    // Position will be saved automatically via the periodic save
    setView('library');
    setReaderState(null);
    
    // Reload library to show updated progress
    const library = await readLibrary();
    setBooks(library.books);
  };

  // Save position (called periodically and on exit)
  // TODO: Wire up periodic position saving from Stage component
  // const handleSavePosition = async (chapter: number, word: number) => {
  //   if (!readerState) return;
  //   
  //   const position: BookPosition = { chapter, word };
  //   await updatePosition(readerState.book.id, position);
  //   
  //   // Update local state
  //   setReaderState(prev => prev ? {
  //     ...prev,
  //     book: { ...prev.book, position }
  //   } : null);
  // };

  // Save WPM
  // TODO: Wire up WPM saving from Stage component
  // const handleSaveWPM = async (wpm: number) => {
  //   if (!readerState) return;
  //   await updateWPM(readerState.book.id, wpm);
  //   
  //   // Update local state
  //   setReaderState(prev => prev ? {
  //     ...prev,
  //     book: { ...prev.book, wpm }
  //   } : null);
  // };

  if (view === 'teleprompter') {
    return <TeleprompterPanel onBack={() => setView('library')} />;
  }

  if (loading) {
    return (
      <div style={{ 
        display: 'flex', 
        alignItems: 'center', 
        justifyContent: 'center', 
        minHeight: '100vh',
        background: '#000',
        color: '#fff'
      }}>
        Loading...
      </div>
    );
  }

  if (error) {
    return (
      <div style={{ 
        display: 'flex', 
        flexDirection: 'column',
        alignItems: 'center', 
        justifyContent: 'center', 
        minHeight: '100vh',
        background: '#000',
        color: '#fff',
        gap: '1rem'
      }}>
        <p>{error}</p>
        <button onClick={() => setError(null)}>Dismiss</button>
      </div>
    );
  }

  if (view === 'reader' && readerState) {
    // Tokenize current chapter
    const chapterText = readerState.chapters[readerState.currentChapter];
    console.log(`📖 Opening chapter ${readerState.currentChapter}, length: ${chapterText?.length || 0} chars`);
    
    const chapterTokens = tokenizeChapters([chapterText || '']);
    const tokens = chapterTokens[0] || [];
    
    console.log(`🎯 Tokenized into ${tokens.length} words`);
    
    if (tokens.length === 0) {
      return (
        <div style={{ 
          display: 'flex', 
          flexDirection: 'column',
          alignItems: 'center', 
          justifyContent: 'center', 
          minHeight: '100vh',
          background: '#000',
          color: '#fff',
          gap: '1rem'
        }}>
          <p>No content found in this chapter</p>
          <button onClick={handleExitReader}>Back to Library</button>
        </div>
      );
    }

    return (
      <Stage
        tokens={tokens}
        chapterTitle={readerState.book.title}
        chapters={readerState.book.chapters}
        onExit={handleExitReader}
        onOpenTeleprompter={() => setView('teleprompter')}
        initialWordIndex={readerState.book.position.word}
        initialWPM={readerState.book.wpm}
      />
    );
  }

  return (
    <Library
      books={books}
      onSelectBook={openBook}
      onDeleteBook={handleDeleteBook}
      onImport={handleImport}
      onPaste={handlePaste}
      onOpenTeleprompter={() => setView('teleprompter')}
    />
  );
}

export default App;
