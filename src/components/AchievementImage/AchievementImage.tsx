import { useMemo, useState } from "react";
import { getAchievementImageSources } from "../../utils/achievementImages";
import "./AchievementImage.css";

type AchievementImageProps = {
  icon?: string;
  iconGray?: string;
  locked?: boolean;
  alt: string;
  className: string;
};

export default function AchievementImage({
  icon,
  iconGray,
  locked = false,
  alt,
  className,
}: AchievementImageProps) {
  const sources = useMemo(
    () =>
      getAchievementImageSources({
        icon,
        iconGray,
        locked,
      }),
    [icon, iconGray, locked],
  );
  const [failedState, setFailedState] = useState({ sources, index: 0 });
  const sourceIndex = failedState.sources === sources ? failedState.index : 0;

  const source = sources[sourceIndex];
  if (!source) {
    return (
      <span
        className={`${className} achievement-image-placeholder`}
        role="img"
        aria-label={`${alt} (imagen no disponible)`}
      >
        <span className="material-symbols-outlined" aria-hidden="true">
          image_not_supported
        </span>
      </span>
    );
  }

  return (
    <img
      className={className}
      src={source}
      alt={alt}
      onError={() => setFailedState({ sources, index: sourceIndex + 1 })}
    />
  );
}
