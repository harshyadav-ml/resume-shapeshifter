/**
 * POST /api/parse-file
 *
 * Extracts clean plain text from uploaded resume files (.pdf, .docx, .txt, .md).
 * Prevents raw binary / PDF object streams from being passed into the LLM pipeline.
 */

import { NextRequest, NextResponse } from "next/server";

export const maxDuration = 30;

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB (within Vercel serverless limits)
const SUPPORTED_TEXT_EXTS = new Set(["txt", "md", "csv"]);

interface PdfTextItem {
  str: string;
  transform?: number[];
  width?: number;
  height?: number;
  hasEOL?: boolean;
}

interface PdfAnnotation {
  subtype?: string;
  url?: string;
  rect?: number[];
}

interface PdfLine {
  text: string;
  minY: number;
  maxY: number;
  minX: number;
  maxX: number;
  links: string[];
}

function urlAlreadyVisibleInText(lineText: string, url: string): boolean {
  const cleanUrl = url
    .replace(/^mailto:/i, "")
    .replace(/^https?:\/\/(www\.)?/i, "")
    .replace(/\/+$/, "")
    .toLowerCase();
  if (!cleanUrl) return true;
  return lineText.toLowerCase().includes(cleanUrl);
}

/**
 * Extracts text from a PDF buffer while preserving line breaks AND matching
 * embedded PDF hyperlink annotations (/Subtype /Link) back to their anchor lines.
 */
