import { getYTMusicClient } from './youtube.service.js';
import { cleanMusicTitle, cleanArtistName } from '../utils/cleaners.js';

const PLAYLIST_ID_REGEX = /^[A-Za-z0-9_-]{10,}$/;
const MAX_PLAYLIST_ITEMS = 100;

/**
 * Normalizes YouTube Music URLs to standard YouTube Playlist URLs
 */
export function normalizeYoutubeUrl(url) {
    if (url.includes('music.youtube.com/playlist?list=')) {
        return url.replace('music.youtube.com', 'youtube.com');
    }
    return url;
}

/**
 * Extracts a YouTube playlist ID from a URL or bare ID.
 */
export function extractPlaylistId(input) {
    if (!input || typeof input !== 'string') return null;
    const trimmed = input.trim();
    if (PLAYLIST_ID_REGEX.test(trimmed)) return trimmed;
    try {
        const parsed = new URL(trimmed);
        const listId = parsed.searchParams.get('list');
        if (listId && PLAYLIST_ID_REGEX.test(listId)) return listId;
    } catch {
        // Not a valid URL
    }
    return null;
}

/**
 * Extracts playlist metadata and tracks from a public YouTube/YouTube Music playlist URL or ID using ytmusic-api
 */
export async function getYoutubePlaylistTracks(playlistUrl) {
    const url = normalizeYoutubeUrl(playlistUrl);
    console.log(`[YoutubeImport] Extracting from: ${url}...`);

    const listId = extractPlaylistId(url);
    try {
        if (!listId) {
            throw new Error('Invalid YouTube Playlist URL or ID');
        }
        if (listId.startsWith('RD')) {
            throw new Error('This YouTube URL appears to be a "Mix" or "Radio" list. Please use a standard Playlist (list=PL...) for best results.');
        }

        const yt = await getYTMusicClient();
        const [playlist, videos] = await Promise.all([
            yt.getPlaylist(listId),
            yt.getPlaylistVideos(listId),
        ]);

        const title = playlist?.name || 'YouTube Playlist';
        const description = `Imported from YouTube: ${url}`;
        const thumbs = playlist?.thumbnails;
        const artworkUrl = thumbs?.length ? thumbs[thumbs.length - 1]?.url || thumbs[0]?.url || null : null;

        const tracks = (Array.isArray(videos) ? videos : [])
            .slice(0, MAX_PLAYLIST_ITEMS)
            .filter(item => {
                if (!item || !item.name) return false;
                if (item.name === '[Private video]' || item.name === '[Deleted video]') return false;
                return true;
            })
            .map(item => {
                try {
                    const itemThumbs = item.thumbnails;
                    return {
                        sourceTrackId: item.videoId || `${item.name}::${item.artist?.name || ''}`,
                        title: cleanMusicTitle(item.name),
                        artist: cleanArtistName(item.artist?.name || 'Unknown Artist'),
                        duration: item.duration || 0,
                        originalThumb: itemThumbs?.length ? itemThumbs[itemThumbs.length - 1]?.url || itemThumbs[0]?.url || null : null
                    };
                } catch (e) {
                    console.error('[YoutubeImport] Error parsing single item:', e.message);
                    return null;
                }
            })
            .filter(Boolean);

        return { youtubeId: listId, title, description, tracks, artworkUrl };
    } catch (error) {
        console.error('[YoutubeImport] Extraction error:', error.message);
        if (url.includes('list=RD') || listId?.startsWith('RD')) {
            throw new Error('This YouTube URL appears to be a "Mix" or "Radio" list. Please use a standard Playlist (list=PL...) for best results.');
        }
        throw new Error(`Unable to import YouTube playlist: ${error.message}`);
    }
}
