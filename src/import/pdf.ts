/**
 * Import PDF files (text layer only)
 */

import * as pdfjsLib from 'pdfjs-dist';
import pdfjsWorker from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { ImportResult } from './text';

// Set worker path for pdfjs - use bundled worker for offline use
pdfjsLib.GlobalWorkerOptions.workerSrc = pdfjsWorker;

/**
 * Import a PDF file
 */
export async function importPDF(arrayBuffer: ArrayBuffer, filename: string): Promise<ImportResult> {
  try {
    const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
    
    // Extract text from all pages
    const pageTexts: string[] = [];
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
      
      pageTexts.push(lines.join('\n'));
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
    
    // For v1, treat entire PDF as one chapter
    return {
      title,
      chapters: [fullText]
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
