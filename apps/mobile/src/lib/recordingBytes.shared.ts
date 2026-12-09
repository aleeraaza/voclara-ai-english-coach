// File type helpers for recordings, shared by the native and web readers.
export type AudioExt = "m4a" | "aac" | "wav" | "webm";

const MIME: Record<AudioExt, string> = { m4a: "audio/mp4", aac: "audio/aac", wav: "audio/wav", webm: "audio/webm" };

export function audioExtension(uri: string, mime = ""): AudioExt {
  if (mime.includes("webm") || uri.endsWith(".webm")) return "webm";
  if (uri.endsWith(".aac")) return "aac";
  if (uri.endsWith(".wav")) return "wav";
  return "m4a";
}

export function audioMime(ext: AudioExt): string {
  return MIME[ext];
}
