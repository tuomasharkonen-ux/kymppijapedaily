// The later Rakennuspuu builds (eras II–IV): beehives, solar huussi, radio, avanto, bridge,
// aitta, outboard fuel, smoke sauna, sauna raft and the glazed veranda. World coordinates.
import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Html } from "@react-three/drei";
import * as THREE from "three";
import { C } from "../palette";
import { CABIN, PORCH_TOP_Y } from "./Cabin";
import { PIECE_LAYOUT } from "./Pieces";
import { Interactive } from "./Porch";
import { Block, Cyl, GableFill, GableRoof, LogWalls, Mat, Smoke, rand } from "./primitives";

type Vec3 = [number, number, number];

// ---------------------------------------------------------------------------
// Mehiläispesät
// ---------------------------------------------------------------------------

const HIVE_COLORS = [
  ["#f2c14e", "#e8a317"],
  ["#5b8fd1", "#f4efe3"],
];

const Hive = ({ position, colors, snow }: { position: Vec3; colors: string[]; snow: boolean }) => (
  <group position={position}>
    {[
      [-0.12, -0.1],
      [0.12, -0.1],
      [-0.12, 0.1],
      [0.12, 0.1],
    ].map(([x, z], i) => (
      <Block key={i} size={[0.03, 0.16, 0.03]} position={[x, 0.08, z]} color={C.post} />
    ))}
    <Block size={[0.32, 0.03, 0.28]} position={[0, 0.17, 0]} color={C.plankDark} />
    {/* Two boxes (supers) and a lid */}
    <Block size={[0.28, 0.14, 0.24]} position={[0, 0.26, 0]} color={colors[0]} />
    <Block size={[0.28, 0.12, 0.24]} position={[0, 0.39, 0]} color={colors[1]} />
    <Block size={[0.33, 0.04, 0.29]} position={[0, 0.47, 0]} color={C.roof} />
    {snow && <Block size={[0.31, 0.03, 0.27]} position={[0, 0.505, 0]} color={C.snow} />}
    {/* Entrance slit with a landing board */}
    <Block size={[0.14, 0.02, 0.01]} position={[0, 0.2, 0.121]} color="#1d140c" />
    <Block size={[0.16, 0.012, 0.05]} position={[0, 0.19, 0.14]} color={C.plank} />
  </group>
);

/** Little bees that loop around the hives (stay inside in winter). */
const Bees = ({ center, count = 9, radius = 0.4 }: { center: Vec3; count?: number; radius?: number }) => {
  const refs = useRef<(THREE.Mesh | null)[]>([]);
  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    refs.current.forEach((m, i) => {
      if (!m) return;
      const a = t * (1.6 + rand(i) * 1.4) + i * 2.1;
      const r = radius * (0.5 + rand(i + 9) * 0.6);
      m.position.set(center[0] + Math.cos(a) * r, center[1] + Math.sin(t * 3 + i) * 0.08 + rand(i + 3) * 0.2, center[2] + Math.sin(a * 1.3) * r);
    });
  });
  return (
    <group>
      {Array.from({ length: count }, (_, i) => (
        <mesh key={i} ref={(el) => (refs.current[i] = el)} userData={{ noCast: true }}>
          <sphereGeometry args={[0.022, 5, 4]} />
          <meshBasicMaterial color={i % 2 ? "#2a2310" : "#f2c14e"} />
        </mesh>
      ))}
    </group>
  );
};

export const Mehilaispesat = ({ snow }: { snow: boolean }) => {
  const [x, y, z] = PIECE_LAYOUT.mehilaispesat.center;
  return (
    <group>
      <group position={[x, y, z]} rotation={[0, 0.2, 0]}>
        <Hive position={[-0.2, 0, 0]} colors={HIVE_COLORS[0]} snow={snow} />
        <Hive position={[0.2, 0, 0.02]} colors={HIVE_COLORS[1]} snow={snow} />
      </group>
      {!snow && <Bees center={[x, y + 0.45, z + 0.1]} />}
    </group>
  );
};

// ---------------------------------------------------------------------------
// Aurinkopaneeli (on the huussi roof) + Valosarjat on the porch
// ---------------------------------------------------------------------------

