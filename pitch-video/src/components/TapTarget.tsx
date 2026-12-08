import type { CSSProperties, ReactNode } from "react";
import { interpolate, useCurrentFrame } from "remotion";
import { COLORS } from "../theme";

type TapTargetProps = {
  tapFrame: number;
  children: ReactNode;
  style?: CSSProperties;
  borderRadius?: number;
};

export const TapTarget: React.FC<TapTargetProps> = ({
  tapFrame,
  children,
  style,
  borderRadius = 14,
}) => {
  const frame = useCurrentFrame();

  const pressScale = interpolate(
    frame,
    [tapFrame - 3, tapFrame + 2, tapFrame + 9],
    [1, 0.96, 1],
    {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    },
  );

  const rippleScale = interpolate(
    frame,
    [tapFrame - 2, tapFrame + 3, tapFrame + 16],
    [0.4, 1.0, 1.5],
    {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    },
  );

  const rippleOpacity = interpolate(
    frame,
    [tapFrame - 2, tapFrame + 3, tapFrame + 16],
    [0, 0.55, 0],
    {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    },
  );

  const showRipple = frame >= tapFrame - 2 && frame <= tapFrame + 16;

  return (
    <div
      style={{
        position: "relative",
        borderRadius,
        transform: `scale(${pressScale})`,
        transformOrigin: "center center",
        ...style,
      }}
    >
      {children}
      {showRipple ? (
        <div
          style={{
            position: "absolute",
            left: "50%",
            top: "50%",
            width: 44,
            height: 44,
            borderRadius: "50%",
            border: `3px solid ${COLORS.burnt}`,
            backgroundColor: "rgba(195, 80, 0, 0.20)",
            transform: `translate(-50%, -50%) scale(${rippleScale})`,
            opacity: rippleOpacity,
            pointerEvents: "none",
            zIndex: 25,
          }}
        />
      ) : null}
    </div>
  );
};
