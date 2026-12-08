import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { BrandBackground } from "../components/BrandBackground";
import { MaskedLine } from "../components/MaskedLine";
import { COLORS, FONTS, type ClipProps } from "../theme";

const PLANS = [
  {
    name: "Basic",
    price: "₱499",
    desc: "For solo practitioners & starter shops",
    featured: false,
    bullets: [
      "Branded booking website",
      "Online & walk-in scheduling",
      "Sales, activity & BIR reports",
    ],
  },
  {
    name: "Business",
    price: "₱1,499",
    desc: "For growing service teams & studios",
    featured: true,
    bullets: [
      "Everything in Basic",
      "Staff commissions & full CRM",
      "Custom domain support",
    ],
  },
  {
    name: "Enterprise",
    price: "₱2,999",
    desc: "For high-volume multi-chair operations",
    featured: false,
    bullets: [
      "Unlimited staff seats",
      "Unlimited monthly bookings",
      "Priority onboarding & support",
    ],
  },
] as const;

export const Clip06InvestorScalePricing: React.FC<ClipProps> = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const footerOpacity = interpolate(frame, [130, 165], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <BrandBackground variant="warm">
      <div
        style={{
          width: "100%",
          height: "100%",
          padding: "88px 110px 84px",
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
              fontSize: 66,
              color: COLORS.ink,
              margin: 0,
              lineHeight: 1.08,
              fontWeight: 400,
            }}
          >
            <MaskedLine delay={4}>
              Transparent pricing built for{" "}
              <span style={{ color: COLORS.burnt }}>Philippine MSMEs.</span>
            </MaskedLine>
          </h2>
        </div>

        {/* 3 Clean Plan Cards */}
        <div
          style={{
            width: "100%",
            maxWidth: 1480,
            display: "grid",
            gridTemplateColumns: "repeat(3, 1fr)",
            gap: 32,
            alignItems: "stretch",
          }}
        >
          {PLANS.map((plan, idx) => {
            const p = spring({
              frame: Math.max(0, frame - (28 + idx * 16)),
              fps,
              config: { damping: 18, stiffness: 150 },
            });
            return (
              <div
                key={plan.name}
                style={{
                  opacity: p,
                  transform: `translateY(${interpolate(p, [0, 1], [30, 0], {
                    extrapolateLeft: "clamp",
                    extrapolateRight: "clamp",
                  })}px)`,
                  backgroundColor: plan.featured ? COLORS.burnt : COLORS.white,
                  color: plan.featured ? COLORS.white : COLORS.ink,
                  borderRadius: 24,
                  padding: 38,
                  border: `1.5px solid ${plan.featured ? COLORS.burntDark : COLORS.line}`,
                  boxShadow: plan.featured
                    ? "0 26px 64px -16px rgba(195,80,0,0.34)"
                    : "0 14px 36px -12px rgba(9,16,29,0.06)",
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "space-between",
                }}
              >
                <div>
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                    }}
                  >
                    <div style={{ fontFamily: FONTS.display, fontSize: 38 }}>{plan.name}</div>
                    {plan.featured ? (
                      <span
                        style={{
                          padding: "5px 12px",
                          borderRadius: 999,
                          backgroundColor: COLORS.powder,
                          color: COLORS.burnt,
                          fontWeight: 800,
                          fontSize: 12.5,
                          textTransform: "uppercase",
                          letterSpacing: "0.04em",
                        }}
                      >
                        Most Popular
                      </span>
                    ) : null}
                  </div>
                  <div
                    style={{
                      fontSize: 17,
                      marginTop: 6,
                      opacity: plan.featured ? 0.9 : 0.72,
                      fontWeight: 500,
                    }}
                  >
                    {plan.desc}
                  </div>

                  <div style={{ marginTop: 26, display: "flex", alignItems: "baseline", gap: 8 }}>
                    <span style={{ fontSize: 54, fontWeight: 800 }}>{plan.price}</span>
                    <span style={{ fontSize: 18, fontWeight: 600, opacity: 0.85 }}>/ month</span>
                  </div>

                  <div
                    style={{
                      marginTop: 26,
                      paddingTop: 22,
                      borderTop: `1px solid ${
                        plan.featured ? "rgba(255,255,255,0.22)" : COLORS.hairline
                      }`,
                      display: "flex",
                      flexDirection: "column",
                      gap: 14,
                    }}
                  >
                    {plan.bullets.map((b) => (
                      <div
                        key={b}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: 12,
                          fontSize: 18.5,
                          fontWeight: 600,
                        }}
                      >
                        <span
                          style={{
                            color: plan.featured ? COLORS.powder : COLORS.success,
                            fontSize: 16,
                            fontWeight: 800,
                          }}
                        >
                          ✓
                        </span>
                        <span>{b}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Understated editorial architecture footnote */}
        <div
          style={{
            opacity: footerOpacity,
            fontFamily: FONTS.sans,
            fontSize: 20,
            fontWeight: 600,
            color: COLORS.muted,
            letterSpacing: "0.01em",
          }}
        >
          Multi-tenant architecture · Database-enforced isolation · Predictable monthly SaaS revenue
        </div>
      </div>
    </BrandBackground>
  );
};