export const Aurinkopaneeli = () => (
  <group position={PIECE_LAYOUT.huussi.center} rotation={[0, 0.35, 0]}>
    <group position={[0, 1.34, -0.02]} rotation={[0.18, 0, 0]}>
      <Block size={[0.6, 0.035, 0.46]} color="#1b2747" roughness={0.3} />
      {/* Cell grid */}
      {[-0.15, 0, 0.15].map((gx) => (
        <Block key={`x${gx}`} size={[0.012, 0.04, 0.44]} position={[gx, 0.002, 0]} color="#8aa0c8" />
      ))}
      {[-0.08, 0.08].map((gz) => (
        <Block key={`z${gz}`} size={[0.58, 0.04, 0.012]} position={[0, 0.002, gz]} color="#8aa0c8" />
      ))}
      <Block size={[0.64, 0.02, 0.5]} position={[0, -0.025, 0]} color={C.metal} />
    </group>
    {/* Battery box and cable down the wall */}
    <Block size={[0.16, 0.2, 0.09]} position={[0.42, 0.62, 0.05]} color="#e6e2d6" />
    <Block size={[0.015, 0.55, 0.015]} position={[0.37, 0.95, 0.05]} color="#222" />
  </group>
);

const BULB_COLORS = ["#ffcf6e", "#ff8a5c", "#fff1b8", "#8fd3ff", "#ffcf6e", "#b8ff9a"];

/** String lights along the cabin's porch eave, powered by the solar huussi. */
export const Valosarjat = ({ lightsOn }: { lightsOn: boolean }) => {
  const { tubes, bulbs } = useMemo(() => {
    // Hung from the edge of the roof overhang, in front of the porch
    const y = CABIN.position[1] + CABIN.foundation + CABIN.wallHeight - 0.3;
    const z = CABIN.position[2] + CABIN.depth / 2 + 0.34;
    const x0 = CABIN.position[0] - CABIN.width / 2 + 0.05;
    const span = (CABIN.width - 0.1) / 3;
    const tubes: THREE.TubeGeometry[] = [];
    const bulbs: Vec3[] = [];
    for (let s = 0; s < 3; s++) {
      const a = x0 + s * span;
      const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(a, y, z), new THREE.Vector3(a + span / 2, y - 0.2, z + 0.03), new THREE.Vector3(a + span, y, z));
      tubes.push(new THREE.TubeGeometry(curve, 16, 0.006, 4, false));
      for (let k = 1; k < 6; k++) {
        const p = curve.getPoint(k / 6);
        bulbs.push([p.x, p.y - 0.035, p.z]);
      }
    }
    return { tubes, bulbs };
  }, []);
  return (
    <group>
      {tubes.map((g, i) => (
        <mesh key={i} geometry={g} userData={{ noCast: true }}>
          <meshBasicMaterial color="#2a2a2a" />
        </mesh>
      ))}
      {bulbs.map((p, i) => (
        <mesh key={`b${i}`} position={p} userData={{ noCast: true }}>
          <sphereGeometry args={[0.03, 6, 5]} />
          <meshStandardMaterial
            color={BULB_COLORS[i % BULB_COLORS.length]}
            emissive={lightsOn ? BULB_COLORS[i % BULB_COLORS.length] : "#000000"}
            emissiveIntensity={lightsOn ? 2.2 : 0}
            roughness={0.4}
          />
        </mesh>
      ))}
      {lightsOn && <pointLight color="#ffc070" intensity={1.2} distance={3} decay={2} position={[CABIN.position[0], bulbs[0][1] - 0.2, bulbs[0][2] + 0.4]} />}
    </group>
  );
};

// ---------------------------------------------------------------------------
// Mökkiradio (on the porch bench)
// ---------------------------------------------------------------------------

/** A music note: flattened head and a stem. */
export const Note = ({ color = "#1f1f1f", scale = 1 }: { color?: string; scale?: number }) => (
  <group scale={scale}>
    <mesh scale={[1.3, 1, 0.6]} rotation={[0, 0, 0.4]}>
      <sphereGeometry args={[0.035, 6, 5]} />
      <meshBasicMaterial color={color} />
    </mesh>
    <mesh position={[0.038, 0.09, 0]}>
      <boxGeometry args={[0.012, 0.18, 0.012]} />
      <meshBasicMaterial color={color} />
    </mesh>
    <mesh position={[0.065, 0.165, 0]} rotation={[0, 0, -0.6]}>
      <boxGeometry args={[0.06, 0.014, 0.012]} />
      <meshBasicMaterial color={color} />
    </mesh>
  </group>
);

