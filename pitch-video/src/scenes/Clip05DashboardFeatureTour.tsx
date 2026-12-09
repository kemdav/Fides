import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { BrandBackground } from "../components/BrandBackground";
import { LaptopFrame } from "../components/LaptopFrame";
import { COLORS, FONTS, type ClipProps } from "../theme";

const CHAPTERS = [
  {
    id: "walkins",
    nav: "Walk-ins",
    tracker: "01 / 04",
    title: "Online & walk-ins, one schedule.",
    url: "bella-vita.fides.ph/dashboard/walk-ins",
  },
  {
    id: "staff",
    nav: "Staff",
    tracker: "02 / 04",
    title: "Shifts, breaks & commissions.",
    url: "bella-vita.fides.ph/dashboard/staff",
  },
  {
    id: "branding",
    nav: "Website",
    tracker: "03 / 04",
    title: "One engine, every business brand.",
    url: "bella-vita.fides.ph/dashboard/settings/website",
  },
  {
    id: "reports",
    nav: "Reports",
    tracker: "04 / 04",
    title: "Sales & BIR-ready reports.",
    url: "bella-vita.fides.ph/dashboard/reports",
  },
] as const;

const BRAND_MORPHS = [
  {
    name: "Bella Vita Studio",
    tagline: "A little time for yourself.",
    bg: "#FBF8F3",
    ink: "#231F1A",
    accent: "#C96E4B",
    category: "Salon & Wellness",
  },
  {
    name: "Solstice Dental Clinic",
    tagline: "Gentle care for bright smiles.",
    bg: "#F3F8FF",
    ink: "#0F172A",
    accent: "#1D4ED8",
    category: "Medical & Dental",
  },
  {
    name: "Calm Haven Spa",
    tagline: "Quiet recovery in the city.",
    bg: "#F2FBF5",
    ink: "#14291D",
    accent: "#15803D",
    category: "Spa & Therapy",
  },
] as const;

const SIDEBAR_ITEMS = ["Overview", "Appointments", "Walk-ins", "Staff", "Website", "Reports"] as const;
const CHAPTER_STARTS = [0, 240, 393, 531] as const;

