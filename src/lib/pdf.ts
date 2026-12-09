/**
 * Server-side PDF Text & Layout Extraction Engine for PrepAI
 * Uses `unpdf` (serverless PDF.js build) so it NEVER accesses browser-only APIs
 * or fails with `DOMMatrix is not defined` in Next.js server routes.
 */

import { runOCROnScannedPDF } from "./documents/ocr";

export interface PDFPageContent {
  pageNumber: number;
  text: string;
  isScanned: boolean;
  extractionMethod: "text" | "table" | "ocr";
  hasTables: boolean;
}

export interface PDFExtractionResult {
  text: string;
  numPages: number;
  isScannedOrEmpty: boolean;
  pages: PDFPageContent[];
  metadata: {
    title?: string;
    author?: string;
    subject?: string;
    creator?: string;
    pdfVersion?: string;
  };
  warnings: string[];
  ocrUsed: boolean;
}

interface TextItemLike {
  str: string;
  x: number;
  y: number;
  width: number;
  height: number;
  fontSize: number;
  hasEOL: boolean;
}

/**
 * Reconstruct reading-order lines and tabular rows from PDF text items.
 */
function reconstructPageLayout(items: TextItemLike[]): { text: string; hasTables: boolean } {
  if (!items || items.length === 0) {
    return { text: "", hasTables: false };
  }

  // Group items into horizontal lines using a y-tolerance of 3.5pt
  const rows: { y: number; cells: TextItemLike[] }[] = [];

  for (const item of items) {
    const str = item.str;
    if (!str || !str.trim()) continue;

    let matchedRow = rows.find((r) => Math.abs(r.y - item.y) <= 3.5);
    if (!matchedRow) {
      matchedRow = { y: item.y, cells: [] };
      rows.push(matchedRow);
    }
    matchedRow.cells.push(item);
  }

  // Sort top-to-bottom (higher y in PDF coordinates is higher on page)
  rows.sort((a, b) => b.y - a.y);

  let multiCellRowCount = 0;
  const outputLines: string[] = [];

  for (const row of rows) {
    // Sort left-to-right
    row.cells.sort((a, b) => a.x - b.x);

    const segments: string[] = [];
    let currentSegment = "";
    let prevEndX: number | null = null;

    for (const cell of row.cells) {
      const gap = prevEndX !== null ? cell.x - prevEndX : 0;
      // Wide horizontal gap (> 20pt) suggests column separation (table/aligned columns)
      if (prevEndX !== null && gap > 20 && currentSegment.trim()) {
        segments.push(currentSegment.trim());
        currentSegment = cell.str;
      } else {
        const needsSpace =
          currentSegment.length > 0 &&
          !currentSegment.endsWith(" ") &&
          !cell.str.startsWith(" ") &&
          gap > 1.5;
        currentSegment += (needsSpace ? " " : "") + cell.str;
      }
      prevEndX = cell.x + Math.max(0, cell.width || cell.str.length * (cell.fontSize * 0.45 || 5));
    }

    if (currentSegment.trim()) {
      segments.push(currentSegment.trim());
    }

    if (segments.length >= 3) {
      multiCellRowCount++;
      outputLines.push(segments.join(" | "));
    } else if (segments.length === 2) {
      outputLines.push(segments.join("  "));
    } else if (segments.length === 1) {
      outputLines.push(segments[0]);
    }
  }

  return {
    text: cleanPDFText(outputLines.join("\n")),
    hasTables: multiCellRowCount >= 2,
  };
}

/**
 * Extract clean, page-ordered text from an uploaded PDF buffer.
 * Handles multi-page PDFs, tables, corrupted files, password-protected PDFs, and scanned PDFs.
 */