/** Notes drifting up and fading from a point (radio playing). */
export const RisingNotes = ({ position, count = 3, colors = ["#1f1f1f"], height = 0.9, scale = 1 }: { position: Vec3; count?: number; colors?: string[]; height?: number; scale?: number }) => {
  const refs = useRef<(THREE.Group | null)[]>([]);
  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    refs.current.forEach((g, i) => {
      if (!g) return;
      const f = (t * 0.35 + i / count) % 1;
      g.position.set(Math.sin(f * 6 + i) * 0.12, f * height, Math.cos(f * 5 + i) * 0.06);
      g.scale.setScalar(scale * Math.sin(f * Math.PI));
    });
  });
  return (
    <group position={position}>
      {Array.from({ length: count }, (_, i) => (
        <group key={i} ref={(el) => (refs.current[i] = el)}>
          <Note color={colors[i % colors.length]} />
        </group>
      ))}
    </group>
  );
};

export const Mokkiradio = () => (
  <group position={PIECE_LAYOUT.mokkiradio.center}>
    <group rotation={[0, 0.25, 0]}>
      <Block size={[0.22, 0.13, 0.08]} position={[0, 0.065, 0]} color="#b5452f" />
      <Block size={[0.12, 0.09, 0.01]} position={[-0.035, 0.065, 0.041]} color="#e8dcc0" />
      {[0, 1, 2].map((r) =>
        [0, 1, 2, 3].map((c) => <Block key={`${r}${c}`} size={[0.012, 0.012, 0.01]} position={[-0.075 + c * 0.027, 0.04 + r * 0.025, 0.047]} color="#4a3a2a" />),
      )}
      <mesh position={[0.065, 0.075, 0.042]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.022, 0.022, 0.012, 10]} />
        <Mat color={C.coin} metalness={0.5} roughness={0.3} />
      </mesh>
      <Block size={[0.16, 0.012, 0.02]} position={[0, 0.16, 0]} color="#3a2a1a" />
      <Block size={[0.012, 0.03, 0.02]} position={[-0.075, 0.145, 0]} color="#3a2a1a" />
      <Block size={[0.012, 0.03, 0.02]} position={[0.075, 0.145, 0]} color="#3a2a1a" />
      <Cyl radiusTop={0.004} height={0.32} segments={4} position={[0.09, 0.27, -0.02]} rotation={[0, 0, -0.35]} color={C.metal} />
    </group>
    <RisingNotes position={[0, 0.18, 0.05]} count={2} height={0.6} scale={0.7} />
  </group>
);

// ---------------------------------------------------------------------------
// Avanto: an ice hole off the end of the laituri in winter, a diving board in summer
// ---------------------------------------------------------------------------

export const Avanto = ({ frozen, snow }: { frozen: boolean; snow: boolean }) => {
  const [x, , z] = PIECE_LAYOUT.avanto.center;
  const chunks = useMemo(
    () => Array.from({ length: 9 }, (_, i) => ({ a: (i / 9) * Math.PI * 2 + rand(i) * 0.3, s: 0.07 + rand(i + 4) * 0.06 })),
    [],
  );
  if (frozen) {
    return (
      <group position={[x, 0, z]}>
        <mesh position={[0, 0.025, 0]} scale={[1, 1, 0.8]}>
          <cylinderGeometry args={[0.36, 0.36, 0.02, 14]} />
          <meshPhongMaterial color="#163a50" shininess={90} specular="#9fd4ee" />
        </mesh>
        {chunks.map((c, i) => (
          <Block key={i} size={[c.s * 1.4, 0.05, c.s]} position={[Math.cos(c.a) * 0.42, 0.04, Math.sin(c.a) * 0.36]} rotation={[0, c.a, 0.1]} color={C.ice} />
        ))}
        {/* Ladder down into the hole and a red marker pole for safety */}
        {[0.12, -0.12].map((dz) => (
          <Block key={dz} size={[0.03, 0.5, 0.03]} position={[-0.3, 0.2, dz]} rotation={[0, 0, -0.3]} color={C.metal} />
        ))}
        {[0.3, 0.15, 0.0].map((dy) => (
          <Block key={dy} size={[0.03, 0.025, 0.26]} position={[-0.32 + dy * 0.3, dy + 0.05, 0]} color={C.metal} />
        ))}
        <Cyl radiusTop={0.02} height={0.75} segments={5} position={[0.4, 0.38, 0.38]} color={C.post} />
        <Block size={[0.18, 0.11, 0.01]} position={[0.49, 0.68, 0.38]} color={C.red} />
        {snow && <Block size={[0.5, 0.03, 0.4]} position={[0.1, 0.03, -0.55]} color={C.snow} />}
        <Smoke position={[0, 0.06, 0]} count={4} rise={0.9} spread={0.25} size={0.18} speed={0.12} color="#ffffff" opacity={0.3} />
      </group>
    );
  }
  return (
    <group position={[x, 0, z]}>
      {/* Springboard off the end of the dock */}
      <Block size={[0.12, 0.1, 0.22]} position={[-0.42, 0.57, 0]} color={C.plankDark} />
      <Block size={[0.7, 0.035, 0.26]} position={[-0.12, 0.63, 0]} rotation={[0, 0, 0.06]} color={C.white} />
      {/* Lifebuoy on a post */}
      <Cyl radiusTop={0.025} height={0.6} segments={5} position={[-0.4, 0.75, 0.42]} color={C.post} />
      <mesh position={[-0.4, 0.82, 0.46]} rotation={[0, 0, 0]}>
        <torusGeometry args={[0.1, 0.03, 6, 14]} />
        <Mat color={C.red} />
      </mesh>
      {[0, 1, 2, 3].map((k) => (
        <mesh key={k} position={[-0.4 + Math.cos((k * Math.PI) / 2 + 0.78) * 0.1, 0.82 + Math.sin((k * Math.PI) / 2 + 0.78) * 0.1, 0.46]}>
          <boxGeometry args={[0.04, 0.04, 0.065]} />
          <Mat color={C.white} />
        </mesh>
      ))}
    </group>
  );
};

