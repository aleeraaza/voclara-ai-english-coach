// Shares a rendered card as an image (WhatsApp, Instagram ...) where the platform can, and
// falls back to plain text (web, or if capturing fails).
import * as Sharing from "expo-sharing";
import type { ComponentRef, RefObject } from "react";
import { Platform, Share, View } from "react-native";
import { captureRef } from "react-native-view-shot";

export async function shareCard(ref: RefObject<ComponentRef<typeof View> | null>, text: string): Promise<void> {
  if (Platform.OS !== "web" && ref.current && (await Sharing.isAvailableAsync())) {
    try {
      const uri = await captureRef(ref, { format: "png", quality: 0.95, result: "tmpfile" });
      await Sharing.shareAsync(uri, { mimeType: "image/png", dialogTitle: text, UTI: "public.png" });
      return;
    } catch {
      // fall through to text
    }
  }
  await shareText(text);
}

export async function shareText(text: string): Promise<void> {
  await Share.share({ message: text });
}
