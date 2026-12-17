import { ChevronRight, MapPin, Atom, Layers } from 'lucide-react'
import { profile, projects } from '../data/portfolio'
import { ProjectCover } from './ProjectCover'

function SkillIcon({ skill }: { skill: string }) {
  if (skill === 'TypeScript' || skill === 'JavaScript') {
    return <b aria-hidden="true">{skill === 'TypeScript' ? 'TS' : 'JS'}</b>
  }
  const Icon = skill === 'React' ? Atom : Layers
  return <Icon size={17} aria-hidden="true" />
}

export function ArchiveOverview({
  onProject,
}: {
  onProject: (id: string) => void
}) {
  return (
    <div className="archive-overview">
      <div className="archive-profile">
        <div className="archive-portrait">
          <img src="/images/crew-portrait.webp" alt={profile.name} />
        </div>
        <div className="archive-profile-copy">
          <p className="archive-name" aria-hidden="true">
            {profile.name}
          </p>
          <div className="archive-meta">
            <p className="archive-role">{profile.role}</p>
            <p className="archive-location">
              <MapPin size={13} aria-hidden="true" />
              {profile.location}
            </p>
          </div>
          <p className="archive-summary">{profile.intro}</p>
          <div className="archive-technologies">
            {profile.skills.slice(0, 4).map((skill) => (
              <span key={skill}>
                <SkillIcon skill={skill} />
                {skill}
              </span>
            ))}
          </div>
        </div>
      </div>
      <h3>Featured projects</h3>
      <div className="archive-featured">
        {projects.map((project) => (
          <button key={project.id} onClick={() => onProject(project.id)}>
            <ProjectCover id={project.id} />
            <span className="archive-project-caption">
              <strong>{project.title}</strong>
              <small>{project.category}</small>
            </span>
            <ChevronRight size={25} strokeWidth={1.5} aria-hidden="true" />
          </button>
        ))}
      </div>
    </div>
  )
}
