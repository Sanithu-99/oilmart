"use client";

import { useEffect, useState, type CSSProperties } from "react";
import { Pause, Play } from "lucide-react";
import type { StoreLocale } from "@/lib/i18n/config";
import { ViewportVideo } from "./viewport-video";

const controlStyle: CSSProperties = { display: "inline-flex", alignItems: "center", justifyContent: "center", minWidth: 44, minHeight: 36, borderRadius: 999, padding: "0 11px", color: "white", fontSize: 11 };

const films = [
  { src: "/videos/cinematic-oil-pour.mp4", poster: "/images/storefront/cinematic-oil-pour.jpg" },
  { src: "/videos/cinematic-motorsport.mp4", poster: "/images/storefront/cinematic-motorsport.jpg" },
];
const labels = {
  en: { group: "Background video", oil: "Oil", drive: "Drive", pause: "Pause background video", play: "Play background video", still: "Still image mode", failed: "Video unavailable. Still image shown." },
  si: { group: "පසුබිම් වීඩියෝව", oil: "ඔයිල්", drive: "ගමන", pause: "පසුබිම් වීඩියෝව නවත්වන්න", play: "පසුබිම් වීඩියෝව ධාවනය කරන්න", still: "නිශ්චල රූප ප්‍රකාරය", failed: "වීඩියෝව නොමැත. නිශ්චල රූපය පෙන්වයි." },
  ta: { group: "பின்னணி காணொளி", oil: "எண்ணெய்", drive: "பயணம்", pause: "பின்னணி காணொளியை நிறுத்தவும்", play: "பின்னணி காணொளியை இயக்கவும்", still: "நிலைப்பட முறை", failed: "காணொளி கிடைக்கவில்லை. நிலைப்படம் காட்டப்படுகிறது." },
};

/** Media only: the existing hero copy, actions, selector and geometry own the layout. */
export function HeroVideoBackground({ locale }: { locale: StoreLocale }) {
  const text = labels[locale];
  const [scene, setScene] = useState(0);
  const [paused, setPaused] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [playRequest, setPlayRequest] = useState(0);
  const [still, setStill] = useState(false);
  const [failed, setFailed] = useState(false);
  const film = films[scene]!;

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setStill(media.matches || Boolean((navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData));
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  return <>
    <div className="discovery-hero-video-shell" aria-hidden="true" style={{ backgroundImage: `url(${film.poster})` }}>
      {!failed && <ViewportVideo key={film.src} src={film.src} poster={film.poster} className="discovery-hero-video" paused={paused || still} playRequest={playRequest} onPlayingChange={setPlaying} onError={() => { setFailed(true); setPlaying(false); }}/>}
    </div>
    <div className="hero-film-controls" role="group" aria-label={text.group} style={{ position: "absolute", zIndex: 3, top: 12, right: 12, display: "flex", alignItems: "center", gap: 3, border: "1px solid rgb(255 255 255 / .3)", borderRadius: 999, background: "rgb(0 0 0 / .5)", padding: 3, color: "white" }}>
      {[text.oil, text.drive].map((label, index) => <button key={index} type="button" style={{ ...controlStyle, background: scene === index ? "var(--store-accent)" : "transparent" }} aria-pressed={scene === index} onClick={() => { if (scene === index) return; setScene(index); setFailed(false); setPlaying(false); }}>{label}</button>)}
      {still || failed ? <span role="status" style={{ maxWidth: 120, padding: "0 8px", fontSize: 10, lineHeight: 1.3 }}>{failed ? text.failed : text.still}</span> : <button type="button" style={controlStyle} aria-label={playing ? text.pause : text.play} onClick={() => { setPaused(playing); setPlayRequest((request) => request + 1); }}>{playing ? <Pause size={15}/> : <Play size={15}/>}</button>}
    </div>
  </>;
}
