import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import { animate } from 'animejs';
import type { Mesh, MeshStandardMaterial } from 'three';
import type { Event, Seat } from '../types';
import { api, getErrorMessage } from '../lib/api';
import { formatCurrency } from '../lib/eventHelpers';
import { prefersReducedMotion } from '../lib/motion';
import { layoutSeats, type PositionedSeat } from '../lib/seatGeometry';

interface Seat3DPickerProps {
  event: Event;
  onClose: () => void;
  onCheckout: (seatIds: string[], totalPrice: number) => void;
}

const COLOR_STANDARD = '#5fa8c9';
const COLOR_PREMIUM = '#2e86ab';
const COLOR_SELECTED = '#f2672b';
const COLOR_BOOKED = '#2c3e4a';
const COLOR_HOVER_RING = '#ffffff';

function seatColor(seat: PositionedSeat, isSelected: boolean): string {
  if (seat.status === 'BOOKED') return COLOR_BOOKED;
  if (isSelected) return COLOR_SELECTED;
  return seat.tier === 'premium' ? COLOR_PREMIUM : COLOR_STANDARD;
}

interface SeatMeshProps {
  seat: PositionedSeat;
  isSelected: boolean;
  onToggle: (seat: PositionedSeat) => void;
  /** Stagger for the entrance pop-in, in ms - bigger for seats further from
      the layout's focal point, so the whole map "ripples" into place. */
  entranceDelay: number;
}

/** All scale/glow animation here runs on the Three.js objects directly via
    anime.js, not through React state/props - mutating object3D properties
    imperatively is the standard R3F perf pattern, and it's what lets the
    entrance, hover and selection tweens coexist without fighting the
    renderer on every state update. */
function SeatMesh({ seat, isSelected, onToggle, entranceDelay }: SeatMeshProps) {
  const [hovered, setHovered] = useState(false);
  const bookable = seat.status === 'AVAILABLE';
  const meshRef = useRef<Mesh>(null);
  const materialRef = useRef<MeshStandardMaterial>(null);
  const mountedRef = useRef(false);

  useLayoutEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    if (prefersReducedMotion()) {
      mesh.scale.set(1, 1, 1);
      return;
    }
    mesh.scale.set(0, 0, 0);
    animate(mesh.scale, {
      x: 1,
      y: 1,
      z: 1,
      delay: entranceDelay,
      duration: 480,
      ease: 'outElastic(1, 0.6)',
    });
    // Entrance only ever runs once, on mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const mesh = meshRef.current;
    if (!mesh || !mountedRef.current) return;
    const target = hovered && bookable ? 1.15 : 1;
    if (prefersReducedMotion()) {
      mesh.scale.set(target, target, target);
      return;
    }
    animate(mesh.scale, { x: target, y: target, z: target, duration: 220, ease: 'outBack' });
  }, [hovered, bookable]);

  useEffect(() => {
    const mesh = meshRef.current;
    const material = materialRef.current;
    if (!mountedRef.current) {
      mountedRef.current = true;
      return;
    }
    if (!mesh || !material) return;
    if (prefersReducedMotion()) {
      material.emissiveIntensity = isSelected ? 0.6 : 0;
      return;
    }
    animate(mesh.scale, {
      x: [1, 1.35, 1],
      y: [1, 1.35, 1],
      z: [1, 1.35, 1],
      duration: 380,
      ease: 'outElastic(1, 0.5)',
    });
    animate(material, {
      emissiveIntensity: isSelected ? [0, 0.9, 0.6] : [material.emissiveIntensity, 0],
      duration: isSelected ? 420 : 260,
      ease: 'outQuad',
    });
  }, [isSelected]);

  return (
    <mesh
      ref={meshRef}
      position={[seat.x, seat.y, seat.z]}
      rotation={[0, seat.rotationY, 0]}
      onClick={(e) => {
        e.stopPropagation();
        if (bookable) onToggle(seat);
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        if (bookable) setHovered(true);
      }}
      onPointerOut={(e) => {
        e.stopPropagation();
        setHovered(false);
      }}
    >
      <boxGeometry args={[0.38, 0.3, 0.38]} />
      <meshStandardMaterial
        ref={materialRef}
        color={hovered && bookable ? COLOR_HOVER_RING : seatColor(seat, isSelected)}
        emissive={COLOR_SELECTED}
        emissiveIntensity={0}
        opacity={bookable ? 1 : 0.55}
        transparent={!bookable}
      />
    </mesh>
  );
}

