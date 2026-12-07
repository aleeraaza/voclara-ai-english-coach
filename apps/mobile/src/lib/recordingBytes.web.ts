// Web: the recorder gives a blob: URL, and browser Blobs support arrayBuffer().
import { audioExtension, type AudioExt } from "./recordingBytes.shared";

export { type AudioExt, audioExtension, audioMime } from "./recordingBytes.shared";

export async function recordingBytes(uri: string): Promise<{ body: ArrayBuffer; ext: AudioExt }> {
  const blob = await (await fetch(uri)).blob();
  return { body: await blob.arrayBuffer(), ext: audioExtension(uri, blob.type) };
}
