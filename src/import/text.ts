/**
 * Import plain text and Markdown files
 */

import { Chapter } from '../library/types';

export interface ImportResult {
  title: string;
  author?: string;
  chapters: string[];
  chapterTitles?: Chapter[];
}

/**
 * Import plain text file
 */
export function importText(content: string, filename: string): ImportResult {
  // Use first line as title, or filename
  const lines = content.split('\n');
  const title = lines[0]?.trim() || filename;
  
  // Everything is one chapter
  return {
    title,
    chapters: [content]
  };
}

/**
 * Import Markdown file
 * Flatten to prose: keep headings and link text, remove markers
 */
export function importMarkdown(content: string, filename: string): ImportResult {
  // Extract title from first heading or filename
  const titleMatch = content.match(/^#\s+(.+)$/m);
  const title = titleMatch?.[1] || filename;
  
  // Simple Markdown flattening
  let prose = content
    // Remove code blocks
    .replace(/```[\s\S]*?```/g, '')
    // Remove inline code
    .replace(/`[^`]+`/g, (match) => match.slice(1, -1))
    // Convert headings to plain text with extra spacing
    .replace(/^#{1,6}\s+(.+)$/gm, '\n\n$1\n\n')
    // Convert links to just their text
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    // Remove images
    .replace(/!\[([^\]]*)\]\([^)]+\)/g, '')
    // Remove emphasis markers
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/__([^_]+)__/g, '$1')
    .replace(/_([^_]+)_/g, '$1')
    // Remove list markers
    .replace(/^\s*[-*+]\s+/gm, '')
    .replace(/^\s*\d+\.\s+/gm, '')
    // Clean up excessive whitespace
    .replace(/\n\n\n+/g, '\n\n')
    .trim();
  
  return {
    title,
    chapters: [prose]
  };
}

/**
 * Import pasted text
 * Uses first line or first few words as title
 */
export function importPaste(content: string): ImportResult {
  const lines = content.split('\n').filter(line => line.trim());
  if (lines.length === 0) {
    return {
      title: 'Pasted Text',
      chapters: ['']
    };
  }
  
  // Use first line or first 50 chars as title
  let title = lines[0].trim();
  if (title.length > 50) {
    title = title.slice(0, 50) + '...';
  }
  
  return {
    title,
    chapters: [content]
  };
}