function FocalPlane({
  category,
  focalPlane,
}: {
  category: string;
  focalPlane: { width: number; depth: number; z: number };
}) {
  if (category === 'sports') {
    return (
      <mesh position={[0, 0, focalPlane.z]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[focalPlane.width, focalPlane.depth]} />
        <meshStandardMaterial color="#3f6b3f" />
      </mesh>
    );
  }
  return (
    <mesh position={[0, 1.6, focalPlane.z]}>
      <planeGeometry args={[focalPlane.width, 1.8]} />
      <meshStandardMaterial color="#dce5ff" emissive="#dce5ff" emissiveIntensity={0.15} />
    </mesh>
  );
}

interface SeatSceneProps {
  category: string;
  seats: PositionedSeat[];
  selectedIds: Set<string>;
  onToggle: (seat: PositionedSeat) => void;
  center: { x: number; y: number; z: number };
  focalPlane: { width: number; depth: number; z: number } | null;
}

function SeatScene({ category, seats, selectedIds, onToggle, center, focalPlane }: SeatSceneProps) {
  const isStadium = category === 'sports';
  const cameraPosition: [number, number, number] = isStadium
    ? [0, 10, 14]
    : [0, center.y + 3, center.z + 6];

  return (
    <Canvas
      dpr={[1, 2]}
      camera={{ position: cameraPosition, fov: 50 }}
      gl={{ antialias: true }}
    >
      <color attach="background" args={['#0c1228']} />
      <ambientLight intensity={0.65} />
      <directionalLight position={[5, 8, 5]} intensity={0.9} />
      <directionalLight position={[-5, 4, -3]} intensity={0.3} />

      {focalPlane && <FocalPlane category={category} focalPlane={focalPlane} />}

      {seats.map((seat) => {
        const distanceFromCenter = Math.hypot(seat.x - center.x, seat.z - center.z);
        return (
          <SeatMesh
            key={seat.id}
            seat={seat}
            isSelected={selectedIds.has(seat.id)}
            onToggle={onToggle}
            entranceDelay={Math.min(900, distanceFromCenter * 45)}
          />
        );
      })}

      <OrbitControls
        target={[center.x, center.y, center.z]}
        enableDamping
        dampingFactor={0.08}
        minDistance={isStadium ? 6 : 3}
        maxDistance={isStadium ? 26 : 16}
        maxPolarAngle={Math.PI / 2.05}
      />
    </Canvas>
  );
}

/** A real 3D, orbit-able seat map for movie and sports events - every
    other category keeps the plain ticket-count BookingModal instead,
    since there's no Seat data behind them (see backend's
    generateSeatLayout). Click a seat to toggle it; the total updates live
    as you select, and Confirm books exactly those seat ids. */