// ---------------------------------------------------------------------------
// Silta: a wooden arch bridge out to the luoto
// ---------------------------------------------------------------------------

export const SILTA_ENDS = { from: 4.55, to: 5.75 };

export const Silta = ({ snow }: { snow: boolean }) => {
  const [x] = PIECE_LAYOUT.silta.center;
  const { from, to } = SILTA_ENDS;
  const planks = 11;
  const yAt = (f: number) => 0.44 + Math.sin(f * Math.PI) * 0.2 - f * 0.08;
  const slope = (f: number) => Math.atan2((Math.cos(f * Math.PI) * Math.PI * 0.2 - 0.08) / (to - from), 1);
  return (
    <group position={[x, 0, 0]}>
      {Array.from({ length: planks }, (_, i) => {
        const f = (i + 0.5) / planks;
        return <Block key={i} size={[0.6, 0.04, (to - from) / planks - 0.015]} position={[0, yAt(f), from + f * (to - from)]} rotation={[-slope(f), 0, 0]} color={i % 3 ? C.plank : C.plankDark} />;
      })}
      {[-0.28, 0.28].map((side) => (
        <group key={side}>
          {[0, 0.5, 1].map((f) => (
            <Block key={f} size={[0.05, 0.36, 0.05]} position={[side, yAt(f) + 0.16, from + f * (to - from)]} color={C.post} />
          ))}
          {Array.from({ length: 6 }, (_, k) => {
            const f = (k + 0.5) / 6;
            return <Block key={`r${k}`} size={[0.04, 0.04, (to - from) / 6 + 0.02]} position={[side, yAt(f) + 0.32, from + f * (to - from)]} rotation={[-slope(f), 0, 0]} color={C.trim} />;
          })}
        </group>
      ))}
      {/* Pilings */}
      {[0.35, 0.65].map((f) =>
        [-0.25, 0.25].map((side) => <Cyl key={`${f}${side}`} radiusTop={0.04} height={0.7} segments={6} position={[side, 0.1, from + f * (to - from)]} color={C.post} />),
      )}
      {snow && <Block size={[0.5, 0.03, to - from - 0.1]} position={[0, yAt(0.5) + 0.03, (from + to) / 2]} color={C.snow} />}
    </group>
  );
};

// ---------------------------------------------------------------------------
// Aitta: the old storehouse, now the guest room (with the guestbook)
// ---------------------------------------------------------------------------

