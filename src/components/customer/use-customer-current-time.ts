"use client";

import { useEffect, useState } from "react";

export function useCustomerCurrentTime(): number {
  const [now, setNow] = useState(0);

  useEffect(() => {
    const update = (): void => setNow(new Date().getTime());
    const initialUpdate = window.setTimeout(update, 0);
    const interval = window.setInterval(update, 1000);

    return () => {
      window.clearTimeout(initialUpdate);
      window.clearInterval(interval);
    };
  }, []);

  return now;
}
