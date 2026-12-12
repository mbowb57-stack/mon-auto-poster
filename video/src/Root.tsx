import { Composition } from "remotion";
import { Demo } from "./Demo";

// Format TikTok : 1080x1920, 30 fps.
export const RemotionRoot: React.FC = () => (
  <Composition
    id="Demo"
    component={Demo}
    durationInFrames={150}
    fps={30}
    width={1080}
    height={1920}
    defaultProps={{ title: "Mon auto-poster", subtitle: "Remotion est prêt" }}
  />
);
