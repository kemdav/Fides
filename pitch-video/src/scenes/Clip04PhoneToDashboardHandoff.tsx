import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { BrandBackground } from "../components/BrandBackground";
import { LaptopFrame } from "../components/LaptopFrame";
import { MaskedLine } from "../components/MaskedLine";
import { PhoneFrame } from "../components/PhoneFrame";
import { TapTarget } from "../components/TapTarget";
import { COLORS, FONTS, type ClipProps } from "../theme";

const EXISTING_ROWS = [
  {
    time: "09:00 AM",
    customer: "Camille Rivera",
    service: "Signature haircut",
    staff: "Marco Reyes",
    source: "Online",
    status: "Completed",
  },
  {
    time: "11:00 AM",
    customer: "David Tan",
    service: "Balayage & gloss",
    staff: "Elena Cruz",
    source: "Online",
    status: "In Service",
  },
  {
    time: "01:00 PM",
    customer: "Hannah Mendoza",
    service: "Botanical manicure",
    staff: "Sofia Lim",
    source: "Walk-in",
    status: "Confirmed",
  },
  {
    time: "03:30 PM",
    customer: "Isabel Villanueva",
    service: "Signature haircut",
    staff: "Marco Reyes",
    source: "Online",
    status: "Confirmed",
  },
] as const;

