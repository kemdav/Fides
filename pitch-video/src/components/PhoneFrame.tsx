import type { ReactNode } from "react";
import { COLORS, FONTS } from "../theme";

type PhoneFrameProps = {
  width?: number;
  height?: number;
  statusBarTime?: string;
  children: ReactNode;
};

export const PhoneFrame: React.FC<PhoneFrameProps> = ({
  width = 410,
  height = 840,
  statusBarTime = "2:14",
  children,
}) => {
  return (
    <div
      style={{
        width,
        height,
        borderRadius: 54,
        backgroundColor: "#141821",
        padding: 14,
        boxShadow:
          "0 36px 80px -16px rgba(9, 16, 29, 0.38), 0 12px 28px -8px rgba(9, 16, 29, 0.22), inset 0 0 0 2px rgba(255,255,255,0.14)",
        display: "flex",
        flexDirection: "column",
        position: "relative",
        flexShrink: 0,
      }}
    >
      <div
        style={{
          flex: 1,
          borderRadius: 42,
          backgroundColor: COLORS.cream,
          overflow: "hidden",
          display: "flex",
          flexDirection: "column",
          position: "relative",
        }}
      >
        <div
          style={{
            height: 40,
            padding: "10px 24px 0",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            position: "relative",
            zIndex: 10,
            fontFamily: FONTS.sans,
            fontSize: 13,
            fontWeight: 700,
            color: COLORS.ink,
          }}
        >
          <span>{statusBarTime}</span>
          <div
            style={{
              position: "absolute",
              left: "50%",
              top: 10,
              transform: "translateX(-50%)",
              width: 104,
              height: 24,
              borderRadius: 999,
              backgroundColor: "#11141c",
            }}
          />
          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <span style={{ fontSize: 11, fontWeight: 800 }}>5G</span>
            <div
              style={{
                width: 22,
                height: 11,
                borderRadius: 3,
                border: `1.5px solid ${COLORS.ink}`,
                padding: 1.5,
                display: "flex",
                alignItems: "center",
              }}
            >
              <div
                style={{
                  width: "82%",
                  height: "100%",
                  borderRadius: 1.5,
                  backgroundColor: COLORS.ink,
                }}
              />
            </div>
          </div>
        </div>

        <div
          style={{
            flex: 1,
            display: "flex",
            flexDirection: "column",
            overflow: "hidden",
            position: "relative",
          }}
        >
          {children}
        </div>
      </div>
    </div>
  );
};
