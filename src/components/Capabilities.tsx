import { useRef } from 'react';
import { motion, useScroll, useTransform } from 'framer-motion';

type Capability = { title: string; description: string };

const CAPABILITIES: Capability[] = [
  { title: 'Backend Systems', description: 'Node.js, FastAPI, PostgreSQL — APIs and services built to hold up under real traffic.' },
  { title: 'Mobile Applications', description: 'Flutter apps shipped to Google Play, not just prototypes.' },
  { title: 'Web Applications', description: 'React frontends for real-time dashboards and content tools.' },
  { title: 'Real-Time Systems', description: 'WebSocket relays and WebRTC — sub-second, peer-to-peer.' },
  { title: 'Security Testing', description: 'VAPT, Burp Suite, OWASP — I break things to understand them.' },
  { title: 'Database Systems', description: 'PostgreSQL, MySQL, ClickHouse — schemas that scale with the product.' },
];

const CapabilityRow = ({ item, index }: { item: Capability; index: number }) => {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] });
  const opacity = useTransform(scrollYProgress, [0, 0.5, 1], [0.3, 1, 0.3]);
  const scale = useTransform(scrollYProgress, [0, 0.5, 1], [0.97, 1, 0.97]);

  return (
    <motion.div
      ref={ref}
      style={{ opacity, scale }}
      className="flex flex-col md:flex-row md:items-baseline gap-2 md:gap-10 py-10 md:py-14 border-t border-white/10"
    >
      <span className="text-sm text-muted md:w-12 flex-shrink-0">
        {String(index + 1).padStart(2, '0')}
      </span>
      <h3 className="text-3xl sm:text-4xl md:text-5xl font-semibold tracking-[-0.02em] text-ink md:w-[380px] flex-shrink-0">
        {item.title}
      </h3>
      <p className="text-muted text-base md:text-lg leading-relaxed md:max-w-md">
        {item.description}
      </p>
    </motion.div>
  );
};

const Capabilities = () => (
  <section id="capabilities" className="w-full px-6 md:px-12 py-24 md:py-32">
    <div className="max-w-5xl mx-auto">
      <motion.h2
        initial={{ opacity: 0, y: 24 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: false, amount: 0.5 }}
        transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
        className="text-sm font-medium text-muted mb-4"
      >
        What I build
      </motion.h2>
      <div>
        {CAPABILITIES.map((item, i) => (
          <CapabilityRow key={item.title} item={item} index={i} />
        ))}
        <div className="border-t border-white/10" />
      </div>
    </div>
  </section>
);

export default Capabilities;
