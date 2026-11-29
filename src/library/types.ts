/**
 * Shared types for library and book management
 */

export interface BookPosition {
  chapter: number;
  word: number;
}

export interface Chapter {
  title: string;
  index: number;
  wordCount?: number;
}

export interface Book {
  id: string;
  title: string;
  author?: string;
  format: 'epub' | 'pdf' | 'txt' | 'md' | 'paste';
  wordCount: number;
  chapterCount: number;
  chapters?: Chapter[];  // Table of contents
  position: BookPosition;
  wpm: number;
  addedAt: number;
}

export interface LibraryIndex {
  books: Book[];
}
