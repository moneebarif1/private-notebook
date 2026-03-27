import mammoth from "mammoth";
import pdfParse from "pdf-parse";
import { parse as parseCsv } from "csv-parse/sync";
import { normalizeWhitespace } from "@/lib/chunking";

const plainTypes = new Set([
  "text/plain",
  "text/markdown",
  "text/x-markdown",
  "application/json"
]);

export async function extractText(
  filename: string,
  mimeType: string,
  buffer: Buffer
): Promise<string> {
  const lowerName = filename.toLowerCase();

  if (mimeType === "application/pdf" || lowerName.endsWith(".pdf")) {
    const result = await pdfParse(buffer);
    return normalizeWhitespace(result.text);
  }

  if (
    mimeType ===
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document" ||
    lowerName.endsWith(".docx")
  ) {
    const result = await mammoth.extractRawText({ buffer });
    return normalizeWhitespace(result.value);
  }

  if (mimeType === "text/csv" || lowerName.endsWith(".csv")) {
    const records = parseCsv(buffer.toString("utf8"), {
      skip_empty_lines: true
    }) as string[][];
    const text = records.map((row) => row.join(" | ")).join("\n");
    return normalizeWhitespace(text);
  }

  if (mimeType === "text/html" || lowerName.endsWith(".html") || lowerName.endsWith(".htm")) {
    return normalizeWhitespace(stripHtml(buffer.toString("utf8")));
  }

  if (plainTypes.has(mimeType) || /\.(txt|md|markdown|json)$/i.test(lowerName)) {
    return normalizeWhitespace(buffer.toString("utf8"));
  }

  throw new Error(`Unsupported file type: ${mimeType || lowerName}`);
}

function stripHtml(html: string) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">");
}
