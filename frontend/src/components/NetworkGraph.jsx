import { useState, useMemo } from 'react';

/**
 * Plagiarism network graph — SVG, no extra dependencies.
 * props:
 *   pairs: [{ studentA, studentB, score }]   (score 0-100)
 *   minScore: only draw edges with score >= minScore (default 0)
 * Nodes are placed evenly on a circle; edges are colored by similarity.
 */
export default function NetworkGraph({ pairs = [], minScore = 0, height = 360 }) {
  const [hover, setHover] = useState(null);

  const nodes = useMemo(() => {
    const names = [...new Set(pairs.flatMap(p => [p.studentA, p.studentB]))];
    const R = Math.min(height / 2 - 50, 140);
    const cx = 200, cy = height / 2;
    return names.map((name, i) => {
      const angle = (2 * Math.PI * i) / names.length - Math.PI / 2;
      return {
        name,
        x: cx + R * Math.cos(angle),
        y: cy + R * Math.sin(angle),
      };
    });
  }, [pairs, height]);

  const byName = useMemo(() => Object.fromEntries(nodes.map(n => [n.name, n])), [nodes]);

  const edges = pairs
    .filter(p => p.score >= minScore && byName[p.studentA] && byName[p.studentB]);

  const edgeColor = s => s >= 70 ? '#ef4444' : s >= 40 ? '#f97316' : '#64748b';

  if (pairs.length === 0) return (
    <div className="text-center py-14 text-slate-600 text-sm">
      Not enough data to build a network. Run a batch check first.
    </div>
  );

  const W = 400;

  return (
    <div>
      <svg viewBox={`0 0 ${W} ${height}`} className="w-full" style={{ maxHeight: height }}>
        {/* Edges */}
        {edges.map((p, i) => {
          const a = byName[p.studentA], b = byName[p.studentB];
          const isHover = hover === i;
          return (
            <g key={i} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
              <line
                x1={a.x} y1={a.y} x2={b.x} y2={b.y}
                stroke={edgeColor(p.score)}
                strokeWidth={isHover ? 3.5 : 1.5 + (p.score / 100) * 2.5}
                opacity={isHover ? 1 : 0.65}
              />
              <text
                x={(a.x + b.x) / 2} y={(a.y + b.y) / 2 - 4}
                textAnchor="middle" fontSize="9" fill={edgeColor(p.score)}
                opacity={isHover ? 1 : 0.8}
              >
                {p.score}%
              </text>
            </g>
          );
        })}

        {/* Nodes */}
        {nodes.map(n => (
          <g key={n.name}>
            <circle cx={n.x} cy={n.y} r={9} fill="#6366f1" stroke="#818cf8" strokeWidth="2" />
            <text
              x={n.x} y={n.y + 22} textAnchor="middle" fontSize="10" fill="#94a3b8"
            >
              {n.name.length > 14 ? n.name.slice(0, 13) + '…' : n.name}
            </text>
          </g>
        ))}
      </svg>

      <div className="flex items-center justify-center gap-5 mt-1">
        {[['#22c55e', 'Low'], ['#f97316', 'Medium'], ['#ef4444', 'High']].map(([c, l]) => (
          <div key={l} className="flex items-center gap-1.5">
            <div className="w-3 h-1.5 rounded-full" style={{ backgroundColor: c }} />
            <span className="text-xs text-slate-500">{l}</span>
          </div>
        ))}
      </div>

      {hover !== null && (
        <p className="text-center text-xs text-slate-500 mt-2">
          <span className="text-white">{edges[hover]?.studentA}</span>
          {' ↔ '}
          <span className="text-white">{edges[hover]?.studentB}</span>
          {' — '}
          <span style={{ color: edgeColor(edges[hover].score) }}>{edges[hover].score}% similar</span>
        </p>
      )}
    </div>
  );
}
