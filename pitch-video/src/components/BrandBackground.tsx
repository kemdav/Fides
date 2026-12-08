import type { ReactNode } from "react";
import { AbsoluteFill, Img, interpolate, staticFile, useCurrentFrame } from "remotion";
import { COLORS, FONTS } from "../theme";

type BrandBackgroundProps = {
  variant?: "warm" | "paper";
  children?: ReactNode;
};

export const BrandBackground: React.FC<BrandBackgroundProps> = ({
  variant = "warm",
  children,
}) => {
  const frame = useCurrentFrame();
  const driftX = interpolate(frame, [0, 720], [0, -32], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const driftY = interpolate(frame, [0, 720], [0, -18], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const isPaper = variant === "paper";

  return (
    <AbsoluteFill
      style={{
        background: isPaper
          ? "linear-gradient(155deg, #f6f4ee 0%, #efece4 100%)"
          : `linear-gradient(145deg, ${COLORS.powder} 0%, ${COLORS.cream} 62%, ${COLORS.blush} 100%)`,
        fontFamily: FONTS.sans,
        overflow: "hidden",
      }}
    >
      {!isPaper ? (
        <div
          style={{
            position: "absolute",
            inset: -80,
            transform: `translate(${driftX}px, ${driftY}px) scale(1.06)`,
            opacity: 0.34,
            pointerEvents: "none",
          }}
        >
          <Img
            src={staticFile("assets/hero-pattern.svg")}
            style={{
              width: "100%",
              height: "100%",
              objectFit: "cover",
              filter: "saturate(1.5) brightness(0.95)",
            }}
          />
        </div>
      ) : null}

      {children}
    </AbsoluteFill>
  );
};
