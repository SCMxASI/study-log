import { ImageResponse } from "next/og";

export function makeIcon(size: number) {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#0f8a78",
          color: "#f2f5f3",
          fontSize: size * 0.56,
          fontWeight: 700,
        }}
      >
        S
      </div>
    ),
    { width: size, height: size }
  );
}