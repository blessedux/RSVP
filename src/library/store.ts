/**
 * Library storage using Tauri's filesystem plugin
 */

import { BaseDirectory, exists, readTextFile, writeTextFile, mkdir, writeFile } from '@tauri-apps/plugin-fs';
import { ImportResult } from '../import/text';

export interface BookPosition {
  chapter: number;
  word: number;
}

export interface Book {
  id: string;
  title: string;
  author?: string;
  format: 'epub' | 'pdf' | 'txt' | 'md' | 'paste';
  wordCount: number;
  chapterCount: number;
  position: BookPosition;
  wpm: number;
  addedAt: number;
}

export interface LibraryIndex {
  books: Book[];
}

const LIBRARY_INDEX_PATH = 'library/index.json';
const LIBRARY_BOOKS_DIR = 'library/books';

/**
 * Initialize library directories
 */
export async function initLibrary(): Promise<void> {
  try {
    // Create library directories if they don't exist
    const indexExists = await exists(LIBRARY_INDEX_PATH, { baseDir: BaseDirectory.AppData });
    
    if (!indexExists) {
      await mkdir('library', { baseDir: BaseDirectory.AppData, recursive: true });
      await mkdir(LIBRARY_BOOKS_DIR, { baseDir: BaseDirectory.AppData, recursive: true });
      
      // Create empty index
      const emptyIndex: LibraryIndex = { books: [] };
      await writeTextFile(LIBRARY_INDEX_PATH, JSON.stringify(emptyIndex, null, 2), {
        baseDir: BaseDirectory.AppData
      });
    }
  } catch (error) {
    console.error('Failed to initialize library:', error);
    throw error;
  }
}

/**
 * Read library index
 */
export async function readLibrary(): Promise<LibraryIndex> {
  try {
    const content = await readTextFile(LIBRARY_INDEX_PATH, {
      baseDir: BaseDirectory.AppData
    });
    return JSON.parse(content);
  } catch (error) {
    console.error('Failed to read library:', error);
    return { books: [] };
  }
}

/**
 * Write library index
 */
export async function writeLibrary(index: LibraryIndex): Promise<void> {
  try {
    await writeTextFile(LIBRARY_INDEX_PATH, JSON.stringify(index, null, 2), {
      baseDir: BaseDirectory.AppData
    });
  } catch (error) {
    console.error('Failed to write library:', error);
    throw error;
  }
}

/**
 * Add a book to the library
 */
export async function addBook(
  importResult: ImportResult,
  sourceFile: ArrayBuffer | null,
  format: Book['format']
): Promise<Book> {
  const id = generateBookId();
  const bookDir = `${LIBRARY_BOOKS_DIR}/${id}`;
  
  // Create book directory
  await mkdir(bookDir, { baseDir: BaseDirectory.AppData, recursive: true });
  
  // Save chapters
  const chaptersPath = `${bookDir}/chapters.json`;
  await writeTextFile(chaptersPath, JSON.stringify(importResult.chapters), {
    baseDir: BaseDirectory.AppData
  });
  
  // Save source file if provided
  if (sourceFile) {
    const ext = format === 'epub' ? 'epub' : format === 'pdf' ? 'pdf' : 'txt';
    const sourcePath = `${bookDir}/source.${ext}`;
    await writeFile(sourcePath, new Uint8Array(sourceFile), {
      baseDir: BaseDirectory.AppData
    });
  }
  
  // Count words
  const wordCount = importResult.chapters.reduce((total, chapter) => {
    return total + chapter.split(/\s+/).filter(w => w.length > 0).length;
  }, 0);
  
  // Create book record
  const book: Book = {
    id,
    title: importResult.title,
    author: importResult.author,
    format,
    wordCount,
    chapterCount: importResult.chapters.length,
    position: { chapter: 0, word: 0 },
    wpm: 250,
    addedAt: Date.now()
  };
  
  // Add to index
  const index = await readLibrary();
  index.books.push(book);
  await writeLibrary(index);
  
  return book;
}

/**
 * Load book chapters
 */
export async function loadChapters(bookId: string): Promise<string[]> {
  const chaptersPath = `${LIBRARY_BOOKS_DIR}/${bookId}/chapters.json`;
  const content = await readTextFile(chaptersPath, {
    baseDir: BaseDirectory.AppData
  });
  return JSON.parse(content);
}

/**
 * Update book position
 */
export async function updatePosition(bookId: string, position: BookPosition): Promise<void> {
  const index = await readLibrary();
  const book = index.books.find(b => b.id === bookId);
  if (book) {
    book.position = position;
    await writeLibrary(index);
  }
}

/**
 * Update book WPM
 */
export async function updateWPM(bookId: string, wpm: number): Promise<void> {
  const index = await readLibrary();
  const book = index.books.find(b => b.id === bookId);
  if (book) {
    book.wpm = wpm;
    await writeLibrary(index);
  }
}

/**
 * Delete a book
 */
export async function deleteBook(bookId: string): Promise<void> {
  const index = await readLibrary();
  index.books = index.books.filter(b => b.id !== bookId);
  await writeLibrary(index);
  
  // Note: Not deleting the book directory itself for safety
  // Could add that functionality later if needed
}

/**
 * Generate a unique book ID
 */
function generateBookId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

/**
 * Get progress percentage for a book
 */
export function getProgressPercent(book: Book): number {
  if (book.wordCount === 0) return 0;
  
  // Calculate approximate current word position
  // This is a simple estimate - for exact tracking we'd need to store cumulative word counts
  const wordPos = book.position.chapter * (book.wordCount / book.chapterCount) + book.position.word;
  return Math.min(100, Math.round((wordPos / book.wordCount) * 100));
}

/**
 * Get estimated minutes remaining
 */
export function getMinutesLeft(book: Book): number {
  const wordPos = book.position.chapter * (book.wordCount / book.chapterCount) + book.position.word;
  const wordsLeft = Math.max(0, book.wordCount - wordPos);
  return Math.ceil(wordsLeft / book.wpm);
}
