import {
  AbsoluteFill,
  interpolate,
  OffthreadVideo,
  Sequence,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { BrandBackground } from "../components/BrandBackground";
import { MaskedLine } from "../components/MaskedLine";
import { COLORS, FONTS, type ClipProps } from "../theme";

const LIVE_SHOTS = [
  { file: "footage/shot1-medium-start.mp4", from: 0, duration: 78 },
  { file: "footage/shot2-ots-typing.mp4", from: 78, duration: 78 },
  { file: "footage/shot3-medium-wait.mp4", from: 156, duration: 102 },
  { file: "footage/shot4-ots-doublebooked.mp4", from: 258, duration: 84 },
  { file: "footage/shot5-medium-frustrated.mp4", from: 342, duration: 73 },
] as const;

export const Clip01ProblemChaos: React.FC<ClipProps> = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const cardOpacity = interpolate(frame, [403, 415], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const cardFrame = Math.max(0, frame - 405);

  const msg1 = spring({
    frame: Math.max(0, cardFrame - 16),
    fps,
    config: { damping: 18, stiffness: 170 },
  });
  const seenOpacity = interpolate(cardFrame, [52, 70], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const notifP = spring({
    frame: Math.max(0, cardFrame - 82),
    fps,
    config: { damping: 16, stiffness: 160 },
  });
  const msg2 = spring({
    frame: Math.max(0, cardFrame - 108),
    fps,
    config: { damping: 18, stiffness: 170 },
  });
  const msg3 = spring({
    frame: Math.max(0, cardFrame - 155),
    fps,
    config: { damping: 18, stiffness: 170 },
  });

  const subOpacity = interpolate(cardFrame, [24, 48], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const wipeP = spring({
    frame: Math.max(0, frame - 645),
    fps,
    config: { damping: 22, stiffness: 140 },
  });
  const wipeY = interpolate(wipeP, [0, 1], [1080, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <BrandBackground variant="paper">
      {/* Live-action Beat 1 intercut montage */}
      {frame < 416 ? (
        <AbsoluteFill style={{ backgroundColor: "#09101d" }}>
          {LIVE_SHOTS.map((shot) => {
            const localFrame = Math.max(0, frame - shot.from);
            const pushScale = interpolate(localFrame, [0, shot.duration], [1.0, 1.035], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            });
            return (
              <Sequence key={shot.file} from={shot.from} durationInFrames={shot.duration}>
                <AbsoluteFill style={{ overflow: "hidden" }}>
                  <OffthreadVideo
                    src={staticFile(shot.file)}
                    muted
                    style={{
                      width: "100%",
                      height: "100%",
                      objectFit: "cover",
                      transform: `scale(${pushScale})`,
                    }}
                  />
                </AbsoluteFill>
              </Sequence>
            );
          })}

          {/* Subtle bottom vignette for burnt-in subtitle legibility */}
          <div
            style={{
              position: "absolute",
              left: 0,
              right: 0,
              bottom: 0,
              height: 220,
              background: "linear-gradient(to top, rgba(9, 16, 29, 0.55), transparent)",
              pointerEvents: "none",
            }}
          />
        </AbsoluteFill>
      ) : null}

      {/* Editorial Fides Problem Card */}
      {frame >= 403 ? (
        <AbsoluteFill style={{ opacity: cardOpacity }}>
          <BrandBackground variant="paper">
            <div
              style={{
                position: "relative",
                width: "100%",
                height: "100%",
                padding: "110px 120px",
                display: "grid",
                gridTemplateColumns: "0.95fr 1.05fr",
                gap: 80,
                alignItems: "center",
              }}
            >
              {/* Left: Quiet editorial headline */}
              <div>
                <div
                  style={{
                    fontFamily: FONTS.display,
                    fontSize: 82,
                    lineHeight: 1.08,
                    color: COLORS.ink,
                    letterSpacing: "-0.015em",
                  }}
                >
                  <MaskedLine delay={409}>Booking a haircut</MaskedLine>
                  <MaskedLine delay={417}>shouldn&apos;t feel</MaskedLine>
                  <MaskedLine delay={425}>
                    <span style={{ color: COLORS.burnt }}>like this.</span>
                  </MaskedLine>
                </div>

                <p
                  style={{
                    opacity: subOpacity,
                    fontFamily: FONTS.sans,
                    fontSize: 26,
                    lineHeight: 1.5,
                    fontWeight: 500,
                    color: COLORS.muted,
                    marginTop: 28,
                    maxWidth: 520,
                  }}
                >
                  Manual DMs, unanswered calls, and paper logbooks slow down every local service shop.
                </p>
              </div>

              {/* Right: Minimal realistic mobile chat card */}
              <div
                style={{
                  position: "relative",
                  justifySelf: "center",
                  width: 600,
                  backgroundColor: COLORS.white,
                  borderRadius: 28,
                  border: `1px solid ${COLORS.line}`,
                  boxShadow:
                    "0 30px 70px -18px rgba(9, 16, 29, 0.14), 0 8px 20px -8px rgba(9, 16, 29, 0.06)",
                  overflow: "hidden",
                }}
              >
                {/* Minimal chat header */}
                <div
                  style={{
                    padding: "20px 26px",
                    borderBottom: `1px solid ${COLORS.hairline}`,
                    display: "flex",
                    alignItems: "center",
                    gap: 14,
                  }}
                >
                  <div
                    style={{
                      width: 42,
                      height: 42,
                      borderRadius: "50%",
                      backgroundColor: COLORS.mist,
                      border: `1px solid ${COLORS.line}`,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontWeight: 800,
                      fontSize: 15,
                      color: COLORS.body,
                    }}
                  >
                    BS
                  </div>
                  <div>
                    <div style={{ fontSize: 18, fontWeight: 800, color: COLORS.ink }}>
                      Local Salon Page
                    </div>
                    <div style={{ fontSize: 13, fontWeight: 600, color: COLORS.muted }}>
                      Typically replies in a few hours
                    </div>
                  </div>
                </div>

                {/* Floating subtle missed-call notification */}
                <div
                  style={{
                    position: "absolute",
                    top: 18,
                    right: 18,
                    zIndex: 10,
                    opacity: notifP,
                    transform: `translateY(${interpolate(notifP, [0, 1], [-16, 0], {
                      extrapolateLeft: "clamp",
                      extrapolateRight: "clamp",
                    })}px)`,
                    backgroundColor: "rgba(255, 255, 255, 0.96)",
                    border: `1px solid ${COLORS.line}`,
                    borderRadius: 999,
                    padding: "8px 14px",
                    display: "flex",
                    alignItems: "center",
                    gap: 8,
                    boxShadow: "0 8px 20px rgba(9, 16, 29, 0.10)",
                    fontSize: 13,
                    fontWeight: 700,
                    color: COLORS.ink,
                  }}
                >
                  <span style={{ color: COLORS.danger, fontSize: 14 }}>☎</span>
                  <span>Studio Front Desk · Missed call · 11:20 AM</span>
                </div>

                {/* Chat body */}
                <div
                  style={{
                    padding: "28px 26px 34px",
                    display: "flex",
                    flexDirection: "column",
                    gap: 14,
                    minHeight: 420,
                    backgroundColor: "#fcfcfd",
                  }}
                >
                  {/* Outgoing message */}
                  <div
                    style={{
                      alignSelf: "flex-end",
                      maxWidth: "78%",
                      opacity: msg1,
                      transform: `translateY(${interpolate(msg1, [0, 1], [14, 0], {
                        extrapolateLeft: "clamp",
                        extrapolateRight: "clamp",
                      })}px)`,
                    }}
                  >
                    <div
                      style={{
                        backgroundColor: "#0b57d0",
                        color: COLORS.white,
                        borderRadius: "20px 20px 6px 20px",
                        padding: "14px 18px",
                        fontSize: 19,
                        fontWeight: 600,
                        lineHeight: 1.4,
                      }}
                    >
                      Hi! Are you open tomorrow at 2:00 PM for a haircut?
                    </div>
                    <div
                      style={{
                        opacity: seenOpacity,
                        textAlign: "right",
                        fontSize: 13,
                        fontWeight: 600,
                        color: COLORS.muted,
                        marginTop: 6,
                        paddingRight: 4,
                      }}
                    >
                      Seen · 2h ago
                    </div>
                  </div>

                  {/* Reply 1 */}
                  <div
                    style={{
                      alignSelf: "flex-start",
                      maxWidth: "78%",
                      opacity: msg2,
                      transform: `translateY(${interpolate(msg2, [0, 1], [14, 0], {
                        extrapolateLeft: "clamp",
                        extrapolateRight: "clamp",
                      })}px)`,
                      backgroundColor: COLORS.white,
                      border: `1px solid ${COLORS.line}`,
                      color: COLORS.ink,
                      borderRadius: "20px 20px 20px 6px",
                      padding: "14px 18px",
                      fontSize: 19,
                      fontWeight: 600,
                      lineHeight: 1.4,
                      marginTop: 6,
                    }}
                  >
                    Wait po, let me check the notebook at the front desk.
                  </div>

                  {/* Reply 2 */}
                  <div
                    style={{
                      alignSelf: "flex-start",
                      maxWidth: "80%",
                      opacity: msg3,
                      transform: `translateY(${interpolate(msg3, [0, 1], [14, 0], {
                        extrapolateLeft: "clamp",
                        extrapolateRight: "clamp",
                      })}px)`,
                      backgroundColor: COLORS.white,
                      border: `1px solid #fecaca`,
                      color: COLORS.ink,
                      borderRadius: "20px 20px 20px 6px",
                      padding: "14px 18px",
                      fontSize: 19,
                      fontWeight: 600,
                      lineHeight: 1.4,
                    }}
                  >
                    Sorry, 2:00 PM was already taken by a walk-in 😅
                  </div>
                </div>
              </div>
            </div>
          </BrandBackground>
        </AbsoluteFill>
      ) : null}

      {/* Clean full-bleed wipe */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          zIndex: 40,
          backgroundColor: COLORS.burnt,
          transform: `translateY(${wipeY}px)`,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: 80,
          textAlign: "center",
        }}
      >
        <div
          style={{
            fontFamily: FONTS.display,
            fontSize: 78,
            lineHeight: 1.12,
            color: COLORS.powder,
          }}
        >
          There&apos;s a simpler way.
        </div>
      </div>
    </BrandBackground>
  );
};