export function Seat3DPicker({ event, onClose, onCheckout }: Seat3DPickerProps) {
  const overlayRef = useRef<HTMLDivElement>(null);
  const modalRef = useRef<HTMLDivElement>(null);
  const isClosingRef = useRef(false);

  const [seats, setSeats] = useState<Seat[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    let cancelled = false;
    api
      .get<Seat[]>(`/events/${event.id}/seats`)
      .then(({ data }) => {
        if (!cancelled) setSeats(data);
      })
      .catch((err) => {
        if (!cancelled) setLoadError(getErrorMessage(err));
      });
    return () => {
      cancelled = true;
    };
  }, [event.id]);

  const { contextSafe } = useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        gsap.fromTo(overlayRef.current, { opacity: 0 }, { opacity: 1, duration: 0.2, ease: 'power2.out' });
        gsap.fromTo(
          modalRef.current,
          { opacity: 0, scale: 0.96, y: 12 },
          { opacity: 1, scale: 1, y: 0, duration: 0.3, ease: 'power2.out' },
        );
      });
      return () => mm.revert();
    },
    { scope: overlayRef },
  );

  const handleClose = contextSafe(() => {
    if (isClosingRef.current) return;
    isClosingRef.current = true;

    if (prefersReducedMotion()) {
      onClose();
      return;
    }

    gsap.to(modalRef.current, { opacity: 0, scale: 0.96, y: 12, duration: 0.2, ease: 'power2.in' });
    gsap.to(overlayRef.current, { opacity: 0, duration: 0.2, ease: 'power2.in', onComplete: onClose });
  });

  const layout = useMemo(() => (seats ? layoutSeats(event.category, seats) : null), [seats, event.category]);

  const standardPrice = seats?.find((s) => s.tier === 'standard')?.price;
  const premiumPrice = seats?.find((s) => s.tier === 'premium')?.price;

  const selectedSeats = useMemo(
    () => (layout ? layout.seats.filter((s) => selectedIds.has(s.id)) : []),
    [layout, selectedIds],
  );
  const totalPrice = selectedSeats.reduce((sum, s) => sum + s.price, 0);

  function toggleSeat(seat: PositionedSeat) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(seat.id)) next.delete(seat.id);
      else next.add(seat.id);
      return next;
    });
  }

  function handleCheckout() {
    if (selectedIds.size === 0) return;
    onCheckout([...selectedIds], totalPrice);
  }

  return (
    <div
      ref={overlayRef}
      className="fixed inset-0 z-50 flex items-center justify-center bg-primary/50 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Pick seats for ${event.name}`}
      onClick={handleClose}
    >
      <div
        ref={modalRef}
        onClick={(e) => e.stopPropagation()}
        className="surface-strong flex h-[85svh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl"
      >
        <div className="flex items-center justify-between gap-4 border-b border-border px-5 py-4 sm:px-6">
          <div>
            <h2 className="font-display text-xl font-semibold text-card-foreground sm:text-2xl">{event.name}</h2>
            <p className="text-sm text-muted-foreground">{event.venue}</p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close"
            className="cursor-pointer rounded-full p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            ✕
          </button>
        </div>

        <div className="flex min-h-0 flex-1 flex-col sm:flex-row">
          <div className="relative min-h-[260px] flex-1 bg-[#0c1228]">
            {loadError && (
              <p role="alert" className="absolute inset-x-0 top-1/2 px-6 text-center text-sm text-destructive">
                {loadError}
              </p>
            )}
            {!loadError && !layout && (
              <p className="absolute inset-x-0 top-1/2 px-6 text-center text-sm text-[#dce5ff]/70">
                Loading seat map…
              </p>
            )}
            {!loadError && layout && layout.seats.length === 0 && (
              <p className="absolute inset-x-0 top-1/2 px-6 text-center text-sm text-[#dce5ff]/70">
                No seats are set up for this event yet.
              </p>
            )}
            {layout && layout.seats.length > 0 && (
              <SeatScene
                category={event.category}
                seats={layout.seats}
                selectedIds={selectedIds}
                onToggle={toggleSeat}
                center={layout.center}
                focalPlane={layout.focalPlane}
              />
            )}
          </div>

          <div className="flex w-full shrink-0 flex-col gap-4 border-t border-border p-5 sm:w-72 sm:border-t-0 sm:border-l sm:p-6">
            <div>
              <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">Legend</p>
              <div className="mt-2 flex flex-col gap-1.5 text-sm text-foreground">
                <span className="flex items-center gap-2">
                  <span className="h-3 w-3 rounded-sm" style={{ backgroundColor: COLOR_STANDARD }} /> Standard
                  {standardPrice !== undefined && (
                    <span className="text-muted-foreground">{formatCurrency(standardPrice)}</span>
                  )}
                </span>
                <span className="flex items-center gap-2">
                  <span className="h-3 w-3 rounded-sm" style={{ backgroundColor: COLOR_PREMIUM }} /> Premium
                  {premiumPrice !== undefined && (
                    <span className="text-muted-foreground">{formatCurrency(premiumPrice)}</span>
                  )}
                </span>
                <span className="flex items-center gap-2">
                  <span className="h-3 w-3 rounded-sm" style={{ backgroundColor: COLOR_SELECTED }} /> Selected
                </span>
                <span className="flex items-center gap-2">
                  <span className="h-3 w-3 rounded-sm opacity-55" style={{ backgroundColor: COLOR_BOOKED }} /> Taken
                </span>
              </div>
              <p className="mt-3 text-xs text-muted-foreground">Drag to rotate, scroll to zoom.</p>
            </div>

            <div className="mt-auto flex flex-col gap-2 border-t border-border pt-4">
              <p className="text-sm text-muted-foreground">
                {selectedSeats.length === 0
                  ? 'No seats selected'
                  : `${selectedSeats.length} seat${selectedSeats.length === 1 ? '' : 's'} selected`}
              </p>
              <p className="font-display text-xl font-semibold tabular-nums text-accent-ink">
                {formatCurrency(totalPrice)}
              </p>

              <button
                type="button"
                disabled={selectedSeats.length === 0}
                onClick={handleCheckout}
                className="mt-1 cursor-pointer rounded-full bg-accent px-5 py-2.5 font-semibold text-on-accent transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
              >
                Proceed to checkout
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
