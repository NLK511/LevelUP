import { mkdir, writeFile, readFile } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";

const UPLOAD_ROOT = path.join(process.cwd(), "uploads");
const allowedTypes = new Map([
  ["image/png", ".png"],
  ["image/jpeg", ".jpeg"],
  ["application/pdf", ".pdf"],
  ["text/plain", ".txt"],
  ["text/csv", ".csv"],
  ["application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", ".xlsx"],
]);

export const MAX_FILE_SIZE = 5 * 1024 * 1024;

export function validateUpload(file: File) {
  if (file.size > MAX_FILE_SIZE) {
    throw new Error("File exceeds 5 MB limit.");
  }

  if (!allowedTypes.has(file.type)) {
    throw new Error("Unsupported file type.");
  }
}

export async function saveUpload(file: File) {
  validateUpload(file);
  await mkdir(UPLOAD_ROOT, { recursive: true });

  const extension = allowedTypes.get(file.type) ?? "";
  const storageKey = `${randomUUID()}${extension}`;
  const targetPath = path.join(UPLOAD_ROOT, storageKey);
  const buffer = Buffer.from(await file.arrayBuffer());

  await writeFile(targetPath, buffer);

  return {
    storageKey,
    fileName: file.name,
    contentType: file.type,
    fileSize: file.size,
  };
}

export async function readUpload(storageKey: string) {
  const targetPath = path.join(UPLOAD_ROOT, storageKey);
  return readFile(targetPath);
}
