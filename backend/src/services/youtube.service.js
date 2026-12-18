// services/youtube.service.js
import YTMusic from 'ytmusic-api';

const yt = new YTMusic();
let isInitialized = false;

/**
 * Ensures the YTMusic API is initialized.
 */
async function ensureInitialized() {
  if (!isInitialized) {
    try {
       await yt.initialize();
       isInitialized = true;
    } catch (err) {
       console.error("[YTMusic] Initialization failed:", err.message);
    }
  }
}

export async function getYTMusicClient() {
  await ensureInitialized();
  return yt;
}

/**
 * Searches YouTube Music for songs using ytmusic-api
 * @param {string} query 
 * @param {number} limit 
 * @returns {Promise<Array>}
 */
export const searchYouTubeMusic = async (query, limit = 30) => {
  try {
    await ensureInitialized();
    console.log(`[YTMusic] Searching for: "${query}" (limit: ${limit})`);
    
    // searchSongs returns highly accurate metadata
    const results = await yt.searchSongs(query);

    if (!results || !Array.isArray(results)) {
      return [];
    }

    // Normalize structure: { title, artist, album }
    const normalized = results.slice(0, limit).map(track => ({
      videoId: track.videoId,
      title: track.name, // ytmusic-api uses 'name' for track title in searchSongs
      artist: track.artists?.[0]?.name || "Unknown Artist",
      album: track.album?.name || null,
      imageUrl: track.thumbnails?.[track.thumbnails.length - 1]?.url || null, // Best quality thumbnail
      source: "youtube"
    }));

    // console.log(`[YTMusic] Found ${normalized.length} tracks.`);
    return normalized;
  } catch (error) {
    console.error("[YTMusic] Search failed:", error.message);
    return [];
  }
};

/**
 * Gets related tracks (Radio/Up Next) for a seed videoId
 * @param {string} videoId 
 * @param {number} limit 
 * @returns {Promise<Array>}
 */
export const getYouTubeMusicRelated = async (videoId, limit = 20) => {
  if (!videoId) return [];
  try {
    await ensureInitialized();
    const upNexts = await yt.getUpNexts(videoId);
    if (!Array.isArray(upNexts) || upNexts.length === 0) {
      return [];
    }

    return upNexts
      .filter((track) => track && track.videoId && track.videoId !== videoId)
      .slice(0, limit)
      .map((track) => ({
        externalId: `yt_${track.videoId}`,
        source: "youtube",
        title: track.title || "",
        artist: Array.isArray(track.artists)
          ? track.artists.map((a) => a?.name).filter(Boolean).join(", ")
          : track.artists?.name || "Unknown Artist",
        artistId: Array.isArray(track.artists)
          ? track.artists[0]?.artistId || ""
          : track.artists?.artistId || "",
        album: "",
        duration: Number(track.duration) || 0,
        imageUrl:
          Array.isArray(track.thumbnails) && track.thumbnails.length > 0
            ? track.thumbnails[track.thumbnails.length - 1]?.url || null
            : null,
      }));
  } catch (error) {
    console.error("[YTMusic] getUpNexts failed:", error.message);
    return [];
  }
};
