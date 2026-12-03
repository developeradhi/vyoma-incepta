import type { EventCategory } from '../types';
import { CATEGORY_THEME } from '../data/seed';

export function CategoryCover({ category }: { category: EventCategory }) {
  const { color, bgTint } = CATEGORY_THEME[category] ?? CATEGORY_THEME.Hackathon;

  return (
    <div
      className="relative h-16 w-full overflow-hidden border-b border-[#E4E0D8]"
      style={{ backgroundColor: bgTint }}
      aria-hidden="true"
    >
      {category === 'Hackathon' && (
        <div className="flex h-full items-center justify-between px-4 font-mono text-[11px] font-semibold opacity-65" style={{ color }}>
          <span className="cover-drift">{'<build />'}</span>
          <span className="cover-drift" style={{ animationDelay: '0.8s' }}>{'{ api: 200 }'}</span>
          <span className="cover-drift" style={{ animationDelay: '1.6s' }}>{'git push'}</span>
        </div>
      )}

      {category === 'Cultural' && (
        <div className="flex h-full items-end justify-center gap-1.5 pb-2.5">
          {[0.1, 0.35, 0.2, 0.55, 0.15, 0.45, 0.25, 0.6, 0.3].map((delay, i) => (
            <span
              key={i}
              className="cover-eq h-9 w-1.5 rounded-t-sm opacity-75"
              style={{ backgroundColor: color, animationDelay: `${delay}s` }}
            />
          ))}
        </div>
      )}

      {category === 'Dance' && (
        <div className="relative h-full w-full">
          <div
            className="cover-blob absolute -left-4 -top-4 h-20 w-20 rounded-full opacity-25"
            style={{ backgroundColor: color }}
          />
          <div
            className="cover-blob absolute right-6 top-1 h-16 w-16 rounded-full opacity-20"
            style={{ backgroundColor: color, animationDelay: '1.8s' }}
          />
        </div>
      )}

      {category === 'Quiz' && (
        <div className="flex h-full items-center justify-around font-serif text-lg font-bold opacity-55" style={{ color }}>
          <span className="cover-drift">?</span>
          <span className="cover-drift" style={{ animationDelay: '1s' }}>¿</span>
          <span className="cover-drift" style={{ animationDelay: '2s' }}>?</span>
          <span className="cover-drift" style={{ animationDelay: '0.5s' }}>!</span>
        </div>
      )}

      {category === 'Gaming' && (
        <div className="relative h-full w-full opacity-60">
          <svg className="h-full w-full" xmlns="http://www.w3.org/2000/svg">
            <defs>
              <pattern id="px-grid" width="12" height="12" patternUnits="userSpaceOnUse">
                <rect width="2" height="2" fill={color} fillOpacity="0.35" />
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill="url(#px-grid)" />
          </svg>
          <div
            className="cover-scan absolute inset-x-0 h-5 opacity-20"
            style={{ backgroundColor: color }}
          />
        </div>
      )}

      {(category === 'Workshop' || category === 'Sports') && (
        <svg className="h-full w-full opacity-30" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <pattern id={`geo-${category}`} width="24" height="24" patternUnits="userSpaceOnUse">
              <circle cx="12" cy="12" r="4" fill="none" stroke={color} strokeWidth="1.5" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill={`url(#geo-${category})`} />
        </svg>
      )}
    </div>
  );
}
