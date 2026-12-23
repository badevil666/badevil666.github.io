import { motion } from 'framer-motion';
import { Mail, Link2, Briefcase } from 'lucide-react';

const SOCIALS = [
  {
    label: 'GitHub',
    href: 'https://github.com/badevil666',
    icon: (
      <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
        <path d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.531 1.032 1.531 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z" />
      </svg>
    ),
  },
  {
    label: 'Twitter / X',
    href: 'https://twitter.com/',
    icon: (
      <svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor">
        <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-4.714-6.231-5.401 6.231H2.747l7.73-8.835L1.254 2.25H8.08l4.259 5.631 5.905-5.631zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
      </svg>
    ),
  },
  {
    label: 'Instagram',
    href: 'https://instagram.com/',
    icon: (
      <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
        <circle cx="12" cy="12" r="4" />
        <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
      </svg>
    ),
  },
];

const Footer = () => {
  return (
    <footer id="contact" className="relative py-20 md:py-40 pb-32 lg:pb-40 px-6 md:px-12 overflow-hidden flex flex-col items-center border-t border-white/10">
      <motion.div
        initial={{ opacity: 0, y: 40, filter: 'blur(8px)' }}
        whileInView={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
        viewport={{ once: false, amount: 0.3 }}
        transition={{ duration: 0.85, ease: [0.16, 1, 0.3, 1] }}
        className="text-center mb-16 flex flex-col items-center"
      >
        <h2 className="text-4xl sm:text-5xl md:text-7xl font-semibold tracking-[-0.03em] mb-6 text-ink">Let's connect.</h2>
        <p className="text-muted text-lg md:text-xl max-w-lg mb-12">
          Currently accepting exciting projects and full-time opportunities. Feel free to reach out.
        </p>

        <div className="flex flex-wrap justify-center gap-4">
          <a
            href="mailto:ctom71718@gmail.com"
            className="flex items-center gap-3 px-5 md:px-7 py-3 md:py-4 bg-white rounded-full text-sm md:text-base font-medium text-obsidian hover:bg-[#e8e8ed] transition-colors"
          >
            <Mail className="w-4 h-4 md:w-5 md:h-5 flex-shrink-0" />
            <span className="truncate max-w-[180px] md:max-w-none">ctom71718@gmail.com</span>
          </a>
          <a
            href="https://www.linkedin.com/in/tom-cherian-a599ba373/"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-3 px-7 py-4 rounded-full text-base font-medium text-ink hover:bg-white/5 transition-colors border border-white/15"
          >
            <Link2 className="w-5 h-5" /> LinkedIn
          </a>
          <a
            href="https://www.upwork.com/freelancers/~01504aced8c8c9471d?mp_source=share"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-3 px-7 py-4 rounded-full text-base font-medium text-ink hover:bg-white/5 transition-colors border border-white/15"
          >
            <Briefcase className="w-5 h-5" /> Upwork
          </a>
        </div>
      </motion.div>

      <motion.div
        initial={{ opacity: 0 }}
        whileInView={{ opacity: 1 }}
        viewport={{ once: false, amount: 0.3 }}
        transition={{ delay: 0.3, duration: 0.7 }}
        className="flex items-center gap-2 mt-16"
      >
        {SOCIALS.map(({ label, href, icon }) => (
          <a
            key={label}
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={label}
            className="w-9 h-9 rounded-lg flex items-center justify-center border border-white/10 bg-black text-muted hover:text-ink hover:border-white/25 transition-colors duration-200"
          >
            {icon}
          </a>
        ))}
      </motion.div>

      <motion.div
        initial={{ opacity: 0 }}
        whileInView={{ opacity: 1 }}
        viewport={{ once: false, amount: 0.3 }}
        transition={{ delay: 0.4, duration: 0.8 }}
        className="mt-10 text-muted text-sm text-center"
      >
        <p>© {new Date().getFullYear()} Tom Cherian. All rights reserved.</p>
        <p className="mt-2">Built with React, Vite &amp; Tailwind</p>
      </motion.div>
    </footer>
  );
};

export default Footer;
