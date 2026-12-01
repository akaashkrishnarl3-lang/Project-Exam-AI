/**
 * Server-side PDF Text Extraction Engine for PrepAI
 * Compatible with pdf-parse v2 and v1, with robust text cleaning,
 * scanned-document detection, and page count tracking.
 */

export interface PDFExtractionResult {
  text: string;
  numPages: number;
  isScannedOrEmpty: boolean;
}

/**
 * Extract clean, structured text from an uploaded PDF buffer.
 */
export async function extractTextFromPDF(buffer: Buffer): Promise<PDFExtractionResult> {
  if (!buffer || buffer.length === 0) {
    throw new Error("Uploaded PDF file is empty (0 bytes). Please upload a valid syllabus document.");
  }

  // Validate PDF magic number (%PDF-)
  const header = buffer.subarray(0, 5).toString("utf-8");
  if (!header.startsWith("%PDF-")) {
    throw new Error("The uploaded file is not a valid PDF document or is corrupted.");
  }

  let rawText = "";
  let numPages = 1;

  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const pdfModule = require("pdf-parse");

    if (pdfModule.PDFParse) {
      // pdf-parse v2 API
      const parser = new pdfModule.PDFParse({ data: buffer });
      const result = await parser.getText();
      rawText = result.text || "";
      if (typeof result.total === "number") {
        numPages = result.total;
      }
    } else if (typeof pdfModule === "function") {
      // pdf-parse v1 API
      const data = await pdfModule(buffer);
      rawText = data.text || "";
      numPages = data.numpages || 1;
    } else if (pdfModule.default && typeof pdfModule.default === "function") {
      const data = await pdfModule.default(buffer);
      rawText = data.text || "";
      numPages = data.numpages || 1;
    } else {
      throw new Error("PDF parser module could not be initialized.");
    }
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes("InvalidPDFException") || msg.includes("FormatError") || msg.includes("PasswordException")) {
      throw new Error(`PDF Error: ${msg}`);
    }
    throw new Error(`Failed to extract text from PDF: ${msg}`);
  }

  // Clean extraction artifacts while preserving syllabus headings, unit numbers, and subject codes
  const cleanedText = cleanPDFText(rawText);

  // Check if text is meaningful or if it appears to be scanned/image-only
  // Strip out standard pdf-parse pagination markers like "-- 1 of 5 --"
  const textWithoutMarkers = cleanedText.replace(/--\s*\d+\s*of\s*\d+\s*--/gi, "").trim();
  const isScannedOrEmpty = textWithoutMarkers.length < 20;

  return {
    text: cleanedText,
    numPages,
    isScannedOrEmpty,
  };
}

/**
 * Clean obvious extraction artifacts without stripping technical terms or formatting
 */
export function cleanPDFText(text: string): string {
  if (!text) return "";
  return text
    // Replace carriage returns
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    // Replace form feeds
    .replace(/\f/g, "\n")
    // Collapse 3+ consecutive blank lines to 2
    .replace(/\n{3,}/g, "\n\n")
    // Normalize unicode non-breaking spaces
    .replace(/[\u00A0\u1680\u180E\u2000-\u200B\u202F\u205F\u3000\uFEFF]/g, " ")
    .trim();
}
