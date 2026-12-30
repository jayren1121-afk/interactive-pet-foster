import { useEffect, useState, type CSSProperties } from "react";
import { coatCacheKey, recolorSprite } from "../pet/recolor";
import { spriteUrl } from "../pet/sprites";
import type { CoatLook, Pose } from "../types";

interface Props {
  breedId: string;
  pose: Pose;
  coat?: CoatLook | null;
  className?: string;
  alt?: string;
  width?: number;
  height?: number;
  style?: CSSProperties;
}

export default function PetSprite({
  breedId, pose, coat = null, className = "pixel", alt = "", width, height, style,
}: Props) {
  const base = spriteUrl(breedId, pose);
  const [src, setSrc] = useState(base);
  const key = coatCacheKey(coat);

  useEffect(() => {
    setSrc(base);
    if (!coat) return;
    let live = true;
    recolorSprite(breedId, pose, coat)
      .then((next) => {
        if (live) setSrc(next);
      })
      .catch(() => {
        if (live) setSrc(base);
      });
    return () => {
      live = false;
    };
  }, [base, breedId, pose, coat, key]);

  return (
    <img
      className={className}
      src={src}
      alt={alt}
      width={width}
      height={height}
      draggable={false}
      style={style}
      data-recolored={coat ? "true" : "false"}
    />
  );
}
