/**
 * Safe Original File Preservation Store for Uploaded Academic Documents
 * Stores untouched binary files under <project>/storage/documents/<userId>/
 */

import fs from "node:fs/promises";
import path from "node:path";

const STORAGE_ROOT = path.resolve(process.cwd(), "storage", "documents");

export function sanitizeFilename(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 120) || "document";
}

export async function saveOriginalDocumentFile(params: {
  userId: string;
  documentId: string;
  filename: string;
  buffer: Buffer;
}): Promise<string> {
  const userDir = path.join(STORAGE_ROOT, sanitizeFilename(params.userId));
  await fs.mkdir(userDir, { recursive: true });
  const targetName = `${sanitizeFilename(params.documentId)}-${sanitizeFilename(params.filename)}`;
  const fullPath = path.join(userDir, targetName);
  await fs.writeFile(fullPath, params.buffer);
  return path.relative(STORAGE_ROOT, fullPath);
}

export async function readOriginalDocumentFile(relativePath: string): Promise<Buffer | null> {
  if (!relativePath) return null;
  const resolved = path.resolve(STORAGE_ROOT, relativePath);
  if (!resolved.startsWith(STORAGE_ROOT)) {
    throw new Error("Invalid document storage path.");
  }
  try {
    return await fs.readFile(resolved);
  } catch {
    return null;
  }
}

export async function deleteOriginalDocumentFile(relativePath?: string | null): Promise<void> {
  if (!relativePath) return;
  const resolved = path.resolve(STORAGE_ROOT, relativePath);
  if (!resolved.startsWith(STORAGE_ROOT)) return;
  try {
    await fs.unlink(resolved);
  } catch {
    // Ignore missing file
  }
}
