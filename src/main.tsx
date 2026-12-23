import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { MotionConfig } from 'framer-motion'
import './index.css'
import App from './App.tsx'
import TallyPrivacy from './pages/TallyPrivacy.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {/* Makes every motion.* component site-wide honor the OS-level
        prefers-reduced-motion setting — the plain-CSS reduced-motion rule
        in index.css can't reach Framer Motion's own JS-driven animations. */}
    <MotionConfig reducedMotion="user">
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<App />} />
          <Route path="/tally-privacy" element={<TallyPrivacy />} />
        </Routes>
      </BrowserRouter>
    </MotionConfig>
  </StrictMode>,
)
