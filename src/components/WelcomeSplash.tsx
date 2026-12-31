import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Volume2, VolumeX } from 'lucide-react';
import { createWelcomeAudio, type WelcomeAudioController } from '../lib/welcomeAudio';

const SPLASH_DURATION_MS = 4000;
const EASE_LUXE = [0.22, 1, 0.36, 1] as const;

function PremiumLovebird() {
  return (
    <motion.svg
      width="220"
      height="200"
      viewBox="0 0 220 200"
      fill="none"
      role="img"
      aria-label="Cute animated lovebird mascot standing excitedly above Welcome to the Magical Love"
      className="w-44 h-40 sm:w-52 sm:h-48 overflow-visible"
    >
      <defs>
        <radialGradient id="birdBodyGrad" cx="42%" cy="32%" r="72%">
          <stop offset="0%" stopColor="#E68163" />
          <stop offset="52%" stopColor="#C85B40" />
          <stop offset="100%" stopColor="#9A3B27" />
        </radialGradient>
        <linearGradient id="birdBellyGrad" x1="50%" y1="0%" x2="50%" y2="100%">
          <stop offset="0%" stopColor="#FFFBF4" />
          <stop offset="72%" stopColor="#FCECD7" />
          <stop offset="100%" stopColor="#F0D4B4" />
        </linearGradient>
        <linearGradient id="birdWingL" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#DC7558" />
          <stop offset="100%" stopColor="#9C3C28" />
        </linearGradient>
        <linearGradient id="birdWingR" x1="100%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#DC7558" />
          <stop offset="100%" stopColor="#9C3C28" />
        </linearGradient>
        <linearGradient id="birdBeakGrad" x1="50%" y1="0%" x2="50%" y2="100%">
          <stop offset="0%" stopColor="#FFD978" />
          <stop offset="65%" stopColor="#E9A534" />
          <stop offset="100%" stopColor="#C97D1E" />
        </linearGradient>
        <linearGradient id="birdCrestGrad" x1="50%" y1="0%" x2="50%" y2="100%">
          <stop offset="0%" stopColor="#E88468" />
          <stop offset="100%" stopColor="#AD432C" />
        </linearGradient>
        <radialGradient id="birdCheekGrad" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#F58D94" stopOpacity="0.92" />
          <stop offset="100%" stopColor="#F58D94" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="goldFootGrad" x1="50%" y1="0%" x2="50%" y2="100%">
          <stop offset="0%" stopColor="#E6B255" />
          <stop offset="100%" stopColor="#B87A24" />
        </linearGradient>
      </defs>

      {/* Crisp soft perch shadow anchored directly beneath the feet */}
      <motion.ellipse
        cx="110"
        cy="184"
        rx="40"
        ry="5.5"
        fill="#2A1D16"
        animate={{
          rx: [40, 34, 42, 36, 40],
          opacity: [0.16, 0.11, 0.18, 0.13, 0.16],
        }}
        transition={{ duration: 0.95, repeat: Infinity, ease: 'easeInOut' }}
      />

      {/* Feet remain firmly grounded & stable with gentle excited toe-taps */}
      <motion.g
        style={{ transformOrigin: '92px 182px', transformBox: 'view-box' }}
        animate={{ rotate: [0, 5, 0, -3, 0] }}
        transition={{ duration: 0.65, repeat: Infinity, ease: 'easeInOut' }}
      >
        <path
          d="M92 162L84 180M92 162L92 182M92 162L100 180"
          stroke="#3D1C14"
          strokeWidth="7.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M92 162L84 180M92 162L92 182M92 162L100 180"
          stroke="url(#goldFootGrad)"
          strokeWidth="4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </motion.g>

      <motion.g
        style={{ transformOrigin: '128px 182px', transformBox: 'view-box' }}
        animate={{ rotate: [0, -5, 0, 3, 0] }}
        transition={{ duration: 0.65, repeat: Infinity, ease: 'easeInOut', delay: 0.32 }}
      >
        <path
          d="M128 162L120 180M128 162L128 182M128 162L136 180"
          stroke="#3D1C14"
          strokeWidth="7.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M128 162L120 180M128 162L128 182M128 162L136 180"
          stroke="url(#goldFootGrad)"
          strokeWidth="4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </motion.g>

      {/* Upper body — firmly centered & upright, with excited rhythmic happy bobbing */}
      <motion.g
        style={{ transformOrigin: '110px 168px', transformBox: 'view-box' }}
        animate={{
          y: [0, -7, 0, -4, 0],
          scaleX: [1, 0.985, 1.025, 0.992, 1],
          scaleY: [1, 1.028, 0.972, 1.014, 1],
        }}
        transition={{
          duration: 0.95,
          repeat: Infinity,
          ease: 'easeInOut',
        }}
      >
        {/* Perky excited wagging tail */}
        <motion.g
          style={{ transformOrigin: '66px 144px', transformBox: 'view-box' }}
          animate={{ rotate: [0, -14, 8, -10, 0] }}
          transition={{ duration: 0.55, repeat: Infinity, ease: 'easeInOut' }}
        >
          <path
            d="M68 140C52 135 38 141 36 149C40 157 56 160 70 154Z"
            fill="#9C3C28"
            stroke="#3D1C14"
            strokeWidth="3"
            strokeLinejoin="round"
          />
          <path
            d="M44 148C51 146 58 147 64 148"
            stroke="#D97255"
            strokeWidth="2"
            strokeLinecap="round"
            opacity="0.55"
          />
        </motion.g>

        {/* Left wing — happy excited flutter */}
        <motion.g
          style={{ transformOrigin: '58px 116px', transformBox: 'view-box' }}
          animate={{ rotate: [6, -24, 2, -20, 6] }}
          transition={{ duration: 0.52, repeat: Infinity, ease: 'easeInOut' }}
        >
          <path
            d="M62 110C44 92 22 93 17 107C15 115 24 121 21 127C20 134 31 138 38 134C40 140 53 139 65 131Z"
            fill="url(#birdWingL)"
            stroke="#3D1C14"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M27 107C36 109 45 115 53 122"
            stroke="#F29E84"
            strokeWidth="2.5"
            strokeLinecap="round"
            opacity="0.65"
          />
        </motion.g>

        {/* Right wing — cheerful symmetrical excited flutter */}
        <motion.g
          style={{ transformOrigin: '162px 116px', transformBox: 'view-box' }}
          animate={{ rotate: [-6, 24, -2, 20, -6] }}
          transition={{ duration: 0.52, repeat: Infinity, ease: 'easeInOut', delay: 0.06 }}
        >
          <path
            d="M158 110C176 92 198 93 203 107C205 115 196 121 199 127C200 134 189 138 182 134C180 140 167 139 155 131Z"
            fill="url(#birdWingR)"
            stroke="#3D1C14"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M193 107C184 109 175 115 167 122"
            stroke="#F29E84"
            strokeWidth="2.5"
            strokeLinecap="round"
            opacity="0.65"
          />
        </motion.g>

        {/* Heart-shaped antique-tipped feather crest */}
        <motion.g
          style={{ transformOrigin: '110px 48px', transformBox: 'view-box' }}
          animate={{ rotate: [-4, 7, -6, 4, -4], scaleY: [1, 1.08, 0.96, 1.04, 1] }}
          transition={{ duration: 0.95, repeat: Infinity, ease: 'easeInOut' }}
        >
          <path
            d="M110 50C104 38 92 36 93 26C94 18 105 20 110 31C115 20 126 18 127 26C128 36 116 38 110 50Z"
            fill="url(#birdCrestGrad)"
            stroke="#3D1C14"
            strokeWidth="3"
            strokeLinejoin="round"
          />
          <path
            d="M100 28C101 25 104 25 106 28"
            stroke="#F7B19B"
            strokeWidth="2"
            strokeLinecap="round"
            opacity="0.7"
          />
        </motion.g>

        {/* Plump velvety terracotta body */}
        <path
          d="M110 46C146 46 170 76 170 114C170 149 144 169 110 169C76 169 50 149 50 114C50 76 74 46 110 46Z"
          fill="url(#birdBodyGrad)"
          stroke="#3D1C14"
          strokeWidth="3.2"
        />

        {/* Delicate sunlit brow rim highlight */}
        <path
          d="M72 78C82 61 95 53 110 53C124 53 137 61 147 76"
          stroke="#F5B29B"
          strokeWidth="3.5"
          strokeLinecap="round"
          opacity="0.58"
        />

        {/* Warm cream belly */}
        <ellipse cx="110" cy="141" rx="39" ry="25" fill="url(#birdBellyGrad)" />
        {/* Delicate scallop feather texture hints on belly */}
        <path
          d="M95 135C99 138 103 138 107 135M113 135C117 138 121 138 125 135M104 146C108 149 112 149 116 146"
          stroke="#DFBE9B"
          strokeWidth="2"
          strokeLinecap="round"
          opacity="0.65"
        />

        {/* Soft luminous rosy cheeks */}
        <motion.g
          animate={{ opacity: [0.85, 1, 0.85] }}
          transition={{ duration: 1.4, repeat: Infinity, ease: 'easeInOut' }}
        >
          <ellipse cx="74" cy="110" rx="13" ry="8" fill="url(#birdCheekGrad)" />
          <ellipse cx="146" cy="110" rx="13" ry="8" fill="url(#birdCheekGrad)" />
        </motion.g>

        {/* Left glossy blinking eye */}
        <motion.g
          style={{ transformOrigin: '86px 92px', transformBox: 'view-box' }}
          animate={{ scaleY: [1, 1, 1, 0.08, 1, 1, 1, 0.08, 1] }}
          transition={{
            duration: 3.2,
            repeat: Infinity,
            times: [0, 0.34, 0.37, 0.4, 0.43, 0.8, 0.83, 0.86, 0.89],
            ease: 'easeInOut',
          }}
        >
          <circle cx="86" cy="92" r="12" fill="#2A120C" />
          <circle cx="86" cy="92" r="10.2" fill="#3D1C14" />
          <circle cx="82" cy="87.5" r="4.2" fill="#FFFFFF" />
          <circle cx="90.5" cy="95.5" r="1.9" fill="#FFFFFF" opacity="0.9" />
        </motion.g>

        {/* Right glossy blinking eye */}
        <motion.g
          style={{ transformOrigin: '134px 92px', transformBox: 'view-box' }}
          animate={{ scaleY: [1, 1, 1, 0.08, 1, 1, 1, 0.08, 1] }}
          transition={{
            duration: 3.2,
            repeat: Infinity,
            times: [0, 0.34, 0.37, 0.4, 0.43, 0.8, 0.83, 0.86, 0.89],
            ease: 'easeInOut',
          }}
        >
          <circle cx="134" cy="92" r="12" fill="#2A120C" />
          <circle cx="134" cy="92" r="10.2" fill="#3D1C14" />
          <circle cx="130" cy="87.5" r="4.2" fill="#FFFFFF" />
          <circle cx="138.5" cy="95.5" r="1.9" fill="#FFFFFF" opacity="0.9" />
        </motion.g>

        {/* Polished golden chirping beak */}
        <g>
          <motion.path
            d="M101 104C104 114.5 116 114.5 119 104Z"
            fill="#C77424"
            stroke="#3D1C14"
            strokeWidth="2.8"
            strokeLinejoin="round"
            style={{ transformOrigin: '110px 104px', transformBox: 'view-box' }}
            animate={{ scaleY: [0.85, 1.32, 0.85, 1.18, 0.85] }}
            transition={{ duration: 0.95, repeat: Infinity, ease: 'easeInOut' }}
          />
          <motion.path
            d="M99 103C101.5 93.5 118.5 93.5 121 103C116 106.5 104 106.5 99 103Z"
            fill="url(#birdBeakGrad)"
            stroke="#3D1C14"
            strokeWidth="3"
            strokeLinejoin="round"
            style={{ transformOrigin: '110px 103px', transformBox: 'view-box' }}
            animate={{ y: [0, -1.4, 0, -0.9, 0] }}
            transition={{ duration: 0.95, repeat: Infinity, ease: 'easeInOut' }}
          />
          <path
            d="M104 99C107.5 97 112.5 97 116 99"
            stroke="#FFF0B8"
            strokeWidth="2"
            strokeLinecap="round"
            opacity="0.9"
          />
        </g>
      </motion.g>
    </motion.svg>
  );
}