async function extractPdfText(buffer: Buffer): Promise<string> {
  const { getDocumentProxy, extractText } = await import("unpdf");
  const data = new Uint8Array(buffer);
  const pdf = await getDocumentProxy(data);

  try {
    const pageTexts: string[] = [];

    for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
      const page = await pdf.getPage(pageNum);
      const [content, rawAnnots] = await Promise.all([
        page.getTextContent(),
        page.getAnnotations().catch(() => [] as PdfAnnotation[]),
      ]);

      const lines: PdfLine[] = [];
      let currentLineText = "";
      let currentMinY: number | null = null;
      let currentMaxY: number | null = null;
      let currentMinX: number | null = null;
      let currentMaxX: number | null = null;
      let lastY: number | null = null;

      const flushLine = () => {
        const trimmed = currentLineText.trim();
        if (trimmed) {
          lines.push({
            text: trimmed,
            minY: currentMinY ?? 0,
            maxY: currentMaxY ?? 0,
            minX: currentMinX ?? 0,
            maxX: currentMaxX ?? 0,
            links: [],
          });
        }
        currentLineText = "";
        currentMinY = null;
        currentMaxY = null;
        currentMinX = null;
        currentMaxX = null;
        lastY = null;
      };

      for (const rawItem of content.items) {
        if (!rawItem || typeof rawItem !== "object" || !("str" in rawItem)) continue;
        const item = rawItem as PdfTextItem;
        const str = item.str ?? "";
        const x =
          Array.isArray(item.transform) && item.transform.length >= 6
            ? item.transform[4]
            : null;
        const y =
          Array.isArray(item.transform) && item.transform.length >= 6
            ? item.transform[5]
            : null;
        const h = typeof item.height === "number" && item.height > 0 ? item.height : 10;
        const w = typeof item.width === "number" && item.width > 0 ? item.width : str.length * 4;

        if (lastY !== null && y !== null && Math.abs(y - lastY) > 2.5) {
          flushLine();
        }

        if (str.length > 0) {
          const needsSpace =
            currentLineText.length > 0 &&
            !currentLineText.endsWith(" ") &&
            !str.startsWith(" ");
          currentLineText += (needsSpace ? " " : "") + str;

          if (y !== null) {
            currentMinY = currentMinY === null ? y : Math.min(currentMinY, y);
            currentMaxY = currentMaxY === null ? y + h : Math.max(currentMaxY, y + h);
          }
          if (x !== null) {
            currentMinX = currentMinX === null ? x : Math.min(currentMinX, x);
            currentMaxX = currentMaxX === null ? x + w : Math.max(currentMaxX, x + w);
          }
        }

        if (y !== null) {
          lastY = y;
        }

        if (item.hasEOL) {
          flushLine();
        }
      }
      flushLine();

      // Match /Subtype /Link annotations onto their corresponding lines
      const unmatchedLinks: string[] = [];
      for (const rawAnnot of rawAnnots as PdfAnnotation[]) {
        if (
          !rawAnnot ||
          rawAnnot.subtype !== "Link" ||
          typeof rawAnnot.url !== "string" ||
          !rawAnnot.url.trim()
        ) {
          continue;
        }
        const url = rawAnnot.url.trim();
        if (!/^(https?:\/\/|mailto:)/i.test(url)) continue;

        const rect = rawAnnot.rect;
        let bestLine: PdfLine | null = null;

        if (Array.isArray(rect) && rect.length === 4 && lines.length > 0) {
          const aMinX = Math.min(rect[0], rect[2]);
          const aMaxX = Math.max(rect[0], rect[2]);
          const aMinY = Math.min(rect[1], rect[3]);
          const aMaxY = Math.max(rect[1], rect[3]);
          const aMidY = (aMinY + aMaxY) / 2;

          let bestScore = Infinity;
          for (const candidate of lines) {
            const cMidY = (candidate.minY + candidate.maxY) / 2;
            const yOverlap =
              Math.min(aMaxY + 3, candidate.maxY + 3) -
              Math.max(aMinY - 3, candidate.minY - 3);
            const yDist = Math.abs(cMidY - aMidY);

            if (yOverlap > 0 || yDist <= 8) {
              // Prefer direct X overlap; fallback to nearest X distance on the same row
              const xOverlap =
                Math.min(aMaxX + 12, candidate.maxX + 12) -
                Math.max(aMinX - 12, candidate.minX - 12);
              const xPenalty =
                xOverlap > 0
                  ? 0
                  : Math.min(
                      Math.abs(aMinX - candidate.maxX),
                      Math.abs(candidate.minX - aMaxX)
                    ) * 0.05;
              const score = yDist + xPenalty;
              if (score < bestScore) {
                bestScore = score;
                bestLine = candidate;
              }
            }
          }
        }

        if (bestLine) {
          if (
            !bestLine.links.includes(url) &&
            !urlAlreadyVisibleInText(bestLine.text, url)
          ) {
            bestLine.links.push(url);
          }
        } else if (!unmatchedLinks.includes(url)) {
          unmatchedLinks.push(url);
        }
      }

      const renderedLines = lines.map((line) =>
        line.links.length > 0
          ? `${line.text} [link: ${line.links.join(" , ")}]`
          : line.text
      );
      if (unmatchedLinks.length > 0) {
        renderedLines.push(`Additional Links: ${unmatchedLinks.join(" , ")}`);
      }

      const joinedPage = renderedLines.join("\n").trim();
      if (joinedPage) {
        pageTexts.push(joinedPage);
      }
    }

    const combined = pageTexts.join("\n\n").trim();
    if (combined.length > 0) {
      return combined;
    }

    // Fallback to unpdf's default extractor
    const fallback = await extractText(new Uint8Array(buffer), { mergePages: true });
    return (fallback.text ?? "").trim();
  } finally {
    try {
      await pdf.destroy();
    } catch {
      // ignore cleanup errors
    }
  }
}

function decodeHtmlEntities(html: string): string {
  return html
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCharCode(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCharCode(parseInt(dec, 10)));
}

/**
 * Extracts text from a .docx buffer while preserving hyperlinks (<a href="...">).
 */
