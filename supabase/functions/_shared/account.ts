// Account deletion (Google Play requires it in the app). Database rows cascade from
// auth.users (users -> attempts, weaknesses, roadmaps, placement answers ...), but Storage
// files do not, so the user's speaking recordings are removed first.

/** The slice of the Storage API this needs, so tests can pass a fake. */
export interface AudioBucket {
  list(prefix: string, options: { limit: number; offset: number }): Promise<{ data: { name: string }[] | null; error: unknown }>;
  remove(paths: string[]): Promise<{ error: unknown }>;
}

const PAGE = 100;

/** Deletes every file under "<userId>/" and returns how many were removed. */
export async function removeUserAudio(bucket: AudioBucket, userId: string): Promise<number> {
  let removed = 0;
  // Always read the first page: removing files shifts the rest forward.
  for (let round = 0; round < 200; round++) {
    const { data, error } = await bucket.list(userId, { limit: PAGE, offset: 0 });
    if (error) throw error;
    const names = (data ?? []).map((f) => f.name).filter((n) => n && n !== ".emptyFolderPlaceholder");
    if (names.length === 0) break;
    const { error: rmErr } = await bucket.remove(names.map((n) => `${userId}/${n}`));
    if (rmErr) throw rmErr;
    removed += names.length;
    if (names.length < PAGE) break;
  }
  return removed;
}
