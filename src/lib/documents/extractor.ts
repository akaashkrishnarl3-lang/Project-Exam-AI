/**
 * Universal Academic Document Extractor for PrepAI (Stages 1-3: Validation, Extraction, OCR)
 * Supports PDF, DOCX, DOC, TXT, MD, PPTX, XLSX/XLS, CSV, and PNG/JPG/WEBP images.
 * Never silently discards tables, notes, or document structure.
 */

import { createHash } from "node:crypto";
import { cleanPDFText, extractTextFromPDF } from "@/lib/pdf";
import { runOCROnImage } from "./ocr";

export const MAX_DOCUMENT_SIZE_BYTES = 20 * 1024 * 1024; // 20 MB

export const SUPPORTED_EXTENSIONS = [
  "pdf",
  "docx",
  "doc",
  "txt",
  "md",
  "markdown",
  "pptx",
  "xlsx",
  "xls",
  "csv",
  "png",
  "jpg",
  "jpeg",
  "webp",
] as const;

export type SupportedExtension = (typeof SUPPORTED_EXTENSIONS)[number];

export interface DocumentPageContent {
  pageNumber: number;
  label: string;
  text: string;
  extractionMethod: "text" | "table" | "ocr";
  confidence: number;
}

export interface DocumentExtractionOutput {
  filename: string;
  mimeType: string;
  fileExtension: string;
  fileSizeBytes: number;
  fileHash: string;
  rawText: string;
  pages: DocumentPageContent[];
  warnings: string[];
  metadata: Record<string, unknown>;
  ocrUsed: boolean;
}

export function getFileExtension(filename: string): string {
  const parts = filename.toLowerCase().trim().split(".");
  return parts.length > 1 ? parts[parts.length - 1] : "";
}

export function isSupportedExtension(ext: string): ext is SupportedExtension {
  return (SUPPORTED_EXTENSIONS as readonly string[]).includes(ext);
}

function decodeXmlEntities(str: string): string {
  return str
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)));
}

function stripHtmlCell(html: string): string {
  return decodeXmlEntities(html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim());
}

/**
 * Convert Mammoth HTML output to clean text preserving headings, lists, and tables.
 */
function mammothHtmlToStructuredText(html: string): string {
  if (!html) return "";
  let out = html;

  // Convert HTML tables to Markdown pipe rows so columns stay aligned
  out = out.replace(/<table[\s\S]*?<\/table>/gi, (tableHtml) => {
    const rows: string[] = [];
    const trMatches = tableHtml.match(/<tr[\s\S]*?<\/tr>/gi) || [];
    for (const tr of trMatches) {
      const cells = (tr.match(/<t[dh][\s\S]*?<\/t[dh]>/gi) || []).map(stripHtmlCell);
      if (cells.some(Boolean)) {
        rows.push(cells.join(" | "));
      }
    }
    return rows.length > 0 ? `\n${rows.join("\n")}\n` : "";
  });

  // Preserve headings and list structure
  out = out
    .replace(/<h1[^>]*>([\s\S]*?)<\/h1>/gi, (_, t) => `\n# ${stripHtmlCell(t)}\n`)
    .replace(/<h2[^>]*>([\s\S]*?)<\/h2>/gi, (_, t) => `\n## ${stripHtmlCell(t)}\n`)
    .replace(/<h3[^>]*>([\s\S]*?)<\/h3>/gi, (_, t) => `\n### ${stripHtmlCell(t)}\n`)
    .replace(/<h[4-6][^>]*>([\s\S]*?)<\/h[4-6]>/gi, (_, t) => `\n### ${stripHtmlCell(t)}\n`)
    .replace(/<li[^>]*>([\s\S]*?)<\/li>/gi, (_, t) => `\n- ${stripHtmlCell(t)}`)
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|tr)>/gi, "\n")
    .replace(/<[^>]+>/g, "");

  return cleanPDFText(decodeXmlEntities(out));
}

