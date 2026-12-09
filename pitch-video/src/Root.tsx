import { Composition } from "remotion";
import { FidesPitchMaster } from "./FidesPitchMaster";
import { Clip01ProblemChaos } from "./scenes/Clip01ProblemChaos";
import { Clip02FidesReveal } from "./scenes/Clip02FidesReveal";
import { Clip03MobileBookingShowcase } from "./scenes/Clip03MobileBookingShowcase";
import { Clip04PhoneToDashboardHandoff } from "./scenes/Clip04PhoneToDashboardHandoff";
import { Clip05DashboardFeatureTour } from "./scenes/Clip05DashboardFeatureTour";
import { Clip06InvestorScalePricing } from "./scenes/Clip06InvestorScalePricing";
import { Clip07EndCard } from "./scenes/Clip07EndCard";
import { CLIP_DURATIONS, FPS, HEIGHT, TRANSITION_FRAMES, WIDTH } from "./theme";

const MASTER_DURATION =
  CLIP_DURATIONS.clip01 +
  CLIP_DURATIONS.clip02 +
  CLIP_DURATIONS.clip03 +
  CLIP_DURATIONS.clip04 +
  CLIP_DURATIONS.clip05 +
  CLIP_DURATIONS.clip06 +
  CLIP_DURATIONS.clip07 -
  6 * TRANSITION_FRAMES;

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="FidesPitchMaster"
        component={FidesPitchMaster}
        durationInFrames={MASTER_DURATION}
        fps={FPS}
        width={WIDTH}
        height={HEIGHT}
        defaultProps={{
          showLabels: true,
          showSubtitles: true,
          withAudio: true,
          bgmFile: "footage/bgm.mp3",
        }}
      />
      <Composition
        id="Clip01-ProblemChaos"
        component={Clip01ProblemChaos}
        durationInFrames={CLIP_DURATIONS.clip01}
        fps={FPS}
        width={WIDTH}
        height={HEIGHT}
        defaultProps={{ showLabels: true, showSubtitles: true, withAudio: true }}
      />
      <Composition
        id="Clip02-FidesReveal"
        component={Clip02FidesReveal}
        durationInFrames={CLIP_DURATIONS.clip02}
        fps={FPS}
        width={WIDTH}
        height={HEIGHT}
        defaultProps={{ showLabels: true, showSubtitles: true, withAudio: true }}
      />
      <Composition
        id="Clip03-MobileBookingShowcase"
        component={Clip03MobileBookingShowcase}
        durationInFrames={CLIP_DURATIONS.clip03}
        fps={FPS}
        width={WIDTH}
        height={HEIGHT}
        defaultProps={{ showLabels: true, showSubtitles: true, withAudio: true }}
      />
      <Composition
        id="Clip04-PhoneToDashboardHandoff"
        component={Clip04PhoneToDashboardHandoff}
        durationInFrames={CLIP_DURATIONS.clip04}
        fps={FPS}
        width={WIDTH}
        height={HEIGHT}
        defaultProps={{ showLabels: true, showSubtitles: true, withAudio: true }}
      />
      <Composition
        id="Clip05-DashboardFeatureTour"
        component={Clip05DashboardFeatureTour}
        durationInFrames={CLIP_DURATIONS.clip05}
        fps={FPS}
        width={WIDTH}
        height={HEIGHT}
        defaultProps={{ showLabels: true, showSubtitles: true, withAudio: true }}
      />
      <Composition
        id="Clip06-InvestorScalePricing"
        component={Clip06InvestorScalePricing}
        durationInFrames={CLIP_DURATIONS.clip06}
        fps={FPS}
        width={WIDTH}
        height={HEIGHT}
        defaultProps={{ showLabels: true, showSubtitles: true, withAudio: true }}
      />
      <Composition
        id="Clip07-EndCard"
        component={Clip07EndCard}
        durationInFrames={CLIP_DURATIONS.clip07}
        fps={FPS}
        width={WIDTH}
        height={HEIGHT}
        defaultProps={{ showLabels: true, showSubtitles: true, withAudio: true }}
      />
    </>
  );
};
