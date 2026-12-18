"use client";

import { usePathname } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState } from "react";

// Layout effect on the client so the class flips before paint (no one-frame
// flash of un-animated content); plain effect on the server to avoid the SSR warning.
const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;

export function PageTransition({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const prevPathRef = useRef(pathname);
  const [isFirstRender, setIsFirstRender] = useState(true);

  // Enable the enter animation only after the first navigation. Done in an
  // effect (not during render) so no state updates happen in the render phase.
  useIsomorphicLayoutEffect(() => {
    if (pathname !== prevPathRef.current) {
      prevPathRef.current = pathname;
      setIsFirstRender(false);
    }
  }, [pathname]);

  return (
    <div
      key={pathname}
      id="page-content"
      className={isFirstRender ? "no-animation" : ""}
    >
      {children}
    </div>
  );
}
