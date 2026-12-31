import React, { useId } from 'react';
import { motion } from 'motion/react';

interface MiniLovebirdProps {
  /** 'perched' for the cover title perch; 'gliding' for the header progress ribbon */
  variant?: 'perched' | 'gliding';
  /** True while the user is actively scrolling */
  isMoving?: boolean;
  /** Scroll/travel direction: 'right' when scrolling down, 'left' when scrolling up */
  direction?: 'right' | 'left';
  className?: string;
  title?: string;
}

/**
 * Miniature side-profile lovebird matching the exact terracotta, antique gold,
 * cream, and espresso-ink visual language of WelcomeSplash's PremiumLovebird.
 */
export function MiniLovebird({
  variant = 'perched',
  isMoving = false,
  direction = 'right',
  className = '',
  title,
}: MiniLovebirdProps) {
  const uid = useId().replace(/:/g, '');
  const bodyGradId = `mlb-body-${uid}`;
  const wingGradId = `mlb-wing-${uid}`;
  const bellyGradId = `mlb-belly-${uid}`;
  const beakGradId = `mlb-beak-${uid}`;
  const cheekGradId = `mlb-cheek-${uid}`;
  const isGliding = variant === 'gliding';
  const facingLeft = isGliding && direction === 'left';

  return (
    <motion.div
      aria-hidden={!title}
      className={`inline-flex items-center justify-center select-none ${className}`}
      animate={{
        scaleX: facingLeft ? -1 : 1,
        rotate: isGliding ? (isMoving ? 5 : 0) : 0,
      }}
      transition={{
        scaleX: { duration: 0.28, ease: [0.22, 1, 0.36, 1] },
        rotate: { type: 'spring', stiffness: 260, damping: 20 },
      }}
    >
      <svg
        width={isGliding ? 34 : 74}
        height={isGliding ? 28 : 62}
        viewBox="0 0 80 68"
        fill="none"
        role={title ? 'img' : 'presentation'}
        aria-label={title}
        className="w-full h-full overflow-visible drop-shadow-[0_2px_6px_var(--bird-trail-glow)]"
      >
        <defs>
          <radialGradient id={bodyGradId} cx="48%" cy="32%" r="72%">
            <stop offset="0%" style={{ stopColor: 'var(--bird-body-top)' }} />
            <stop offset="56%" style={{ stopColor: 'var(--bird-body-mid)' }} />
            <stop offset="100%" style={{ stopColor: 'var(--bird-body-deep)' }} />
          </radialGradient>
          <linearGradient id={wingGradId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" style={{ stopColor: 'var(--bird-wing-top)' }} />
            <stop offset="100%" style={{ stopColor: 'var(--bird-wing-deep)' }} />
          </linearGradient>
          <linearGradient id={bellyGradId} x1="50%" y1="0%" x2="50%" y2="100%">
            <stop offset="0%" style={{ stopColor: 'var(--bird-belly-top)' }} />
            <stop offset="100%" style={{ stopColor: 'var(--bird-belly-bottom)' }} />
          </linearGradient>
          <linearGradient id={beakGradId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" style={{ stopColor: 'var(--bird-beak-top)' }} />
            <stop offset="60%" style={{ stopColor: 'var(--bird-beak-mid)' }} />
            <stop offset="100%" style={{ stopColor: 'var(--bird-beak-deep)' }} />
          </linearGradient>
          <radialGradient id={cheekGradId} cx="50%" cy="50%" r="50%">
            <stop offset="0%" style={{ stopColor: 'var(--bird-cheek)', stopOpacity: 0.9 }} />
            <stop offset="100%" style={{ stopColor: 'var(--bird-cheek)', stopOpacity: 0 }} />
          </radialGradient>
        </defs>

        {/* Grounded dainty feet — visible and resting directly on the title/line */}
        <g style={{ transformOrigin: '41px 60px' }}>
          <path
            d="M36 52 L35 61 M35 61 L30 62 M35 61 L39 62"
            style={{ stroke: 'var(--bird-outline)' }}
            strokeWidth="3.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M36 52 L35 61 M35 61 L30 62 M35 61 L39 62"
            style={{ stroke: 'var(--bird-foot)' }}
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M46 52 L45 61 M45 61 L41 62 M45 61 L50 62"
            style={{ stroke: 'var(--bird-outline)' }}
            strokeWidth="3.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M46 52 L45 61 M45 61 L41 62 M45 61 L50 62"
            style={{ stroke: 'var(--bird-foot)' }}
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>

        {/* Animated upper body */}
        <motion.g
          style={{ transformOrigin: '42px 54px', transformBox: 'view-box' }}
          animate={
            isMoving
              ? { y: [0, -3.5, 0.5, -2.5, 0] }
              : { y: [0, -2, 0] }
          }
          transition={{
            duration: isMoving ? 0.36 : 2.6,
            repeat: Infinity,
            ease: 'easeInOut',
          }}
        >
          {/* Tail feathers wagging behind */}
          <motion.g
            style={{ transformOrigin: '24px 41px', transformBox: 'view-box' }}
            animate={
              isMoving
                ? { rotate: [-6, 12, -8, 10, -6] }
                : { rotate: [0, -5, 3, -2, 0] }
            }
            transition={{
              duration: isMoving ? 0.34 : 3.2,
              repeat: Infinity,
              ease: 'easeInOut',
            }}
          >
            <path
              d="M27 38 C16 34 7 37 6 43 C9 48 20 49 28 45 Z"
              style={{ fill: 'var(--bird-wing-deep)', stroke: 'var(--bird-outline)' }}
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
            <path
              d="M11 42 C16 41 21 41.5 25 42.5"
              style={{ stroke: 'var(--bird-body-top)' }}
              strokeWidth="1.3"
              strokeLinecap="round"
              opacity="0.6"
            />
          </motion.g>

          {/* Golden chirping beak facing forward (right) */}
          <path
            d="M61 24 C67 23 73 26.5 74 29.5 C70 32.5 64 33 59.5 31 Z"
            fill={`url(#${beakGradId})`}
            style={{ stroke: 'var(--bird-outline)' }}
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path
            d="M63 27.5 C67 28 70.5 28.5 72.5 29.3"
            style={{ stroke: 'var(--bird-outline)' }}
            strokeWidth="1.1"
            strokeLinecap="round"
            opacity="0.7"
          />

          {/* Heart-inspired feather crest */}
          <motion.g
            style={{ transformOrigin: '47px 14px', transformBox: 'view-box' }}
            animate={
              isMoving
                ? { rotate: [-8, 4, -8] }
                : { rotate: [-3, 5, -3] }
            }
            transition={{
              duration: isMoving ? 0.38 : 2.8,
              repeat: Infinity,
              ease: 'easeInOut',
            }}
          >
            <path
              d="M47 16 C43 9 36 8.5 37 4 C38 0.5 44 2.5 47 8 C50 3 55 3 55 7.5 C55 11.5 50 12.5 47 16 Z"
              fill={`url(#${wingGradId})`}
              style={{ stroke: 'var(--bird-outline)' }}
              strokeWidth="1.9"
              strokeLinejoin="round"
            />
          </motion.g>

          {/* Plump silhouette body */}
          <path
            d="M25 40 C25 22 36 14 49 14 C58 14 64 21 63 31 C62 46 50 56 38 55 C29 54 25 48 25 40 Z"
            fill={`url(#${bodyGradId})`}
            style={{ stroke: 'var(--bird-outline)' }}
            strokeWidth="2.3"
          />

          {/* Soft sunlit highlight on brow */}
          <path
            d="M36 22 C41 17 48 16 54 19"
            stroke="#FFF4E8"
            strokeWidth="2"
            strokeLinecap="round"
            opacity="0.45"
          />

          {/* Warm cream chest/belly */}
          <path
            d="M39 36 C45 34 55 36 59 41 C56 50 47 54 39 53 C34 49 34 41 39 36 Z"
            fill={`url(#${bellyGradId})`}
            opacity="0.96"
          />

          {/* Rosy glowing cheek */}
          <ellipse cx="53.5" cy="31.5" rx="5.2" ry="3.4" fill={`url(#${cheekGradId})`} />

          {/* Glossy blinking eye */}
          <motion.g
            style={{ transformOrigin: '54px 25px', transformBox: 'view-box' }}
            animate={{ scaleY: [1, 1, 1, 0.1, 1, 1] }}
            transition={{
              duration: 3.8,
              repeat: Infinity,
              times: [0, 0.44, 0.47, 0.5, 0.53, 1],
              ease: 'easeInOut',
            }}
          >
            <circle cx="54" cy="25" r="4.1" style={{ fill: 'var(--bird-outline)' }} />
            <circle cx="52.7" cy="23.5" r="1.45" fill="#FFFFFF" />
          </motion.g>

          {/* Animated wing: flaps briskly when gliding, gently settles at rest */}
          <motion.g
            style={{ transformOrigin: '40px 33px', transformBox: 'view-box' }}
            animate={
              isMoving
                ? { rotate: [10, -48, 8, -42, 10], y: [0, -3, 0, -2, 0] }
                : { rotate: [0, -10, 0, -4, 0] }
            }
            transition={{
              duration: isMoving ? 0.34 : 3.4,
              repeat: Infinity,
              ease: 'easeInOut',
            }}
          >
            <path
              d="M42 30 C32 25 22 29 22 37 C23 42 31 44 37 41 C41 42 46 38 44 32 Z"
              fill={`url(#${wingGradId})`}
              style={{ stroke: 'var(--bird-outline)' }}
              strokeWidth="2.1"
              strokeLinejoin="round"
            />
            <path
              d="M27 35 C32 34 37 35 41 37"
              stroke="#F7B8A2"
              strokeWidth="1.5"
              strokeLinecap="round"
              opacity="0.6"
            />
          </motion.g>
        </motion.g>
      </svg>
    </motion.div>
  );
}
