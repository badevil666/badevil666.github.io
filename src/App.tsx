import { useState, useEffect } from 'react';
import Splash from './components/Splash';
import Navbar from './components/Navbar';
import Hero from './components/Hero';
import Capabilities from './components/Capabilities';
import Engineering from './components/Engineering';
import Projects from './components/Projects';
import Skills from './components/Skills';
import Achievements from './components/Achievements';
import Footer from './components/Footer';
import Blueprint from './components/Blueprint';
import Ambient from './components/Ambient';
import { initSmoothScroll } from './utils/smoothScroll';
import projects, { type Project } from './data/projects';

function App() {
  useEffect(() => {
    const cleanup = initSmoothScroll();
    return cleanup;
  }, []);
  const [selected, setSelected] = useState<Project | null>(null);
  const selectedIndex = selected ? projects.findIndex((p) => p.title === selected.title) : 0;

  return (
    <div className="bg-obsidian text-ink font-space min-h-screen">
      <Splash />

      <Navbar />

      <Ambient />

      <div className="relative z-10">
        <Hero />
        <Capabilities />
        <Engineering />
        <Projects onSelect={setSelected} />
        <Skills />
        <Achievements />
        <Footer />
      </div>

      {/* Blueprint case-study overlay */}
      <Blueprint
        project={selected}
        onClose={() => setSelected(null)}
        index={selectedIndex}
        total={projects.length}
      />
    </div>
  );
}

export default App;
