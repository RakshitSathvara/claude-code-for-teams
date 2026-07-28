import { ImageResponse } from "next/og";

export const alt = "Claude Code for Teams — agents, skills & hooks";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

// Note: every element with more than one child needs an explicit display value,
// and only characters covered by the built-in font are safe here — a decorative
// glyph triggers a dynamic font fetch that fails in an offline build.
export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "#0d0e11",
          padding: 72,
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <div
            style={{
              display: "flex",
              width: 40,
              height: 40,
              borderRadius: 10,
              background: "#e08461",
            }}
          />
          <div style={{ display: "flex", color: "#9aa1ae", fontSize: 26 }}>
            Claude Code for Teams
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
          <div
            style={{
              display: "flex",
              color: "#e9eaee",
              fontSize: 66,
              letterSpacing: "-0.03em",
              fontWeight: 600,
            }}
          >
            Stop prompting.
          </div>
          <div
            style={{
              display: "flex",
              gap: 18,
              color: "#e9eaee",
              fontSize: 66,
              letterSpacing: "-0.03em",
              fontWeight: 600,
            }}
          >
            <span>Start building the</span>
            <span style={{ color: "#e08461" }}>system.</span>
          </div>
          <div style={{ display: "flex", color: "#9aa1ae", fontSize: 27, marginTop: 12 }}>
            Subagents · Skills · Hooks · Slash commands · MCP · Plugins
          </div>
        </div>

        <div style={{ display: "flex", gap: 12 }}>
          {["#62c3a4", "#a68ce8", "#e0a25e", "#6fb4ea", "#e086b6", "#a8c96a"].map((c) => (
            <div key={c} style={{ display: "flex", width: 64, height: 6, background: c }} />
          ))}
        </div>
      </div>
    ),
    size,
  );
}
