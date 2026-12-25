// One rule for counting sources, used everywhere a report states how many sources stand behind something.
//
// An independent source is a separate author or site:
//  - a YouTube video and every comment under it are one source; two videos from the same channel are one source;
//  - a Reddit thread and its comments are one source;
//  - any other page counts by its site, so two pages of one site are one source.
// Counts are shown as "X excerpts from Y independent sources", so an excerpt count and a source count can
// never be read as two different numbers for the same thing.

import type { EvidenceItem } from '../types';

function host(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '').toLowerCase();
  } catch {
    return url.toLowerCase();
  }
}

/** The video a YouTube item belongs to: the "v" parameter of its own (video) or parent (comment) address. */
function videoKey(item: EvidenceItem): string {
  const url = item.kind === 'youtube_comment' ? item.sourceUrl || item.url : item.url || item.sourceUrl;
  try {
    const u = new URL(url);
    return u.searchParams.get('v') ?? `${u.hostname}${u.pathname}`;
  } catch {
    return url;
  }
}

/**
 * The key two items share exactly when they come from the same independent source. `channelOfVideo` maps a
 * video key to its channel, so that a comment (which does not carry the channel) joins its video's author.
 */
export function independentSourceKey(item: EvidenceItem, channelOfVideo: Map<string, string> = new Map()): string {
  if (item.kind === 'youtube_video' || item.kind === 'youtube_comment') {
    const video = videoKey(item);
    const channel = (item.kind === 'youtube_video' ? item.channel : undefined) ?? channelOfVideo.get(video);
    return channel ? `yt-channel:${channel.trim().toLowerCase()}` : `yt-video:${video}`;
  }
  if (item.kind === 'discussion') return `thread:${(item.sourceUrl || item.url).replace(/[?#].*$/, '').replace(/\/$/, '').toLowerCase()}`;
  return `site:${host(item.url || item.sourceUrl)}`;
}

function channelIndex(items: readonly EvidenceItem[]): Map<string, string> {
  const out = new Map<string, string>();
  for (const item of items) if (item.kind === 'youtube_video' && item.channel) out.set(videoKey(item), item.channel);
  return out;
}

export interface SourceTally {
  excerpts: number;
  sources: number;
}

/** Excerpts and independent sources among `items`. `all` (default: `items`) is used only to find video channels. */
export function tallyItems(items: readonly EvidenceItem[], all: readonly EvidenceItem[] = items): SourceTally {
  const channels = channelIndex(all);
  const unique = [...new Map(items.map((i) => [i.id, i])).values()];
  return { excerpts: unique.length, sources: new Set(unique.map((i) => independentSourceKey(i, channels))).size };
}

/** Excerpts and independent sources behind a list of evidence ids. Ids that are not evidence items (Gemini answers) are ignored. */
export function sourceTally(ids: readonly string[], evidence: readonly EvidenceItem[]): SourceTally {
  const byId = new Map(evidence.map((e) => [e.id, e]));
  const items = [...new Set(ids)].map((id) => byId.get(id)).filter((e): e is EvidenceItem => e !== undefined);
  return tallyItems(items, evidence);
}

/** "2 excerpts from 1 independent source", or "3 independent sources" when every excerpt is its own source. */
export function tallyText({ excerpts, sources }: SourceTally): string {
  const src = `${sources} independent source${sources === 1 ? '' : 's'}`;
  if (excerpts === sources) return src;
  return `${excerpts} excerpt${excerpts === 1 ? '' : 's'} from ${src}`;
}

export const AUDIENCE_KINDS: ReadonlySet<EvidenceItem['kind']> = new Set(['discussion', 'review', 'youtube_video', 'youtube_comment']);
