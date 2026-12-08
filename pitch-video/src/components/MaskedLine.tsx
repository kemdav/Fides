import type { CSSProperties, ReactNode } from "react";
import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";

type MaskedLineProps = {
  delay?: number;
  children: ReactNode;
  style?: CSSProperties;
};

export const MaskedLine: React.FC<MaskedLineProps> = ({
  delay = 0,
  children,
  style,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const progress = spring({
    frame: Math.max(0, frame - delay),
    fps,
    config: { damping: 20, stiffness: 150 },
  });

  const translateY = interpolate(progress, [0, 1], [105, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <div style={{ overflow: "hidden", ...style }}>
      <div
        style={{
          transform: `translateY(${translateY}%)`,
          opacity: interpolate(progress, [0, 0.35], [0, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          }),
        }}
      >
        {children}
      </div>
    </div>
  );
};
