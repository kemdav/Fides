import { Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { BrandBackground } from "../components/BrandBackground";
import { MaskedLine } from "../components/MaskedLine";
import { COLORS, FONTS, type ClipProps } from "../theme";

export const Clip02FidesReveal: React.FC<ClipProps> = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const wordmarkP = spring({
    frame: Math.max(0, frame - 4),
    fps,
    config: { damping: 18, stiffness: 140 },
  });

  const subP = spring({
    frame: Math.max(0, frame - 36),
    fps,
    config: { damping: 18, stiffness: 140 },
  });

  const mascotIn = spring({
    frame: Math.max(0, frame - 14),
    fps,
    config: { damping: 15, stiffness: 120 },
  });
  const mascotFloat = Math.sin(frame * 0.07) * 8;

  return (
    <BrandBackground variant="warm">
      <div
        style={{
          position: "relative",
          width: "100%",
          height: "100%",
          padding: "100px 130px",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 72,
        }}
      >
        <div style={{ maxWidth: 880 }}>
          <div
            style={{
              opacity: wordmarkP,
              fontFamily: FONTS.display,
              fontSize: 44,
              color: COLORS.burnt,
              marginBottom: 20,
            }}
          >
            Fides
          </div>

          <h1
            style={{
              fontFamily: FONTS.display,
              fontSize: 88,
              lineHeight: 1.07,
              fontWeight: 400,
              color: COLORS.ink,
              margin: 0,
              letterSpacing: "-0.015em",
            }}
          >
            <MaskedLine delay={8}>
              A smarter way to <span style={{ color: COLORS.burnt }}>manage</span>
            </MaskedLine>
            <MaskedLine delay={16}>
              and <span style={{ color: COLORS.burnt }}>grow</span> your business.
            </MaskedLine>
          </h1>

          <p
            style={{
              opacity: subP,
              transform: `translateY(${interpolate(subP, [0, 1], [18, 0], {
                extrapolateLeft: "clamp",
                extrapolateRight: "clamp",
              })}px)`,
              fontFamily: FONTS.sans,
              fontSize: 28,
              lineHeight: 1.48,
              fontWeight: 500,
              color: COLORS.body,
              marginTop: 28,
              maxWidth: 740,
            }}
          >
            Your own branded booking website and unified operations dashboard — no app download
            required.
          </p>
        </div>

        <div
          style={{
            width: 500,
            height: 540,
            flexShrink: 0,
            opacity: mascotIn,
            transform: `scale(${0.9 + 0.1 * mascotIn}) translateY(${mascotFloat}px)`,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Img
            src={staticFile("assets/fox-hero.svg")}
            style={{ width: "100%", height: "100%", objectFit: "contain" }}
          />
        </div>
      </div>
    </BrandBackground>
  );
};
