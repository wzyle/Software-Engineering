import { useEffect, useId, useRef, useState, type PointerEvent } from "react";
import { haversineKm } from "@/lib/geo";
import { formatKm } from "@/lib/formatters";
import type { Place, Room } from "@/types/room";
import { LABELED_STATIONS } from "@/data/mapGeo";
import type { MapView } from "../hooks/useMapView";
import { MAP_LAYERS, project, type Pt } from "../mapLayers";
import styles from "./SvgMap.module.css";

interface SvgMapProps {
  rooms: readonly Room[];
  destination: Place | null;
  selectedId: string;
  /** Draw the highlighted route line from the selected room to the destination. */
  showRoute: boolean;
  view: MapView;
  interactive?: boolean;
  onSelect?: (id: string) => void;
}

const FONT = "Be Vietnam Pro";

/** Illustrative vector map of central HCMC with room markers and an optional destination. */
export function SvgMap({
  rooms,
  destination,
  selectedId,
  showRoute,
  view,
  interactive = true,
  onSelect,
}: SvgMapProps) {
  const uid = useId();
  const boxRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number; center: Pt; moving: boolean } | null>(null);
  const [size, setSize] = useState({ w: 800, h: 560 });

  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const measure = () => setSize({ w: el.clientWidth || 800, h: el.clientHeight || 560 });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const roomPts = rooms.map(project);
  const destPt = destination ? project(destination) : null;
  const allPts = destPt ? [...roomPts, destPt] : roomPts;
  const xs = allPts.map((p) => p.x);
  const ys = allPts.map((p) => p.y);
  const extentX = Math.max(...xs) - Math.min(...xs);
  const extentY = Math.max(...ys) - Math.min(...ys);

  const { w, h } = size;
  const fitWidth = Math.max(
    7,
    (extentX * w) / Math.max(40, w - 120),
    (extentY * w) / Math.max(40, h - 120),
  );
  const vw = fitWidth / view.zoom;
  const vh = (vw * h) / w;
  const center = view.center ?? {
    x: (Math.max(...xs) + Math.min(...xs)) / 2,
    y: (Math.max(...ys) + Math.min(...ys)) / 2,
  };
  const u = vw / 70;
  const selected = rooms.find((r) => r.id === selectedId);

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    drag.current = { x: event.clientX, y: event.clientY, center: { ...center }, moving: false };
  };
  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const g = drag.current;
    if (!g) return;
    const dx = event.clientX - g.x;
    const dy = event.clientY - g.y;
    if (!g.moving && Math.hypot(dx, dy) > 4) {
      g.moving = true;
      event.currentTarget.setPointerCapture(event.pointerId);
    }
    if (g.moving) {
      const k = vw / w;
      view.panTo({ x: g.center.x - dx * k, y: g.center.y - dy * k });
    }
  };
  const endDrag = () => {
    drag.current = null;
  };

  return (
    <div
      ref={boxRef}
      role="presentation"
      className={`${styles.box} ${interactive ? styles.interactive : styles.static}`}
      onPointerDown={interactive ? onPointerDown : undefined}
      onPointerMove={interactive ? onPointerMove : undefined}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
    >
      <svg
        role="group"
        aria-label="Bản đồ minh họa khu vực TP.HCM"
        viewBox={`${center.x - vw / 2} ${center.y - vh / 2} ${vw} ${vh}`}
        width="100%"
        height="100%"
        preserveAspectRatio="xMidYMid meet"
        className={styles.svg}
      >
        <rect
          x={center.x - vw * 3}
          y={center.y - vh * 3}
          width={vw * 6}
          height={vh * 6}
          fill="#FEFBF0"
        />
        {MAP_LAYERS.districts.map((d) => (
          <polygon
            key={d.name}
            points={d.points}
            fill={d.fill}
            stroke="#EDDCB8"
            strokeWidth={u * 0.18}
            strokeLinejoin="round"
          />
        ))}
        {MAP_LAYERS.parks.map((p) => (
          <ellipse
            key={p.name}
            cx={p.x}
            cy={p.y}
            rx={0.55}
            ry={0.38}
            fill="#DCE9C4"
            stroke="#C5D9A8"
            strokeWidth={u * 0.1}
          />
        ))}
        <path
          d={MAP_LAYERS.river}
          fill="none"
          stroke="#C6D6E0"
          strokeWidth={Math.max(1.3, u * 1.2)}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d={MAP_LAYERS.river}
          fill="none"
          stroke="#DCE7EE"
          strokeWidth={Math.max(0.5, u * 0.5)}
          strokeLinecap="round"
        />
        {MAP_LAYERS.canals.map((d, i) => (
          <path
            key={i}
            d={d}
            fill="none"
            stroke="#C6D6E0"
            strokeWidth={u * 0.32}
            strokeLinecap="round"
          />
        ))}
        {MAP_LAYERS.roads.map((road, i) => (
          <g key={road.name}>
            <path
              id={`${uid}-rd${i}`}
              d={road.d}
              fill="none"
              stroke="#EFDDB0"
              strokeWidth={u * 0.5}
              strokeLinecap="round"
            />
            <path
              d={road.d}
              fill="none"
              stroke="#fff"
              strokeWidth={u * 0.2}
              strokeLinecap="round"
            />
            <text fontSize={u * 0.85} fill="#6B593D" fontFamily={FONT} dy={-u * 0.45}>
              <textPath href={`#${uid}-rd${i}`} startOffset="50%" textAnchor="middle">
                {road.name}
              </textPath>
            </text>
          </g>
        ))}
        {MAP_LAYERS.districts.map((d) => (
          <text
            key={d.name}
            x={d.label.x}
            y={d.label.y}
            fontSize={u * 1.05}
            fontWeight={600}
            textAnchor="middle"
            fill="#A8977A"
            fontFamily={FONT}
          >
            {d.name}
          </text>
        ))}
        <path
          d={MAP_LAYERS.metroPath}
          fill="none"
          stroke="#2E7D32"
          strokeWidth={u * 0.5}
          strokeLinecap="round"
        />
        {MAP_LAYERS.metroStations.map((s) => (
          <g key={s.name}>
            <circle
              cx={s.x}
              cy={s.y}
              r={u * 0.55}
              fill="#fff"
              stroke="#2E7D32"
              strokeWidth={u * 0.22}
            />
            {LABELED_STATIONS.includes(s.name) && (
              <text
                x={s.x + u * 0.9}
                y={s.y + u * 0.35}
                fontSize={u * 0.85}
                fontWeight={600}
                fill="#2E7D32"
                fontFamily={FONT}
                stroke="#FEFBF0"
                strokeWidth={u * 0.25}
                paintOrder="stroke"
              >
                {s.name}
              </text>
            )}
          </g>
        ))}
        {MAP_LAYERS.landmarks.map((m) => (
          <g key={m.name}>
            <path
              d={`M${m.x - u * 0.45} ${m.y}L${m.x - u * 0.25} ${m.y - u * m.height}L${m.x + u * 0.25} ${m.y - u * m.height}L${m.x + u * 0.45} ${m.y}Z`}
              fill="#A8977A"
              stroke="#fff"
              strokeWidth={u * 0.12}
            />
            <text
              x={m.x + u * 0.8}
              y={m.y - u * 0.2}
              fontSize={u * 0.8}
              fill="#6B593D"
              fontFamily={FONT}
              stroke="#FEFBF0"
              strokeWidth={u * 0.25}
              paintOrder="stroke"
            >
              {m.name}
            </text>
          </g>
        ))}
        {destPt &&
          [3, 6, 9].map((radius) => (
            <g key={radius}>
              <circle
                cx={destPt.x}
                cy={destPt.y}
                r={radius}
                fill="#FFD02F"
                fillOpacity=".05"
                stroke="#8F6200"
                strokeOpacity=".55"
                strokeWidth={u * 0.12}
                strokeDasharray={`${u * 0.5} ${u * 0.4}`}
              />
              <text
                x={destPt.x}
                y={destPt.y - radius - u * 0.3}
                fontSize={u}
                textAnchor="middle"
                fill="#6B593D"
                fontFamily={FONT}
                stroke="#FEFBF0"
                strokeWidth={u * 0.25}
                paintOrder="stroke"
              >
                {radius} km
              </text>
            </g>
          ))}
        {destPt && destination && selected && (
          <RouteLine
            from={project(selected)}
            to={destPt}
            label={formatKm(haversineKm(selected, destination))}
            highlighted={showRoute}
            u={u}
          />
        )}
        {destPt && (
          <g>
            <circle
              cx={destPt.x}
              cy={destPt.y}
              r={u * 1.4}
              fill="#FFD02F"
              stroke="#261A06"
              strokeWidth={u * 0.2}
            />
            <path
              d={`M${destPt.x - u * 0.5} ${destPt.y + u * 0.75}V${destPt.y - u * 0.75}H${destPt.x + u * 0.75}L${destPt.x + u * 0.35} ${destPt.y - u * 0.3}L${destPt.x + u * 0.75} ${destPt.y + u * 0.15}H${destPt.x - u * 0.5}`}
              fill="#261A06"
            />
          </g>
        )}
        {rooms.map((room, index) => {
          const p = roomPts[index];
          if (!p) return null;
          const on = room.id === selectedId;
          return (
            <g
              key={room.id}
              tabIndex={interactive ? 0 : -1}
              role="button"
              aria-label={`Phòng ${index + 1}: ${room.name}`}
              className={styles.marker}
              onClick={() => onSelect?.(room.id)}
              onKeyDown={(event) => {
                if (event.key === "Enter") onSelect?.(room.id);
              }}
            >
              <circle
                cx={p.x}
                cy={p.y}
                r={u * (on ? 1.4 : 1.1)}
                fill={on ? "#8F6200" : "#261A06"}
                stroke="#fff"
                strokeWidth={u * 0.25}
              />
              <text
                x={p.x}
                y={p.y + u * 0.4}
                fontSize={u * 1.2}
                fontWeight={700}
                textAnchor="middle"
                fill="#FEFBF0"
                fontFamily={FONT}
                style={{ pointerEvents: "none" }}
              >
                {index + 1}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

interface RouteLineProps {
  from: Pt;
  to: Pt;
  label: string;
  highlighted: boolean;
  u: number;
}

function RouteLine({ from, to, label, highlighted, u }: RouteLineProps) {
  const mx = (from.x + to.x) / 2;
  const my = (from.y + to.y) / 2;
  return (
    <g>
      {highlighted && (
        <line
          x1={from.x}
          y1={from.y}
          x2={to.x}
          y2={to.y}
          stroke="#FFD02F"
          strokeOpacity=".6"
          strokeWidth={u}
          strokeLinecap="round"
        />
      )}
      <line
        x1={from.x}
        y1={from.y}
        x2={to.x}
        y2={to.y}
        stroke="#8F6200"
        strokeWidth={u * (highlighted ? 0.5 : 0.3)}
        strokeLinecap="round"
        strokeDasharray={`${u * 0.9} ${u * 0.6}`}
      />
      <rect
        x={mx - u * 2.4}
        y={my - u * 0.95}
        width={u * 4.8}
        height={u * 1.9}
        rx={u * 0.95}
        fill="#fff"
        stroke="#D9C28F"
        strokeWidth={u * 0.08}
      />
      <text
        x={mx}
        y={my + u * 0.4}
        fontSize={u * 1.1}
        fontWeight={600}
        textAnchor="middle"
        fill="#261A06"
        fontFamily={FONT}
      >
        {label}
      </text>
    </g>
  );
}
