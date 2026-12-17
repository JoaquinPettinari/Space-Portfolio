import { Accessibility, MapPin } from 'lucide-react'
import type { ProjectId } from '../data/portfolio'
import { projectImages } from '../data/projectImages'

/** Decorative covers. Original screenshots stay available in each record. */
export function ProjectCover({ id }: { id: ProjectId }) {
  return (
    <div className="archive-cover" aria-hidden="true">
      {id === 'routewise' ? (
        <>
          <img src={projectImages[id][0].src} alt="" />
          <svg viewBox="0 0 340 98" fill="none" preserveAspectRatio="none">
            <path
              d="M0 78Q71 25 118 53T227 49L294 25"
              stroke="#ffe3ab"
              strokeWidth="1.5"
              strokeDasharray="4 4"
            />
            <circle cx="118" cy="53" r="4" fill="#ffc061" stroke="#fff" />
            <MapPin x="283" y="5" size="22" stroke="#fff3d6" fill="#ea8c17" />
          </svg>
        </>
      ) : (
        <>
          <svg viewBox="0 0 340 98" fill="none" preserveAspectRatio="none">
            {Array.from({ length: 23 }, (_, i) => (
              <path
                key={i}
                d={`M-10 ${68 - i} C55 ${-55 + 7 * i},118 ${148 - i * 5},193 ${36 + i} S290 ${43 + i * 4},356 ${9 + i * 2}`}
                stroke={i % 5 === 0 ? '#53ffff' : '#0dc9d1'}
                strokeOpacity={1 - i / 30}
                strokeDasharray={i % 5 === 0 ? '1 2' : '1 4'}
                strokeLinecap="round"
              />
            ))}
          </svg>
          <Accessibility size={42} />
        </>
      )}
    </div>
  )
}
