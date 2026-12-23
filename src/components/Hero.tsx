import type { ReactNode } from 'react';
import { motion } from 'framer-motion';
import { ChevronDown, MapPin, Cake, Briefcase } from 'lucide-react';
import profileImg from '../assets/hero.jpg';
import { scrollToId } from '../utils/smoothScroll';

const EASE_OUT = [0.16, 1, 0.3, 1] as const;

const textVariants = {
  hidden: { opacity: 0, y: 28, filter: 'blur(6px)' },
  visible: (i: number) => ({
    opacity: 1,
    y: 0,
    filter: 'blur(0px)',
    transition: { delay: i * 0.1, duration: 0.8, ease: EASE_OUT },
  }),
};

const QUICK_FACTS: { icon: ReactNode; label: string }[] = [
  { icon: <MapPin className="w-4 h-4" />, label: 'Based in India' },
  { icon: <Cake className="w-4 h-4" />, label: '23 years old' },
  { icon: <Briefcase className="w-4 h-4" />, label: '1+ year of work experience' },
];

const Hero = () => (
  <section id="hero" className="relative min-h-screen flex flex-col justify-center px-6 sm:px-8 pt-28 pb-16">
    <div className="max-w-5xl mx-auto w-full grid grid-cols-1 md:grid-cols-2 gap-10 md:gap-16 items-center">

      {/* Photo — first on mobile, right column on desktop */}
      <motion.div
        custom={0} initial="hidden" animate="visible" variants={textVariants}
        className="flex justify-center md:justify-end order-1 md:order-2"
      >
        <div className="relative">
          <div className="absolute inset-[-20px] rounded-full bg-white/[0.05] blur-3xl pointer-events-none" />
          <div className="relative p-[3px] rounded-full border border-white/15">
            <img
              src={profileImg}
              alt="Tom Cherian"
              className="w-56 h-56 sm:w-64 sm:h-64 md:w-72 md:h-72 lg:w-80 lg:h-80 rounded-full object-cover object-top"
            />
          </div>
        </div>
      </motion.div>

      {/* Identity */}
      <div className="flex flex-col items-center md:items-start text-center md:text-left order-2 md:order-1 min-w-0">
        <motion.h1
          custom={1} initial="hidden" animate="visible" variants={textVariants}
          className="text-5xl sm:text-6xl font-semibold tracking-[-0.03em] leading-[1.05] text-ink mb-3"
        >
          Tom Cherian
        </motion.h1>

        <motion.p
          custom={2} initial="hidden" animate="visible" variants={textVariants}
          className="text-lg sm:text-xl text-[#d2d2d7] mb-5"
        >
          Full-Stack Engineer · Mobile App Developer · Security Researcher
        </motion.p>

        <motion.div
          custom={3} initial="hidden" animate="visible" variants={textVariants}
          className="flex flex-col gap-1.5 items-center md:items-start mb-5"
        >
          {QUICK_FACTS.map((fact) => (
            <div key={fact.label} className="flex items-center gap-2 text-sm text-[#d2d2d7]">
              <span className="text-muted">{fact.icon}</span>
              {fact.label}
            </div>
          ))}
        </motion.div>

        <motion.p
          custom={4} initial="hidden" animate="visible" variants={textVariants}
          className="text-sm sm:text-[15px] text-muted leading-relaxed max-w-md mb-7"
        >
          I am a full-stack developer specializing in web and mobile
          application development. I have built and deployed numerous web
          and mobile applications, working across both frontend and backend
          technologies. In my free time, I explore cybersecurity and
          conduct security research.
        </motion.p>

        <motion.div
          custom={5} initial="hidden" animate="visible" variants={textVariants}
          className="flex flex-wrap gap-3 justify-center md:justify-start"
        >
          <a
            href="#projects"
            onClick={e => { e.preventDefault(); scrollToId('projects'); }}
            className="px-6 py-3 bg-accent rounded-full text-sm font-semibold text-white hover:bg-[#4facff] transition-colors"
          >
            View Work
          </a>
          <a
            href="#contact"
            onClick={e => { e.preventDefault(); scrollToId('contact'); }}
            className="px-6 py-3 rounded-full text-sm font-semibold border border-white/15 hover:bg-white/5 transition-colors"
          >
            Get in Touch
          </a>
        </motion.div>
      </div>
    </div>

    {/* Scroll indicator */}
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ delay: 1.6, duration: 1 }}
      className="absolute bottom-8 left-1/2 -translate-x-1/2 flex flex-col items-center gap-2"
    >
      <div className="w-[1px] h-10 bg-gradient-to-b from-transparent via-white/30 to-transparent relative overflow-hidden">
        <motion.div
          animate={{ y: ['-100%', '200%'] }}
          transition={{ duration: 1.5, repeat: Infinity, ease: 'linear' }}
          className="absolute top-0 left-0 w-full h-full bg-white"
        />
      </div>
      <motion.div animate={{ y: [0, 5, 0] }} transition={{ duration: 2, repeat: Infinity, ease: 'easeInOut' }}>
        <ChevronDown className="w-4 h-4 text-muted" />
      </motion.div>
    </motion.div>
  </section>
);

export default Hero;