export const Clip04PhoneToDashboardHandoff: React.FC<ClipProps> = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const phoneConfirmed = frame >= 95;
  const arrived = frame >= 135;

  const phoneConfirmP = spring({
    frame: Math.max(0, frame - 95),
    fps,
    config: { damping: 16, stiffness: 170 },
  });

  const rowArriveP = spring({
    frame: Math.max(0, frame - 135),
    fps,
    config: { damping: 18, stiffness: 150 },
  });

  const toastP = spring({
    frame: Math.max(0, frame - 135),
    fps,
    config: { damping: 16, stiffness: 160 },
  });

  const toastFadeOut = interpolate(frame, [320, 355], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const bookingsCount = arrived ? "6" : "5";
  const revenueLabel = arrived ? "₱10,500" : "₱9,850";

  return (
    <BrandBackground variant="warm">
      <div
        style={{
          width: "100%",
          height: "100%",
          padding: "56px 84px 68px",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <div style={{ textAlign: "center" }}>
          <h2
            style={{
              fontFamily: FONTS.display,
              fontSize: 54,
              lineHeight: 1.1,
              color: COLORS.ink,
              margin: 0,
              fontWeight: 400,
            }}
          >
            <MaskedLine delay={4}>
              Booked on mobile. <span style={{ color: COLORS.burnt }}>Live at the front desk.</span>
            </MaskedLine>
          </h2>
        </div>

        <div
          style={{
            width: "100%",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 54,
          }}
        >
          {/* Left: Phone tap -> confirmation */}
          <PhoneFrame width={356} height={740}>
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

            {!phoneConfirmed ? (
              <div
                style={{
                  flex: 1,
                  padding: 18,
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "space-between",
                }}
              >
                <div
                  style={{
                    backgroundColor: COLORS.white,
                    borderRadius: 16,
                    padding: 18,
                    border: `1px solid ${COLORS.line}`,
                    display: "flex",
                    flexDirection: "column",
                    gap: 10,
                  }}
                >
                  <div style={{ fontSize: 13, fontWeight: 700, color: COLORS.muted }}>
                    READY TO BOOK
                  </div>
                  <div style={{ fontWeight: 800, fontSize: 18, color: COLORS.ink }}>
                    Signature haircut
                  </div>
                  <div style={{ fontSize: 14, color: COLORS.muted }}>Marco Reyes</div>
                  <div style={{ fontSize: 14, color: COLORS.muted }}>Wed 9 · 2:00 PM</div>
                  <div
                    style={{
                      borderTop: `1px solid ${COLORS.hairline}`,
                      paddingTop: 10,
                      fontWeight: 800,
                      fontSize: 17,
                      color: COLORS.ink,
                    }}
                  >
                    ₱650
                  </div>
                </div>

                <TapTarget tapFrame={85} borderRadius={14}>
                  <div
                    style={{
                      padding: "15px 18px",
                      borderRadius: 14,
                      backgroundColor: "#C96E4B",
                      color: COLORS.white,
                      textAlign: "center",
                      fontWeight: 800,
                      fontSize: 15,
                    }}
                  >
                    Confirm booking
                  </div>
                </TapTarget>
              </div>
            ) : (
              <div
                style={{
                  flex: 1,
                  padding: 22,
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "center",
                  alignItems: "center",
                  textAlign: "center",
                  gap: 12,
                  opacity: phoneConfirmP,
                  transform: `scale(${0.94 + 0.06 * phoneConfirmP})`,
                }}
              >
                <div
                  style={{
                    width: 60,
                    height: 60,
                    borderRadius: "50%",
                    backgroundColor: COLORS.success,
                    color: COLORS.white,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontSize: 30,
                    fontWeight: 800,
                  }}
                >
                  ✓
                </div>
                <div style={{ fontFamily: FONTS.display, fontSize: 28, color: COLORS.ink }}>
                  Booking confirmed
                </div>
                <div
                  style={{
                    width: "100%",
                    backgroundColor: COLORS.white,
                    borderRadius: 16,
                    padding: 16,
                    border: `1px solid ${COLORS.line}`,
                    textAlign: "left",
                    display: "flex",
                    flexDirection: "column",
                    gap: 5,
                  }}
                >
                  <div style={{ fontWeight: 800, fontSize: 16, color: COLORS.ink }}>
                    Signature haircut
                  </div>
                  <div style={{ fontSize: 13.5, color: COLORS.muted }}>Marco Reyes</div>
                  <div style={{ fontSize: 13.5, color: COLORS.muted }}>Wed 9 · 2:00 PM</div>
                  <div style={{ fontSize: 14.5, fontWeight: 800, color: COLORS.burnt, marginTop: 4 }}>
                    ₱650 · Confirmed
                  </div>
                </div>
              </div>
            )}
          </PhoneFrame>

          {/* Right: Clean Merchant Appointments Workspace */}
          <LaptopFrame width={1320} height={740} url="bella-vita.fides.ph/dashboard/appointments">
            <div style={{ display: "flex", flex: 1, position: "relative" }}>
              {/* Minimal left sidebar */}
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
                    fontSize: 22,
                    color: COLORS.ink,
                    padding: "0 12px 14px",
                  }}
                >
                  Bella Vita
                </div>
                {[
                  { label: "Overview", active: false },
                  { label: "Appointments", active: true },
                  { label: "Walk-ins", active: false },
                  { label: "Staff", active: false },
                  { label: "Customers", active: false },
                  { label: "Reports", active: false },
                ].map((nav) => (
                  <div
                    key={nav.label}
                    style={{
                      padding: "10px 12px",
                      borderRadius: 10,
                      backgroundColor: nav.active ? COLORS.burntSoft : "transparent",
                      color: nav.active ? COLORS.burnt : COLORS.muted,
                      fontWeight: nav.active ? 800 : 600,
                      fontSize: 15,
                    }}
                  >
                    {nav.label}
                  </div>
                ))}
              </div>

              {/* Main area */}
              <div style={{ flex: 1, padding: 28, display: "flex", flexDirection: "column", gap: 20 }}>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                  <div>
                    <div style={{ fontFamily: FONTS.display, fontSize: 32, color: COLORS.ink }}>
                      Appointments
                    </div>
                    <div style={{ fontSize: 15, color: COLORS.muted, fontWeight: 500 }}>
                      Online bookings and walk-ins in one schedule
                    </div>
                  </div>
                </div>

                {/* Minimal Toast Notification inside browser */}
                {arrived ? (
                  <div
                    style={{
                      position: "absolute",
                      top: 22,
                      right: 24,
                      opacity: toastP * toastFadeOut,
                      transform: `translateY(${interpolate(toastP, [0, 1], [-14, 0], {
                        extrapolateLeft: "clamp",
                        extrapolateRight: "clamp",
                      })}px)`,
                      backgroundColor: COLORS.ink,
                      color: COLORS.white,
                      padding: "10px 18px",
                      borderRadius: 12,
                      fontSize: 14,
                      fontWeight: 700,
                      boxShadow: "0 12px 26px rgba(9, 16, 29, 0.16)",
                      display: "flex",
                      alignItems: "center",
                      gap: 10,
                    }}
                  >
                    <span
                      style={{
                        width: 8,
                        height: 8,
                        borderRadius: "50%",
                        backgroundColor: "#34d399",
                      }}
                    />
                    <span>New online booking · 2:00 PM</span>
                  </div>
                ) : null}

                {/* Metrics */}
                <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 16 }}>
                  {[
                    { label: "Today's Bookings", value: bookingsCount, changed: arrived },
                    { label: "Projected Revenue", value: revenueLabel, changed: arrived },
                    { label: "Conflicts", value: "0", changed: false },
                  ].map((kpi) => (
                    <div
                      key={kpi.label}
                      style={{
                        backgroundColor: COLORS.white,
                        borderRadius: 14,
                        padding: "16px 20px",
                        border: `1px solid ${kpi.changed ? COLORS.burntBorder : COLORS.line}`,
                      }}
                    >
                      <div style={{ fontSize: 13.5, fontWeight: 700, color: COLORS.muted }}>
                        {kpi.label}
                      </div>
                      <div
                        style={{
                          fontSize: 30,
                          fontWeight: 800,
                          color: kpi.changed ? COLORS.burnt : COLORS.ink,
                          marginTop: 4,
                        }}
                      >
                        {kpi.value}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Table */}
                <div
                  style={{
                    backgroundColor: COLORS.white,
                    borderRadius: 16,
                    border: `1px solid ${COLORS.line}`,
                    overflow: "hidden",
                    flex: 1,
                  }}
                >
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "110px 1.1fr 1.2fr 1fr 90px 110px",
                      padding: "12px 18px",
                      borderBottom: `1px solid ${COLORS.hairline}`,
                      fontSize: 12.5,
                      fontWeight: 800,
                      color: COLORS.muted,
                      textTransform: "uppercase",
                      letterSpacing: "0.04em",
                    }}
                  >
                    <span>Time</span>
                    <span>Customer</span>
                    <span>Service</span>
                    <span>Staff</span>
                    <span>Source</span>
                    <span>Status</span>
                  </div>

                  {arrived ? (
                    <div
                      style={{
                        opacity: rowArriveP,
                        transform: `translateY(${interpolate(rowArriveP, [0, 1], [-16, 0], {
                          extrapolateLeft: "clamp",
                          extrapolateRight: "clamp",
                        })}px)`,
                        display: "grid",
                        gridTemplateColumns: "110px 1.1fr 1.2fr 1fr 90px 110px",
                        alignItems: "center",
                        padding: "15px 18px",
                        borderBottom: `1px solid ${COLORS.hairline}`,
                        backgroundColor: "rgba(195, 80, 0, 0.06)",
                        fontSize: 14.5,
                        fontWeight: 800,
                        color: COLORS.ink,
                      }}
                    >
                      <span style={{ color: COLORS.burnt }}>02:00 PM</span>
                      <span>New Online Guest</span>
                      <span>Signature haircut</span>
                      <span>Marco Reyes</span>
                      <span style={{ color: COLORS.burnt }}>Online</span>
                      <span style={{ color: COLORS.success }}>Confirmed</span>
                    </div>
                  ) : null}

                  {EXISTING_ROWS.map((row) => (
                    <div
                      key={row.time + row.customer}
                      style={{
                        display: "grid",
                        gridTemplateColumns: "110px 1.1fr 1.2fr 1fr 90px 110px",
                        alignItems: "center",
                        padding: "14px 18px",
                        borderBottom: `1px solid ${COLORS.hairline}`,
                        fontSize: 14.5,
                        fontWeight: 600,
                        color: COLORS.body,
                      }}
                    >
                      <span style={{ fontWeight: 700, color: COLORS.ink }}>{row.time}</span>
                      <span>{row.customer}</span>
                      <span>{row.service}</span>
                      <span>{row.staff}</span>
                      <span>{row.source}</span>
                      <span>{row.status}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </LaptopFrame>
        </div>
      </div>
    </BrandBackground>
  );
};