export const Aitta = ({ snow, lightsOn, onClick }: { snow: boolean; lightsOn: boolean; onClick?: () => void }) => {
  const w = 0.9;
  const d = 0.75;
  const h = 0.72;
  return (
    <Interactive position={PIECE_LAYOUT.aitta.center} onClick={onClick} label="aitta" hint={false} ringRadius={0.75}>
      {/* Door faces the yard (east) */}
      <group rotation={[0, -Math.PI / 2, 0]}>
        {/* Corner stones lift it off the ground */}
        {[
          [-w / 2, -d / 2],
          [w / 2, -d / 2],
          [-w / 2, d / 2],
          [w / 2, d / 2],
        ].map(([sx, sz], i) => (
          <Block key={i} size={[0.16, 0.12, 0.16]} position={[sx, 0.06, sz]} color={C.rockDark} />
        ))}
        <group position={[0, 0.12, 0]}>
          <LogWalls width={w} depth={d} height={h} radius={0.06} color={C.punamulta} darkColor={C.punamultaDark} />
          <group position={[0, h, 0]}>
            <GableFill width={w} depth={d} rise={0.42} color={C.punamulta} />
            <GableRoof width={w} depth={d} rise={0.46} overhang={0.2} snow={snow} />
          </group>
          {/* Door with white trim and the guestbook plaque */}
          <Block size={[0.4, 0.6, 0.04]} position={[0, 0.31, d / 2 + 0.07]} color={C.trim} />
          <Block size={[0.32, 0.54, 0.05]} position={[0, 0.29, d / 2 + 0.08]} color="#5a3b22" />
          <Block size={[0.16, 0.1, 0.01]} position={[0, 0.66, d / 2 + 0.1]} color={lightsOn ? C.glow : "#f3e7c9"} emissive={lightsOn ? C.glow : undefined} emissiveIntensity={lightsOn ? 0.8 : 0} />
          <Block size={[0.04, 0.04, 0.04]} position={[0.1, 0.3, d / 2 + 0.12]} color={C.metal} />
          {/* Steps */}
          <Block size={[0.4, 0.06, 0.18]} position={[0, -0.04, d / 2 + 0.2]} color={C.plankDark} />
        </group>
        {lightsOn && <pointLight color="#ffb85c" intensity={1} distance={2} decay={2} position={[0, 0.85, d / 2 + 0.35]} />}
      </group>
    </Interactive>
  );
};

// ---------------------------------------------------------------------------
// Perämoottori: the motor itself sits on the Soutuvene; this is the fuel can on the dock
// ---------------------------------------------------------------------------

export const Polttoainekanisteri = () => {
  const [x, , z] = PIECE_LAYOUT.laituri.center;
  return (
    <group position={[x - 0.75, 0.525, z - 0.25]} rotation={[0, 0.4, 0]}>
      <Block size={[0.18, 0.22, 0.09]} position={[0, 0.11, 0]} color="#d63b2e" />
      <Block size={[0.08, 0.03, 0.03]} position={[-0.02, 0.24, 0]} color="#222" />
      <Cyl radiusTop={0.015} height={0.06} segments={6} position={[0.06, 0.24, 0]} rotation={[0, 0, -0.5]} color="#f2c14e" />
    </group>
  );
};

/** Outboard motor on the soutuvene's stern (local to the boat). */
export const Outboard = () => (
  <group position={[0.84, 0.06, 0]}>
    <Block size={[0.16, 0.2, 0.13]} position={[0.06, 0.1, 0]} color="#d63b2e" />
    <Block size={[0.17, 0.05, 0.14]} position={[0.06, 0.22, 0]} color="#1f1f1f" />
    <Block size={[0.05, 0.36, 0.06]} position={[0.08, -0.14, 0]} color="#2a2a2a" />
    <Block size={[0.03, 0.12, 0.02]} position={[0.1, -0.3, 0]} rotation={[0.7, 0, 0]} color={C.metal} />
    <Block size={[0.24, 0.025, 0.025]} position={[-0.08, 0.14, 0]} color="#1f1f1f" />
  </group>
);

// ---------------------------------------------------------------------------
// Savusauna, out on the luoto
// ---------------------------------------------------------------------------

