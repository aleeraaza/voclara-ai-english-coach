/**
 * Share a graded result: the server-made card image (PNG with the band and the
 * Play Store link) through the Android share sheet, or plain text when the
 * image cannot be fetched (offline, web, sharing unavailable).
 *
 * expo-sharing is native. It is loaded only when the learner taps Share, so an
 * APK built before it was added still opens the result screens (and shares
 * text) instead of crashing with "Cannot find native module 'ExpoSharing'".
 */
import { Platform, Share } from 'react-native';

import { API_URL, tokens } from './api/client';
import { shareResultMessage } from './links';

export async function shareResult(sessionId: string, band: number, mock: boolean): Promise<void> {
  if (Platform.OS !== 'web') {
    try {
      const Sharing = await import('expo-sharing');
      const { File, Paths } = await import('expo-file-system');
      const token = await tokens.getAccessToken();
      if (token && (await Sharing.isAvailableAsync())) {
        const destination = new File(Paths.cache, `voclara-result-${sessionId}.png`);
        const file = await File.downloadFileAsync(`${API_URL}/api/v1/sessions/${sessionId}/share-card.png`, destination, {
          headers: { Authorization: `Bearer ${token}` },
          idempotent: true,
        });
        await Sharing.shareAsync(file.uri, { mimeType: 'image/png', dialogTitle: 'Share your result' });
        return;
      }
    } catch {
      // Missing native module, offline or no grade yet: share text instead.
    }
  }
  await Share.share({ message: shareResultMessage(band, mock) });
}
