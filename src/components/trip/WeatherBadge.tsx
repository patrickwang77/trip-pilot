import {
  Cloud,
  CloudFog,
  CloudLightning,
  CloudRain,
  CloudSnow,
  CloudSun,
  Sun,
} from "lucide-react";
import type { DailyWeather } from "@/types/trip";

export function WeatherIcon({
  iconKey,
  className = "h-5 w-5",
}: {
  iconKey: DailyWeather["iconKey"];
  className?: string;
}) {
  switch (iconKey) {
    case "sun":
      return <Sun className={`${className} text-amber-500`} aria-hidden="true" />;
    case "partly-cloudy":
      return (
        <CloudSun className={`${className} text-amber-500`} aria-hidden="true" />
      );
    case "rain":
      return (
        <CloudRain className={`${className} text-sky-600`} aria-hidden="true" />
      );
    case "storm":
      return (
        <CloudLightning
          className={`${className} text-indigo-600`}
          aria-hidden="true"
        />
      );
    case "snow":
      return (
        <CloudSnow className={`${className} text-cyan-600`} aria-hidden="true" />
      );
    case "fog":
      return (
        <CloudFog className={`${className} text-slate-500`} aria-hidden="true" />
      );
    default:
      return <Cloud className={`${className} text-slate-500`} aria-hidden="true" />;
  }
}