function extractSlideTextFromXml(xml: string): string {
  const lines: string[] = [];

  // Extract tables first if present so rows remain grouped
  const xmlWithoutTables = xml.replace(/<a:tbl>[\s\S]*?<\/a:tbl>/g, (tblXml) => {
    const rowMatches = tblXml.match(/<a:tr[\s\S]*?<\/a:tr>/g) || [];
    for (const rowXml of rowMatches) {
      const cellMatches = rowXml.match(/<a:tc[\s\S]*?<\/a:tc>/g) || [];
      const rowCells = cellMatches.map((cellXml) => {
        const texts = (cellXml.match(/<a:t>([\s\S]*?)<\/a:t>/g) || []).map((t) =>
          decodeXmlEntities(t.replace(/<\/?a:t>/g, ""))
        );
        return texts.join(" ").replace(/\s+/g, " ").trim();
      });
      if (rowCells.some(Boolean)) {
        lines.push(rowCells.join(" | "));
      }
    }
    return "";
  });

  // Extract regular paragraphs (<a:p>)
  const pMatches = xmlWithoutTables.match(/<a:p[\s\S]*?<\/a:p>/g) || [];
  for (const pXml of pMatches) {
    const texts = (pXml.match(/<a:t>([\s\S]*?)<\/a:t>/g) || []).map((t) =>
      decodeXmlEntities(t.replace(/<\/?a:t>/g, ""))
    );
    const joined = texts.join("").replace(/\s+/g, " ").trim();
    if (joined) lines.push(joined);
  }

  return cleanPDFText(lines.join("\n"));
}

async function extractDocx(buffer: Buffer): Promise<{
  rawText: string;
  pages: DocumentPageContent[];
  warnings: string[];
}> {
  const mammoth = await import("mammoth");
  const warnings: string[] = [];

  try {
    const htmlRes = await mammoth.convertToHtml({ buffer });
    const structured = mammothHtmlToStructuredText(htmlRes.value || "");
    const rawFallback = await mammoth.extractRawText({ buffer });
    const rawPlain = cleanPDFText(rawFallback.value || "");

    const finalText = structured.length >= rawPlain.length * 0.7 ? structured : rawPlain;
    if (!finalText) {
      throw new Error("This DOCX file contains no extractable text.");
    }

    for (const msg of htmlRes.messages || []) {
      if (msg.type === "error") warnings.push(msg.message);
    }

    return {
      rawText: finalText,
      pages: [
        {
          pageNumber: 1,
          label: "Document",
          text: finalText,
          extractionMethod: finalText.includes(" | ") ? "table" : "text",
          confidence: 0.95,
        },
      ],
      warnings,
    };
  } catch (err) {
    throw new Error(
      `Failed to read DOCX document (${err instanceof Error ? err.message : "corrupted file"}).`
    );
  }
}

async function extractLegacyDoc(buffer: Buffer): Promise<{
  rawText: string;
  pages: DocumentPageContent[];
  warnings: string[];
}> {
  try {
    const WordExtractor = (await import("word-extractor")).default;
    const extractor = new WordExtractor();
    const doc = await extractor.extract(buffer);

    const parts = [
      doc.getHeaders?.({ includeFooters: false }),
      doc.getBody?.(),
      doc.getFootnotes?.(),
      doc.getEndnotes?.(),
      doc.getTextboxes?.(),
    ]
      .filter((s): s is string => typeof s === "string" && s.trim().length > 0)
      .map((s) => cleanPDFText(s));

    const combined = cleanPDFText(parts.join("\n\n"));
    if (!combined) {
      throw new Error("No text content was found in this .doc file.");
    }

    return {
      rawText: combined,
      pages: [
        {
          pageNumber: 1,
          label: "DOC Document",
          text: combined,
          extractionMethod: "text",
          confidence: 0.85,
        },
      ],
      warnings: [],
    };
  } catch (err) {
    throw new Error(
      `Unable to extract legacy .doc file (${err instanceof Error ? err.message : "unsupported or corrupted"}). Converting to .docx or .pdf is recommended if this persists.`
    );
  }
}

