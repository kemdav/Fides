import { interpolate, useCurrentFrame } from "remotion";
import { FONTS } from "../theme";

export type SubtitleCue = {
  startFrame: number;
  endFrame: number;
  text: string;
};

type SubtitleBarProps = {
  cues: readonly SubtitleCue[];
};

export const SubtitleBar: React.FC<SubtitleBarProps> = ({ cues }) => {
  const frame = useCurrentFrame();

  const active = cues.find((cue) => frame >= cue.startFrame && frame < cue.endFrame);
  if (!active) {
    return null;
  }

  const fadeIn = interpolate(frame, [active.startFrame, active.startFrame + 4], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const fadeOut = interpolate(frame, [active.endFrame - 4, active.endFrame], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <div
      style={{
        position: "absolute",
        left: 120,
        right: 120,
        bottom: 38,
        display: "flex",
        justifyContent: "center",
        zIndex: 60,
        pointerEvents: "none",
        opacity: Math.min(fadeIn, fadeOut),
      }}
    >
      <div
        style={{
          backgroundColor: "rgba(9, 16, 29, 0.84)",
          color: "#ffffff",
          fontFamily: FONTS.sans,
          fontSize: 28,
          fontWeight: 600,
          lineHeight: 1.35,
          padding: "12px 26px",
          borderRadius: 14,
          maxWidth: 1240,
          textAlign: "center",
          boxShadow: "0 10px 28px rgba(9, 16, 29, 0.22)",
        }}
      >
        {active.text}
      </div>
    </div>
  );
};
