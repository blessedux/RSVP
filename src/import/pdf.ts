/**
 * Import PDF files (text layer only)
 */

import * as pdfjsLib from 'pdfjs-dist';
import pdfjsWorker from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { ImportResult } from './text';
import { Chapter } from '../library/types';

// Set worker path for pdfjs - use bundled worker for offline use
pdfjsLib.GlobalWorkerOptions.workerSrc = pdfjsWorker;

/**
 * Import a PDF file
 */
export async function importPDF(arrayBuffer: ArrayBuffer, filename: string): Promise<ImportResult> {
  try {
    const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
    
    // Extract text from all pages and track word positions
    const pageTexts: string[] = [];
    const pageWordCounts: number[] = [];
    
    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);
      const textContent = await page.getTextContent();
      
      // Combine text items into lines
      const lines: string[] = [];
      let currentLine = '';
      let lastY = 0;
      
      for (const item of textContent.items) {
        if ('str' in item) {
          // New line if Y position changed significantly
          if (lastY !== 0 && Math.abs(item.transform[5] - lastY) > 5) {
            if (currentLine.trim()) {
              lines.push(currentLine.trim());
            }
            currentLine = '';
          }
          
          currentLine += item.str + ' ';
          lastY = item.transform[5];
        }
      }
      
      if (currentLine.trim()) {
        lines.push(currentLine.trim());
      }
      
      const pageText = lines.join('\n');
      pageTexts.push(pageText);
      
      // Count words on this page
      const wordCount = pageText.split(/\s+/).filter(w => w.length > 0).length;
      pageWordCounts.push(wordCount);
    }
    
    // Try to get PDF outline (table of contents)
    const outline = await pdf.getOutline();
    const chapterTitles: Chapter[] = [];
    
    if (outline && outline.length > 0) {
      console.log(`📑 PDF outline found with ${outline.length} items`);
      
      // Process outline items
      for (let i = 0; i < outline.length; i++) {
        const item = outline[i];
        
        // Try to get page number from destination
        let pageNum = 1;
        if (item.dest) {
          try {
            const dest = typeof item.dest === 'string' 
              ? await pdf.getDestination(item.dest)
              : item.dest;
            if (dest && dest[0]) {
              const ref = dest[0];
              pageNum = await pdf.getPageIndex(ref) + 1;
            }
          } catch (e) {
            console.warn(`Could not resolve destination for outline item: ${item.title}`);
          }
        }
        
        // Calculate word position for this page
        const wordIndex = pageWordCounts.slice(0, pageNum - 1).reduce((sum, count) => sum + count, 0);
        
        chapterTitles.push({
          title: item.title,
          index: wordIndex,
        });
        
        console.log(`  ${item.title} -> Page ${pageNum} (word ${wordIndex})`);
      }
    } else {
      console.log('📑 No PDF outline found, using page-based chapters');
      
      // If no outline, create chapters based on pages (every 10 pages)
      let cumulativeWords = 0;
      for (let i = 0; i < pageTexts.length; i += 10) {
        chapterTitles.push({
          title: `Pages ${i + 1}-${Math.min(i + 10, pageTexts.length)}`,
          index: cumulativeWords,
        });
        
        // Add up words for next 10 pages
        for (let j = i; j < Math.min(i + 10, pageTexts.length); j++) {
          cumulativeWords += pageWordCounts[j];
        }
      }
    }
    
    // Join all pages
    let fullText = pageTexts.join('\n\n');
    
    // Try to remove repeated headers/footers
    fullText = removeRepeatedLines(fullText);
    
    // Handle hyphenation at line ends
    fullText = fullText.replace(/(\w)-\n(\w)/g, '$1$2');
    
    if (fullText.trim().length === 0) {
      throw new Error('PDF contains no text (may be image-only)');
    }
    
    // Use filename as title
    const title = filename.replace(/\.pdf$/i, '');
    
    console.log(`✅ PDF parsed: "${title}", ${pageTexts.length} pages, ${chapterTitles.length} chapters`);
    
    // Return with chapters
    return {
      title,
      chapters: [fullText], // Still one chapter for text, but with navigation points
      chapterTitles
    };
  } catch (error) {
    if (error instanceof Error) {
      throw new Error(`Failed to import PDF: ${error.message}`);
    }
    throw error;
  }
}

/**
 * Remove repeated headers/footers (simple heuristic)
 */
function removeRepeatedLines(text: string): string {
  const lines = text.split('\n');
  const lineCounts = new Map<string, number>();
  
  // Count occurrences of each line
  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed.length < 5) continue; // Skip very short lines
    lineCounts.set(trimmed, (lineCounts.get(trimmed) || 0) + 1);
  }
  
  // Find lines that appear on most pages (likely headers/footers)
  const pageCount = text.split('\n\n\n').length;
  const threshold = Math.floor(pageCount * 0.6);
  const repeatedLines = new Set<string>();
  
  for (const [line, count] of lineCounts) {
    if (count >= threshold && count > 3) {
      repeatedLines.add(line);
    }
  }
  
  // Remove repeated lines
  if (repeatedLines.size > 0) {
    return lines
      .filter(line => !repeatedLines.has(line.trim()))
      .join('\n');
  }
  
  return text;
}
