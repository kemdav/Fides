import { Img, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { BrandBackground } from "../components/BrandBackground";
import { MaskedLine } from "../components/MaskedLine";
import { COLORS, FONTS, type ClipProps } from "../theme";

export const Clip07EndCard: React.FC<ClipProps> = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const mascotP = spring({
    frame: Math.max(0, frame - 6),
    fps,
    config: { damping: 16, stiffness: 130 },
  });
  const floatY = Math.sin(frame * 0.08) * 6;

  return (
    <BrandBackground variant="warm">
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          padding: 80,
          textAlign: "center",
        }}
      >
        <div
          style={{
            width: 220,
            height: 220,
            opacity: mascotP,
            transform: `scale(${0.86 + 0.14 * mascotP}) translateY(${floatY}px)`,
            marginBottom: 14,
          }}
        >
          <Img
            src={staticFile("assets/fox-hero.svg")}
            style={{ width: "100%", height: "100%", objectFit: "contain" }}
          />
        </div>

        <MaskedLine delay={14}>
          <div
            style={{
              fontFamily: FONTS.display,
              fontSize: 84,
              color: COLORS.burnt,
              letterSpacing: "-0.015em",
              lineHeight: 1.05,
            }}
          >
            Fides
          </div>
        </MaskedLine>

        <h2
          style={{
            fontFamily: FONTS.display,
            fontSize: 52,
            color: COLORS.ink,
            margin: "16px 0 0",
            maxWidth: 1020,
            lineHeight: 1.15,
            fontWeight: 400,
          }}
        >
          <MaskedLine delay={24}>A smarter way to manage and grow your business.</MaskedLine>
        </h2>

        <MaskedLine delay={320} style={{ marginTop: 26 }}>
          <div
            style={{
              fontFamily: FONTS.sans,
              fontSize: 28,
              fontWeight: 700,
              color: COLORS.burnt,
              letterSpacing: "0.02em",
            }}
          >
            Built on trust. Ready to scale.
          </div>
        </MaskedLine>
      </div>
    </BrandBackground>
  );
};
