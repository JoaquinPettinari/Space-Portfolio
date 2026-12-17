import { Suspense, useRef, type ReactNode } from 'react'
import { Html } from '@react-three/drei'
import { InteriorReady } from './intro/InteriorReady'
import type { Preparation } from './ui/Loading'
import { Physics } from '@react-three/rapier'
import { Greybox } from './world/Greybox'
import { DockingHatch } from './world/DockingHatch'
import { Player } from './player/Player'
import { MouseLook } from './player/MouseLook'
import { TouchLook } from './player/TouchLook'
import { Workstation } from './world/Workstation'
import { StationHighlights } from './world/StationHighlights'
import { Interaction } from './interaction/Interaction'
import { TERMINAL_SCREENS } from './interaction/station'
import { ArchiveScreen } from './world/ArchiveScreen'
import { TacticalStation } from './world/TacticalStation'
import { PhysicalTerminal } from './world/PhysicalTerminal'
import { RelayPanel } from './ui/RelayPanel'
import { RelayStatus } from './ui/RelayStatus'
import { relayAvailable, relayOnline } from './relay'
import { HandheldTablet } from './world/HandheldTablet'
import type { useProtocol } from './useProtocol'
import { readerApproach } from './world/cardReach'
import { CrewAccess, PrepareCredential } from './world/CrewAccess'
import { CrewIdentity } from './ui/CrewIdentity'
import { RearWorkstation } from './world/RearWorkstation'
import { ContactForm } from '../contact/ContactForm'
import { PersonalDesktop } from '../workstation/PersonalDesktop'
import type { useCoffee } from './useCoffee'
import { CoffeeMachine } from './world/CoffeeMachine'
import { ShipRadio, type ShipRadioHandle } from './world/ShipRadio'
import { NavigationConsole } from './world/NavigationConsole'
import { ZeroContributionLights } from './rendering/WarmLightFastPath'
import type { StationControls } from './useStationControls'
import type { MissionId } from './missions'
import type { BulkheadPhase } from './world/bulkhead'
import type { IdentityPhase } from './world/identification'

