import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Menu, X, ArrowRight } from 'lucide-react';
import tcIcon from '../assets/tc-icon.png';
import { scrollToId, pauseSmoothScroll, resumeSmoothScroll } from '../utils/smoothScroll';

const NAV_LINKS = [
  { label: 'Work', target: 'projects' },
];

const MOBILE_LINKS = [...NAV_LINKS, { label: 'Contact', target: 'contact' }];

const SECTION_IDS = ['projects', 'contact'];

const Navbar = () => {
  const [active, setActive] = useState<string | null>(null);
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  // Track scroll position: opaque nav chrome past the fold, and which
  // section the middle of the viewport currently sits in.
  useEffect(() => {
    let rafId = 0;
    let ticking = false;

    const compute = () => {
      ticking = false;
      setScrolled(window.scrollY > 24);

      const mid = window.scrollY + window.innerHeight / 2;
      let current: string | null = null;
      for (const id of SECTION_IDS) {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top + window.scrollY <= mid) current = id;
      }
      setActive(current);
    };

    const onScroll = () => {
      if (!ticking) {
        ticking = true;
        rafId = requestAnimationFrame(compute);
      }
    };

    compute();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      cancelAnimationFrame(rafId);
    };
  }, []);

  // Lock the page behind the full-screen mobile menu.
  useEffect(() => {
    if (menuOpen) {
      document.body.style.overflow = 'hidden';
      pauseSmoothScroll();
    } else {
      document.body.style.overflow = '';
      resumeSmoothScroll();
    }
    return () => {
      document.body.style.overflow = '';
      resumeSmoothScroll();
    };
  }, [menuOpen]);

  const go = (id: string) => {
    setMenuOpen(false);
    scrollToId(id);
  };

  return (
    <>
      <motion.header
        initial={{ opacity: 0, y: -16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
        className={[
          'fixed top-0 inset-x-0 z-50 transition-colors duration-300',
          scrolled ? 'glass border-b border-white/10' : 'bg-transparent',
        ].join(' ')}
      >
        <div className="max-w-6xl mx-auto px-5 sm:px-8 h-16 md:h-[72px] flex items-center justify-between">
          <button
            onClick={() => go('hero')}
            aria-label="Tom Cherian — home"
            className="flex items-center -ml-1 p-1"
          >
            <img src={tcIcon} alt="" className="h-6 md:h-7 w-auto" />
          </button>

          {/* Desktop */}
          <nav aria-label="Primary" className="hidden md:flex items-center gap-8">
            {NAV_LINKS.map(({ label, target }) => (
              <button
                key={target}
                onClick={() => go(target)}
                className={[
                  'text-sm font-medium transition-colors',
                  active === target ? 'text-ink' : 'text-muted hover:text-ink',
                ].join(' ')}
              >
                {label}
              </button>
            ))}
            <button
              onClick={() => go('contact')}
              className="flex items-center gap-1.5 pl-4 pr-3.5 py-2 rounded-full text-sm font-semibold bg-white text-obsidian hover:bg-[#e8e8ed] transition-colors"
            >
              Let's talk
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </nav>

          {/* Mobile trigger */}
          <button
            onClick={() => setMenuOpen(true)}
            aria-label="Open menu"
            aria-expanded={menuOpen}
            className="md:hidden w-10 h-10 -mr-2 flex items-center justify-center text-ink"
          >
            <Menu className="w-6 h-6" />
          </button>
        </div>
      </motion.header>

      {/* Full-screen mobile menu */}
      <AnimatePresence>
        {menuOpen && (
          <motion.div
            key="mobile-menu"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
            className="fixed inset-0 z-[250] bg-black flex flex-col md:hidden"
          >
            <div className="flex items-center justify-between px-5 h-16 flex-shrink-0">
              <img src={tcIcon} alt="" className="h-6 w-auto" />
              <button
                onClick={() => setMenuOpen(false)}
                aria-label="Close menu"
                className="w-10 h-10 -mr-2 flex items-center justify-center text-ink"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            <nav aria-label="Mobile" className="flex-1 flex flex-col justify-center gap-1 px-8">
              {MOBILE_LINKS.map(({ label, target }, i) => (
                <motion.button
                  key={target}
                  initial={{ opacity: 0, y: 18 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.12 + i * 0.06, duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
                  onClick={() => go(target)}
                  className="text-left text-5xl sm:text-6xl font-semibold tracking-[-0.02em] text-ink py-3"
                >
                  {label}
                </motion.button>
              ))}
            </nav>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};

export default Navbar;
