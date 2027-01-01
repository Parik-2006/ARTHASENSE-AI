import { Suspense, type ReactNode } from "react";
import { PulseIntro } from "./pulse-intro";

export function OverviewFinal({ children }: { children: ReactNode }) {
  return (
    <section className="pulse-hero" id="pulse" data-tour="hero">
      <div className="lead">
        <PulseIntro />
      </div>
      <Suspense
        fallback={
          <>
            <div className="hero-summary">
              <div className="narrative" role="status">
                Loading India’s Economic Pulse…
              </div>
              <div className="hero-actions" aria-hidden="true" />
            </div>
            <div className="instrument pending-pulse" aria-busy="true">
              Checking official readings…
            </div>
          </>
        }
      >
        {children}
      </Suspense>
    </section>
  );
}
