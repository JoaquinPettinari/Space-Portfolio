import type { StationControls } from '../useStationControls'
import type { useProtocol } from '../useProtocol'
import type { useCoffee } from '../useCoffee'
import { completedObjectiveCount, missions } from '../missions'
import { interactionHint } from '../interaction/hints'
import { PauseMenu } from './PauseMenu'
import { AmbientAudio } from './AmbientAudio'
import { Loading } from './Loading'
import type { ReactNode } from 'react'
import type { BulkheadPhase } from '../world/bulkhead'
import type { IdentityPhase } from '../world/identification'
import './GameHud.css'
import { ControlKey, HudControls } from './HudControls'
import {
  Compass,
  Volume2,
  VolumeX,
  Pause,
  Tablet,
  X,
  ArrowLeft,
} from 'lucide-react'
import { TouchControls } from './TouchControls'
import { HeldTabletDisplay } from './HeldTabletDisplay'
import './Phone.css'

type Props = {
  controls: StationControls
  protocolModel: ReturnType<typeof useProtocol>
  coffee: ReturnType<typeof useCoffee>
  suspended: boolean
  lightsOn: boolean
  bulkheadPhase: BulkheadPhase
  identity: IdentityPhase
  scanSignal: number
  soundEnabled: boolean
  subtitlesEnabled: boolean
  onToggleSubtitles: () => void
  onSoundChange?: (enabled: boolean) => void
  onAccessiblePortfolio?: () => void
  onReplayIntro?: () => void
  subtitle: ReactNode
}
export function GameHud({
  controls,
  protocolModel,
  coffee,
  suspended,
  lightsOn,
  bulkheadPhase,
  identity,
  scanSignal,
  subtitle,
  soundEnabled,
  subtitlesEnabled,
  onToggleSubtitles,
  onSoundChange,
  onAccessiblePortfolio,
  onReplayIntro,
}: Props) {
  const { state: protocol, currentObjective } = protocolModel
  const { completed } = protocol
  const {
    active,
    touch,
    ready,
    error,
    mode,
    target,
    transitioning,
    tabletMode,
    tabletOpen,
    tabletRaised,
    showMouseHint,
    openTablet,
    resumeWalking,
  } = controls
  const hint = interactionHint(
    target,
    lightsOn,
    coffee.state.phase,
    bulkheadPhase,
  )
  return (
    <>
      {ready && touch && !showMouseHint && !suspended && !transitioning && (
        <>
          <TouchControls controls={controls} hint={hint} />
          {mode === 'walking' &&
            (tabletRaised ? (
              <div
                className="phone-tablet"
                role="dialog"
                aria-modal="true"
                aria-label="Mission tablet"
              >
                <button
                  className="phone-key phone-close"
                  aria-label="Lower tablet"
                  onClick={resumeWalking}
                >
                  <X />
                </button>
                <HeldTabletDisplay
                  state={protocol}
                  currentObjective={currentObjective}
                />
              </div>
            ) : (
              <div className="phone-actions">
                <button
                  className="phone-key"
                  aria-label="Mission tablet"
                  onClick={openTablet}
                >
                  <Tablet />
                </button>
                <button
                  className="phone-key"
                  aria-label="Pause menu"
                  onClick={controls.pauseStation}
                >
                  <Pause fill="currentColor" size={19} />
                </button>
              </div>
            ))}
          {(mode === 'crew' || mode === 'tactical') && (
            <button
              className="phone-key phone-close"
              aria-label="Return to station"
              onClick={resumeWalking}
            >
              <ArrowLeft />
            </button>
          )}
        </>
      )}
      {ready &&
        active &&
        mode === 'walking' &&
        !suspended &&
        !transitioning &&
        !tabletRaised && (
          <svg
            className="crosshair"
            data-action={touch && hint.startsWith('E ')}
            width="12"
            height="12"
            viewBox="0 0 12 12"
            aria-hidden="true"
            focusable="false"
          >
            {touch && hint.startsWith('E ') && (
              <circle
                cx="6"
                cy="6"
                r="7.3"
                fill="none"
                stroke="currentColor"
                strokeWidth="0.8"
              />
            )}
            <path
              d="M6 1v3m0 4v3M1 6h3m4 0h3"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
          </svg>
        )}
      {ready && !touch && (
        <aside className="hud-audio-status" aria-label="Audio status">
          {soundEnabled ? (
            <Volume2 aria-hidden="true" />
          ) : (
            <VolumeX aria-hidden="true" />
          )}
          <div>
            <strong>{soundEnabled ? 'Audio enabled' : 'Audio muted'}</strong>
            <small>ESC → Sound to {soundEnabled ? 'mute' : 'enable'}</small>
          </div>
        </aside>
      )}
      {ready && !touch && mode === 'walking' && !tabletRaised && (
        <div className="hud-brand">
          <div className="hud-brand__icon">
            <Compass size={44} strokeWidth={1.5} />
          </div>

          <div className="hud-brand__divider" />

          <div className="hud-brand__text">
            <span className="hud-brand__title">CRUZ DEL SUR</span>
            <span className="hud-brand__subtitle">PAMPA-07</span>
          </div>
        </div>
      )}
      {ready && !touch && mode === 'walking' && !tabletRaised && (
        <HudControls />
      )}
      {active && !touch && !transitioning && !tabletRaised && target && (
        <div className="interaction-hint" role="status">
          {hint.startsWith('E') ? (
            <>
              <ControlKey>E</ControlKey>
              <span className="interaction-hint-text">{hint.slice(1)}</span>
            </>
          ) : (
            hint
          )}
        </div>
      )}
      <PauseMenu
        visible={
          ready &&
          !transitioning &&
          mode === 'walking' &&
          !active &&
          !tabletOpen &&
          showMouseHint &&
          !suspended
        }
        onResume={resumeWalking}
        onOpenArchive={controls.openArchive}
        onAccessiblePortfolio={onAccessiblePortfolio}
        onReplayIntro={onReplayIntro}
        subtitlesEnabled={subtitlesEnabled}
        onToggleSubtitles={onToggleSubtitles}
        error={error}
      >
        <AmbientAudio
          initialEnabled={soundEnabled}
          onEnabledChange={onSoundChange}
          coffeeSignal={coffee.state.cups}
          suspended={suspended}
          scanSignal={scanSignal}
          scanning={identity === 'scanning' && mode === 'crew'}
        />
      </PauseMenu>
      {ready && mode === 'walking' && !tabletRaised && (
        <aside
          className="mission-hud"
          data-touch={touch}
          aria-label="Recovery objectives"
        >
          <div className="mission-heading">
            <p className="eyebrow">
              {touch ? (
                <>
                  <Compass size={15} />
                  CRUZ DEL SUR
                </>
              ) : (
                'CURRENT OBJECTIVE'
              )}
            </p>
            <span>
              {completedObjectiveCount(completed)} / {missions.length}
            </span>
          </div>
          <strong className="mission-current-title">
            {currentObjective?.title ??
              (protocol.guidance === 'skipped'
                ? 'Free exploration'
                : 'Exploration complete')}
          </strong>
          {!touch && currentObjective && (
            <p className="mission-next-action">
              {currentObjective.inspectionHint ??
                currentObjective.action.split(' → ')[0] +
                  ' · Press E to interact.'}
            </p>
          )}
          <div className="mission-summary-footer">
            <progress
              aria-label="Mission progress"
              style={
                touch
                  ? { maskSize: 100 / missions.length + '% 100%' }
                  : undefined
              }
              max={missions.length}
              value={completedObjectiveCount(completed)}
            />
            {!touch && (
              <span>
                <kbd>T</kbd> All missions
              </span>
            )}
          </div>
          {!touch && protocol.guidance === 'skipped' && (
            <p>Free exploration · Guidance paused</p>
          )}
        </aside>
      )}
      {!touch && tabletMode === 'held' && !active && mode === 'walking' && (
        <button className="quick-access-button" onClick={openTablet}>
          Resume exploration
        </button>
      )}
      {!ready && <Loading />}
      {!showMouseHint && !tabletOpen && (
        <div
          data-mode={mode}
          className={
            mode === 'walking'
              ? 'subtitle-overlay'
              : 'subtitle-overlay subtitle-overlay--terminal'
          }
        >
          {subtitle}
        </div>
      )}
    </>
  )
}
