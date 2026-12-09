import { Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { BrandBackground } from "../components/BrandBackground";
import { MaskedLine } from "../components/MaskedLine";
import { PhoneFrame } from "../components/PhoneFrame";
import { TapTarget } from "../components/TapTarget";
import { COLORS, FONTS, type ClipProps } from "../theme";

const STEPS = [
  { num: "01", title: "Pick Service", detail: "Clear pricing and service duration" },
  { num: "02", title: "Choose Specialist", detail: "Matched to service skills" },
  { num: "03", title: "Live Slots", detail: "Calculated from shifts & existing bookings" },
  { num: "04", title: "Confirmed", detail: "Instant booking in under 60 seconds" },
] as const;

export const Clip03MobileBookingShowcase: React.FC<ClipProps> = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const activeStep = frame < 430 ? 0 : frame < 565 ? 1 : frame < 740 ? 2 : 3;

  const phoneIn = spring({
    frame: Math.max(0, frame - 6),
    fps,
    config: { damping: 18, stiffness: 135 },
  });

  const serviceSelected = frame >= 365;
  const staffSelected = frame >= 490;
  const slotSelected = frame >= 645;
  const confirmed = frame >= 796;

  const confirmPop = spring({
    frame: Math.max(0, frame - 796),
    fps,
    config: { damping: 16, stiffness: 170 },
  });

  const stickySummary =
    activeStep === 0
      ? serviceSelected
        ? "Signature haircut · ₱650"
        : "1 service · 45 min"
      : activeStep === 1
        ? staffSelected
          ? "Marco Reyes · ₱650"
          : "Select a specialist"
        : activeStep === 2
          ? slotSelected
            ? "Tomorrow, 2:00 PM · ₱650"
            : "Pick an open slot"
          : "Total · ₱650";

  return (
    <BrandBackground variant="warm">
      <div
        style={{
          width: "100%",
          height: "100%",
          padding: "86px 130px",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 88,
        }}
      >
        {/* Left: Editorial headline + sleek step rail */}
        <div style={{ flex: 1, maxWidth: 740 }}>
          <div
            style={{
              fontFamily: FONTS.display,
              fontSize: 68,
              lineHeight: 1.08,
              color: COLORS.ink,
              letterSpacing: "-0.015em",
            }}
          >
            <MaskedLine delay={4}>Book from any phone</MaskedLine>
            <MaskedLine delay={12}>
              in under <span style={{ color: COLORS.burnt }}>60 seconds.</span>
            </MaskedLine>
          </div>

          <p
            style={{
              fontSize: 23,
              color: COLORS.muted,
              margin: "18px 0 42px",
              fontWeight: 500,
              lineHeight: 1.45,
            }}
          >
            Customers open Bella Vita Studio right in their mobile browser and reserve live slots.
          </p>

          <div style={{ display: "flex", flexDirection: "column" }}>
            {STEPS.map((step, idx) => {
              const isActive = idx === activeStep;
              const isDone = idx < activeStep || (idx === 3 && confirmed);

              return (
                <div
                  key={step.num}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 22,
                    padding: "18px 0",
                    borderTop: `1px solid ${COLORS.line}`,
                    borderBottom: idx === STEPS.length - 1 ? `1px solid ${COLORS.line}` : "none",
                    opacity: isActive || isDone ? 1 : 0.45,
                  }}
                >
                  <div
                    style={{
                      width: 38,
                      fontSize: 16,
                      fontWeight: 800,
                      color: isDone
                        ? COLORS.success
                        : isActive
                          ? COLORS.burnt
                          : COLORS.muted,
                    }}
                  >
                    {isDone ? "✓" : step.num}
                  </div>
                  <div style={{ flex: 1 }}>
                    <div
                      style={{
                        fontSize: 24,
                        fontWeight: isActive ? 800 : 700,
                        color: COLORS.ink,
                      }}
                    >
                      {step.title}
                    </div>
                    <div style={{ fontSize: 17, color: COLORS.muted, fontWeight: 500 }}>
                      {step.detail}
                    </div>
                  </div>
                  {isActive ? (
                    <div
                      style={{
                        width: 10,
                        height: 10,
                        borderRadius: "50%",
                        backgroundColor: COLORS.burnt,
                      }}
                    />
                  ) : null}
                </div>
              );
            })}
          </div>
        </div>

        {/* Right: Realistic Bella Vita Mobile Booking Screen */}
        <div
          style={{
            opacity: phoneIn,
            transform: `translateY(${interpolate(phoneIn, [0, 1], [36, 0], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            })}px)`,
          }}
        >
          <PhoneFrame width={420} height={856}>
            {/* Header */}
            <div
              style={{
                padding: "12px 20px",
                backgroundColor: COLORS.cream,
                borderBottom: `1px solid ${COLORS.sand}`,
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                flexShrink: 0,
              }}
            >
              <div style={{ fontFamily: FONTS.display, fontSize: 21, color: "#231F1A" }}>
                Bella Vita Studio
              </div>
              <div
                style={{
                  fontSize: 12,
                  fontWeight: 700,
                  color: COLORS.muted,
                }}
              >
                Step {activeStep + 1} of 4
              </div>
            </div>

            {/* Scrollable Body (flex: 1) */}
            <div
              style={{
                flex: 1,
                padding: "16px 18px",
                display: "flex",
                flexDirection: "column",
                gap: 12,
                overflow: "hidden",
              }}
            >
              {activeStep === 0 ? (
                <>
                  <div
                    style={{
                      position: "relative",
                      height: 156,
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
                          "linear-gradient(to top, rgba(35,31,26,0.80), rgba(35,31,26,0.08))",
                        padding: 14,
                        display: "flex",
                        flexDirection: "column",
                        justifyContent: "flex-end",
                      }}
                    >
                      <div style={{ fontFamily: FONTS.display, fontSize: 22, color: COLORS.white }}>
                        A little time for yourself.
                      </div>
                      <div style={{ fontSize: 12, color: "rgba(255,255,255,0.84)" }}>
                        Salcedo Village, Makati
                      </div>
                    </div>
                  </div>

                  <div style={{ fontSize: 14, fontWeight: 800, color: COLORS.ink, marginTop: 2 }}>
                    Select a service
                  </div>

                  <TapTarget tapFrame={365} borderRadius={16}>
                    <div
                      style={{
                        padding: 14,
                        borderRadius: 16,
                        backgroundColor: serviceSelected ? "rgba(201,110,75,0.10)" : COLORS.white,
                        border: `1.5px solid ${serviceSelected ? "#C96E4B" : COLORS.line}`,
                      }}
                    >
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                        }}
                      >
                        <span style={{ fontWeight: 800, fontSize: 15, color: COLORS.ink }}>
                          Signature haircut
                        </span>
                        <span
                          style={{
                            width: 20,
                            height: 20,
                            borderRadius: "50%",
                            backgroundColor: serviceSelected ? COLORS.success : COLORS.white,
                            border: `1.5px solid ${serviceSelected ? COLORS.success : COLORS.line}`,
                            color: COLORS.white,
                            fontSize: 12,
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            fontWeight: 800,
                          }}
                        >
                          {serviceSelected ? "✓" : ""}
                        </span>
                      </div>
                      <div style={{ fontSize: 12.5, color: COLORS.muted, marginTop: 3 }}>
                        Precision cut, scalp massage & blowout
                      </div>
                      <div style={{ fontSize: 13.5, fontWeight: 800, color: "#C96E4B", marginTop: 6 }}>
                        ₱650 · 45 min
                      </div>
                    </div>
                  </TapTarget>

                  {[
                    {
                      name: "Balayage & gloss",
                      desc: "Hand-painted highlights & gloss",
                      meta: "₱4,800 · 120 min",
                    },
                    {
                      name: "Wellness massage",
                      desc: "Warm aromatic full-body massage",
                      meta: "₱1,200 · 60 min",
                    },
                  ].map((svc) => (
                    <div
                      key={svc.name}
                      style={{
                        padding: 14,
                        borderRadius: 16,
                        backgroundColor: COLORS.white,
                        border: `1.5px solid ${COLORS.line}`,
                      }}
                    >
                      <div style={{ fontWeight: 800, fontSize: 15, color: COLORS.ink }}>
                        {svc.name}
                      </div>
                      <div style={{ fontSize: 12.5, color: COLORS.muted, marginTop: 3 }}>
                        {svc.desc}
                      </div>
                      <div style={{ fontSize: 13.5, fontWeight: 800, color: "#C96E4B", marginTop: 6 }}>
                        {svc.meta}
                      </div>
                    </div>
                  ))}
                </>
              ) : null}

              {activeStep === 1 ? (
                <>
                  <div style={{ fontSize: 17, fontWeight: 800, color: COLORS.ink }}>
                    Choose your specialist
                  </div>
                  <div style={{ fontSize: 13, color: COLORS.muted, marginBottom: 4 }}>
                    Showing staff qualified for Signature haircut
                  </div>

                  <TapTarget tapFrame={490} borderRadius={16}>
                    <div
                      style={{
                        padding: 16,
                        borderRadius: 16,
                        backgroundColor: staffSelected ? "rgba(201,110,75,0.10)" : COLORS.white,
                        border: `1.5px solid ${staffSelected ? "#C96E4B" : COLORS.line}`,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                      }}
                    >
                      <div>
                        <div style={{ fontWeight: 800, fontSize: 16, color: COLORS.ink }}>
                          Marco Reyes
                        </div>
                        <div style={{ fontSize: 13, color: COLORS.muted, marginTop: 3 }}>
                          Senior Stylist · Cuts & balayage
                        </div>
                        <div style={{ fontSize: 12, fontWeight: 700, color: COLORS.success, marginTop: 6 }}>
                          Next available: Tomorrow, 10:00 AM
                        </div>
                      </div>
                      <div
                        style={{
                          width: 22,
                          height: 22,
                          borderRadius: "50%",
                          border: `2px solid ${staffSelected ? "#C96E4B" : COLORS.line}`,
                          backgroundColor: staffSelected ? "#C96E4B" : COLORS.white,
                        }}
                      />
                    </div>
                  </TapTarget>

                  {[
                    {
                      name: "Elena Cruz",
                      role: "Color Specialist · Hair & skin",
                      next: "Next available: Thu, 1:00 PM",
                    },
                    {
                      name: "Any available specialist",
                      role: "Automatically assigns earliest open chair",
                      next: "Fastest option",
                    },
                  ].map((st) => (
                    <div
                      key={st.name}
                      style={{
                        padding: 16,
                        borderRadius: 16,
                        backgroundColor: COLORS.white,
                        border: `1.5px solid ${COLORS.line}`,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                      }}
                    >
                      <div>
                        <div style={{ fontWeight: 800, fontSize: 16, color: COLORS.ink }}>
                          {st.name}
                        </div>
                        <div style={{ fontSize: 13, color: COLORS.muted, marginTop: 3 }}>
                          {st.role}
                        </div>
                        <div style={{ fontSize: 12, fontWeight: 600, color: COLORS.muted, marginTop: 6 }}>
                          {st.next}
                        </div>
                      </div>
                      <div
                        style={{
                          width: 22,
                          height: 22,
                          borderRadius: "50%",
                          border: `2px solid ${COLORS.line}`,
                          backgroundColor: COLORS.white,
                        }}
                      />
                    </div>
                  ))}
                </>
              ) : null}

              {activeStep === 2 ? (
                <>
                  <div style={{ fontSize: 17, fontWeight: 800, color: COLORS.ink }}>
                    Select date & time
                  </div>

                  <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 8 }}>
                    {["Tue 8", "Wed 9", "Thu 10", "Fri 11"].map((d, i) => (
                      <div
                        key={d}
                        style={{
                          padding: "10px 6px",
                          borderRadius: 12,
                          textAlign: "center",
                          backgroundColor: i === 1 ? "#231F1A" : COLORS.white,
                          color: i === 1 ? COLORS.white : COLORS.ink,
                          border: `1.5px solid ${i === 1 ? "#231F1A" : COLORS.line}`,
                          fontWeight: 800,
                          fontSize: 13,
                        }}
                      >
                        {d}
                      </div>
                    ))}
                  </div>

                  <div style={{ fontSize: 12.5, fontWeight: 800, color: COLORS.muted, marginTop: 6 }}>
                    MORNING
                  </div>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                    <div
                      style={{
                        padding: "13px 12px",
                        borderRadius: 12,
                        textAlign: "center",
                        fontWeight: 800,
                        fontSize: 14,
                        backgroundColor: COLORS.white,
                        border: `1.5px solid ${COLORS.line}`,
                        color: COLORS.ink,
                      }}
                    >
                      10:00 AM
                    </div>
                    <div
                      style={{
                        padding: "13px 12px",
                        borderRadius: 12,
                        textAlign: "center",
                        fontWeight: 700,
                        fontSize: 14,
                        backgroundColor: COLORS.mist,
                        border: `1.5px solid ${COLORS.mist}`,
                        color: "#b4bac2",
                        textDecoration: "line-through",
                      }}
                    >
                      11:00 AM
                    </div>
                  </div>

                  <div style={{ fontSize: 12.5, fontWeight: 800, color: COLORS.muted, marginTop: 6 }}>
                    AFTERNOON
                  </div>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                    <div
                      style={{
                        padding: "13px 12px",
                        borderRadius: 12,
                        textAlign: "center",
                        fontWeight: 800,
                        fontSize: 14,
                        backgroundColor: COLORS.white,
                        border: `1.5px solid ${COLORS.line}`,
                        color: COLORS.ink,
                      }}
                    >
                      1:00 PM
                    </div>

                    {/* Wrapped directly in TapTarget so ripple hits dead-center on 2:00 PM */}
                    <TapTarget tapFrame={645} borderRadius={12}>
                      <div
                        style={{
                          padding: "13px 12px",
                          borderRadius: 12,
                          textAlign: "center",
                          fontWeight: 800,
                          fontSize: 14,
                          backgroundColor: slotSelected ? "#C96E4B" : COLORS.white,
                          color: slotSelected ? COLORS.white : COLORS.ink,
                          border: `1.5px solid ${slotSelected ? "#C96E4B" : COLORS.line}`,
                        }}
                      >
                        2:00 PM
                      </div>
                    </TapTarget>

                    <div
                      style={{
                        padding: "13px 12px",
                        borderRadius: 12,
                        textAlign: "center",
                        fontWeight: 700,
                        fontSize: 14,
                        backgroundColor: COLORS.mist,
                        border: `1.5px solid ${COLORS.mist}`,
                        color: "#b4bac2",
                        textDecoration: "line-through",
                      }}
                    >
                      3:30 PM
                    </div>
                    <div
                      style={{
                        padding: "13px 12px",
                        borderRadius: 12,
                        textAlign: "center",
                        fontWeight: 800,
                        fontSize: 14,
                        backgroundColor: COLORS.white,
                        border: `1.5px solid ${COLORS.line}`,
                        color: COLORS.ink,
                      }}
                    >
                      4:30 PM
                    </div>
                  </div>

                  {/* Summary card to keep phone screen balanced and authentic */}
                  <div
                    style={{
                      marginTop: "auto",
                      padding: "14px 16px",
                      borderRadius: 14,
                      backgroundColor: COLORS.white,
                      border: `1px solid ${COLORS.line}`,
                      display: "flex",
                      flexDirection: "column",
                      gap: 4,
                    }}
                  >
                    <div style={{ fontSize: 13, fontWeight: 800, color: COLORS.ink }}>
                      Marco Reyes · 45 min
                    </div>
                    <div style={{ fontSize: 12, color: COLORS.muted }}>
                      Salcedo Village, Makati · Shift & break verified
                    </div>
                  </div>
                </>
              ) : null}

              {activeStep === 3 ? (
                !confirmed ? (
                  <>
                    <div style={{ fontSize: 17, fontWeight: 800, color: COLORS.ink }}>
                      Review your booking
                    </div>
                    <div
                      style={{
                        backgroundColor: COLORS.white,
                        borderRadius: 18,
                        padding: 18,
                        border: `1.5px solid ${COLORS.line}`,
                        display: "flex",
                        flexDirection: "column",
                        gap: 12,
                        fontSize: 14.5,
                      }}
                    >
                      <div style={{ fontWeight: 800, fontSize: 17, color: COLORS.ink }}>
                        Signature haircut
                      </div>
                      <div style={{ color: COLORS.muted }}>Specialist: Marco Reyes</div>
                      <div style={{ color: COLORS.muted }}>Schedule: Wed 9 · 2:00 PM (45 min)</div>
                      <div style={{ color: COLORS.muted }}>Location: 142 Leviste St, Makati</div>
                      <div
                        style={{
                          borderTop: `1px solid ${COLORS.hairline}`,
                          paddingTop: 12,
                          display: "flex",
                          justifyContent: "space-between",
                          fontWeight: 800,
                          fontSize: 17,
                          color: COLORS.ink,
                        }}
                      >
                        <span>Total</span>
                        <span>₱650</span>
                      </div>
                    </div>

                    <div
                      style={{
                        padding: 14,
                        borderRadius: 14,
                        backgroundColor: COLORS.white,
                        border: `1px solid ${COLORS.line}`,
                        fontSize: 13,
                        color: COLORS.muted,
                        lineHeight: 1.45,
                      }}
                    >
                      Instant confirmation — no downpayment or app install needed.
                    </div>
                  </>
                ) : (
                  <div
                    style={{
                      margin: "auto 0",
                      transform: `scale(${0.92 + 0.08 * confirmPop})`,
                      opacity: confirmPop,
                      backgroundColor: COLORS.white,
                      border: `1.5px solid ${COLORS.success}`,
                      borderRadius: 22,
                      padding: 28,
                      textAlign: "center",
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "center",
                      gap: 10,
                    }}
                  >
                    <div
                      style={{
                        width: 58,
                        height: 58,
                        borderRadius: "50%",
                        backgroundColor: COLORS.success,
                        color: COLORS.white,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        fontSize: 28,
                        fontWeight: 800,
                      }}
                    >
                      ✓
                    </div>
                    <div style={{ fontFamily: FONTS.display, fontSize: 29, color: COLORS.ink }}>
                      Booking confirmed
                    </div>
                    <div style={{ fontSize: 14.5, color: COLORS.body, fontWeight: 700 }}>
                      Signature haircut · Marco Reyes
                    </div>
                    <div style={{ fontSize: 14, color: COLORS.muted }}>
                      Wed 9 at 2:00 PM · ₱650
                    </div>
                  </div>
                )
              ) : null}
            </div>

            {/* Sticky bottom action bar */}
            {!confirmed ? (
              <div
                style={{
                  padding: "12px 18px 18px",
                  backgroundColor: COLORS.white,
                  borderTop: `1px solid ${COLORS.hairline}`,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 12,
                  flexShrink: 0,
                }}
              >
                <div style={{ fontSize: 13, fontWeight: 700, color: COLORS.ink }}>
                  {stickySummary}
                </div>
                {activeStep === 3 ? (
                  <TapTarget tapFrame={790} borderRadius={12}>
                    <div
                      style={{
                        padding: "12px 20px",
                        borderRadius: 12,
                        backgroundColor: "#C96E4B",
                        color: COLORS.white,
                        fontWeight: 800,
                        fontSize: 14,
                      }}
                    >
                      Confirm booking
                    </div>
                  </TapTarget>
                ) : (
                  <div
                    style={{
                      padding: "12px 20px",
                      borderRadius: 12,
                      backgroundColor: "#231F1A",
                      color: COLORS.white,
                      fontWeight: 800,
                      fontSize: 14,
                    }}
                  >
                    Continue
                  </div>
                )}
              </div>
            ) : null}
          </PhoneFrame>
        </div>
      </div>
    </BrandBackground>
  );
};