export const Clip05DashboardFeatureTour: React.FC<ClipProps> = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const chapterIndex = frame < 240 ? 0 : frame < 393 ? 1 : frame < 531 ? 2 : 3;
  const chapter = CHAPTERS[chapterIndex];
  const localFrame = frame - CHAPTER_STARTS[chapterIndex];

  const chapterIn = spring({
    frame: localFrame,
    fps,
    config: { damping: 20, stiffness: 160 },
  });

  const brandIndex = Math.min(2, Math.floor(Math.max(0, localFrame) / 46));
  const brand = BRAND_MORPHS[brandIndex];
  const overallProgress = interpolate(frame, [0, 780], [0, 100], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <BrandBackground variant="warm">
      <div
        style={{
          width: "100%",
          height: "100%",
          padding: "56px 96px 64px",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        {/* Clean centered editorial header */}
        <div style={{ textAlign: "center" }}>
          <div
            style={{
              fontSize: 15,
              fontWeight: 800,
              letterSpacing: "0.1em",
              color: COLORS.burnt,
              marginBottom: 8,
            }}
          >
            {chapter.tracker}
          </div>
          <h2
            style={{
              fontFamily: FONTS.display,
              fontSize: 56,
              color: COLORS.ink,
              margin: 0,
              lineHeight: 1.08,
              fontWeight: 400,
              opacity: chapterIn,
              transform: `translateY(${interpolate(chapterIn, [0, 1], [14, 0], {
                extrapolateLeft: "clamp",
                extrapolateRight: "clamp",
              })}px)`,
            }}
          >
            {chapter.title}
          </h2>
        </div>

        <LaptopFrame width={1560} height={770} url={chapter.url}>
          <div style={{ display: "flex", flex: 1, position: "relative" }}>
            {/* Minimal sidebar */}
            <div
              style={{
                width: 230,
                borderRight: `1px solid ${COLORS.hairline}`,
                backgroundColor: COLORS.white,
                padding: "26px 18px",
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
                  padding: "0 12px 16px",
                }}
              >
                Bella Vita
              </div>
              {SIDEBAR_ITEMS.map((item) => {
                const active = item === chapter.nav;
                return (
                  <div
                    key={item}
                    style={{
                      padding: "10px 14px",
                      borderRadius: 10,
                      backgroundColor: active ? COLORS.burntSoft : "transparent",
                      color: active ? COLORS.burnt : COLORS.muted,
                      fontWeight: active ? 800 : 600,
                      fontSize: 15,
                    }}
                  >
                    {item}
                  </div>
                );
              })}
            </div>

            {/* Main Workspace */}
            <div
              style={{
                flex: 1,
                padding: 36,
                opacity: chapterIn,
                transform: `translateY(${interpolate(chapterIn, [0, 1], [14, 0], {
                  extrapolateLeft: "clamp",
                  extrapolateRight: "clamp",
                })}px)`,
                display: "flex",
                flexDirection: "column",
              }}
            >
              {chapterIndex === 0 ? (
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 26, flex: 1 }}>
                  <div
                    style={{
                      backgroundColor: COLORS.white,
                      borderRadius: 18,
                      border: `1px solid ${COLORS.line}`,
                      padding: 24,
                      display: "flex",
                      flexDirection: "column",
                      gap: 12,
                    }}
                  >
                    <div style={{ fontFamily: FONTS.display, fontSize: 26, color: COLORS.ink }}>
                      Online Bookings
                    </div>
                    {[
                      "09:00 AM · Camille Rivera · Signature haircut",
                      "11:00 AM · David Tan · Balayage & gloss",
                      "02:00 PM · Online Guest · Signature haircut",
                    ].map((row) => (
                      <div
                        key={row}
                        style={{
                          padding: "15px 16px",
                          borderRadius: 12,
                          backgroundColor: COLORS.mist,
                          fontSize: 15.5,
                          fontWeight: 700,
                          color: COLORS.body,
                        }}
                      >
                        {row}
                      </div>
                    ))}
                  </div>

                  <div
                    style={{
                      backgroundColor: COLORS.white,
                      borderRadius: 18,
                      border: `1px solid ${COLORS.burntBorder}`,
                      padding: 24,
                      display: "flex",
                      flexDirection: "column",
                      gap: 12,
                    }}
                  >
                    <div style={{ fontFamily: FONTS.display, fontSize: 26, color: COLORS.ink }}>
                      Walk-in Visits
                    </div>
                    {[
                      "01:00 PM · Hannah Mendoza · Botanical manicure",
                      "04:00 PM · Walk-in Guest · Scalp detox",
                      "Conflict engine verified · 0 overlapping slots",
                    ].map((row, idx) => (
                      <div
                        key={row}
                        style={{
                          padding: "15px 16px",
                          borderRadius: 12,
                          backgroundColor: idx === 2 ? COLORS.successWash : COLORS.blush,
                          color: idx === 2 ? COLORS.success : COLORS.ink,
                          fontSize: 15.5,
                          fontWeight: 700,
                        }}
                      >
                        {row}
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}

              {chapterIndex === 1 ? (
                <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 22, flex: 1 }}>
                  {[
                    {
                      name: "Marco Reyes",
                      role: "Senior Stylist",
                      shift: "09:00 AM – 05:00 PM",
                      breakNote: "12:00 – 01:00 PM Break",
                      commission: "20% Commission",
                    },
                    {
                      name: "Elena Cruz",
                      role: "Color Specialist",
                      shift: "10:00 AM – 06:30 PM",
                      breakNote: "Hair & Skin Certified",
                      commission: "₱50 Fixed / Service",
                    },
                    {
                      name: "Sofia Lim",
                      role: "Nail & Skin Therapist",
                      shift: "10:00 AM – 04:00 PM",
                      breakNote: "Approved Leave Synced",
                      commission: "15% Commission",
                    },
                  ].map((staff, idx) => {
                    const cardP = spring({
                      frame: Math.max(0, localFrame - idx * 12),
                      fps,
                      config: { damping: 18, stiffness: 160 },
                    });
                    return (
                      <div
                        key={staff.name}
                        style={{
                          opacity: cardP,
                          transform: `translateY(${interpolate(cardP, [0, 1], [18, 0], {
                            extrapolateLeft: "clamp",
                            extrapolateRight: "clamp",
                          })}px)`,
                          backgroundColor: COLORS.white,
                          borderRadius: 18,
                          border: `1px solid ${COLORS.line}`,
                          padding: 26,
                          display: "flex",
                          flexDirection: "column",
                          justifyContent: "space-between",
                        }}
                      >
                        <div>
                          <div style={{ fontSize: 22, fontWeight: 800, color: COLORS.ink }}>
                            {staff.name}
                          </div>
                          <div style={{ fontSize: 15, color: COLORS.muted, marginTop: 4 }}>
                            {staff.role}
                          </div>
                          <div
                            style={{
                              marginTop: 22,
                              padding: "12px 14px",
                              borderRadius: 12,
                              backgroundColor: COLORS.mist,
                              fontWeight: 700,
                              fontSize: 15,
                              color: COLORS.body,
                            }}
                          >
                            {staff.shift}
                          </div>
                          <div
                            style={{
                              marginTop: 10,
                              padding: "10px 14px",
                              borderRadius: 12,
                              backgroundColor: COLORS.cream,
                              fontWeight: 600,
                              fontSize: 14.5,
                              color: COLORS.muted,
                            }}
                          >
                            {staff.breakNote}
                          </div>
                        </div>

                        <div
                          style={{
                            paddingTop: 16,
                            borderTop: `1px solid ${COLORS.hairline}`,
                            color: COLORS.burnt,
                            fontWeight: 800,
                            fontSize: 15.5,
                          }}
                        >
                          {staff.commission}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : null}

              {chapterIndex === 2 ? (
                <div style={{ display: "grid", gridTemplateColumns: "0.85fr 1.15fr", gap: 28, flex: 1 }}>
                  <div
                    style={{
                      backgroundColor: COLORS.white,
                      borderRadius: 18,
                      border: `1px solid ${COLORS.line}`,
                      padding: 26,
                      display: "flex",
                      flexDirection: "column",
                      justifyContent: "center",
                      gap: 16,
                    }}
                  >
                    <div style={{ fontFamily: FONTS.display, fontSize: 28, color: COLORS.ink }}>
                      Website & Branding
                    </div>
                    <div style={{ fontSize: 16, color: COLORS.muted, lineHeight: 1.5 }}>
                      Each tenant controls its own palette, copy, and public booking URL.
                    </div>
                    <div style={{ display: "flex", flexDirection: "column", gap: 10, marginTop: 6 }}>
                      {BRAND_MORPHS.map((m, i) => (
                        <div
                          key={m.name}
                          style={{
                            padding: "12px 16px",
                            borderRadius: 12,
                            border: `1.5px solid ${i === brandIndex ? m.accent : COLORS.line}`,
                            backgroundColor: i === brandIndex ? m.bg : COLORS.white,
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "space-between",
                            fontWeight: 700,
                            fontSize: 15,
                            color: COLORS.ink,
                          }}
                        >
                          <span>{m.category}</span>
                          <span
                            style={{
                              width: 18,
                              height: 18,
                              borderRadius: "50%",
                              backgroundColor: m.accent,
                            }}
                          />
                        </div>
                      ))}
                    </div>
                  </div>

                  <div
                    style={{
                      backgroundColor: brand.bg,
                      borderRadius: 20,
                      border: `1.5px solid ${brand.accent}`,
                      padding: 36,
                      display: "flex",
                      flexDirection: "column",
                      justifyContent: "space-between",
                    }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <div style={{ fontFamily: FONTS.display, fontSize: 28, color: brand.ink }}>
                        {brand.name}
                      </div>
                      <div
                        style={{
                          fontSize: 13.5,
                          fontWeight: 800,
                          color: brand.accent,
                        }}
                      >
                        Published
                      </div>
                    </div>
                    <div>
                      <div style={{ fontFamily: FONTS.display, fontSize: 50, color: brand.ink }}>
                        {brand.tagline}
                      </div>
                      <div
                        style={{
                          marginTop: 22,
                          display: "inline-block",
                          padding: "14px 26px",
                          borderRadius: 12,
                          backgroundColor: brand.accent,
                          color: COLORS.white,
                          fontWeight: 800,
                          fontSize: 17,
                        }}
                      >
                        Book an Appointment
                      </div>
                    </div>
                  </div>
                </div>
              ) : null}

              {chapterIndex === 3 ? (
                <div style={{ display: "grid", gridTemplateColumns: "1.2fr 0.8fr", gap: 26, flex: 1 }}>
                  <div
                    style={{
                      backgroundColor: COLORS.white,
                      borderRadius: 18,
                      border: `1px solid ${COLORS.line}`,
                      padding: 28,
                      display: "flex",
                      flexDirection: "column",
                      justifyContent: "space-between",
                    }}
                  >
                    <div style={{ fontFamily: FONTS.display, fontSize: 28, color: COLORS.ink }}>
                      Weekly Sales Volume
                    </div>
                    <div
                      style={{
                        display: "flex",
                        alignItems: "flex-end",
                        justifyContent: "space-between",
                        gap: 18,
                        height: 300,
                      }}
                    >
                      {[
                        { day: "Mon", val: 52 },
                        { day: "Tue", val: 68 },
                        { day: "Wed", val: 62 },
                        { day: "Thu", val: 80 },
                        { day: "Fri", val: 92 },
                        { day: "Sat", val: 100 },
                      ].map((bar, i) => {
                        const barP = spring({
                          frame: Math.max(0, localFrame - i * 8),
                          fps,
                          config: { damping: 16, stiffness: 140 },
                        });
                        const h = Math.round((bar.val / 100) * 240 * barP);
                        return (
                          <div
                            key={bar.day}
                            style={{
                              flex: 1,
                              display: "flex",
                              flexDirection: "column",
                              alignItems: "center",
                              gap: 10,
                            }}
                          >
                            <div
                              style={{
                                width: "100%",
                                height: h,
                                borderRadius: "10px 10px 4px 4px",
                                backgroundColor: i >= 4 ? COLORS.burnt : "#f1b98a",
                              }}
                            />
                            <div style={{ fontWeight: 700, fontSize: 15, color: COLORS.muted }}>
                              {bar.day}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div
                    style={{
                      backgroundColor: COLORS.white,
                      borderRadius: 18,
                      border: `1px solid ${COLORS.line}`,
                      padding: 28,
                      display: "flex",
                      flexDirection: "column",
                      justifyContent: "space-between",
                    }}
                  >
                    <div>
                      <div style={{ fontFamily: FONTS.display, fontSize: 28, color: COLORS.ink }}>
                        BIR-Ready Exports
                      </div>
                      <p style={{ fontSize: 16.5, color: COLORS.muted, lineHeight: 1.55, marginTop: 12 }}>
                        Daily transaction logs, customer history, and organized tax-prep summaries
                        available on every plan.
                      </p>
                    </div>
                    <div
                      style={{
                        padding: "14px 18px",
                        borderRadius: 12,
                        backgroundColor: COLORS.ink,
                        color: COLORS.white,
                        textAlign: "center",
                        fontWeight: 800,
                        fontSize: 16,
                      }}
                    >
                      Export Monthly Summary
                    </div>
                  </div>
                </div>
              ) : null}
            </div>

            {/* Subtle 3px chapter progress bar at bottom edge of laptop */}
            <div
              style={{
                position: "absolute",
                left: 0,
                right: 0,
                bottom: 0,
                height: 3,
                backgroundColor: COLORS.hairline,
              }}
            >
              <div
                style={{
                  width: `${overallProgress}%`,
                  height: "100%",
                  backgroundColor: COLORS.burnt,
                }}
              />
            </div>
          </div>
        </LaptopFrame>
      </div>
    </BrandBackground>
  );
};
