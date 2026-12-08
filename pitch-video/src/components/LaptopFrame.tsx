import type { ReactNode } from "react";
import { COLORS, FONTS } from "../theme";

type LaptopFrameProps = {
  width?: number;
  height?: number;
  url?: string;
  children: ReactNode;
};

export const LaptopFrame: React.FC<LaptopFrameProps> = ({
  width = 1120,
  height = 720,
  url = "bella-vita.fides.ph/dashboard",
  children,
}) => {
  return (
    <div
      style={{
        width,
        height,
        borderRadius: 20,
        backgroundColor: COLORS.white,
        border: `1.5px solid ${COLORS.line}`,
        boxShadow:
          "0 36px 84px -20px rgba(9, 16, 29, 0.18), 0 10px 26px -10px rgba(9, 16, 29, 0.08)",
        display: "flex",
        flexDirection: "column",
        overflow: "hidden",
        flexShrink: 0,
      }}
    >
      <div
        style={{
          height: 46,
          backgroundColor: "#f8f9fb",
          borderBottom: `1px solid ${COLORS.line}`,
          padding: "0 18px",
          display: "grid",
          gridTemplateColumns: "80px 1fr 80px",
          alignItems: "center",
          flexShrink: 0,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <span style={{ width: 11, height: 11, borderRadius: "50%", backgroundColor: "#e2e5ea" }} />
          <span style={{ width: 11, height: 11, borderRadius: "50%", backgroundColor: "#e2e5ea" }} />
          <span style={{ width: 11, height: 11, borderRadius: "50%", backgroundColor: "#e2e5ea" }} />
        </div>

        <div
          style={{
            justifySelf: "center",
            width: "100%",
            maxWidth: 460,
            height: 28,
            borderRadius: 8,
            backgroundColor: COLORS.white,
            border: `1px solid ${COLORS.line}`,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontFamily: FONTS.sans,
            fontSize: 13,
            fontWeight: 600,
            color: COLORS.muted,
          }}
        >
          {url}
        </div>

        <div />
      </div>

      <div
        style={{
          flex: 1,
          backgroundColor: "#fbfbfc",
          overflow: "hidden",
          position: "relative",
          display: "flex",
          flexDirection: "column",
        }}
      >
        {children}
      </div>
    </div>
  );
};