export const Savusauna = ({ snow, smoke }: { snow: boolean; smoke: boolean }) => {
  const w = 0.95;
  const d = 0.78;
  const h = 0.6;
  return (
    <group position={PIECE_LAYOUT.savusauna.center} rotation={[0, 0.35, 0]}>
      <Block size={[w + 0.15, 0.08, d + 0.15]} position={[0, 0.04, 0]} color={C.rockDark} />
      <group position={[0, 0.08, 0]}>
        <LogWalls width={w} depth={d} height={h} radius={0.065} color="#4a3b30" darkColor="#2f251e" />
        <group position={[0, h, 0]} rotation={[0, Math.PI / 2, 0]}>
          <GableFill width={d} depth={w} rise={0.42} color="#2f251e" />
          <GableRoof width={d} depth={w} rise={0.46} overhang={0.18} snow={snow} color="#3a332d" />
        </group>
        {/* Low door, sooty above it, and the smoke hole under the gable */}
        <Block size={[0.32, 0.46, 0.04]} position={[0.1, 0.25, d / 2 + 0.06]} color="#3b2a1c" />
        <Block size={[0.5, 0.12, 0.02]} position={[0.1, 0.55, d / 2 + 0.065]} color="#1a1410" />
        <Block size={[0.04, 0.08, 0.14]} position={[w / 2 + 0.06, h + 0.12, 0]} color="#0e0b09" />
      </group>
      {/* Woodpile and a bench by the water */}
      {[0, 1, 2].map((r) =>
        [0, 1, 2].map((c) => (
          <Cyl key={`${r}${c}`} radiusTop={0.04} height={0.3} segments={6} position={[-w / 2 - 0.15, 0.13 + r * 0.075, -0.2 + c * 0.085 + (r % 2) * 0.04]} rotation={[Math.PI / 2, 0, 0]} color={c % 2 ? C.logEnd : C.log} />
        )),
      )}
      <Block size={[0.5, 0.04, 0.14]} position={[0.15, 0.24, d / 2 + 0.35]} color={C.plankDark} />
      {smoke && <Smoke position={[w / 2 + 0.1, h + 0.25, 0]} count={7} rise={1.6} spread={0.35} size={0.32} color="#6f6862" opacity={0.45} />}
    </group>
  );
};

// ---------------------------------------------------------------------------
// Saunalautta: a floating sauna raft (also shown moored at a neighbor's island)
// ---------------------------------------------------------------------------

export const Saunalautta = ({
  position,
  frozen,
  lightsOn,
  smoke,
  snow,
  label,
}: {
  position: Vec3;
  frozen: boolean;
  lightsOn: boolean;
  smoke: boolean;
  snow: boolean;
  /** Name tag above the raft (a neighbor's visiting raft). */
  label?: string;
}) => {
  const ref = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (!ref.current || frozen) return;
    const t = clock.getElapsedTime() + position[0];
    ref.current.position.y = Math.sin(t * 1.1) * 0.025;
    ref.current.rotation.z = Math.sin(t * 0.8) * 0.02;
    ref.current.rotation.x = Math.sin(t * 0.7) * 0.015;
  });
  const deckY = 0.2;
  const corners: Vec3[] = [
    [-0.72, deckY, -0.52],
    [0.72, deckY, -0.52],
    [0.72, deckY, 0.52],
    [-0.72, deckY, 0.52],
  ];
  return (
    <group position={[position[0], 0, position[2]]} rotation={[0, -0.5, 0]}>
      <group ref={ref}>
        {/* Barrel floats */}
        {[-0.38, 0, 0.38].map((z) => (
          <Cyl key={z} radiusTop={0.12} height={1.4} segments={10} position={[0, 0.06, z]} rotation={[0, 0, Math.PI / 2]} color={z === 0 ? "#2f6fa8" : "#3b7fb8"} />
        ))}
        {/* Deck */}
        <Block size={[1.55, 0.06, 1.15]} position={[0, deckY, 0]} color={C.plank} />
        {Array.from({ length: 7 }, (_, i) => (
          <Block key={i} size={[0.012, 0.065, 1.15]} position={[-0.7 + i * 0.23, deckY + 0.005, 0]} color={C.plankDark} />
        ))}
        {snow && <Block size={[0.7, 0.03, 1.0]} position={[0.35, deckY + 0.045, 0]} color={C.snow} />}
        {/* The sauna hut */}
        <group position={[-0.36, deckY + 0.03, 0]}>
          <LogWalls width={0.7} depth={0.8} height={0.55} radius={0.055} />
          <group position={[0, 0.55, 0]} rotation={[0, Math.PI / 2, 0]}>
            <GableFill width={0.8} depth={0.7} rise={0.36} color={C.logDark} />
            <GableRoof width={0.8} depth={0.7} rise={0.4} overhang={0.14} snow={snow} color="#57504a" />
          </group>
          <Block size={[0.04, 0.42, 0.28]} position={[0.39, 0.23, 0.12]} color="#6e4826" />
          <Block
            size={[0.04, 0.14, 0.22]}
            position={[0.39, 0.38, -0.2]}
            color={lightsOn ? C.glow : C.glass}
            emissive={lightsOn ? C.glow : undefined}
            emissiveIntensity={lightsOn ? 1.2 : 0}
          />
          <Cyl radiusTop={0.04} height={0.35} segments={6} position={[-0.15, 0.85, -0.2]} color={C.metal} />
          {smoke && <Smoke position={[-0.15, 1.05, -0.2]} count={6} rise={1.4} spread={0.3} size={0.25} />}
        </group>
        {/* Railing posts with string lights between them */}
        {corners.map((p, i) => (
          <group key={i}>
            <Block size={[0.04, 0.3, 0.04]} position={[p[0], p[1] + 0.15, p[2]]} color={C.post} />
            <mesh position={[p[0], p[1] + 0.32, p[2]]} userData={{ noCast: true }}>
              <sphereGeometry args={[0.035, 6, 5]} />
              <meshStandardMaterial color="#ffcf6e" emissive={lightsOn ? "#ffcf6e" : "#000000"} emissiveIntensity={lightsOn ? 2.4 : 0} />
            </mesh>
          </group>
        ))}
        <Block size={[0.04, 0.035, 1.04]} position={[0.72, deckY + 0.28, 0]} color={C.trim} />
        {/* Ladder into the lake */}
        {[0.12, -0.12].map((z) => (
          <Block key={z} size={[0.03, 0.35, 0.03]} position={[0.82, deckY - 0.08, z]} color={C.metal} />
        ))}
        {lightsOn && <pointLight color="#ffc070" intensity={1.2} distance={2.5} decay={2} position={[0.3, deckY + 0.6, 0]} />}
      </group>
      {label && (
        <Html position={[0, 1.55, 0]} center zIndexRange={[4, 0]}>
          <div className="pointer-events-none whitespace-nowrap rounded-full bg-sky-100/95 px-2 py-0.5 text-[11px] font-semibold text-sky-900 shadow">🛟 {label}'s lautta</div>
        </Html>
      )}
    </group>
  );
};

