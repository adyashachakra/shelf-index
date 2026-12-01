import { clip } from '../evidence/normalize';

// Display labels for evidence in reports. Plain functions (no server-only code) so components and the report
// builder share one wording. The labels sent to Gemini in prompts (sourceLabel) are separate and unchanged.

/**
 * A YouTube video as evidence (V1.2 M2, E3): `YouTube video: "<title>" (<channel>)`.
 * A channel name on its own ("YouTube: Skincare Evidence") could read like a generic label, so the video's own
 * title is shown first. The title is clipped; a missing title or channel is left out rather than invented.
 */
export function youtubeVideoLabel(title: string, channel: string | undefined): string {
  const shownTitle = clip(title.trim(), 90);
  const shownChannel = (channel ?? '').trim();
  const head = shownTitle !== '' ? `YouTube video: "${shownTitle}"` : 'YouTube video';
  return shownChannel !== '' ? `${head} (${shownChannel})` : head;
}
