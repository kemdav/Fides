export type TutorialStep = {
  id: string;
  section: string;
  title: string;
  description: string;
  href?: `/${string}`;
  targets: readonly string[];
  interactive?: boolean;
  advanceOn?: string;
};

export type TutorialProgress = "completed" | "dismissed";

export type TutorialWelcomeCopy = {
  title: string;
  description: string;
};
