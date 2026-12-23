"use client";

import React, { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Volume2, VolumeX, Sparkles } from "lucide-react";
import type { Banner } from "@/types/vfc";

export function BannerCarousel({
  banners,
  onActionClick,
}: {
  banners: Banner[];
  onActionClick?: (link: string) => void;
}) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [audioUnlocked, setAudioUnlocked] = useState(false);
  const videoRefs = useRef<Record<number, HTMLVideoElement | null>>({});

  useEffect(() => {
    if (banners.length <= 1) return;
    const current = banners[activeIndex];
    // Give videos slightly longer time before auto-advancing
    const delay =
      current?.bannerType === "video" || current?.bannerType === "video_audio"
        ? 10000
        : 6000;

    const timer = setTimeout(() => {
      setActiveIndex((prev) => (prev + 1) % banners.length);
    }, delay);
    return () => clearTimeout(timer);
  }, [activeIndex, banners]);

  useEffect(() => {
    // Pause non-active videos, play active video respecting browser audio permission rules
    banners.forEach((b, idx) => {
      const vid = videoRefs.current[b.id];
      if (!vid) return;
      if (idx === activeIndex) {
        vid.muted = !(b.hasAudio && audioUnlocked);
        vid.play().catch(() => {
          vid.muted = true;
          vid.play().catch(() => {});
        });
      } else {
        vid.pause();
      }
    });
  }, [activeIndex, audioUnlocked, banners]);

  if (!banners || banners.length === 0) return null;

  const safeIndex = activeIndex % banners.length;
  const current = banners[safeIndex];

  const toggleVideoAudio = (e: React.MouseEvent, banner: Banner) => {
    e.stopPropagation();
    const nextUnlocked = !audioUnlocked;
    setAudioUnlocked(nextUnlocked);
    const vid = videoRefs.current[banner.id];
    if (vid) {
      vid.muted = !nextUnlocked;
      if (nextUnlocked) {
        vid.volume = 0.85;
        vid.play().catch(() => {});
      }
    }
  };

  return (
    <div className="relative overflow-hidden rounded-3xl shadow-lg border border-stone-200/70 dark:border-stone-800 bg-stone-900">
      <div className="relative min-h-[220px] sm:min-h-[280px] md:min-h-[330px] flex items-end">
        {/* Background Media */}
        {current.bannerType === "image" && current.mediaUrl && (
          <img
            src={current.mediaUrl}
            alt={current.heading}
            className="absolute inset-0 h-full w-full object-cover transition-all duration-700"
          />
        )}

        {(current.bannerType === "video" || current.bannerType === "video_audio") &&
          current.mediaUrl && (
            <video
              ref={(el) => {
                videoRefs.current[current.id] = el;
              }}
              src={current.mediaUrl}
              poster={current.posterUrl || undefined}
              playsInline
              loop
              muted={!(current.hasAudio && audioUnlocked)}
              autoPlay
              className="absolute inset-0 h-full w-full object-cover"
            />
          )}

        {current.bannerType === "text" && (
          <div
            className={`absolute inset-0 bg-gradient-to-br ${
              current.bgGradient || "from-orange-600 via-red-600 to-stone-950"
            }`}
          />
        )}

        {/* Dark readability gradient overlay */}
        <div
          className={`absolute inset-0 ${
            current.bannerType === "text"
              ? "bg-black/15"
              : "bg-gradient-to-t from-black/85 via-black/45 to-black/15"
          }`}
        />

        {/* Audio Permission Toggle for Video w/ Audio */}
        {(current.bannerType === "video_audio" || current.hasAudio) && (
          <button
            type="button"
            onClick={(e) => toggleVideoAudio(e, current)}
            className="absolute top-3.5 right-3.5 z-20 inline-flex items-center gap-1.5 rounded-full bg-black/70 hover:bg-black/85 backdrop-blur-md px-3 py-1.5 text-xs font-bold text-white border border-white/20 transition cursor-pointer"
          >
            {audioUnlocked ? (
              <>
                <Volume2 className="h-3.5 w-3.5 text-orange-400" />
                <span>Audio On</span>
              </>
            ) : (
              <>
                <VolumeX className="h-3.5 w-3.5 text-stone-300" />
                <span>Tap for Sound</span>
              </>
            )}
          </button>
        )}

        {/* Content Overlay */}
        <div className="relative z-10 w-full p-5 sm:p-7 md:p-9 max-w-2xl">
          {current.promoBadge && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-orange-500 px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-white shadow-sm">
              <Sparkles className="h-3 w-3" />
              {current.promoBadge}
            </span>
          )}
          <h2 className="mt-2.5 text-xl sm:text-2xl md:text-3xl font-black tracking-tight text-white leading-snug drop-shadow">
            {current.heading}
          </h2>
          {current.description && (
            <p className="mt-1.5 text-xs sm:text-sm text-stone-200 line-clamp-2 max-w-xl">
              {current.description}
            </p>
          )}
          {current.buttonText && (
            <button
              type="button"
              onClick={() => onActionClick?.(current.buttonLink || "#menu-section")}
              className="mt-4 inline-flex items-center gap-2 rounded-xl bg-white hover:bg-orange-50 px-4 py-2.5 text-xs sm:text-sm font-extrabold text-orange-600 shadow-md transition active:scale-95 cursor-pointer"
            >
              {current.buttonText}
            </button>
          )}
        </div>

        {/* Prev / Next arrows on desktop/tablet */}
        {banners.length > 1 && (
          <>
            <button
              type="button"
              aria-label="Previous banner"
              onClick={() =>
                setActiveIndex((prev) => (prev - 1 + banners.length) % banners.length)
              }
              className="hidden sm:flex absolute left-3 top-1/2 -translate-y-1/2 z-20 h-9 w-9 items-center justify-center rounded-full bg-black/50 hover:bg-black/75 text-white backdrop-blur-sm transition cursor-pointer"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <button
              type="button"
              aria-label="Next banner"
              onClick={() => setActiveIndex((prev) => (prev + 1) % banners.length)}
              className="hidden sm:flex absolute right-3 top-1/2 -translate-y-1/2 z-20 h-9 w-9 items-center justify-center rounded-full bg-black/50 hover:bg-black/75 text-white backdrop-blur-sm transition cursor-pointer"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          </>
        )}

        {/* Dots Indicator */}
        {banners.length > 1 && (
          <div className="absolute bottom-3.5 right-4 z-20 flex items-center gap-1.5">
            {banners.map((b, idx) => (
              <button
                key={b.id}
                type="button"
                aria-label={`Slide ${idx + 1}`}
                onClick={() => setActiveIndex(idx)}
                className={`h-2 rounded-full transition-all cursor-pointer ${
                  idx === safeIndex ? "w-6 bg-orange-500" : "w-2 bg-white/55 hover:bg-white"
                }`}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