async function extractPptx(buffer: Buffer): Promise<{
  rawText: string;
  pages: DocumentPageContent[];
  warnings: string[];
}> {
  const JSZip = (await import("jszip")).default;
  const warnings: string[] = [];

  try {
    const zip = await JSZip.loadAsync(buffer);
    const slideFiles = Object.keys(zip.files)
      .filter((name) => /^ppt\/slides\/slide\d+\.xml$/i.test(name))
      .sort((a, b) => {
        const na = parseInt(a.match(/slide(\d+)\.xml/i)?.[1] || "0", 10);
        const nb = parseInt(b.match(/slide(\d+)\.xml/i)?.[1] || "0", 10);
        return na - nb;
      });

    if (slideFiles.length === 0) {
      throw new Error("No presentation slides were found in this PPTX file.");
    }

    const pages: DocumentPageContent[] = [];

    for (let idx = 0; idx < slideFiles.length; idx++) {
      const slidePath = slideFiles[idx];
      const slideNum = parseInt(slidePath.match(/slide(\d+)\.xml/i)?.[1] || String(idx + 1), 10);
      const slideXml = await zip.files[slidePath].async("string");
      let slideText = extractSlideTextFromXml(slideXml);

      const notesPath = `ppt/notesSlides/notesSlide${slideNum}.xml`;
      if (zip.files[notesPath]) {
        const notesXml = await zip.files[notesPath].async("string");
        const notesText = extractSlideTextFromXml(notesXml);
        if (notesText) {
          slideText = slideText ? `${slideText}\nNotes: ${notesText}` : `Notes: ${notesText}`;
        }
      }

      if (slideText) {
        pages.push({
          pageNumber: idx + 1,
          label: `Slide ${slideNum}`,
          text: slideText,
          extractionMethod: slideText.includes(" | ") ? "table" : "text",
          confidence: 0.92,
        });
      }
    }

    const combined = pages.map((p) => `[${p.label}]\n${p.text}`).join("\n\n");
    if (!combined.trim()) {
      warnings.push("PPTX slides contained only images or graphics with no text layers.");
    }

    return { rawText: combined, pages, warnings };
  } catch (err) {
    throw new Error(
      `Failed to read PPTX presentation (${err instanceof Error ? err.message : "corrupted archive"}).`
    );
  }
}

async function extractSpreadsheet(buffer: Buffer, ext: string): Promise<{
  rawText: string;
  pages: DocumentPageContent[];
  warnings: string[];
}> {
  const XLSX = await import("xlsx");
  const warnings: string[] = [];

  try {
    const workbook =
      ext === "csv"
        ? XLSX.read(buffer.toString("utf-8"), { type: "string" })
        : XLSX.read(buffer, { type: "buffer" });

    if (!workbook.SheetNames || workbook.SheetNames.length === 0) {
      throw new Error("No worksheets or tabular data found.");
    }

    const pages: DocumentPageContent[] = [];

    for (let i = 0; i < workbook.SheetNames.length; i++) {
      const sheetName = workbook.SheetNames[i];
      const sheet = workbook.Sheets[sheetName];
      const rows = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
        header: 1,
        defval: "",
        blankrows: false,
      });

      const formattedRows: string[] = [];
      for (const row of rows) {
        if (!Array.isArray(row)) continue;
        const cells = row.map((c) => String(c ?? "").replace(/\s+/g, " ").trim());
        if (cells.some(Boolean)) {
          formattedRows.push(cells.join(" | "));
        }
      }

      const text = cleanPDFText(formattedRows.join("\n"));
      if (text) {
        pages.push({
          pageNumber: i + 1,
          label: ext === "csv" ? "CSV Table" : `Sheet: ${sheetName}`,
          text,
          extractionMethod: "table",
          confidence: 0.94,
        });
      }
    }

    const rawText = pages
      .map((p) => (ext === "csv" ? p.text : `## ${p.label}\n${p.text}`))
      .join("\n\n");

    if (!rawText.trim()) {
      throw new Error("Spreadsheet contained no readable rows or cells.");
    }

    return { rawText, pages, warnings };
  } catch (err) {
    throw new Error(
      `Failed to parse ${ext.toUpperCase()} spreadsheet (${err instanceof Error ? err.message : "invalid format"}).`
    );
  }
}

/**
 * Main Universal Document Extraction Entry Point (Stages 1-3)
 */
