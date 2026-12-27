"use client";

import { useState, useRef } from "react";
import { FileText, FileUp, Loader2, X } from "lucide-react";
import { cn, looksLikeRawBinaryOrPdfSyntax } from "@/lib/utils";
import { Textarea } from "@/components/ui/textarea";

interface ResumeInputProps {
  value: string;
  onChange: (text: string) => void;
  className?: string;
}

export default function ResumeInput({ value, onChange, className }: ResumeInputProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [isParsingFile, setIsParsingFile] = useState(false);
  const [fileError, setFileError] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);
  const MAX_CHARS = 12000;

  const handleFile = async (file: File) => {
    setFileError("");
    const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
    const isPlainText =
      ext === "txt" || ext === "md" || ext === "csv" || file.type.startsWith("text/");

    if (isPlainText) {
      try {
        const text = await file.text();
        if (looksLikeRawBinaryOrPdfSyntax(text)) {
          setFileError(
            `"${file.name}" appears to contain raw PDF/binary bytes rather than plain text.`
          );
          return;
        }
        onChange(text.slice(0, MAX_CHARS));
      } catch {
        setFileError(`Could not read "${file.name}".`);
      }
      return;
    }

    setIsParsingFile(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/parse-file", { method: "POST", body: formData });
      const data = await res.json();
      if (!res.ok) {
        setFileError(data?.error || `Failed to extract text from "${file.name}".`);
        return;
      }
      if (typeof data?.text === "string" && data.text.trim()) {
        onChange(data.text.slice(0, MAX_CHARS));
      } else {
        setFileError(`No readable text was found inside "${file.name}".`);
      }
    } catch {
      setFileError(`Could not parse "${file.name}". Please paste your resume text.`);
    } finally {
      setIsParsingFile(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) void handleFile(file);
  };

  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (file) void handleFile(file);
  };

  const charCount = value.length;
  const charPercent = Math.min((charCount / MAX_CHARS) * 100, 100);

  return (
    <div className={cn("space-y-3", className)}>
      <div className="flex items-center justify-between">
        <label className="flex items-center gap-2 text-sm font-semibold">
          <FileText className="h-4 w-4 text-primary" />
          Your Resume
        </label>
        {value && (
          <button
            type="button"
            id="clear-resume"
            onClick={() => onChange("")}
            className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors"
          >
            <X className="h-3 w-3" /> Clear
          </button>
        )}
      </div>

      {/* Drop zone */}
      <div
        className={cn(
          "rounded-xl border border-dashed transition-all bg-[#121216]",
          isDragging
            ? "border-white/40 bg-white/[0.04] scale-[1.01]"
            : "border-white/10 hover:border-white/20",
        )}
        onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
      >
        <Textarea
          id="resume-textarea"
          value={value}
          onChange={(e) => onChange(e.target.value.slice(0, MAX_CHARS))}
          placeholder="Paste your resume here (plain text)...

Or drag & drop a .txt, .pdf, or .docx file above."
          className="min-h-[300px] border-0 bg-transparent text-zinc-100 placeholder:text-zinc-500 resize-none focus-visible:ring-0 font-mono text-sm leading-relaxed rounded-xl"
          aria-label="Resume text input"
        />
      </div>

      {/* Footer: char count + upload */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 flex-1">
          <div className="h-1 flex-1 rounded-full bg-muted overflow-hidden">
            <div
              className={cn(
                "h-full rounded-full transition-all duration-300",
                charPercent > 90 ? "bg-blue-500" : "bg-primary/60"
              )}
              style={{ width: `${charPercent}%` }}
            />
          </div>
          <span className="text-xs text-muted-foreground whitespace-nowrap">
            {charCount.toLocaleString()} / {MAX_CHARS.toLocaleString()}
          </span>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept=".txt,.pdf,.docx,.md"
          onChange={handleFileInput}
          className="hidden"
          id="resume-file-input"
          aria-label="Upload resume file"
        />
        <button
          type="button"
          id="upload-resume-btn"
          disabled={isParsingFile}
          onClick={() => fileInputRef.current?.click()}
          className="flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg bg-primary/10 text-primary hover:bg-primary/20 border border-primary/20 transition-all disabled:opacity-50"
        >
          {isParsingFile ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <FileUp className="h-3.5 w-3.5" />
          )}
          {isParsingFile ? "Extracting…" : "Upload File"}
        </button>
      </div>

      {fileError && (
        <p role="alert" className="text-xs text-rose-400">
          {fileError}
        </p>
      )}

      {/* Upload hint */}
      <p className="text-xs text-muted-foreground">
        Supports .pdf, .docx, .txt, and .md resume uploads.
      </p>
    </div>
  );
}
