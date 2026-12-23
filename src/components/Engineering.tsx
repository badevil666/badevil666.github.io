import { motion } from 'framer-motion';

type EngineeringArea = { title: string; detail: string };

const AREAS: EngineeringArea[] = [
  { title: 'APIs', detail: 'REST services and WebSocket relays for real-time data.' },
  { title: 'Authentication', detail: 'JWT sessions, and Sign-In-With-Ethereum for wallet-based auth.' },
  { title: 'Databases', detail: 'PostgreSQL, MySQL, ClickHouse — schema design and query performance.' },
  { title: 'Queues', detail: 'Celery task queues for async work that can’t block a response.' },
  { title: 'Infrastructure', detail: 'Docker for packaging, Cloudflare in front of it.' },
  { title: 'Performance', detail: 'Took one cold start from ~2s to ~400ms by splitting what blocks the UI.' },
  { title: 'Architecture', detail: 'Multi-component systems — backend, relay, desktop and mobile sharing one auth flow.' },
];

const fade = (delay = 0) => ({
  initial: { opacity: 0, y: 24, filter: 'blur(4px)' },
  whileInView: { opacity: 1, y: 0, filter: 'blur(0px)' },
  viewport: { once: false, amount: 0.3 },
  transition: { duration: 0.6, delay, ease: [0.16, 1, 0.3, 1] as const },
});

const Engineering = () => (
  <section id="engineering" className="w-full px-6 md:px-12 py-24 md:py-32">
    <div className="max-w-5xl mx-auto">
      <motion.div
        initial={{ opacity: 0, y: 24, filter: 'blur(6px)' }}
        whileInView={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
        viewport={{ once: false, amount: 0.5 }}
        transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
        className="mb-14 md:mb-20"
      >
        <h2 className="text-3xl sm:text-4xl md:text-5xl font-semibold tracking-[-0.02em] leading-[1.15] text-ink max-w-xl">
          Under the interface, there's a system.
        </h2>
      </motion.div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-px bg-white/10 border border-white/10">
        {AREAS.map((area, i) => (
          <motion.div
            key={area.title}
            {...fade(i * 0.05)}
            className="bg-black p-6 md:p-8 flex flex-col gap-3"
          >
            <h3 className="text-lg font-semibold text-ink">{area.title}</h3>
            <p className="text-sm text-muted leading-relaxed">{area.detail}</p>
          </motion.div>
        ))}
      </div>
    </div>
  </section>
);

export default Engineering;
