import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';

/**
 * Story chapter map — order matches App scroll flow.
 * Continuum camera parks on each node; sections focus on arrival.
 */
export const STORY_CHAPTERS = [
  { id: 'hero', label: 'Origin', range: [0, 0.12] },
  { id: 'spatial', label: 'Events in Motion', range: [0.12, 0.32] },
  { id: 'categories', label: 'Categories', range: [0.32, 0.42] },
  { id: 'stats', label: 'Pulse', range: [0.42, 0.52] },
  { id: 'search', label: 'Discover', range: [0.52, 0.6] },
  { id: 'features', label: 'Platform', range: [0.6, 0.74] },
  { id: 'grid', label: 'Featured', range: [0.74, 0.9] },
  { id: 'footer', label: 'Encore', range: [0.9, 1] },
];

// Sticky / full-bleed chapters must not get transform (breaks position:sticky)
const NO_TRANSFORM = new Set(['hero', 'spatial']);

const StoryContext = createContext({
  progress: 0,
  chapterIndex: 0,
  chapterBlend: 0,
  travel: 0,
  chapterId: 'hero',
});

export function useStory() {
  return useContext(StoryContext);
}

export function StoryProvider({ children }) {
  const [state, setState] = useState({
    progress: 0,
    chapterIndex: 0,
    chapterBlend: 0,
    travel: 0,
    chapterId: 'hero',
  });

  useEffect(() => {
    let raf = 0;
    const update = () => {
      const doc = document.documentElement;
      const max = Math.max(1, doc.scrollHeight - window.innerHeight);
      const p = Math.min(1, Math.max(0, window.scrollY / max));

      let idx = 0;
      let blend = 0;
      let travel = 0;

      for (let i = 0; i < STORY_CHAPTERS.length; i++) {
        const [a, b] = STORY_CHAPTERS[i].range;
        if (p >= a && p <= b) {
          idx = i;
          const local = (p - a) / Math.max(0.0001, b - a);
          blend = local;
          travel = local < 0.18 ? 1 - local / 0.18 : local > 0.82 ? (local - 0.82) / 0.18 : 0;
          break;
        }
        if (p > b) idx = i;
      }

      const chapterId = STORY_CHAPTERS[idx]?.id || 'hero';

      doc.style.setProperty('--story-p', p.toFixed(4));
      doc.style.setProperty('--story-chapter', String(idx));
      doc.style.setProperty('--story-blend', blend.toFixed(4));
      doc.style.setProperty('--story-travel', travel.toFixed(4));
      doc.dataset.storyChapter = chapterId;

      setState({
        progress: p,
        chapterIndex: idx,
        chapterBlend: blend,
        travel,
        chapterId,
      });
    };

    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(update);
    };

    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, []);

  const value = useMemo(() => state, [state]);
  return <StoryContext.Provider value={value}>{children}</StoryContext.Provider>;
}

/**
 * Marks a section as a story chapter.
 * Focus motion applies to normal sections; sticky ones only get data attrs.
 */
export function StorySection({ chapterId, children, className = '' }) {
  const { chapterId: active, travel, chapterBlend } = useStory();
  const isActive = active === chapterId;
  const idx = STORY_CHAPTERS.findIndex((c) => c.id === chapterId);
  const activeIdx = STORY_CHAPTERS.findIndex((c) => c.id === active);
  const dist = Math.abs(idx - activeIdx);
  const allowTransform = !NO_TRANSFORM.has(chapterId);

  let focus = 0;
  if (isActive) focus = 0.55 + chapterBlend * 0.45;
  else if (dist === 1) focus = 0.28 * (1 - travel);
  else focus = 0.12;

  return (
    <div
      data-story-section={chapterId}
      data-story-active={isActive ? 'true' : 'false'}
      className={`story-section ${isActive ? 'is-focused' : ''} ${
        allowTransform ? 'story-section--motion' : 'story-section--static'
      } ${className}`.trim()}
      style={{
        '--section-focus': focus.toFixed(3),
        '--section-travel': travel.toFixed(3),
      }}
    >
      <div className="story-section-inner">{children}</div>
    </div>
  );
}
