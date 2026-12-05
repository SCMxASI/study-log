import { ImageResponse } from "next/og";

export function makeIcon(size: number, rounded = false) {
  const h = size * 0.15;
  const gap = size * 0.1;
  const bar = (w: number, color: string) => (
    <div
      style={{
        width: size * w,
        height: h,
        borderRadius: h / 2,
        background: color,
        display: "flex",
      }}
    />
  );

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "flex-start",
          justifyContent: "center",
          gap,
          paddingLeft: size * 0.2,
          background: "#4f7f5f",
          borderRadius: rounded ? size * 0.22 : 0,
        }}
      >
        {bar(0.6, "#f6f1e3")}
        {bar(0.42, "#f0a486")}
        {bar(0.52, "#f6f1e3")}
      </div>
    ),
    { width: size, height: size }
  );
}