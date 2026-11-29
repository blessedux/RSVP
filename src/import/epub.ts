/**
 * Import EPUB files
 */

import { unzip } from 'fflate';
import { ImportResult } from './text';
import { Chapter } from '../library/types';

/**
 * Import an EPUB file
 */
export async function importEPUB(arrayBuffer: ArrayBuffer): Promise<ImportResult> {
  // Unzip the EPUB
  const uint8Array = new Uint8Array(arrayBuffer);
  
  return new Promise((resolve, reject) => {
    unzip(uint8Array, (err, unzipped) => {
      if (err) {
        reject(new Error(`Failed to unzip EPUB: ${err.message}`));
        return;
      }
      
      try {
        const result = parseEPUB(unzipped);
        resolve(result);
      } catch (error) {
        reject(error);
      }
    });
  });
}

function parseEPUB(files: Record<string, Uint8Array>): ImportResult {
  // Read container.xml to find the OPF file
  const containerPath = 'META-INF/container.xml';
  const containerData = files[containerPath];
  if (!containerData) {
    throw new Error('Invalid EPUB: missing container.xml');
  }
  
  const containerXML = new TextDecoder().decode(containerData);
  const opfPathMatch = containerXML.match(/full-path="([^"]+)"/);
  if (!opfPathMatch) {
    throw new Error('Invalid EPUB: cannot find OPF path');
  }
  
  const opfPath = opfPathMatch[1];
  const opfData = files[opfPath];
  if (!opfData) {
    throw new Error(`Invalid EPUB: missing OPF file at ${opfPath}`);
  }
  
  const opfXML = new TextDecoder().decode(opfData);
  const opfDir = opfPath.split('/').slice(0, -1).join('/');
  
  // Extract metadata
  const titleMatch = opfXML.match(/<dc:title[^>]*>([^<]+)<\/dc:title>/);
  const title = titleMatch?.[1] || 'Unknown Title';
  
  const authorMatch = opfXML.match(/<dc:creator[^>]*>([^<]+)<\/dc:creator>/);
  const author = authorMatch?.[1];
  
  // Parse manifest - match <item> tags and extract attributes separately
  const manifest = new Map<string, string>();
  const itemRegex = /<item\s+([^>]+)>/g;
  let match;
  while ((match = itemRegex.exec(opfXML))) {
    const attrs = match[1];
    // Extract id, href, and media-type attributes (order-independent)
    const idMatch = attrs.match(/id="([^"]+)"/);
    const hrefMatch = attrs.match(/href="([^"]+)"/);
    const mediaTypeMatch = attrs.match(/media-type="([^"]+)"/);
    
    if (idMatch && hrefMatch && mediaTypeMatch) {
      const id = idMatch[1];
      const href = hrefMatch[1];
      const mediaType = mediaTypeMatch[1];
      
      if (mediaType === 'application/xhtml+xml' || mediaType === 'text/html') {
        manifest.set(id, href);
      }
    }
  }
  
  // Parse spine to get reading order
  const spineRegex = /<itemref[^>]+idref="([^"]+)"[^>]*>/g;
  const spineIds: string[] = [];
  while ((match = spineRegex.exec(opfXML))) {
    spineIds.push(match[1]);
  }
  
  // Read chapters in spine order
  const chapters: string[] = [];
  const chapterTitles: Chapter[] = [];
  let cumulativeWordIndex = 0;
  
  for (let i = 0; i < spineIds.length; i++) {
    const id = spineIds[i];
    const href = manifest.get(id);
    if (!href) continue;
    
    // Build full path - try multiple variations
    let fullPath = opfDir ? `${opfDir}/${href}` : href;
    let chapterData = files[fullPath];
    
    // Try URL-decoded version if first attempt fails
    if (!chapterData) {
      fullPath = decodeURIComponent(fullPath);
      chapterData = files[fullPath];
    }
    
    // Try looking for the file in the files object with different paths
    if (!chapterData) {
      // Try finding by filename only
      const filename = href.split('/').pop();
      for (const [path, data] of Object.entries(files)) {
        if (path.endsWith(filename || '')) {
          chapterData = data;
          break;
        }
      }
    }
    
    if (!chapterData) continue;
    
    const chapterHTML = new TextDecoder().decode(chapterData);
    const chapterText = extractTextFromHTML(chapterHTML);
    
    // Debug logging
    console.log(`Chapter ${i}: ${chapterText.length} chars extracted from ${fullPath}`);
    if (chapterText.length > 0) {
      console.log(`  First 100 chars: ${chapterText.slice(0, 100)}`);
    }
    
    if (chapterText.trim()) {
      // Extract chapter title from HTML - try multiple strategies
      let chapterTitle = '';
      
      // 1. Look for <title> tag
      const titleMatch = chapterHTML.match(/<title[^>]*>([^<]+)<\/title>/i);
      if (titleMatch && titleMatch[1].trim()) {
        chapterTitle = titleMatch[1].trim();
      }
      
      // 2. Look for heading tags (h1-h6)
      if (!chapterTitle) {
        const headingMatch = chapterHTML.match(/<h[1-6][^>]*>([^<]+)<\/h[1-6]>/i);
        if (headingMatch && headingMatch[1].trim()) {
          chapterTitle = headingMatch[1].trim();
        }
      }
      
      // 3. Look for common chapter indicators in the first paragraph
      if (!chapterTitle) {
        const firstPara = chapterHTML.match(/<p[^>]*>([^<]+)<\/p>/i);
        if (firstPara && firstPara[1].trim()) {
          const text = firstPara[1].trim();
          // Check if it looks like a chapter title (short and might contain chapter keywords)
          if (text.length < 100 && /^(chapter|part|section|book|prologue|epilogue|introduction|summary|index)/i.test(text)) {
            chapterTitle = text;
          }
        }
      }
      
      // 4. Fall back to first line of text
      if (!chapterTitle) {
        const firstLine = chapterText.split('\n')[0]?.trim() || '';
        chapterTitle = firstLine.length > 0 && firstLine.length < 100 
          ? firstLine 
          : `Chapter ${chapters.length + 1}`;
      }
      
      // Count words in this chapter
      const wordCount = chapterText.split(/\s+/).filter(w => w.length > 0).length;
      
      chapterTitles.push({
        title: chapterTitle,
        index: cumulativeWordIndex,
        wordCount
      });
      
      cumulativeWordIndex += wordCount;
      chapters.push(chapterText);
    }
  }
  
  if (chapters.length === 0) {
    // Provide more helpful error info
    const fileList = Object.keys(files).slice(0, 10).join(', ');
    throw new Error(`No readable chapters found in EPUB. Found ${spineIds.length} spine items, ${manifest.size} manifest items. Files: ${fileList}...`);
  }
  
  const totalWords = chapters.reduce((sum, ch) => sum + ch.split(/\s+/).filter(w => w.length > 0).length, 0);
  console.log(`✅ EPUB parsed: ${chapters.length} chapters, ${totalWords} total words`);
  console.log('Chapter titles:', chapterTitles.map(c => c.title).slice(0, 5), '...');
  
  return {
    title,
    author,
    chapters,
    chapterTitles
  };
}

/**
 * Extract plain text from HTML
 */
function extractTextFromHTML(html: string): string {
  // Remove script and style tags
  let text = html.replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '');
  text = text.replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, '');
  
  // Convert block elements to paragraph breaks
  text = text.replace(/<\/?(p|div|h[1-6]|blockquote|li|br)[^>]*>/gi, '\n\n');
  
  // Remove all other HTML tags
  text = text.replace(/<[^>]+>/g, '');
  
  // Decode HTML entities
  text = text
    .replace(/&nbsp;/g, ' ')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
  
  // Clean up whitespace
  text = text
    .replace(/\n\n\n+/g, '\n\n')
    .replace(/[ \t]+/g, ' ')
    .trim();
  
  return text;
}