interface WelcomeSplashProps {
  onStartExit?: () => void;
}

export function WelcomeSplash({ onStartExit }: WelcomeSplashProps = {}) {
  const [visible, setVisible] = useState(true);
  const [soundOn, setSoundOn] = useState(false);
  const audioRef = useRef<WelcomeAudioController | null>(null);
  const exitedRef = useRef(false);
  const onStartExitRef = useRef(onStartExit);

  useEffect(() => {
    onStartExitRef.current = onStartExit;
  }, [onStartExit]);

  const dismiss = () => {
    if (exitedRef.current) return;
    exitedRef.current = true;
    setVisible(false);
    onStartExitRef.current?.();
  };

  useEffect(() => {
    const controller = createWelcomeAudio();
    audioRef.current = controller;

    controller
      .play()
      .then((started) => {
        if (started) setSoundOn(true);
      })
      .catch(() => {
        // Ignore audio playback errors in restricted browsers/iframes
      });

    const dismissTimer = window.setTimeout(() => {
      dismiss();
    }, SPLASH_DURATION_MS);

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') dismiss();
    };
    window.addEventListener('keydown', handleKey);

    return () => {
      window.clearTimeout(dismissTimer);
      window.removeEventListener('keydown', handleKey);
      controller.stop();
      audioRef.current = null;
    };
  }, []);

  const handleToggleSound = async (e: React.MouseEvent) => {
    e.stopPropagation();
    const controller = audioRef.current;
    if (!controller) return;
    if (soundOn) {
      controller.stop();
      setSoundOn(false);
    } else {
      const started = await controller.play();
      setSoundOn(started);
    }
  };

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          key="welcome-splash"
          role="dialog"
          aria-modal="true"
          aria-label="Welcome to the Magical Love"
          onClick={dismiss}
          initial={{ opacity: 1 }}
          exit={{ opacity: 0, scale: 1.02 }}
          transition={{ duration: 0.5, ease: EASE_LUXE }}
          className="fixed inset-0 z-[100] bg-[#FAF7F2] dark:bg-[#13110F] paper-grain flex flex-col items-center justify-center px-6 select-none cursor-pointer overflow-hidden"
        >
          {/* Soft ambient warm candlelight halo behind the bird & title */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'radial-gradient(circle at 50% 44%, rgba(180,154,104,0.14) 0%, rgba(140,59,43,0.045) 30%, transparent 64%)',
            }}
          />

          {/* Quiet sound toggle — enables/replays audio if browser blocked autoplay */}
          <motion.button
            type="button"
            whileHover={{ scale: 1.06 }}
            whileTap={{ scale: 0.94 }}
            onClick={handleToggleSound}
            aria-label={soundOn ? 'Mute welcome audio' : 'Play welcome audio'}
            className="absolute bottom-6 right-6 z-30 p-3 rounded-full border border-[#DFD6C7]/70 dark:border-[#322C27] bg-[#FCF9F4]/80 dark:bg-[#1B1815]/80 backdrop-blur-sm text-[#7A6F64] dark:text-[#9C9185] hover:text-[#8C3B2B] dark:hover:text-[#D4B67B] hover:border-[#B49A68] dark:hover:border-[#C9AF7C] transition-colors cursor-pointer"
          >
            {soundOn ? <Volume2 className="w-5 h-5" /> : <VolumeX className="w-5 h-5" />}
          </motion.button>

          <div className="relative z-10 flex flex-col items-center text-center max-w-2xl w-full">
            {/* Bird rises straight up out of the introduction line and settles firmly & excitedly on its perch */}
            <motion.div
              className="relative z-20 origin-bottom will-change-transform"
              initial={{ opacity: 0, y: 74, scale: 0.55 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ type: 'spring', stiffness: 210, damping: 18, mass: 0.9, delay: 0.08 }}
            >
              <PremiumLovebird />
            </motion.div>

            {/* Gilded hairline perch rule directly separating the bird & introduction */}
            <motion.div
              aria-hidden="true"
              initial={{ scaleX: 0, opacity: 0 }}
              animate={{ scaleX: 1, opacity: 1 }}
              transition={{ duration: 0.75, delay: 0.12, ease: EASE_LUXE }}
              className="relative z-10 -mt-1.5 w-60 sm:w-80 h-px origin-center"
              style={{
                background:
                  'linear-gradient(90deg, transparent 0%, rgba(180,154,104,0.75) 28%, rgba(140,59,43,0.65) 50%, rgba(180,154,104,0.75) 72%, transparent 100%)',
              }}
            />

            {/* Luxury editorial typography: crisp small-caps lead-in + monumental italic title */}
            <div className="relative z-10 mt-5 overflow-hidden">
              <motion.p
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.65, delay: 0.28, ease: EASE_LUXE }}
                className="font-ui text-[11px] sm:text-[12px] uppercase tracking-[0.32em] text-[#8C3B2B] dark:text-[#C9AF7C]"
              >
                Welcome to the
              </motion.p>

              <motion.h1
                initial={{ clipPath: 'inset(0 100% 0 0)', opacity: 0.3, y: 8 }}
                animate={{ clipPath: 'inset(0 0% 0 0)', opacity: 1, y: 0 }}
                transition={{ duration: 0.85, delay: 0.36, ease: EASE_LUXE }}
                className="mt-1 font-editorial italic font-normal text-[clamp(3.1rem,8.8vw,5.6rem)] leading-[0.98] tracking-[-0.02em] text-[#1F1B18] dark:text-[#F4EFE7] py-1"
              >
                Magical Love
              </motion.h1>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