async function extractDocxText(buffer: Buffer): Promise<string> {
  const mammoth = await import("mammoth");
  const mod = mammoth.default ?? mammoth;
  const htmlResult = await mod.convertToHtml({ buffer });
  if (htmlResult?.value) {
    let text = htmlResult.value;
    // Preserve anchors cleanly before stripping tags
    text = text.replace(
      /<a\s+[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi,
      (_, href: string, innerHtml: string) => {
        const cleanAnchor = decodeHtmlEntities(innerHtml.replace(/<[^>]+>/g, "")).trim();
        const url = decodeHtmlEntities(href).trim();
        if (!url || /^(mailto:|#)/i.test(url) && cleanAnchor.includes(url.replace(/^mailto:/i, ""))) {
          return cleanAnchor;
        }
        if (cleanAnchor && !urlAlreadyVisibleInText(cleanAnchor, url)) {
          return `${cleanAnchor} [link: ${url}]`;
        }
        return cleanAnchor || url;
      }
    );
    text = text
      .replace(/<li[^>]*>/gi, "\n• ")
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<\/(p|div|h[1-6]|tr|li)>/gi, "\n")
      .replace(/<[^>]+>/g, " ");
    text = decodeHtmlEntities(text)
      .replace(/[ \t]+\n/g, "\n")
      .replace(/\n[ \t]+/g, "\n")
      .replace(/[ \t]{2,}/g, " ")
      .replace(/\n{3,}/g, "\n\n")
      .trim();
    if (text.length >= 20) {
      return text;
    }
  }

  const rawResult = await mod.extractRawText({ buffer });
  return (rawResult.value ?? "").replace(/\r\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
}

export async function POST(request: NextRequest) {
  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json(
      { error: "Expected multipart/form-data upload.", code: "BAD_REQUEST" },
      { status: 400 }
    );
  }

  const file = formData.get("file");
  if (!file || !(file instanceof File)) {
    return NextResponse.json(
      { error: "No file was uploaded.", code: "MISSING_FILE" },
      { status: 400 }
    );
  }

  if (file.size === 0) {
    return NextResponse.json(
      { error: "The uploaded file is empty.", code: "EMPTY_FILE" },
      { status: 400 }
    );
  }

  if (file.size > MAX_FILE_SIZE_BYTES) {
    return NextResponse.json(
      {
        error: "File is too large (max 5 MB). Please upload a smaller PDF/DOCX or paste your resume text.",
        code: "FILE_TOO_LARGE",
      },
      { status: 413 }
    );
  }

  const fileName = file.name || "resume";
  const ext = fileName.includes(".")
    ? fileName.split(".").pop()?.toLowerCase() ?? ""
    : "";

  try {
    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    let extractedText = "";

    if (ext === "pdf" || file.type === "application/pdf") {
      extractedText = await extractPdfText(buffer);
      if (extractedText.replace(/\s+/g, "").length < 20) {
        return NextResponse.json(
          {
            error:
              "Could not extract selectable text from this PDF (it may be a scanned/image-only PDF). Please paste your resume text directly or export a text-based PDF/DOCX.",
            code: "UNREADABLE_PDF",
          },
          { status: 422 }
        );
      }
    } else if (
      ext === "docx" ||
      file.type ===
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    ) {
      extractedText = await extractDocxText(buffer);
      if (extractedText.replace(/\s+/g, "").length < 20) {
        return NextResponse.json(
          {
            error: "The uploaded DOCX file appears empty or contains no readable text.",
            code: "EMPTY_DOCX",
          },
          { status: 422 }
        );
      }
    } else if (ext === "doc" || file.type === "application/msword") {
      return NextResponse.json(
        {
          error:
            "Legacy binary .doc files are not supported. Please save your resume as .pdf, .docx, or .txt, or paste the text directly.",
          code: "UNSUPPORTED_DOC",
        },
        { status: 415 }
      );
    } else if (SUPPORTED_TEXT_EXTS.has(ext) || file.type.startsWith("text/")) {
      extractedText = buffer.toString("utf8").replace(/\0/g, "").trim();
    } else {
      return NextResponse.json(
        {
          error: `Unsupported file type ".${ext || "unknown"}". Please upload a .pdf, .docx, .txt, or .md file.`,
          code: "UNSUPPORTED_TYPE",
        },
        { status: 415 }
      );
    }

    return NextResponse.json(
      {
        text: extractedText,
        fileName,
        length: extractedText.length,
      },
      { status: 200 }
    );
  } catch (err) {
    console.error("[parse-file] Failed to extract text from file:", err);
    const msg = err instanceof Error ? err.message : "Failed to parse uploaded file.";
    return NextResponse.json(
      {
        error: `Could not read "${fileName}": ${msg}. Try pasting your resume text directly.`,
        code: "PARSE_ERROR",
      },
      { status: 422 }
    );
  }
}
