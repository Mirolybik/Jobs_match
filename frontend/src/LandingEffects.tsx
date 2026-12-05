import { useEffect, useId } from 'react';
import { motion, useMotionValue, useSpring, useReducedMotion } from 'motion/react';

export function CursorHalo() {
  const reduced = useReducedMotion();
  const x = useMotionValue(-100),
    y = useMotionValue(-100),
    scale = useMotionValue(1);
  const sx = useSpring(x, { stiffness: 420, damping: 35 }),
    sy = useSpring(y, { stiffness: 420, damping: 35 });
  useEffect(() => {
    if (reduced || !matchMedia('(pointer: fine)').matches) return;
    const move = (e: PointerEvent) => {
      x.set(e.clientX - 16);
      y.set(e.clientY - 16);
      scale.set((e.target as Element).closest('button,a,summary') ? 1.65 : 1);
    };
    const leave = () => {
      x.set(-100);
      y.set(-100);
    };
    window.addEventListener('pointermove', move);
    document.addEventListener('pointerleave', leave);
    return () => {
      window.removeEventListener('pointermove', move);
      document.removeEventListener('pointerleave', leave);
    };
  }, [reduced, x, y, scale]);
  return reduced ? null : (
    <motion.div className="cursor-halo" aria-hidden="true" style={{ x: sx, y: sy, scale }} />
  );
}

export function PeopleMatch() {
  const id = useId().replaceAll(':', ''),
    reduced = useReducedMotion();
  return (
    <div
      className={`people-match ${reduced ? 'motion-off' : ''}`}
      role="img"
      aria-label="Абстрактная анимация: соискатель и работодатель сближаются и находят совпадение"
    >
      <svg viewBox="0 0 640 530" aria-hidden="true">
        <defs>
          <linearGradient id={`${id}lime`} x1="0" y1="0" x2="1" y2="1">
            <stop stopColor="#e6ffb3" />
            <stop offset=".34" stopColor="#c3f56a" />
            <stop offset=".65" stopColor="#a2d936" />
            <stop offset="1" stopColor="#4c7b20" />
          </linearGradient>
          <linearGradient id={`${id}dark`} x1="0" y1="0" x2="1" y2=".8">
            <stop stopColor="#899e7c" />
            <stop offset=".25" stopColor="#40563a" />
            <stop offset=".65" stopColor="#1d3021" />
            <stop offset="1" stopColor="#0c1d11" />
          </linearGradient>
          <linearGradient id={`${id}glass`} x1="0" y1="0" x2="0" y2="1">
            <stop stopColor="#fff" stopOpacity=".8" />
            <stop offset="1" stopColor="#cad7bd" stopOpacity=".3" />
          </linearGradient>
          <radialGradient id={`${id}floor`}>
            <stop stopColor="#92b76b" stopOpacity=".32" />
            <stop offset="1" stopColor="#92b76b" stopOpacity="0" />
          </radialGradient>
          <filter id={`${id}shadow`} x="-40%" y="-40%" width="180%" height="200%">
            <feDropShadow
              dx="0"
              dy="18"
              stdDeviation="12"
              floodColor="#1b3013"
              floodOpacity=".18"
            />
          </filter>
        </defs>
        <ellipse cx="330" cy="425" rx="270" ry="70" fill={`url(#${id}floor)`} />
        <ellipse
          cx="320"
          cy="415"
          rx="237"
          ry="52"
          fill={`url(#${id}glass)`}
          stroke="#b9c9aa"
          strokeWidth="1"
        />
        <path
          d="M84 415v12c30 69 442 69 474 0v-12c-28 69-446 69-474 0Z"
          fill="#dce5d4"
          opacity=".6"
        />
        <g className="person-sculpture person-candidate" filter={`url(#${id}shadow)`}>
          <ellipse cx="222" cy="397" rx="70" ry="15" fill="#56772f" opacity=".14" />
          <path
            d="M160 333c0-60 12-104 62-104s62 44 62 104v39c0 27-124 27-124 0Z"
            fill={`url(#${id}lime)`}
          />
          <path
            d="M174 355v-30c0-45 7-72 24-84"
            fill="none"
            stroke="#efffd2"
            strokeWidth="6"
            strokeLinecap="round"
            opacity=".65"
          />
          <circle cx="222" cy="166" r="48" fill={`url(#${id}lime)`} />
          <path
            d="M190 150c3-14 12-22 25-25"
            fill="none"
            stroke="#f0ffda"
            strokeWidth="5"
            strokeLinecap="round"
            opacity=".8"
          />
          <path
            d="M260 270q27 30 57 20"
            fill="none"
            stroke={`url(#${id}lime)`}
            strokeWidth="25"
            strokeLinecap="round"
          />
        </g>
        <g className="person-sculpture person-employer" filter={`url(#${id}shadow)`}>
          <ellipse cx="424" cy="397" rx="70" ry="15" fill="#14200e" opacity=".14" />
          <path
            d="M362 333c0-60 12-104 62-104s62 44 62 104v39c0 27-124 27-124 0Z"
            fill={`url(#${id}dark)`}
          />
          <path
            d="M376 355v-30c0-45 7-72 24-84"
            fill="none"
            stroke="#afc69d"
            strokeWidth="5"
            strokeLinecap="round"
            opacity=".4"
          />
          <circle cx="424" cy="166" r="48" fill={`url(#${id}dark)`} />
          <path
            d="M392 150c3-14 12-22 25-25"
            fill="none"
            stroke="#b9ceaa"
            strokeWidth="4"
            strokeLinecap="round"
            opacity=".5"
          />
          <path
            d="M386 270q-27 30-57 20"
            fill="none"
            stroke={`url(#${id}dark)`}
            strokeWidth="25"
            strokeLinecap="round"
          />
        </g>
        <g className="match-spark">
          <circle cx="323" cy="285" r="32" fill="#f5ffe9" />
          <circle
            className="match-pulse"
            cx="323"
            cy="285"
            r="40"
            fill="none"
            stroke="#a3d745"
            strokeWidth="1.5"
          />
          <path
            d="m311 285 8 8 15-17"
            stroke="#385728"
            strokeWidth="4"
            fill="none"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
        <g className="people-label label-candidate">
          <rect x="85" y="66" width="139" height="36" rx="18" fill="#fff" />
          <circle cx="105" cy="84" r="4" fill="#9bd32e" />
          <text x="119" y="89">
            Соискатель
          </text>
        </g>
        <g className="people-label label-employer">
          <rect x="411" y="105" width="155" height="36" rx="18" fill="#fff" />
          <circle cx="431" cy="123" r="4" fill="#324c25" />
          <text x="445" y="128">
            Работодатель
          </text>
        </g>
      </svg>
      <div className="people-caption">
        <span className="people-dot" />
        Разные планы. Одно совпадение
      </div>
    </div>
  );
}
