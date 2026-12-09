import { AbsoluteFill, Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { BrandBackground } from "../components/BrandBackground";
import { LaptopFrame } from "../components/LaptopFrame";
import { MaskedLine } from "../components/MaskedLine";
import { PhoneFrame } from "../components/PhoneFrame";
import { COLORS, FONTS, type ClipProps } from "../theme";

const STOREFRONT_SERVICES = [
  {
    name: "Signature haircut",
    meta: "₱650 · 45 min",
    desc: "Precision cut, scalp massage & blowout",
    img: "assets/salon.png",
  },
  {
    name: "Hydrating facial",
    meta: "₱1,450 · 60 min",
    desc: "Deep cleanse & soothing botanical mask",
    img: "assets/facial.png",
  },
  {
    name: "Wellness massage",
    meta: "₱1,200 · 60 min",
    desc: "Warm aromatic full-body recovery",
    img: "assets/massage.png",
  },
] as const;

const DASHBOARD_MODULES = [
  {
    title: "Appointments & Walk-ins",
    desc: "Real-time calendar synced per chair",
    icon: "assets/feature-appointments.svg",
  },
  {
    title: "Staff & Shifts",
    desc: "Availability, breaks & commissions",
    icon: "assets/feature-staff.svg",
  },
  {
    title: "Customer Profiles",
    desc: "Visit history & contact records",
    icon: "assets/feature-customers.svg",
  },
  {
    title: "BIR-Ready Reports",
    desc: "Structured daily sales & tax exports",
    icon: "assets/feature-reports.svg",
  },
] as const;

export const Clip02FidesReveal: React.FC<ClipProps> = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  // Stage 0 (0-170): Fides Hero Reveal
  const stage0Opacity = interpolate(frame, [158, 170], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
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

  // Stage 1 (162-296): Branded Booking Website
  const stage1Opacity =
    interpolate(frame, [162, 174], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }) *
    interpolate(frame, [284, 296], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const stage1Frame = Math.max(0, frame - 162);
  const stage1Lift = spring({
    frame: stage1Frame,
    fps,
    config: { damping: 18, stiffness: 145 },
  });

  // Stage 2 (288-402): Unified Operations Dashboard
  const stage2Opacity =
    interpolate(frame, [288, 300], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }) *
    interpolate(frame, [390, 402], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const stage2Frame = Math.max(0, frame - 288);
  const stage2Lift = spring({
    frame: stage2Frame,
    fps,
    config: { damping: 18, stiffness: 145 },
  });

  // Stage 3 (394-510): Zero App Downloads (Mobile Browser Bridge)
  const stage3Opacity = interpolate(frame, [394, 406], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const stage3Frame = Math.max(0, frame - 394);
  const phoneRise = spring({
    frame: Math.max(0, stage3Frame - 4),
    fps,
    config: { damping: 18, stiffness: 135 },
  });

  return (
    <BrandBackground variant="warm">
      {/* Stage 0: Fides Hero Reveal */}
      {frame <= 172 ? (
        <AbsoluteFill style={{ opacity: stage0Opacity }}>
          <div
            style={{
              position: "relative",
              width: "100%",
              height: "100%",
              padding: "90px 130px 120px",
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
                Your own branded booking website and unified operations dashboard — built for local
                service businesses.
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
        </AbsoluteFill>
      ) : null}

      {/* Stage 1: Branded Booking Website */}
      {frame >= 162 && frame <= 298 ? (
        <AbsoluteFill style={{ opacity: stage1Opacity }}>
          <div
            style={{
              width: "100%",
              height: "100%",
              padding: "48px 110px 114px",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              gap: 24,
            }}
          >
            <h2
              style={{
                fontFamily: FONTS.display,
                fontSize: 52,
                lineHeight: 1.1,
                color: COLORS.ink,
                margin: 0,
                fontWeight: 400,
                textAlign: "center",
              }}
            >
              Your own branded <span style={{ color: COLORS.burnt }}>booking website.</span>
            </h2>

            <div
              style={{
                transform: `translateY(${interpolate(stage1Lift, [0, 1], [28, 0], {
                  extrapolateLeft: "clamp",
                  extrapolateRight: "clamp",
                })}px)`,
              }}
            >
              <LaptopFrame width={1420} height={700} url="bella-vita.fides.ph">
                <div
                  style={{
                    flex: 1,
                    backgroundColor: COLORS.cream,
                    display: "flex",
                    flexDirection: "column",
                    padding: "20px 32px 26px",
                    gap: 18,
                  }}
                >
                  {/* Storefront Header */}
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                    }}
                  >
                    <div style={{ fontFamily: FONTS.display, fontSize: 28, color: "#231F1A" }}>
                      Bella Vita Studio
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: 24 }}>
                      <span style={{ fontSize: 15, fontWeight: 700, color: COLORS.muted }}>
                        Services · Specialists
                      </span>
                      <span
                        style={{
                          padding: "10px 20px",
                          borderRadius: 10,
                          backgroundColor: "#C96E4B",
                          color: COLORS.white,
                          fontWeight: 800,
                          fontSize: 15,
                        }}
                      >
                        Book Now
                      </span>
                    </div>
                  </div>

                  {/* Hero Banner */}
                  <div
                    style={{
                      position: "relative",
                      height: 280,
                      borderRadius: 18,
                      overflow: "hidden",
                      flexShrink: 0,
                    }}
                  >
                    <Img
                      src={staticFile("assets/salon.png")}
                      style={{ width: "100%", height: "100%", objectFit: "cover" }}
                    />
                    <div
                      style={{
                        position: "absolute",
                        inset: 0,
                        background:
                          "linear-gradient(to top, rgba(35,31,26,0.82), rgba(35,31,26,0.14))",
                        padding: 28,
                        display: "flex",
                        flexDirection: "column",
                        justifyContent: "flex-end",
                      }}
                    >
                      <div style={{ fontFamily: FONTS.display, fontSize: 44, color: COLORS.white }}>
                        A little time for yourself.
                      </div>
                      <div style={{ fontSize: 16, color: "rgba(255,255,255,0.86)", marginTop: 4 }}>
                        Salcedo Village, Makati · Instant online scheduling
                      </div>
                    </div>
                  </div>

                  {/* 3 Service Cards */}
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "repeat(3, 1fr)",
                      gap: 18,
                      flex: 1,
                    }}
                  >
                    {STOREFRONT_SERVICES.map((svc, idx) => {
                      const cardP = spring({
                        frame: Math.max(0, stage1Frame - (16 + idx * 10)),
                        fps,
                        config: { damping: 18, stiffness: 160 },
                      });
                      return (
                        <div
                          key={svc.name}
                          style={{
                            opacity: cardP,
                            transform: `translateY(${interpolate(cardP, [0, 1], [16, 0], {
                              extrapolateLeft: "clamp",
                              extrapolateRight: "clamp",
                            })}px)`,
                            backgroundColor: COLORS.white,
                            borderRadius: 16,
                            border: `1px solid ${COLORS.line}`,
                            padding: 14,
                            display: "flex",
                            alignItems: "center",
                            gap: 14,
                          }}
                        >
                          <Img
                            src={staticFile(svc.img)}
                            style={{
                              width: 82,
                              height: 82,
                              borderRadius: 12,
                              objectFit: "cover",
                              flexShrink: 0,
                            }}
                          />
                          <div style={{ minWidth: 0 }}>
                            <div style={{ fontSize: 17, fontWeight: 800, color: COLORS.ink }}>
                              {svc.name}
                            </div>
                            <div style={{ fontSize: 13.5, color: COLORS.muted, marginTop: 3 }}>
                              {svc.desc}
                            </div>
                            <div
                              style={{
                                fontSize: 14.5,
                                fontWeight: 800,
                                color: "#C96E4B",
                                marginTop: 6,
                              }}
                            >
                              {svc.meta}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </LaptopFrame>
            </div>
          </div>
        </AbsoluteFill>
      ) : null}

      {/* Stage 2: Unified Operations Dashboard */}
      {frame >= 288 && frame <= 404 ? (
        <AbsoluteFill style={{ opacity: stage2Opacity }}>
          <div
            style={{
              width: "100%",
              height: "100%",
              padding: "48px 110px 114px",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              gap: 24,
            }}
          >
            <h2
              style={{
                fontFamily: FONTS.display,
                fontSize: 52,
                lineHeight: 1.1,
                color: COLORS.ink,
                margin: 0,
                fontWeight: 400,
                textAlign: "center",
              }}
            >
              One unified <span style={{ color: COLORS.burnt }}>operations dashboard.</span>
            </h2>

            <div
              style={{
                transform: `translateY(${interpolate(stage2Lift, [0, 1], [28, 0], {
                  extrapolateLeft: "clamp",
                  extrapolateRight: "clamp",
                })}px)`,
              }}
            >
              <LaptopFrame width={1420} height={700} url="bella-vita.fides.ph/dashboard">
                <div style={{ display: "flex", flex: 1 }}>
                  {/* Left Sidebar */}
                  <div
                    style={{
                      width: 220,
                      borderRight: `1px solid ${COLORS.hairline}`,
                      backgroundColor: COLORS.white,
                      padding: "24px 16px",
                      display: "flex",
                      flexDirection: "column",
                      gap: 6,
                    }}
                  >
                    <div
                      style={{
                        fontFamily: FONTS.display,
                        fontSize: 23,
                        color: COLORS.ink,
                        padding: "0 12px 14px",
                      }}
                    >
                      Bella Vita
                    </div>
                    {["Overview", "Appointments", "Walk-ins", "Staff", "Customers", "Reports"].map(
                      (nav, i) => (
                        <div
                          key={nav}
                          style={{
                            padding: "10px 12px",
                            borderRadius: 10,
                            backgroundColor: i === 0 ? COLORS.burntSoft : "transparent",
                            color: i === 0 ? COLORS.burnt : COLORS.muted,
                            fontWeight: i === 0 ? 800 : 600,
                            fontSize: 15,
                          }}
                        >
                          {nav}
                        </div>
                      ),
                    )}
                  </div>

                  {/* Main Dashboard Area */}
                  <div
                    style={{
                      flex: 1,
                      padding: 28,
                      display: "flex",
                      flexDirection: "column",
                      gap: 20,
                    }}
                  >
                    {/* 3 Metric Cards */}
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 16 }}>
                      {[
                        { label: "Today's Bookings", value: "14" },
                        { label: "Daily Revenue", value: "₱18,450" },
                        { label: "Active Staff", value: "5" },
                      ].map((kpi) => (
                        <div
                          key={kpi.label}
                          style={{
                            backgroundColor: COLORS.white,
                            borderRadius: 14,
                            padding: "16px 20px",
                            border: `1px solid ${COLORS.line}`,
                          }}
                        >
                          <div style={{ fontSize: 13.5, fontWeight: 700, color: COLORS.muted }}>
                            {kpi.label}
                          </div>
                          <div
                            style={{
                              fontSize: 30,
                              fontWeight: 800,
                              color: COLORS.ink,
                              marginTop: 4,
                            }}
                          >
                            {kpi.value}
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* 2x2 Fides Module Cards */}
                    <div
                      style={{
                        display: "grid",
                        gridTemplateColumns: "repeat(2, 1fr)",
                        gap: 18,
                        flex: 1,
                      }}
                    >
                      {DASHBOARD_MODULES.map((mod, idx) => {
                        const modP = spring({
                          frame: Math.max(0, stage2Frame - (10 + idx * 8)),
                          fps,
                          config: { damping: 18, stiffness: 160 },
                        });
                        return (
                          <div
                            key={mod.title}
                            style={{
                              opacity: modP,
                              transform: `translateY(${interpolate(modP, [0, 1], [14, 0], {
                                extrapolateLeft: "clamp",
                                extrapolateRight: "clamp",
                              })}px)`,
                              backgroundColor: COLORS.white,
                              borderRadius: 16,
                              border: `1px solid ${COLORS.line}`,
                              padding: "22px 24px",
                              display: "flex",
                              alignItems: "center",
                              gap: 18,
                            }}
                          >
                            <div
                              style={{
                                width: 64,
                                height: 64,
                                borderRadius: 14,
                                backgroundColor: COLORS.cream,
                                border: `1px solid ${COLORS.sand}`,
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center",
                                flexShrink: 0,
                                padding: 10,
                              }}
                            >
                              <Img
                                src={staticFile(mod.icon)}
                                style={{ width: "100%", height: "100%", objectFit: "contain" }}
                              />
                            </div>
                            <div>
                              <div style={{ fontSize: 20, fontWeight: 800, color: COLORS.ink }}>
                                {mod.title}
                              </div>
                              <div style={{ fontSize: 15, color: COLORS.muted, marginTop: 4 }}>
                                {mod.desc}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </LaptopFrame>
            </div>
          </div>
        </AbsoluteFill>
      ) : null}

      {/* Stage 3: Zero App Downloads (Mobile Browser Bridge into Clip03) */}
      {frame >= 394 ? (
        <AbsoluteFill style={{ opacity: stage3Opacity }}>
          <div
            style={{
              width: "100%",
              height: "100%",
              padding: "60px 130px 110px",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 88,
            }}
          >
            <div style={{ flex: 1, maxWidth: 740 }}>
              <h2
                style={{
                  fontFamily: FONTS.display,
                  fontSize: 70,
                  lineHeight: 1.08,
                  color: COLORS.ink,
                  margin: 0,
                  fontWeight: 400,
                  letterSpacing: "-0.015em",
                }}
              >
                Zero app downloads.
                <br />
                <span style={{ color: COLORS.burnt }}>Works in any browser.</span>
              </h2>

              <p
                style={{
                  fontFamily: FONTS.sans,
                  fontSize: 26,
                  lineHeight: 1.48,
                  fontWeight: 500,
                  color: COLORS.body,
                  marginTop: 24,
                  maxWidth: 640,
                }}
              >
                Customers simply tap your booking link in Safari or Chrome and book in seconds.
              </p>

              <div
                style={{
                  marginTop: 28,
                  display: "inline-flex",
                  alignItems: "center",
                  padding: "12px 22px",
                  borderRadius: 12,
                  backgroundColor: COLORS.white,
                  border: `1px solid ${COLORS.line}`,
                  fontSize: 20,
                  fontWeight: 700,
                  color: COLORS.burnt,
                }}
              >
                bella-vita.fides.ph
              </div>
            </div>

            <div
              style={{
                opacity: phoneRise,
                transform: `translateY(${interpolate(phoneRise, [0, 1], [32, 0], {
                  extrapolateLeft: "clamp",
                  extrapolateRight: "clamp",
                })}px)`,
              }}
            >
              <PhoneFrame width={388} height={760}>
                {/* Storefront mobile preview */}
                <div
                  style={{
                    padding: "12px 18px",
                    backgroundColor: COLORS.cream,
                    borderBottom: `1px solid ${COLORS.sand}`,
                    fontFamily: FONTS.display,
                    fontSize: 20,
                    color: "#231F1A",
                  }}
                >
                  Bella Vita Studio
                </div>

                <div
                  style={{
                    flex: 1,
                    padding: 16,
                    display: "flex",
                    flexDirection: "column",
                    gap: 14,
                  }}
                >
                  <div
                    style={{
                      position: "relative",
                      height: 220,
                      borderRadius: 16,
                      overflow: "hidden",
                      flexShrink: 0,
                    }}
                  >
                    <Img
                      src={staticFile("assets/salon.png")}
                      style={{ width: "100%", height: "100%", objectFit: "cover" }}
                    />
                    <div
                      style={{
                        position: "absolute",
                        inset: 0,
                        background:
                          "linear-gradient(to top, rgba(35,31,26,0.82), rgba(35,31,26,0.1))",
                        padding: 16,
                        display: "flex",
                        flexDirection: "column",
                        justifyContent: "flex-end",
                      }}
                    >
                      <div style={{ fontFamily: FONTS.display, fontSize: 26, color: COLORS.white }}>
                        A little time for yourself.
                      </div>
                      <div style={{ fontSize: 12.5, color: "rgba(255,255,255,0.85)" }}>
                        Salcedo Village, Makati
                      </div>
                    </div>
                  </div>

                  <div
                    style={{
                      backgroundColor: COLORS.white,
                      borderRadius: 16,
                      border: `1px solid ${COLORS.line}`,
                      padding: 16,
                    }}
                  >
                    <div style={{ fontSize: 16, fontWeight: 800, color: COLORS.ink }}>
                      Signature haircut
                    </div>
                    <div style={{ fontSize: 13, color: COLORS.muted, marginTop: 4 }}>
                      Precision cut, scalp massage & blowout
                    </div>
                    <div style={{ fontSize: 14.5, fontWeight: 800, color: "#C96E4B", marginTop: 8 }}>
                      ₱650 · 45 min
                    </div>
                  </div>

                  <div
                    style={{
                      marginTop: "auto",
                      padding: "14px 18px",
                      borderRadius: 14,
                      backgroundColor: "#C96E4B",
                      color: COLORS.white,
                      textAlign: "center",
                      fontWeight: 800,
                      fontSize: 15,
                    }}
                  >
                    Book an Appointment
                  </div>
                </div>

                {/* Mobile browser bottom address bar */}
                <div
                  style={{
                    padding: "10px 16px 14px",
                    backgroundColor: "#f8f9fb",
                    borderTop: `1px solid ${COLORS.line}`,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    flexShrink: 0,
                  }}
                >
                  <div
                    style={{
                      width: "100%",
                      padding: "8px 14px",
                      borderRadius: 10,
                      backgroundColor: COLORS.white,
                      border: `1px solid ${COLORS.line}`,
                      textAlign: "center",
                      fontSize: 13,
                      fontWeight: 700,
                      color: COLORS.ink,
                    }}
                  >
                    bella-vita.fides.ph
                  </div>
                </div>
              </PhoneFrame>
            </div>
          </div>
        </AbsoluteFill>
      ) : null}
    </BrandBackground>
  );
};
