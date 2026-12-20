import type { ImgHTMLAttributes } from "react";
import { imageSizes, imageSrcSet, imageSrcSetWidths, optimizeImageUrl, storageSrcSet } from "@/lib/imageUrl";

type OptimizedImageProps = ImgHTMLAttributes<HTMLImageElement> & {
  widthHint?: number;
  sizes?: string;
  /**
   * Marks this image as an LCP candidate: eager loading + high fetch priority.
   * Lazily loading an above-the-fold LCP image defers its fetch until after the
   * bundle parses, which is the largest single hero LCP regression.
   */
  priority?: boolean;
};

export function OptimizedImage({
  src,
  widthHint,
  sizes = imageSizes.card,
  priority = false,
  loading,
  decoding = "async",
  fetchPriority,
  ...props
}: OptimizedImageProps) {
  const optimizedSrc = optimizeImageUrl(src, { width: widthHint });
  // An uploaded photo offers the server's width variants; a remote Unsplash
  // image offers its own. Never both: the sizes attribute has to describe one
  // candidate set.
  // A gallery image fills the screen and keeps 1280; a card stops at 960.
  const remoteWidths =
    widthHint != null && widthHint >= 1200 ? imageSrcSetWidths.gallery : imageSrcSetWidths.card;
  const responsiveSrcSet = imageSrcSet(src, remoteWidths) ?? storageSrcSet(optimizedSrc ?? src);

  return (
    <img
      {...props}
      src={optimizedSrc}
      srcSet={responsiveSrcSet}
      sizes={responsiveSrcSet ? sizes : undefined}
      loading={loading ?? (priority ? "eager" : "lazy")}
      decoding={decoding}
      fetchPriority={priority ? "high" : fetchPriority}
    />
  );
}