export async function extractTextFromPDF(buffer: Buffer): Promise<PDFExtractionResult> {
  if (!buffer || buffer.length === 0) {
    throw new Error("Uploaded PDF file is empty (0 bytes). Please upload a valid academic document.");
  }

  // Validate PDF magic number (%PDF-) within the first 1024 bytes
  const headProbe = buffer.subarray(0, Math.min(buffer.length, 1024)).toString("latin1");
  if (!headProbe.includes("%PDF-")) {
    throw new Error("The uploaded file is not a valid PDF document or is corrupted.");
  }

  const warnings: string[] = [];
  let ocrUsed = false;

  try {
    const {
      getDocumentProxy,
      extractTextItems,
      extractText,
      inspectPages,
      getMeta,
      extractImages,
    } = await import("unpdf");

    const pdf = await getDocumentProxy(new Uint8Array(buffer));

    const [metaResult, itemsResult, inspectionResult, fallbackMerged] = await Promise.all([
      getMeta(pdf).catch(() => ({ info: {} as Record<string, unknown> })),
      extractTextItems(pdf).catch(() => null),
      inspectPages(pdf).catch(() => null),
      extractText(pdf, { mergePages: false }).catch(() => null),
    ]);

    const numPages =
      itemsResult?.totalPages ||
      fallbackMerged?.totalPages ||
      inspectionResult?.totalPages ||
      pdf.numPages ||
      1;

    const pages: PDFPageContent[] = [];
    const scannedPageNumbers: number[] = [];

    for (let pageIdx = 0; pageIdx < numPages; pageIdx++) {
      const pageNumber = pageIdx + 1;
      const pageItems = itemsResult?.items?.[pageIdx] as TextItemLike[] | undefined;
      const layout = pageItems ? reconstructPageLayout(pageItems) : { text: "", hasTables: false };

      let pageText = layout.text;
      if (!pageText && fallbackMerged && Array.isArray(fallbackMerged.text)) {
        pageText = cleanPDFText(fallbackMerged.text[pageIdx] || "");
      }

      const inspection = inspectionResult?.pages?.[pageIdx];
      const normalizedChars = pageText.replace(/\s+/g, "").length;
      const looksScanned =
        normalizedChars < 20 &&
        Boolean(inspection && (inspection.imageCount > 0 || inspection.imageCoverage > 0.25));

      if (looksScanned || normalizedChars < 15) {
        scannedPageNumbers.push(pageNumber);
      }

      pages.push({
        pageNumber,
        text: pageText,
        isScanned: looksScanned,
        extractionMethod: layout.hasTables ? "table" : "text",
        hasTables: layout.hasTables,
      });
    }

    // Apply OCR fallback if document appears scanned or has scanned pages with minimal text
    const nonEmptyTextPages = pages.filter((p) => p.text.replace(/\s+/g, "").length >= 20);
    const needsOCR = nonEmptyTextPages.length === 0 || scannedPageNumbers.length > 0;

    if (needsOCR && scannedPageNumbers.length > 0) {
      const pageImages: { pageNumber: number; images: Uint8Array[] }[] = [];
      const pagesToExtract = scannedPageNumbers.slice(0, 15);
      for (const pNum of pagesToExtract) {
        try {
          const imgs = await extractImages(pdf, pNum, { format: "png" });
          if (imgs && imgs.length > 0) {
            pageImages.push({
              pageNumber: pNum,
              images: imgs.map((im) => im.data),
            });
          }
        } catch {
          // Image extraction optional; Gemini PDF multimodal handles full PDF
        }
      }

      const ocrResult = await runOCROnScannedPDF(buffer, pageImages);
      warnings.push(...ocrResult.warnings);

      for (const p of pages) {
        const ocrPageText = ocrResult.pageTexts.get(p.pageNumber);
        if (ocrPageText && ocrPageText.trim().length > p.text.trim().length) {
          p.text = cleanPDFText(ocrPageText);
          p.extractionMethod = "ocr";
          p.isScanned = true;
          ocrUsed = true;
        }
      }

      // If Gemini returned merged/reindexed pages when PDF had no embedded text
      if (!ocrUsed && ocrResult.pageTexts.size > 0 && nonEmptyTextPages.length === 0) {
        for (const [pNum, txt] of ocrResult.pageTexts.entries()) {
          const target = pages.find((p) => p.pageNumber === pNum) || pages[0];
          if (target) {
            target.text = target.text ? `${target.text}\n\n${cleanPDFText(txt)}` : cleanPDFText(txt);
            target.extractionMethod = "ocr";
            target.isScanned = true;
            ocrUsed = true;
          }
        }
      }
    }

    const combinedText = pages
      .map((p) => p.text)
      .filter(Boolean)
      .join("\n\n");

    const textWithoutMarkers = combinedText.replace(/--\s*\d+\s*of\s*\d+\s*--/gi, "").trim();
    const isScannedOrEmpty = textWithoutMarkers.length < 20;

    if (isScannedOrEmpty) {
      warnings.push(
        "Very little selectable text could be extracted from this PDF. It may be a low-resolution scan."
      );
    }

    const info = (metaResult?.info || {}) as Record<string, unknown>;
    return {
      text: combinedText,
      numPages,
      isScannedOrEmpty,
      pages,
      metadata: {
        title: typeof info.Title === "string" ? info.Title : undefined,
        author: typeof info.Author === "string" ? info.Author : undefined,
        subject: typeof info.Subject === "string" ? info.Subject : undefined,
        creator: typeof info.Creator === "string" ? info.Creator : undefined,
        pdfVersion: typeof info.PDFFormatVersion === "string" ? info.PDFFormatVersion : undefined,
      },
      warnings,
      ocrUsed,
    };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    const name = err instanceof Error ? err.name : "";

    if (
      name === "PasswordException" ||
      /password|encrypted/i.test(msg)
    ) {
      throw new Error(
        "This PDF is password-protected. Please remove the password protection and upload the document again."
      );
    }

    if (
      name === "InvalidPDFException" ||
      name === "FormatError" ||
      /Invalid PDF|XRef|corrupt|Unexpected end/i.test(msg)
    ) {
      throw new Error(
        "This PDF document appears to be corrupted or malformed and could not be read."
      );
    }

    throw new Error(`Failed to extract text from PDF: ${msg}`);
  }
}

/**
 * Clean obvious extraction artifacts without stripping technical terms, tables, or formatting
 */
export function cleanPDFText(text: string): string {
  if (!text) return "";
  return text
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .replace(/\f/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/[\u00A0\u1680\u180E\u2000-\u200B\u202F\u205F\u3000\uFEFF]/g, " ")
    .trim();
}
