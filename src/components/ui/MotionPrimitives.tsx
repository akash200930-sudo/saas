import React, { useEffect, useRef, useState } from 'react';
import { motion, useMotionValue, useSpring, useTransform } from 'framer-motion';
import { CheckCircle2, FileText, ShieldCheck, AlertTriangle } from 'lucide-react';

export const EASE_APPLE: [number, number, number, number] = [0.16, 1, 0.3, 1];

/**
 * Reliable IntersectionObserver visibility hook.
 * Always marks visible if already in viewport, if IntersectionObserver is missing,
 * or after a gentle safety check so content never remains stuck invisible.
 */
function useScrollReveal(rootMargin = '0px 0px -48px 0px', threshold = 0.06) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    if (typeof window === 'undefined' || !('IntersectionObserver' in window)) {
      setVisible(true);
      return;
    }

    const rect = el.getBoundingClientRect();
    if (rect.top < window.innerHeight * 0.96 && rect.bottom > 0) {
      const raf = window.requestAnimationFrame(() => setVisible(true));
      return () => window.cancelAnimationFrame(raf);
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting || entry.boundingClientRect.top < window.innerHeight) {
            setVisible(true);
            observer.unobserve(el);
            break;
          }
        }
      },
      { rootMargin, threshold },
    );

    observer.observe(el);

    // Fallback check on scroll in case an embedded iframe defers observer ticks
    const onScroll = () => {
      const r = el.getBoundingClientRect();
      if (r.top < window.innerHeight * 0.95) {
        setVisible(true);
        observer.unobserve(el);
        window.removeEventListener('scroll', onScroll);
      }
    };
    window.addEventListener('scroll', onScroll, { passive: true });

    return () => {
      observer.disconnect();
      window.removeEventListener('scroll', onScroll);
    };
  }, [rootMargin, threshold]);

  return { ref, visible };
}

export const RevealSection: React.FC<{
  children: React.ReactNode;
  className?: string;
  delay?: number;
  variant?: 'default' | 'image';
}> = ({ children, className = '', delay = 0, variant = 'default' }) => {
  const { ref, visible } = useScrollReveal();
  const baseCls = variant === 'image' ? 'scroll-reveal-image' : 'scroll-reveal';

  return (
    <div
      ref={ref}
      style={delay > 0 ? { transitionDelay: `${Math.round(delay * 1000)}ms` } : undefined}
      className={`${baseCls} ${visible ? 'is-visible' : ''} ${className}`}
    >
      {children}
    </div>
  );
};

const StaggerContext = React.createContext<{ visible: boolean; baseStaggerMs: number }>({
  visible: true,
  baseStaggerMs: 90,
});

export const StaggerGroup: React.FC<{
  children: React.ReactNode;
  className?: string;
  stagger?: number;
}> = ({ children, className = '', stagger = 0.09 }) => {
  const { ref, visible } = useScrollReveal('0px 0px -40px 0px', 0.05);
  const childrenWithIndex = React.Children.map(children, (child, index) => {
    if (!React.isValidElement(child)) return child;
    return React.cloneElement(child as React.ReactElement<{ _staggerIndex?: number }>, {
      _staggerIndex: index,
    });
  });

  return (
    <StaggerContext.Provider value={{ visible, baseStaggerMs: Math.round(stagger * 1000) }}>
      <div ref={ref} className={className}>
        {childrenWithIndex}
      </div>
    </StaggerContext.Provider>
  );
};

export const StaggerItem: React.FC<{
  children: React.ReactNode;
  className?: string;
  _staggerIndex?: number;
}> = ({ children, className = '', _staggerIndex = 0 }) => {
  const { visible, baseStaggerMs } = React.useContext(StaggerContext);
  const delayMs = _staggerIndex * baseStaggerMs;

  return (
    <div
      style={{ transitionDelay: visible ? `${delayMs}ms` : '0ms' }}
      className={`scroll-reveal ${visible ? 'is-visible' : ''} ${className}`}
    >
      {children}
    </div>
  );
};

