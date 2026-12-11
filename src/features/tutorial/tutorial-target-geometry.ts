export function measureTutorialTarget(element: HTMLElement): DOMRect {
  const rect = element.getBoundingClientRect();
  const limit = document.documentElement.clientHeight * 0.45;
  return new DOMRect(rect.left, rect.top, rect.width, Math.min(rect.height, limit));
}