export async function extractAcademicDocument(params: {
  buffer: Buffer;
  filename: string;
  mimeType?: string;
}): Promise<DocumentExtractionOutput> {
  const { buffer, filename } = params;
  const ext = getFileExtension(filename);
  const mimeType = params.mimeType || "application/octet-stream";

  // Stage 1: Validation
  if (!buffer || buffer.length === 0) {
    throw new Error(`Uploaded file "${filename}" is empty (0 bytes).`);
  }

  if (buffer.length > MAX_DOCUMENT_SIZE_BYTES) {
    throw new Error(
      `File "${filename}" exceeds the ${Math.round(MAX_DOCUMENT_SIZE_BYTES / (1024 * 1024))}MB upload limit.`
    );
  }

  if (!isSupportedExtension(ext)) {
    throw new Error(
      `Unsupported file format ".${ext || "unknown"}". Supported formats: PDF, DOCX, DOC, TXT, MD, PPTX, XLSX, CSV, PNG, JPG.`
    );
  }

  const fileHash = createHash("sha256").update(buffer).digest("hex");

  // Stage 2 & 3: Format Extraction + OCR
  if (ext === "pdf" || mimeType === "application/pdf") {
    const pdfRes = await extractTextFromPDF(buffer);
    if (pdfRes.isScannedOrEmpty && !pdfRes.text.trim()) {
      throw new Error(
        "Unable to extract readable text from this scanned PDF. Please upload a clearer scan, image, or text-readable document."
      );
    }

    return {
      filename,
      mimeType: "application/pdf",
      fileExtension: "pdf",
      fileSizeBytes: buffer.length,
      fileHash,
      rawText: pdfRes.text,
      pages: pdfRes.pages.map((p) => ({
        pageNumber: p.pageNumber,
        label: `Page ${p.pageNumber}`,
        text: p.text,
        extractionMethod: p.extractionMethod,
        confidence: p.extractionMethod === "ocr" ? 0.8 : 0.95,
      })),
      warnings: pdfRes.warnings,
      metadata: pdfRes.metadata,
      ocrUsed: pdfRes.ocrUsed,
    };
  }

  if (ext === "docx") {
    const res = await extractDocx(buffer);
    return {
      filename,
      mimeType,
      fileExtension: ext,
      fileSizeBytes: buffer.length,
      fileHash,
      rawText: res.rawText,
      pages: res.pages,
      warnings: res.warnings,
      metadata: {},
      ocrUsed: false,
    };
  }

  if (ext === "doc") {
    const res = await extractLegacyDoc(buffer);
    return {
      filename,
      mimeType,
      fileExtension: ext,
      fileSizeBytes: buffer.length,
      fileHash,
      rawText: res.rawText,
      pages: res.pages,
      warnings: res.warnings,
      metadata: {},
      ocrUsed: false,
    };
  }

  if (ext === "pptx") {
    const res = await extractPptx(buffer);
    if (!res.rawText.trim()) {
      throw new Error("No readable text found in PPTX slides.");
    }
    return {
      filename,
      mimeType,
      fileExtension: ext,
      fileSizeBytes: buffer.length,
      fileHash,
      rawText: res.rawText,
      pages: res.pages,
      warnings: res.warnings,
      metadata: { slideCount: res.pages.length },
      ocrUsed: false,
    };
  }

  if (ext === "xlsx" || ext === "xls" || ext === "csv") {
    const res = await extractSpreadsheet(buffer, ext);
    return {
      filename,
      mimeType,
      fileExtension: ext,
      fileSizeBytes: buffer.length,
      fileHash,
      rawText: res.rawText,
      pages: res.pages,
      warnings: res.warnings,
      metadata: { sheetCount: res.pages.length },
      ocrUsed: false,
    };
  }

  if (ext === "txt" || ext === "md" || ext === "markdown") {
    const rawText = cleanPDFText(buffer.toString("utf-8"));
    if (!rawText || rawText.length < 5) {
      throw new Error(`Uploaded text document "${filename}" is empty.`);
    }
    return {
      filename,
      mimeType: ext === "txt" ? "text/plain" : "text/markdown",
      fileExtension: ext,
      fileSizeBytes: buffer.length,
      fileHash,
      rawText,
      pages: [
        {
          pageNumber: 1,
          label: "Text Document",
          text: rawText,
          extractionMethod: "text",
          confidence: 1,
        },
      ],
      warnings: [],
      metadata: {},
      ocrUsed: false,
    };
  }

  // Image formats: PNG, JPG, JPEG, WEBP -> OCR
  const imgMime =
    ext === "png"
      ? "image/png"
      : ext === "webp"
      ? "image/webp"
      : "image/jpeg";

  const ocr = await runOCROnImage(buffer, imgMime, filename);
  const cleanImgText = cleanPDFText(ocr.text);
  if (!cleanImgText || cleanImgText.length < 10) {
    throw new Error(
      ocr.warning || "Could not extract readable academic text from this image. Please upload a sharper, well-lit image."
    );
  }

  return {
    filename,
    mimeType: imgMime,
    fileExtension: ext,
    fileSizeBytes: buffer.length,
    fileHash,
    rawText: cleanImgText,
    pages: [
      {
        pageNumber: 1,
        label: "Image (OCR)",
        text: cleanImgText,
        extractionMethod: "ocr",
        confidence: ocr.confidence,
      },
    ],
    warnings: ocr.warning ? [ocr.warning] : [],
    metadata: { ocrProvider: ocr.provider },
    ocrUsed: true,
  };
}
