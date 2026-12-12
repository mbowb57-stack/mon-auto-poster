import {
  AbsoluteFill,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
// Polices embarquées localement (pas besoin d'Internet au rendu).
import "@fontsource/montserrat/500.css";
import "@fontsource/montserrat/800.css";

const fontFamily = "Montserrat";

export const Demo: React.FC<{ title: string; subtitle: string }> = ({ title, subtitle }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const pop = spring({ frame, fps, config: { damping: 12 } });
  const sub = spring({ frame: frame - 20, fps, config: { damping: 200 } });
  const hue = interpolate(frame, [0, 150], [250, 330]);

  return (
    <AbsoluteFill
      style={{
        background: `linear-gradient(160deg, hsl(${hue},70%,18%), hsl(${hue + 40},80%,8%))`,
        justifyContent: "center",
        alignItems: "center",
        fontFamily,
        color: "white",
        textAlign: "center",
      }}
    >
      <div style={{ fontSize: 120, fontWeight: 800, transform: `scale(${pop})`, lineHeight: 1.05 }}>
        {title}
      </div>
      <div
        style={{
          fontSize: 56,
          fontWeight: 500,
          marginTop: 40,
          opacity: sub,
          transform: `translateY(${(1 - sub) * 60}px)`,
        }}
      >
        {subtitle}
      </div>
    </AbsoluteFill>
  );
};
