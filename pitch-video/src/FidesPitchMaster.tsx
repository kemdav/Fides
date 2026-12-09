import { linearTiming, TransitionSeries } from "@remotion/transitions";
import { fade } from "@remotion/transitions/fade";
import { slide } from "@remotion/transitions/slide";
import { AbsoluteFill, Audio, interpolate, Sequence, staticFile } from "remotion";
import { SubtitleBar, type SubtitleCue } from "./components/SubtitleBar";
import { Clip01ProblemChaos } from "./scenes/Clip01ProblemChaos";
import { Clip02FidesReveal } from "./scenes/Clip02FidesReveal";
import { Clip03MobileBookingShowcase } from "./scenes/Clip03MobileBookingShowcase";
import { Clip04PhoneToDashboardHandoff } from "./scenes/Clip04PhoneToDashboardHandoff";
import { Clip05DashboardFeatureTour } from "./scenes/Clip05DashboardFeatureTour";
import { Clip06InvestorScalePricing } from "./scenes/Clip06InvestorScalePricing";
import { Clip07EndCard } from "./scenes/Clip07EndCard";
import { CLIP_DURATIONS, TRANSITION_FRAMES, type ClipProps } from "./theme";

const S1 = 0;
const S2 = S1 + CLIP_DURATIONS.clip01 - TRANSITION_FRAMES;
const S3 = S2 + CLIP_DURATIONS.clip02 - TRANSITION_FRAMES;
const S4 = S3 + CLIP_DURATIONS.clip03 - TRANSITION_FRAMES;
const S5 = S4 + CLIP_DURATIONS.clip04 - TRANSITION_FRAMES;
const S6 = S5 + CLIP_DURATIONS.clip05 - TRANSITION_FRAMES;
const S7 = S6 + CLIP_DURATIONS.clip06 - TRANSITION_FRAMES;

const MASTER_DURATION = S7 + CLIP_DURATIONS.clip07;
const BGM_START = 615;
const BGM_DURATION = MASTER_DURATION - BGM_START;

const VO1_START = S1;
const VO2_START = S2 + 15;
const VO3_START = S3 + 15;
const VO4_START = S4 + 15;
const VO5_START = S6 + 15;
const VO6_START = S7 + 15;

