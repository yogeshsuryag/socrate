import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";

export interface YouTubePlayerHandle {
  getCurrentTime: () => number;
  seekTo: (seconds: number) => void;
}

declare global {
  interface Window {
    YT?: {
      Player: new (
        element: HTMLElement | string,
        options: {
          videoId: string;
          playerVars?: Record<string, string | number>;
          events?: {
            onReady?: (e: { target: YTPlayerInstance }) => void;
            onStateChange?: (e: { data: number }) => void;
          };
        }
      ) => YTPlayerInstance;
    };
    onYouTubeIframeAPIReady?: () => void;
  }
}

interface YTPlayerInstance {
  getCurrentTime: () => number;
  seekTo: (seconds: number, allowSeekAhead?: boolean) => void;
  playVideo: () => void;
  loadVideoById: (videoId: string, startSeconds?: number) => void;
  destroy: () => void;
}

let ytApiPromise: Promise<void> | null = null;

function loadYouTubeApi(): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve();
  if (window.YT?.Player) return Promise.resolve();
  if (!ytApiPromise) {
    ytApiPromise = new Promise<void>((resolve) => {
      const prev = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => {
        prev?.();
        resolve();
      };
      const script = document.createElement("script");
      script.src = "https://www.youtube.com/iframe_api";
      script.async = true;
      script.onerror = () => resolve();
      document.head.appendChild(script);
    });
  }
  return ytApiPromise;
}

interface YouTubePlayerProps {
  videoId: string;
  title: string;
  onTimeTick?: (seconds: number) => void;
}

export const YouTubePlayer = forwardRef<YouTubePlayerHandle, YouTubePlayerProps>(
  ({ videoId, title, onTimeTick }, ref) => {
    const containerRef = useRef<HTMLDivElement | null>(null);
    const playerRef = useRef<YTPlayerInstance | null>(null);
    const currentVideoRef = useRef<string>(videoId);
    const [apiReady, setApiReady] = useState(false);

    useImperativeHandle(ref, () => ({
      getCurrentTime: () => {
        try {
          return Math.floor(playerRef.current?.getCurrentTime?.() ?? 0);
        } catch {
          return 0;
        }
      },
      seekTo: (seconds: number) => {
        try {
          if (playerRef.current?.seekTo) {
            playerRef.current.seekTo(seconds, true);
            playerRef.current.playVideo?.();
          }
        } catch {
          // ignore if player not ready yet
        }
      },
    }));

    useEffect(() => {
      let mounted = true;
      loadYouTubeApi().then(() => {
        if (!mounted || !window.YT?.Player || !containerRef.current) return;
        setApiReady(true);

        if (playerRef.current) {
          if (currentVideoRef.current !== videoId) {
            currentVideoRef.current = videoId;
            playerRef.current.loadVideoById(videoId, 0);
          }
          return;
        }

        currentVideoRef.current = videoId;
        const mountEl = document.createElement("div");
        mountEl.className = "size-full";
        containerRef.current.innerHTML = "";
        containerRef.current.appendChild(mountEl);

        playerRef.current = new window.YT.Player(mountEl, {
          videoId,
          playerVars: {
            rel: 0,
            modestbranding: 1,
            playsinline: 1,
          },
        });
      });

      return () => {
        mounted = false;
      };
    }, [videoId]);

    useEffect(() => {
      if (!onTimeTick) return;
      const id = window.setInterval(() => {
        try {
          const t = playerRef.current?.getCurrentTime?.();
          if (typeof t === "number" && !Number.isNaN(t)) {
            onTimeTick(Math.floor(t));
          }
        } catch {
          // ignore
        }
      }, 1000);
      return () => window.clearInterval(id);
    }, [onTimeTick]);

    useEffect(() => {
      return () => {
        try {
          playerRef.current?.destroy?.();
        } catch {
          // ignore
        }
        playerRef.current = null;
      };
    }, []);

    return (
      <div className="relative aspect-video w-full overflow-hidden rounded-lg border border-border bg-foreground/95">
        <div ref={containerRef} className={apiReady ? "size-full" : "hidden"} />
        {!apiReady && (
          <iframe
            className="size-full"
            src={`https://www.youtube-nocookie.com/embed/${videoId}?rel=0&enablejsapi=1`}
            title={title}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
          />
        )}
      </div>
    );
  }
);
YouTubePlayer.displayName = "YouTubePlayer";
