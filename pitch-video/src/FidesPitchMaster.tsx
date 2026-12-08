import { linearTiming, TransitionSeries } from "@remotion/transitions";
import { fade } from "@remotion/transitions/fade";
import { slide } from "@remotion/transitions/slide";
import { Clip01ProblemChaos } from "./scenes/Clip01ProblemChaos";
import { Clip02FidesReveal } from "./scenes/Clip02FidesReveal";
import { Clip03MobileBookingShowcase } from "./scenes/Clip03MobileBookingShowcase";
import { Clip04PhoneToDashboardHandoff } from "./scenes/Clip04PhoneToDashboardHandoff";
import { Clip05DashboardFeatureTour } from "./scenes/Clip05DashboardFeatureTour";
import { Clip06InvestorScalePricing } from "./scenes/Clip06InvestorScalePricing";
import { Clip07EndCard } from "./scenes/Clip07EndCard";
import { CLIP_DURATIONS, TRANSITION_FRAMES, type ClipProps } from "./theme";

export const FidesPitchMaster: React.FC<ClipProps> = ({ showLabels = true }) => {
  const timing = linearTiming({ durationInFrames: TRANSITION_FRAMES });

  return (
    <TransitionSeries>
      <TransitionSeries.Sequence durationInFrames={CLIP_DURATIONS.clip01}>
        <Clip01ProblemChaos showLabels={showLabels} />
      </TransitionSeries.Sequence>
      <TransitionSeries.Transition presentation={fade()} timing={timing} />

      <TransitionSeries.Sequence durationInFrames={CLIP_DURATIONS.clip02}>
        <Clip02FidesReveal showLabels={showLabels} />
      </TransitionSeries.Sequence>
      <TransitionSeries.Transition
        presentation={slide({ direction: "from-right" })}
        timing={timing}
      />

      <TransitionSeries.Sequence durationInFrames={CLIP_DURATIONS.clip03}>
        <Clip03MobileBookingShowcase showLabels={showLabels} />
      </TransitionSeries.Sequence>
      <TransitionSeries.Transition presentation={fade()} timing={timing} />

      <TransitionSeries.Sequence durationInFrames={CLIP_DURATIONS.clip04}>
        <Clip04PhoneToDashboardHandoff showLabels={showLabels} />
      </TransitionSeries.Sequence>
      <TransitionSeries.Transition
        presentation={slide({ direction: "from-right" })}
        timing={timing}
      />

      <TransitionSeries.Sequence durationInFrames={CLIP_DURATIONS.clip05}>
        <Clip05DashboardFeatureTour showLabels={showLabels} />
      </TransitionSeries.Sequence>
      <TransitionSeries.Transition presentation={fade()} timing={timing} />

      <TransitionSeries.Sequence durationInFrames={CLIP_DURATIONS.clip06}>
        <Clip06InvestorScalePricing showLabels={showLabels} />
      </TransitionSeries.Sequence>
      <TransitionSeries.Transition presentation={fade()} timing={timing} />

      <TransitionSeries.Sequence durationInFrames={CLIP_DURATIONS.clip07}>
        <Clip07EndCard showLabels={showLabels} />
      </TransitionSeries.Sequence>
    </TransitionSeries>
  );
};
