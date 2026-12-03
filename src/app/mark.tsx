import { ImageResponse } from "next/og";

/** The app mark for icons: an x with an exponent, on the app's dark ground. */
export function mark(size: number) {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#111110" }}>
        <div style={{ display: "flex", alignItems: "flex-start", color: "#eee9df", fontStyle: "italic", fontFamily: "serif" }}>
          <span style={{ fontSize: size * 0.56, lineHeight: 1 }}>x</span>
          <span style={{ fontSize: size * 0.3, lineHeight: 1, color: "#7fb0ff", marginTop: -size * 0.04 }}>n</span>
        </div>
      </div>
    ),
    { width: size, height: size },
  );
}