type Props = {
  onRecreationScreen: (element: HTMLDivElement | null) => void
  onPreparation?: (stage: Preparation) => void
  prepareInterior: boolean
  subtitle: ReactNode
  controls: StationControls
  protocolModel: ReturnType<typeof useProtocol>
  coffee: ReturnType<typeof useCoffee>
  suspended: boolean
  lightsOn: boolean
  bulkheadPhase: BulkheadPhase
  onBulkheadPhaseChange: (phase: BulkheadPhase) => void
  identity: IdentityPhase
  onIdentityContact: () => void
  finishMission: (id: MissionId) => void
  onIdentityVerified: () => void
  onCameraRest: () => void
  onBulkhead: () => void
  onDossier: () => void
  onTransmission: (outcome: 'accepted' | 'skipped') => void
}
export function GameWorld({
  onRecreationScreen,
  onPreparation,
  prepareInterior,
  subtitle,
  controls,
  protocolModel,
  coffee,
  suspended,
  lightsOn,
  bulkheadPhase,
  onBulkheadPhaseChange,
  identity,
  finishMission,
  onIdentityVerified,
  onIdentityContact,
  onCameraRest,
  onBulkhead,
  onDossier,
  onTransmission,
}: Props) {
  const radio = useRef<ShipRadioHandle>(null)
  const crewApproach = useRef(0)
  const { state: protocol, currentObjective } = protocolModel
  const { completed } = protocol
  const communicationsReady = relayOnline(protocol.relay)
  const {
    playing,
    mode,
    target,
    transitioning,
    tabletMode,
    tabletOpen,
    tabletRaised,
    captureRef,
    setReady,
    setTarget,
    changeMode,
    resumeWalking,
  } = controls
  // Keep the whole scene for shader warm-up and remote terminal camera moves.
  // A closed bulkhead occludes the bridge from every arrival-deck position.
  const bridgeVisible =
    !controls.touch ||
    !controls.ready ||
    bulkheadPhase !== 'closed' ||
    transitioning ||
    (mode !== 'walking' && mode !== 'crew')
  return (
    <Suspense fallback={null}>
      {playing &&
        !suspended &&
        mode === 'walking' &&
        !transitioning &&
        !tabletRaised && (
          <StationHighlights
            target={target}
            objective={currentObjective?.id}
            relayReady={communicationsReady}
          />
        )}
      <Physics
        timeStep={1 / 60}
        paused={
          suspended ||
          ((!playing || mode !== 'walking' || transitioning) &&
            !(
              mode === 'crew' &&
              identity === 'verified' &&
              (bulkheadPhase === 'unlocking' || bulkheadPhase === 'opening')
            ))
        }
        updatePriority={-1}
      >
        <Greybox
          bridgeVisible={bridgeVisible}
          relayConnected={protocol.relay}
          relayActive={mode === 'relay'}
          relayAvailable={
            relayAvailable(completed) && !suspended && !transitioning
          }
          onRelayConnect={(channel) =>
            protocolModel.dispatch({ type: 'relay-connect', channel })
          }
          exteriorPaused={suspended || controls.showMouseHint}
          prepareInterior={prepareInterior}
          emergency={!lightsOn}
          bulkheadPhase={bulkheadPhase}
          onBulkheadPhaseChange={onBulkheadPhaseChange}
        />
        <DockingHatch />
        <group visible={bridgeVisible}>
          <Workstation target={target} />
          <CoffeeMachine state={coffee.state} target={target} />
          <RearWorkstation target={target} />
        </group>
        <CrewAccess
          touch={controls.touch}
          approach={crewApproach}
          presenting={mode === 'crew' && identity === 'presenting'}
          scanning={mode === 'crew' && identity === 'scanning'}
          paused={suspended || transitioning}
          verified={completed.includes('crew')}
          onComplete={onIdentityVerified}
          onContact={onIdentityContact}
        />
        <Player
          touchInput={controls.touch ? controls.touchInput : undefined}
          active={playing}
          mode={mode}
          transitioning={transitioning}
          onRest={(from) => {
            // The terminal camera is already centred when the scan begins.
            if (mode === 'crew') crewApproach.current = readerApproach(from)
            onCameraRest()
          }}
        />
        <InteriorReady
          active={prepareInterior}
          onReady={setReady}
          onPreparation={onPreparation}
        >
          {!controls.ready && <PrepareCredential />}
        </InteriorReady>
      </Physics>
      {mode === 'crew' && !transitioning && (
        <PhysicalTerminal
          kind="crew"
          onClose={resumeWalking}
          subtitle={subtitle}
        >
          <CrewIdentity
            verified={identity === 'verified'}
            scanning={identity === 'scanning'}
          />
        </PhysicalTerminal>
      )}
      <group visible={bridgeVisible}>
        <TacticalStation
          onDiagnostics={() => finishMission('tactical')}
          active={mode === 'tactical' && !transitioning}
          paused={
            !bridgeVisible ||
            suspended ||
            (mode !== 'walking' && mode !== 'tactical')
          }
          protocol={protocol}
          onClose={resumeWalking}
        />
        <ShipRadio
          ref={radio}
          target={target}
          paused={suspended || controls.showMouseHint}
        />
      </group>
      {mode === 'navigation' && !transitioning && (
        <NavigationConsole onClose={resumeWalking} />
      )}
      <HandheldTablet
        mode={mode === 'walking' && !controls.touch ? tabletMode : 'lowered'}
        state={protocol}
        currentObjective={currentObjective}
      />
      {mode === 'communications' && !transitioning && (
        <PhysicalTerminal
          kind="communications"
          relayOnline={communicationsReady}
          onClose={resumeWalking}
          subtitle={subtitle}
        >
          {communicationsReady ? (
            <ContactForm onComplete={onTransmission} />
          ) : (
            <RelayStatus
              available={relayAvailable(completed)}
              connected={protocol.relay}
            />
          )}
        </PhysicalTerminal>
      )}
      {mode === 'relay' && !transitioning && !suspended && (
        <Html
          position={TERMINAL_SCREENS.relay.position}
          fullscreen
          calculatePosition={(_object, _camera, size) => [
            size.width / 2,
            size.height / 2,
          ]}
          style={{ pointerEvents: 'none' }}
        >
          <RelayPanel
            connected={protocol.relay}
            available={relayAvailable(completed)}
            onClose={resumeWalking}
            onConnect={(channel) =>
              protocolModel.dispatch({ type: 'relay-connect', channel })
            }
          />
        </Html>
      )}
      {mode === 'personal' && !transitioning && (
        <PhysicalTerminal
          kind="personal"
          onClose={resumeWalking}
          subtitle={subtitle}
        >
          <PersonalDesktop
            touch={controls.touch}
            onDossier={() => finishMission('dossier')}
            onBrewCoffee={() => coffee.dispatch('brew')}
          />
        </PhysicalTerminal>
      )}
      {mode === 'arcade' && !transitioning && (
        <PhysicalTerminal
          kind="arcade"
          onClose={resumeWalking}
          subtitle={subtitle}
        >
          <div ref={onRecreationScreen} className="pc-screen" />
        </PhysicalTerminal>
      )}
      {mode === 'computer' && !transitioning && (
        <ArchiveScreen
          onClose={resumeWalking}
          onMissionComplete={finishMission}
          subtitle={subtitle}
        />
      )}
      <Interaction
        touchInput={controls.touch ? controls.touchInput : undefined}
        relayEnabled={relayAvailable(completed)}
        onRadio={(action) => radio.current?.press(action)}
        onBulkhead={onBulkhead}
        onCoffee={() => coffee.dispatch('interact')}
        active={playing && !transitioning && !tabletRaised}
        mode={mode}
        onTarget={setTarget}
        onMode={changeMode}
        onDossier={onDossier}
      />
      {controls.touch ? (
        <TouchLook
          input={controls.touchInput}
          enabled={playing && !transitioning && mode === 'walking'}
        />
      ) : (
        <MouseLook
          captureRef={captureRef}
          canCapture={
            !suspended && mode === 'walking' && !tabletOpen && !transitioning
          }
          enabled={playing && mode === 'walking' && !transitioning}
          onLock={controls.onLock}
          onUnlock={controls.onUnlock}
        />
      )}
      <ZeroContributionLights />
    </Suspense>
  )
}