// ---------------------------------------------------------------------------
// Lasikuisti: the porch glazed in, with warm lights and the trophy shelf
// ---------------------------------------------------------------------------

const RARITY_COLORS: Record<string, string> = {
  legendary: "#f2c14e",
  epic: "#a463f2",
  rare: "#4f8fe6",
  uncommon: "#5fbf5a",
  common: "#b9b4ab",
};

export interface SceneTrophy {
  id: string;
  name: string;
  rarity: string;
}

const Trophy = ({ position, color }: { position: Vec3; color: string }) => (
  <group position={position}>
    <Block size={[0.06, 0.02, 0.06]} position={[0, 0.01, 0]} color="#3a2a1a" />
    <Cyl radiusTop={0.01} height={0.04} segments={6} position={[0, 0.04, 0]} color={color} />
    <mesh position={[0, 0.09, 0]}>
      <cylinderGeometry args={[0.045, 0.02, 0.07, 8]} />
      <Mat color={color} metalness={0.7} roughness={0.25} emissive={color} emissiveIntensity={0.15} />
    </mesh>
  </group>
);

export const Lasikuisti = ({
  lightsOn,
  snow,
  trophies = [],
  onTrophyClick,
}: {
  lightsOn: boolean;
  snow: boolean;
  trophies?: SceneTrophy[];
  onTrophyClick?: () => void;
}) => {
  const x0 = CABIN.position[0] - (CABIN.width + 0.1) / 2;
  const x1 = CABIN.position[0] + (CABIN.width + 0.1) / 2;
  const zBack = CABIN.position[2] + CABIN.depth / 2 + 0.03;
  const zFront = CABIN.position[2] + CABIN.depth / 2 + CABIN.porchDepth + 0.01;
  const yDeck = PORCH_TOP_Y;
  const yBack = CABIN.position[1] + CABIN.foundation + CABIN.wallHeight - 0.08;
  const yFront = yBack - 0.28;
  // Door gap over the porch steps
  const doorX = CABIN.position[0] + 0.55;
  const glass = (
    <meshStandardMaterial color="#d6eef7" transparent opacity={lightsOn ? 0.32 : 0.22} roughness={0.08} metalness={0.1} depthWrite={false} />
  );
  const frontPosts = [x0, x0 + 0.6, x0 + 1.2, doorX - 0.36, doorX + 0.36, x1];
  const panes: [number, number][] = [
    [x0, x0 + 0.6],
    [x0 + 0.6, x0 + 1.2],
    [x0 + 1.2, doorX - 0.36],
    [doorX + 0.36, x1],
  ];
  const depth = zFront - zBack;
  const roofTilt = Math.atan2(yBack - yFront, depth);
  return (
    <group>
      {/* Front wall: white frames, glass above the railing, a door gap over the steps */}
      {frontPosts.map((x, i) => (
        <Block key={`fp${i}`} size={[0.05, yFront - yDeck, 0.05]} position={[x, (yFront + yDeck) / 2, zFront]} color={C.trim} />
      ))}
      <Block size={[x1 - x0 + 0.05, 0.06, 0.07]} position={[(x0 + x1) / 2, yFront, zFront]} color={C.trim} />
      {panes.map(([a, b], i) => (
        <mesh key={`pane${i}`} position={[(a + b) / 2, (yFront + yDeck + 0.42) / 2, zFront]} userData={{ noShadow: true }}>
          <boxGeometry args={[b - a - 0.04, yFront - yDeck - 0.45, 0.012]} />
          {glass}
        </mesh>
      ))}
      {/* Side walls */}
      {[x0, x1].map((x) => (
        <group key={`side${x}`}>
          <Block size={[0.05, yBack - yDeck, 0.05]} position={[x, (yBack + yDeck) / 2, zBack]} color={C.trim} />
          <mesh position={[x, (yFront + yDeck + 0.42) / 2 + 0.06, (zBack + zFront) / 2]} userData={{ noShadow: true }}>
            <boxGeometry args={[0.012, yFront - yDeck - 0.33, depth - 0.06]} />
            {glass}
          </mesh>
          <Block size={[0.05, 0.05, depth + 0.05]} position={[x, (yBack + yFront) / 2, (zBack + zFront) / 2]} rotation={[-roofTilt, 0, 0]} color={C.trim} />
        </group>
      ))}
      {/* Glass roof sloping out from under the eaves */}
      <group position={[(x0 + x1) / 2, (yBack + yFront) / 2 + 0.03, (zBack + zFront) / 2]} rotation={[roofTilt, 0, 0]}>
        <mesh userData={{ noShadow: true }}>
          <boxGeometry args={[x1 - x0 + 0.1, 0.015, depth + 0.12]} />
          {glass}
        </mesh>
        {frontPosts.map((x, i) => (
          <Block key={`rf${i}`} size={[0.04, 0.035, depth + 0.12]} position={[x - (x0 + x1) / 2, 0.01, 0]} color={C.trim} />
        ))}
        {snow && <Block size={[x1 - x0, 0.03, depth * 0.6]} position={[0, 0.03, 0.1]} color={C.snow} />}
      </group>
      {/* Pendant lamp */}
      <group position={[CABIN.position[0] - 0.5, yFront - 0.08, (zBack + zFront) / 2]}>
        <Block size={[0.01, 0.16, 0.01]} position={[0, 0.08, 0]} color="#222" />
        <mesh>
          <coneGeometry args={[0.09, 0.08, 10, 1, true]} />
          <meshStandardMaterial color="#e8dcc0" emissive={lightsOn ? C.glow : "#000000"} emissiveIntensity={lightsOn ? 1.6 : 0} side={THREE.DoubleSide} />
        </mesh>
        {lightsOn && <pointLight color="#ffbe6a" intensity={2.6} distance={3.4} decay={2} position={[0, -0.15, 0]} />}
      </group>
      {/* Pokaalihylly against the west glass wall */}
      <Interactive position={[x0 + 0.12, yDeck + 0.5, (zBack + zFront) / 2]} onClick={onTrophyClick} label="trophy shelf" hint={false} ringRadius={0.3}>
        <Block size={[0.16, 0.03, 0.56]} color={C.plankDark} />
        <Block size={[0.03, 0.5, 0.03]} position={[-0.05, -0.25, -0.26]} color={C.plankDark} />
        <Block size={[0.03, 0.5, 0.03]} position={[-0.05, -0.25, 0.26]} color={C.plankDark} />
        {trophies.slice(0, 3).map((t, i) => (
          <Trophy key={t.id} position={[0, 0.015, -0.18 + i * 0.18]} color={RARITY_COLORS[t.rarity.toLowerCase()] ?? RARITY_COLORS.common} />
        ))}
      </Interactive>
    </group>
  );
};

/** Where a neighbor's sauna raft moors (west bay, clear of the owner's own raft). */
export const VISITING_RAFT_POSITION: Vec3 = [-6.4, 0.05, 2.5];