const PITCH_SUBTITLES: readonly SubtitleCue[] = [
  // Beat 1 (vo-1.mp3)
  { startFrame: VO1_START + 0, endFrame: VO1_START + 75, text: "Picture trying to book a haircut today." },
  { startFrame: VO1_START + 75, endFrame: VO1_START + 144, text: "You message a salon on social media…" },
  {
    startFrame: VO1_START + 144,
    endFrame: VO1_START + 255,
    text: "wait hours for a reply, and hope your slot isn't double-booked.",
  },
  { startFrame: VO1_START + 255, endFrame: VO1_START + 327, text: "For customers, it's frustrating." },
  {
    startFrame: VO1_START + 327,
    endFrame: VO1_START + 465,
    text: "For thousands of local salons, spas, and clinics across the Philippines,",
  },
  {
    startFrame: VO1_START + 465,
    endFrame: VO1_START + 654,
    text: "managing DMs, walk-ins, and paper logbooks means lost bookings and hours of manual work every week.",
  },

  // Beat 2 (vo-2.mp3)
  { startFrame: VO2_START + 0, endFrame: VO2_START + 33, text: "Meet Fides—" },
  {
    startFrame: VO2_START + 33,
    endFrame: VO2_START + 156,
    text: "a multi-tenant SaaS platform built for local service businesses.",
  },
  {
    startFrame: VO2_START + 156,
    endFrame: VO2_START + 279,
    text: "In minutes, any business gets its own branded booking website",
  },
  {
    startFrame: VO2_START + 279,
    endFrame: VO2_START + 378,
    text: "and one unified dashboard to run their entire operation—",
  },
  {
    startFrame: VO2_START + 378,
    endFrame: VO2_START + 459,
    text: "with zero app downloads for customers.",
  },

  // Beat 3 (vo-3.mp3)
  {
    startFrame: VO3_START + 0,
    endFrame: VO3_START + 84,
    text: "Here's what the experience looks like for a customer.",
  },
  {
    startFrame: VO3_START + 84,
    endFrame: VO3_START + 258,
    text: "They open a business's Fides-powered site—like Bella Vita Studio—right from their phone browser.",
  },
  {
    startFrame: VO3_START + 258,
    endFrame: VO3_START + 414,
    text: "They browse services with clear prices and durations, pick a Signature Haircut,",
  },
  {
    startFrame: VO3_START + 414,
    endFrame: VO3_START + 537,
    text: "choose their preferred stylist, and see only real-time available slots—",
  },
  {
    startFrame: VO3_START + 537,
    endFrame: VO3_START + 621,
    text: "calculated automatically from staff shifts, breaks, and existing bookings.",
  },
  {
    startFrame: VO3_START + 621,
    endFrame: VO3_START + 750,
    text: "One tap to review and confirm, and they're booked in under sixty seconds.",
  },
  {
    startFrame: VO3_START + 750,
    endFrame: VO3_START + 873,
    text: "No back-and-forth messages, no waiting for someone to check a notebook,",
  },
  { startFrame: VO3_START + 873, endFrame: VO3_START + 990, text: "and no double bookings." },

  // Beat 4 (vo-4.mp3 spanning Clip04 + Clip05)
  {
    startFrame: VO4_START + 0,
    endFrame: VO4_START + 192,
    text: "And the moment a customer taps confirm, that appointment lands directly in the business's Fides dashboard.",
  },
  {
    startFrame: VO4_START + 192,
    endFrame: VO4_START + 324,
    text: "Online bookings and walk-in visits run through one scheduling engine,",
  },
  {
    startFrame: VO4_START + 324,
    endFrame: VO4_START + 435,
    text: "keeping every chair and staff member synced in real time.",
  },
  {
    startFrame: VO4_START + 435,
    endFrame: VO4_START + 588,
    text: "Owners manage staff shifts, commissions, and customer profiles in one place,",
  },
  {
    startFrame: VO4_START + 588,
    endFrame: VO4_START + 726,
    text: "customize their website colors and branding without writing a single line of code,",
  },
  {
    startFrame: VO4_START + 726,
    endFrame: VO4_START + 831,
    text: "and generate organized sales and BIR-ready reports—",
  },
  {
    startFrame: VO4_START + 831,
    endFrame: VO4_START + 945,
    text: "turning messy daily records into structured business data.",
  },

  // Beat 5 (vo-5.mp3)
  {
    startFrame: VO5_START + 6,
    endFrame: VO5_START + 129,
    text: "From a business perspective, Fides is built to scale efficiently.",
  },
  {
    startFrame: VO5_START + 129,
    endFrame: VO5_START + 318,
    text: "One multi-tenant codebase with database-enforced tenant isolation serves every business on the platform.",
  },
  {
    startFrame: VO5_START + 318,
    endFrame: VO5_START + 543,
    text: "We monetize through predictable monthly subscriptions—starting at just ₱499 for Basic, up to Enterprise—",
  },
  {
    startFrame: VO5_START + 543,
    endFrame: VO5_START + 687,
    text: "making modern operations software accessible to growing Philippine MSMEs.",
  },

  // Beat 6 (vo-6.mp3)
  { startFrame: VO6_START + 3, endFrame: VO6_START + 75, text: "Effortless booking for customers." },
  {
    startFrame: VO6_START + 75,
    endFrame: VO6_START + 165,
    text: "Organized growth for local businesses.",
  },
  {
    startFrame: VO6_START + 165,
    endFrame: VO6_START + 306,
    text: "We're Fides—a smarter way to manage and grow your business.",
  },
  { startFrame: VO6_START + 306, endFrame: VO6_START + 402, text: "Built on trust. Ready to scale." },
];

export const FidesPitchMaster: React.FC<ClipProps> = ({
  showLabels = true,
  showSubtitles = true,
  withAudio = true,
  bgmFile = "footage/bgm.mp3",
}) => {
  const timing = linearTiming({ durationInFrames: TRANSITION_FRAMES });

  return (
    <AbsoluteFill>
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

      {withAudio ? (
        <>
          <Sequence from={VO1_START} durationInFrames={680}>
            <Audio src={staticFile("footage/vo-1.mp3")} />
          </Sequence>
          <Sequence from={VO2_START} durationInFrames={490}>
            <Audio src={staticFile("footage/vo-2.mp3")} />
          </Sequence>
          <Sequence from={VO3_START} durationInFrames={1015}>
            <Audio src={staticFile("footage/vo-3.mp3")} />
          </Sequence>
          <Sequence from={VO4_START} durationInFrames={960}>
            <Audio src={staticFile("footage/vo-4.mp3")} />
          </Sequence>
          <Sequence from={VO5_START} durationInFrames={700}>
            <Audio src={staticFile("footage/vo-5.mp3")} />
          </Sequence>
          <Sequence from={VO6_START} durationInFrames={415}>
            <Audio src={staticFile("footage/vo-6.mp3")} />
          </Sequence>

          {bgmFile ? (
            <Sequence from={BGM_START} durationInFrames={BGM_DURATION}>
              <Audio
                src={staticFile(bgmFile)}
                volume={(f) =>
                  interpolate(
                    f,
                    [0, 45, BGM_DURATION - 75, BGM_DURATION - 45, BGM_DURATION],
                    [0, 0.11, 0.11, 0.15, 0],
                    {
                      extrapolateLeft: "clamp",
                      extrapolateRight: "clamp",
                    },
                  )
                }
              />
            </Sequence>
          ) : null}
        </>
      ) : null}

      {showSubtitles ? <SubtitleBar cues={PITCH_SUBTITLES} /> : null}
    </AbsoluteFill>
  );
};
