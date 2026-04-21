import { describe, expect, it } from "vitest";
import { MAX_FILE_SIZE, validateUpload } from "@/lib/storage";

describe("storage validation", () => {
  it("accepts allowed file types within size limit", () => {
    const file = new File([new Uint8Array([1, 2, 3])], "evidence.pdf", {
      type: "application/pdf",
    });

    expect(() => validateUpload(file)).not.toThrow();
  });

  it("rejects oversized uploads", () => {
    const file = new File([new Uint8Array(MAX_FILE_SIZE + 1)], "huge.pdf", {
      type: "application/pdf",
    });

    expect(() => validateUpload(file)).toThrow("File exceeds 5 MB limit.");
  });

  it("rejects unsupported file types", () => {
    const file = new File([new Uint8Array([1, 2, 3])], "bad.exe", {
      type: "application/x-msdownload",
    });

    expect(() => validateUpload(file)).toThrow("Unsupported file type.");
  });
});