/**
 * Real IntersectionObserver-triggered cubic ease-out number counter.
 * Counts smoothly from 0 to `value` once visible; preserves exact real final data.
 */
export const AnimatedCounter: React.FC<{
  value: number;
  format?: 'integer' | 'inr';
  duration?: number;
  className?: string;
}> = ({ value, format = 'integer', duration = 1.1, className = '' }) => {
  const ref = useRef<HTMLSpanElement | null>(null);
  const [hasStarted, setHasStarted] = useState(false);
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const start = () => setHasStarted(true);

    if (typeof window === 'undefined' || !('IntersectionObserver' in window)) {
      start();
      return;
    }

    const r = el.getBoundingClientRect();
    if (r.top < window.innerHeight && r.bottom > 0) {
      start();
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          start();
          observer.disconnect();
        }
      },
      { threshold: 0.1 },
    );
    observer.observe(el);

    const onScroll = () => {
      const rect = el.getBoundingClientRect();
      if (rect.top < window.innerHeight * 0.96) {
        start();
        observer.disconnect();
        window.removeEventListener('scroll', onScroll);
      }
    };
    window.addEventListener('scroll', onScroll, { passive: true });

    return () => {
      observer.disconnect();
      window.removeEventListener('scroll', onScroll);
    };
  }, []);

  useEffect(() => {
    if (!hasStarted) return;

    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      setDisplay(value);
      return;
    }

    let rafId = 0;
    const startTime = performance.now();
    const durationMs = Math.max(250, duration * 1000);

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / durationMs);
      // Smooth easeOutExpo-like deceleration
      const eased = t === 1 ? 1 : 1 - Math.pow(2, -9 * t);
      setDisplay(value * eased);
      if (t < 1) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        setDisplay(value);
      }
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [value, duration, hasStarted]);

  const formatted =
    format === 'inr'
      ? new Intl.NumberFormat('en-IN', {
          style: 'currency',
          currency: 'INR',
          maximumFractionDigits: 0,
        }).format(Math.round(display))
      : Math.round(display).toLocaleString('en-IN');

  return (
    <span ref={ref} className={`tabular-nums ${className}`}>
      {formatted}
    </span>
  );
};

/**
 * Lightweight mouse-responsive 3D perspective card for desktop only.
 * Gracefully flattens on touch devices and prefers-reduced-motion.
 */
export const Tilt3DCard: React.FC<{
  children: React.ReactNode;
  className?: string;
  intensity?: number;
}> = ({ children, className = '', intensity = 6 }) => {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const x = useMotionValue(0);
  const y = useMotionValue(0);

  const rotateX = useSpring(useTransform(y, [-0.5, 0.5], [intensity, -intensity]), {
    stiffness: 220,
    damping: 26,
  });
  const rotateY = useSpring(useTransform(x, [-0.5, 0.5], [-intensity, intensity]), {
    stiffness: 220,
    damping: 26,
  });

  const handleMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (window.innerWidth < 1024) return;
    const rect = cardRef.current?.getBoundingClientRect();
    if (!rect) return;
    x.set((e.clientX - rect.left) / rect.width - 0.5);
    y.set((e.clientY - rect.top) / rect.height - 0.5);
  };

  const handleLeave = () => {
    x.set(0);
    y.set(0);
  };

  return (
    <div style={{ perspective: 1100 }} className={className}>
      <motion.div
        ref={cardRef}
        onMouseMove={handleMove}
        onMouseLeave={handleLeave}
        style={{ rotateX, rotateY, transformStyle: 'preserve-3d' }}
        className="w-full h-full will-change-transform"
      >
        {children}
      </motion.div>
    </div>
  );
};

/**
 * Interactive layered 3D floating invoice showcase for the landing hero.
 * Outer wrappers handle mouse-parallax/tilt while DEDICATED inner wrappers
 * run uninterrupted continuous CSS floating keyframes so nothing overrides transform.
 */
