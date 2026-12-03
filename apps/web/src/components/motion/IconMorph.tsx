import { useEffect, useRef, useState } from 'preact/hooks';
import { gsap } from 'gsap';

interface PathMorph {
  from: string;
  to: string;
}

interface Props {
  paths: PathMorph[];
  activeIndex?: number;
  size?: number;
  strokeWidth?: number;
  color?: string;
  className?: string;
  style?: React.CSSProperties;
  duration?: number;
  ease?: string;
}

export default function IconMorph({
  paths,
  activeIndex = 0,
  size = 24,
  strokeWidth = 1.5,
  color = 'currentColor',
  className = '',
  style,
  duration = 0.3,
  ease = 'cubic-bezier(0.22, 1, 0.36, 1)',
}: Props) {
  const ref = useRef<SVGPathElement>(null);
  const [currentPath, setCurrentPath] = useState(paths[activeIndex]?.from || '');

  useEffect(() => {
    const pathEl = ref.current;
    if (!pathEl || paths.length === 0) return;

    const targetPath = paths[activeIndex];
    if (!targetPath) return;

    gsap.to(pathEl, {
      attr: { d: targetPath.to },
      duration,
      ease,
      onUpdate: () => {
        // Force reactivity for potential external consumers
      },
    });

    setCurrentPath(targetPath.to);
  }, [activeIndex, paths, duration, ease]);

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      style={style}
      aria-hidden="true"
    >
      <path ref={ref} d={paths[activeIndex]?.from || ''} />
    </svg>
  );
}

// Predefined morph pairs for common UI transitions
export const ICON_MORPHS = {
  chevronDownUp: [
    { from: 'M6 9l6 6 6-6', to: 'M18 15l-6-6-6 6' }, // down → up
  ],
  playPause: [
    { from: 'M5 3l14 9-14 9V3z', to: 'M6 4h4v16H6V4zm8 0h4v16h-4V4z' }, // play → pause
  ],
  menuClose: [
    { from: 'M4 7h16M4 12h16M4 17h16', to: 'M18 6L6 18M6 6l12 12' }, // menu → close
  ],
  sunMoon: [
    { from: 'M12 3v1M12 20v1M4.22 4.22l.71.71M19.07 19.07l.71.71M3 12H2M21 12h1M4.22 19.78l.71-.71M19.07 4.93l.71-.71', to: 'M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z' }, // sun → moon
  ],
  gridList: [
    { from: 'M3 3h7v7H3V3zm10 0h7v7h-7V3zm-10 10h7v7H3v-7zm10 10h7v7h-7v-7z', to: 'M3 3h18v2H3V3zm0 5h18v2H3v-2zm0 5h18v2H3v-2zm0 5h18v2H3v-2z' }, // grid → list
  ],
  expandCollapse: [
    { from: 'M9 18l6-6-6-6', to: 'M15 6l-6 6 6 6' }, // expand → collapse
  ],
} as const;