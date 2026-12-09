// Reads a finished recording as bytes for upload. React Native's Blob has no arrayBuffer(),
// so on Android/iOS the file is read with expo-file-system. (Web: recordingBytes.web.ts.)
import { File } from "expo-file-system";

import { audioExtension, type AudioExt } from "./recordingBytes.shared";

export { type AudioExt, audioExtension, audioMime } from "./recordingBytes.shared";

export async function recordingBytes(uri: string): Promise<{ body: ArrayBuffer; ext: AudioExt }> {
  const body = await new File(uri).arrayBuffer();
  return { body, ext: audioExtension(uri) };
}
