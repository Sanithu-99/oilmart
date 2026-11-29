"use client";

import { useEffect, useRef } from "react";

type ViewportVideoProps = {
  src: string;
  poster: string;
  className?: string;
  playbackRate?: number;
  introPlaybackRate?: number;
  introDuration?: number;
  paused?: boolean;
  playRequest?: number;
  onPlayingChange?: (playing: boolean) => void;
  onError?: () => void;
};

function resolvePlaybackRate(currentTime: number, playbackRate: number, introPlaybackRate: number, introDuration: number) {
  if (introDuration <= 0 || introPlaybackRate === playbackRate || currentTime >= introDuration) return playbackRate;
  const progress = Math.max(0, Math.min(1, currentTime / introDuration));
  const easedProgress = progress * progress * (3 - 2 * progress);
  return introPlaybackRate + (playbackRate - introPlaybackRate) * easedProgress;
}

export function ViewportVideo({
  src,
  poster,
  className,
  playbackRate = 1,
  introPlaybackRate = playbackRate,
  introDuration = 0,
  paused = false,
  playRequest = 0,
  onPlayingChange,
  onError,
}: ViewportVideoProps) {
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    let visible = false;
    video.defaultPlaybackRate = playbackRate;
    video.playbackRate = resolvePlaybackRate(video.currentTime, playbackRate, introPlaybackRate, introDuration);

    const loadVideo = () => {
      if (video.getAttribute("src") === src) return;
      video.src = src;
      video.load();
    };

    const updatePlayback = () => {
      if (!visible || paused || document.hidden || motion.matches || connection?.saveData) {
        video.pause();
        return;
      }
      loadVideo();
      void video.play().catch(() => undefined);
    };
    const observer = "IntersectionObserver" in window ? new IntersectionObserver((entries) => {
      visible = entries[0]?.isIntersecting ?? false;
      updatePlayback();
    }, { threshold: 0.01 }) : null;
    if (observer) observer.observe(video);
    else { visible = true; updatePlayback(); }
    document.addEventListener("visibilitychange", updatePlayback);
    motion.addEventListener("change", updatePlayback);
    return () => {
      observer?.disconnect();
      document.removeEventListener("visibilitychange", updatePlayback);
      motion.removeEventListener("change", updatePlayback);
      video.pause();
    };
  }, [introDuration, introPlaybackRate, playbackRate, paused, playRequest, src]);

  return <video
      ref={videoRef}
      className={className}
      muted
      loop
      playsInline
      preload="none"
      poster={poster}
      data-src={src}
      tabIndex={-1}
      aria-hidden="true"
      onPlaying={() => onPlayingChange?.(true)}
      onPause={() => onPlayingChange?.(false)}
      onError={onError}
      onLoadedMetadata={(event) => {
        event.currentTarget.defaultPlaybackRate = playbackRate;
        event.currentTarget.playbackRate = resolvePlaybackRate(event.currentTarget.currentTime, playbackRate, introPlaybackRate, introDuration);
      }}
      onTimeUpdate={(event) => {
        event.currentTarget.playbackRate = resolvePlaybackRate(event.currentTarget.currentTime, playbackRate, introPlaybackRate, introDuration);
      }}
    />;
}
