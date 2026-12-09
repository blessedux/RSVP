import { Book, getProgressPercent, getMinutesLeft } from './store';
import './Library.css';

interface LibraryProps {
  books: Book[];
  onSelectBook: (book: Book) => void;
  onDeleteBook: (bookId: string) => void;
  onImport: () => void;
  onPaste: () => void;
  onOpenTeleprompter: () => void;
}

export function Library({ books, onSelectBook, onDeleteBook, onImport, onPaste, onOpenTeleprompter }: LibraryProps) {

  if (books.length === 0) {
    return (
      <div className="library empty">
        <div className="drop-zone">
          <h1>RSVP</h1>
          <p className="tagline">Read one word at a time</p>
          
          <div className="actions">
            <button onClick={onImport} className="primary">
              Open File
            </button>
            <button onClick={onPaste} className="secondary">
              Paste Text
            </button>
          </div>
          <div className="actions">
            <button onClick={onOpenTeleprompter} className="secondary teleprompter-entry">
              Teleprompter
            </button>
          </div>
          <p className="hint">Read titles and short scripts to the camera</p>
          
          <p className="hint">
            Or drag and drop an EPUB, PDF, or text file
          </p>
          
          <div className="formats">
            Supports: EPUB · PDF · TXT · Markdown
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="library">
      <div className="header">
        <h1>Library</h1>
        <div className="header-actions">
          <button onClick={onOpenTeleprompter} className="icon-button teleprompter-entry">Teleprompter</button>
          <button onClick={onImport} className="icon-button">+ Open</button>
          <button onClick={onPaste} className="icon-button">✎ Paste</button>
        </div>
      </div>

      <div className="book-list">
        {books.map(book => {
          const progress = getProgressPercent(book);
          const minutesLeft = getMinutesLeft(book);
          
          return (
            <div
              key={book.id}
              className="book-item"
            >
              <button
                className="delete-book-btn"
                onClick={(e) => {
                  e.stopPropagation();
                  onDeleteBook(book.id);
                }}
                title="Delete book"
              >
                ✕
              </button>
              
              <div className="book-content" onClick={() => onSelectBook(book)}>
                <div className="book-info">
                  <h3 className="book-title">{book.title}</h3>
                  {book.author && <p className="book-author">{book.author}</p>}
                  <div className="book-meta">
                    <span>{book.format.toUpperCase()}</span>
                    <span>·</span>
                    <span>{book.wordCount.toLocaleString()} words</span>
                    <span>·</span>
                    <span>{minutesLeft} min left</span>
                  </div>
                </div>
                
                <div className="book-progress">
                  <div className="progress-bar">
                    <div 
                      className="progress-fill" 
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                  <span className="progress-text">{progress}%</span>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
