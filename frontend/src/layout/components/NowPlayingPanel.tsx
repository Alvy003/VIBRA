import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Music2 } from "lucide-react";
import { usePlayerStore } from "@/stores/usePlayerStore";
import { useLyricsStore } from "@/stores/useLyricsStore";
import { useDominantColor } from "@/hooks/useDominantColor";
import { axiosInstance } from "@/lib/axios";
import { ScrollArea } from "@/components/ui/scroll-area";
import LikeButton from "@/pages/home/components/LikeButton";

const NowPlayingPanel = () => {
  const navigate = useNavigate();
  const { currentSong } = usePlayerStore();
  const { syncedLyrics, plainLyrics, hasLyrics } = useLyricsStore();
  const dominantColor = useDominantColor(currentSong?.imageUrl || undefined);
  const [artistImageUrl, setArtistImageUrl] = useState<string | null>(null);

  useEffect(() => {
    setArtistImageUrl(null);
    if (!currentSong?.artist) return;
    const primaryArtist = currentSong.artist.split(/,|&|feat\.|ft\./i)[0].trim();
    if (!primaryArtist) return;

    let cancelled = false;
    axiosInstance
      .get(`/stream/artists/search?name=${encodeURIComponent(primaryArtist)}`)
      .then((res) => {
        if (!cancelled && res.data?.imageUrl) {
          setArtistImageUrl(res.data.imageUrl);
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [currentSong?.artist]);

  if (!currentSong) {
    return (
      <div className="h-full flex flex-col items-center justify-center p-6 text-center text-vibra-secondary">
        <Music2 className="size-10 mb-3 opacity-40" />
        <p className="text-sm font-medium text-zinc-300">Nothing playing</p>
        <p className="text-xs text-vibra-muted mt-1">
          Play a track to see song details, lyrics preview, and artist info.
        </p>
      </div>
    );
  }

  const previewLines: string[] =
    syncedLyrics && syncedLyrics.length > 0
      ? syncedLyrics.slice(0, 4).map((l) => l.text).filter(Boolean)
      : plainLyrics
      ? plainLyrics.split("\n").filter(Boolean).slice(0, 4)
      : [];

  return (
    <ScrollArea className="h-full">
      <div className="px-4 pb-4 pt-1 space-y-4">
        {/* Cover Art */}
        <div className="w-full aspect-square rounded-lg overflow-hidden shadow-lg bg-zinc-800">
          <img
            src={currentSong.imageUrl || undefined}
            alt={currentSong.title}
            className="w-full h-full object-cover"
          />
        </div>

        {/* Title, Artist & Like */}
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <h3 className="text-base font-bold text-white truncate">
              {currentSong.title}
            </h3>
            <p className="text-sm text-vibra-secondary truncate">
              {currentSong.artist}
            </p>
          </div>
          <LikeButton song={currentSong} />
        </div>

       {/* Lyrics Preview Card */}
        {hasLyrics && previewLines.length > 0 && (
          <div
            className="group/lyrics rounded-lg p-4 flex flex-col gap-3 relative overflow-hidden"
        style={{
          background: `
            linear-gradient(to bottom, ${dominantColor}, #000 140%)
          `,
        }}
      >
            <div className="absolute inset-0 bg-black/35 pointer-events-none" />

            <div className="relative z-10 flex items-center justify-between">
              <span className="text-sm font-bold text-white">
                Lyrics preview
              </span>
            </div>

            <div className="relative z-10 space-y-2">
            {previewLines.map((line, i) => (
              <p
                key={i}
                className="text-[15px] font-semibold leading-snug line-clamp-2 transition-colors duration-500"
                style={{
                  color: `color-mix(in oklch, ${dominantColor} 38%, #ffffff)`,
                }}
              >
                {line}
              </p>
            ))}
            </div>


            <button
              onClick={() => navigate("/lyrics")}
              className="relative z-10 self-start px-3.5 py-1.5 rounded-full bg-white text-black text-xs font-semibold transition-transform duration-200 ease-out hover:scale-105"
            >
              Show lyrics
            </button>
          </div>
        )}

        {/* About the Artist Card (matching mobile FullScreenPlayer) */}
        <div className="rounded-lg bg-zinc-800/60 overflow-hidden">
          <div className="relative h-40 w-full overflow-hidden bg-vibra-bg">
            <img
              src={artistImageUrl || currentSong.imageUrl || undefined}
              alt={currentSong.artist}
              className="w-full h-full object-cover opacity-65"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-vibra-bg via-vibra-bg/30 to-transparent" />
            <span className="absolute top-3 left-3 text-sm font-bold text-white drop-shadow">
              About the artist
            </span>
          </div>
          <div className="p-4 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-bold text-white truncate">
                {currentSong.artist.split(",")[0].trim()}
              </p>
              <button
                onClick={() =>
                  navigate(`/search?q=${encodeURIComponent(currentSong.artist.split(",")[0].trim())}`)
                }
                className="px-3 py-1 rounded-full border border-white/25 text-xs font-semibold text-white hover:border-white hover:scale-105 transition-all shrink-0"
              >
                Explore
              </button>
            </div>
            <p className="text-xs text-vibra-secondary line-clamp-2">
              {currentSong.artist}
            </p>
          </div>
        </div>
      </div>
    </ScrollArea>
  );
};

export default NowPlayingPanel;
