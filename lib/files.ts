export const MAX_IMAGE_BYTES = 1_500_000;
export const MAX_TEXT_BYTES = 200_000;
export const MAX_FILES = 6;

export type FileKind = "image" | "text" | "binary" | "too-big";

const TEXT_EXT = /\.(md|txt|csv|json|ts|tsx|js|jsx|py|css|html|rs|go|sql|yml|yaml)$/i;
const IMAGE_MIME = /^image\/(png|jpeg|gif|webp)$/;

export function classifyFile(mime: string, name: string, size: number): FileKind {
  if (mime.startsWith("image/")) {
    if (!IMAGE_MIME.test(mime)) return "binary";
    if (size > MAX_IMAGE_BYTES) return "too-big";
    return "image";
  }
  const text = mime.startsWith("text/") || mime === "application/json" || TEXT_EXT.test(name);
  if (text) {
    if (size > MAX_TEXT_BYTES) return "too-big";
    return "text";
  }
  if (size > 8_000_000) return "too-big";
  return "binary";
}