export const HeroInvoiceDeck: React.FC = () => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);

  const springX = useSpring(mouseX, { stiffness: 160, damping: 24 });
  const springY = useSpring(mouseY, { stiffness: 160, damping: 24 });

  const mainRotateY = useTransform(springX, [-0.5, 0.5], [-10, 10]);
  const mainRotateX = useTransform(springY, [-0.5, 0.5], [8, -8]);
  const backShiftX = useTransform(springX, [-0.5, 0.5], [18, -18]);
  const backShiftY = useTransform(springY, [-0.5, 0.5], [14, -14]);
  const badgeShiftX = useTransform(springX, [-0.5, 0.5], [-20, 20]);
  const badgeShiftY = useTransform(springY, [-0.5, 0.5], [-15, 15]);
  const rightBadgeShiftX = useTransform(springX, [-0.5, 0.5], [14, -14]);
  const rightBadgeShiftY = useTransform(springY, [-0.5, 0.5], [-10, 10]);

  const [highlightStep, setHighlightStep] = useState(0);

  useEffect(() => {
    const id = window.setInterval(() => {
      setHighlightStep((s) => (s + 1) % 3);
    }, 2400);
    return () => window.clearInterval(id);
  }, []);

  const handleMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (window.innerWidth < 1024) return;
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;
    mouseX.set((e.clientX - rect.left) / rect.width - 0.5);
    mouseY.set((e.clientY - rect.top) / rect.height - 0.5);
  };

  const handleLeave = () => {
    mouseX.set(0);
    mouseY.set(0);
  };

  return (
    <div
      ref={containerRef}
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
      style={{ perspective: 1300 }}
      className="relative w-full h-full min-h-[410px] lg:min-h-[480px] flex items-center justify-center select-none"
    >
      {/* Subtle studio lighting halo behind the floating deck */}
      <div
        className="absolute inset-4 rounded-full bg-gradient-to-tr from-indigo-500/22 via-violet-400/16 to-sky-400/12 blur-3xl pointer-events-none animate-aurora"
        aria-hidden="true"
      />

      {/* Back layered dark sheet (Tax summary preview) — parallax outer, continuous float inner */}
      <motion.div
        style={{ x: backShiftX, y: backShiftY }}
        className="hidden sm:block absolute top-6 right-1 lg:right-3 z-0 will-change-transform"
      >
        <div className="hero-enter" style={{ animationDelay: '180ms' }}>
          <div className="animate-float-back w-64 rounded-2xl bg-slate-900 text-white p-5 border border-white/10 shadow-2xl shadow-slate-900/30">
            <div className="flex items-center justify-between text-[11px] text-slate-400 mb-3">
              <span>GST split preview</span>
              <span className="font-mono text-indigo-300">Demo</span>
            </div>
            <div className="space-y-2.5 text-xs">
              <div className="flex justify-between items-center">
                <span className="text-slate-400">Taxable value</span>
                <span className="font-mono tabular-nums text-white">₹42,000</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-400">IGST (18%)</span>
                <span className="font-mono tabular-nums text-indigo-300">₹7,560</span>
              </div>
              <div className="flex justify-between items-center pt-2 border-t border-white/10 font-medium">
                <span className="text-slate-200">Total payable</span>
                <span className="font-mono tabular-nums text-white">₹49,560</span>
              </div>
            </div>
          </div>
        </div>
      </motion.div>

      {/* Primary center 3D floating invoice document — tilt outer, continuous float inner */}
      <motion.div
        style={{ rotateX: mainRotateX, rotateY: mainRotateY, transformStyle: 'preserve-3d' }}
        className="relative z-10 w-full max-w-[390px] will-change-transform"
      >
        <div className="hero-enter" style={{ animationDelay: '80ms' }}>
          <div className="animate-float-primary relative w-full rounded-2xl glass-panel overflow-hidden">
            {/* Subtle top sheen line */}
            <div className="h-px w-full bg-gradient-to-r from-transparent via-indigo-400/60 to-transparent" />

            {/* Full-height glowing vertical scanning beam */}
            <div className="scan-beam-layer z-20" aria-hidden="true">
              <div className="scan-beam-bar" />
            </div>

            <div className="relative z-10 px-6 py-4 border-b border-slate-200/70 flex items-center justify-between bg-white/85">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-slate-950 text-white flex items-center justify-center">
                  <FileText className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-xs font-semibold text-slate-950">Kaveri Cloud Pvt Ltd</p>
                  <p className="font-mono text-[10px] text-slate-500">INV/2026-27/0418 · Sample</p>
                </div>
              </div>
              <span className="text-[11px] font-medium text-emerald-700 flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse-soft" />
                <CheckCircle2 className="w-3.5 h-3.5" />
                {highlightStep === 0 ? 'Reading' : highlightStep === 1 ? 'Checking GST' : 'Ready'}
              </span>
            </div>

            <div className="relative z-10 p-6 space-y-3.5 bg-white/90">
              {[
                { label: 'Supplier GSTIN', val: '29AABCK4192E1Z7', conf: '95%', idx: 0 },
                { label: 'Buyer GSTIN', val: '27AADFM8821B1Z2', conf: '92%', idx: 1 },
                { label: 'HSN / SAC code', val: '998314 · IT Hosting', conf: '88%', idx: 2 },
              ].map((row) => {
                const active = highlightStep === row.idx;
                return (
                  <div
                    key={row.label}
                    className={`p-3 rounded-xl border transition-all duration-400 flex items-center justify-between gap-2 ${
                      active
                        ? 'border-indigo-400 bg-indigo-50/75 shadow-sm shadow-indigo-500/10 scale-[1.015]'
                        : 'border-slate-200/70 bg-slate-50/60'
                    }`}
                  >
                    <div>
                      <p className="text-[11px] text-slate-500">{row.label}</p>
                      <p className="font-mono text-xs font-medium text-slate-900 mt-0.5">{row.val}</p>
                    </div>
                    <span
                      className={`font-mono text-[11px] tabular-nums transition-colors ${
                        active ? 'text-indigo-700 font-semibold' : 'text-slate-500'
                      }`}
                    >
                      {row.conf}
                    </span>
                  </div>
                );
              })}

              <div className="pt-2.5 flex items-end justify-between border-t border-slate-100">
                <div>
                  <p className="text-[11px] text-slate-500">Grand total (INR)</p>
                  <p className="font-mono text-xl font-semibold text-slate-950 tabular-nums mt-0.5">
                    ₹49,560.00
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-[11px] text-slate-500">CGST / SGST</p>
                  <p className="font-mono text-xs text-slate-400 mt-0.5">null (Inter-state)</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </motion.div>

      {/* Bottom-left floating glassmorphic chip */}
      <motion.div
        style={{ x: badgeShiftX, y: badgeShiftY }}
        className="hidden sm:block absolute bottom-7 left-0 lg:left-2 z-20 will-change-transform"
      >
        <div className="hero-enter" style={{ animationDelay: '280ms' }}>
          <div className="animate-float-chip-left glass-panel rounded-xl px-4 py-3 flex items-center gap-3 max-w-[235px]">
            <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-4 h-4" />
            </div>
            <div>
              <p className="text-xs font-semibold text-slate-900">Zero invented values</p>
              <p className="text-[11px] text-slate-500 leading-tight mt-0.5">
                Missing fields stay blank
              </p>
            </div>
          </div>
        </div>
      </motion.div>

      {/* Bottom-right floating duplicate warning tag */}
      <motion.div
        style={{ x: rightBadgeShiftX, y: rightBadgeShiftY }}
        className="hidden md:block absolute bottom-4 right-3 z-20 will-change-transform"
      >
        <div className="hero-enter" style={{ animationDelay: '380ms' }}>
          <div className="animate-float-chip-right bg-white/95 border border-amber-200/90 rounded-xl px-3.5 py-2.5 shadow-lg shadow-amber-900/8 flex items-center gap-2.5">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
            <p className="text-[11px] font-medium text-slate-800 whitespace-nowrap">
              Math &amp; duplicate checks on
            </p>
          </div>
        </div>
      </motion.div>
    </div>
  );
};
