import { memo, useId } from "react";

// A small generative illustration for the opening banner only. A seller's
// uploaded banner or product photo always takes precedence over the artwork.
const profiles: Record<string, [string, number, number, number]> = {
  // profile, rotation per layer, vertical offset, initial tilt
  orbit: ["M -175 0 a 175 82 0 1 0 350 0 a 175 82 0 1 0 -350 0", 4.7, 1.6, -30],
  eclipse: ["M -190 0 a 190 62 0 1 0 380 0 a 190 62 0 1 0 -380 0", .5, 7.7, -24],
  prism: ["M 0 -184 L 167 115 H -167 Z", 2.1, 3.6, -28],
  aurelia: ["M 0 -174 L 127 0 L 0 174 L -127 0 Z", 1.85, 1.2, -24],
  nexus: ["M -110 -132 h 220 q 22 0 22 22 v 220 q 0 22 -22 22 h -220 q -22 0 -22 -22 v -220 q 0 -22 22 -22 Z", 1.6, 4, 13],
  bloom: ["M 0 0 C -258 -136 217 -270 0 0 C 258 136 -217 270 0 0", 7.5, 0, -40],
  terra: ["M -150 0 Q -148 -152 -38 -163 C 82 -179 195 -52 153 78 C 93 223 -160 151 -150 0", 1.7, 3, -52],
  velocity: ["M -204 74 L -26 -107 L 179 -107 L 1 74 Z", 0, 7, -7],
  maison: ["M -120 139 V -37 A 120 120 0 0 1 120 -37 V 139 Z", 0, 3, 0],
  lumiere: ["M 0 -188 Q 0 0 175 0 Q 0 0 0 188 Q 0 0 -175 0 Q 0 0 0 -188", 2.2, 2, -24],
};

export const HeroArt = memo(function HeroArt({id}: {id: string}) {
  const uid = useId().replace(/:/g,"");
  const [shape, twist, step, tilt] = profiles[id] || profiles.orbit;
  return (
    <div className="sf-art sf-illustration" aria-hidden>
      <svg viewBox="-250 -250 500 500" fill="none">
        <defs>
          <linearGradient id={uid} x1="0" y1=".7" x2="1" y2=".25">
            <stop stopColor="var(--brand)"/>
            <stop offset=".28" stopColor="var(--tint)"/>
            <stop offset=".42" stopColor="var(--brand)"/>
            <stop offset=".76" stopColor="var(--ink)" stopOpacity=".8"/>
            <stop offset=".98" stopColor="var(--brand)"/>
          </linearGradient>
        </defs>
        <g transform={`rotate(${tilt})`} stroke={`url(#${uid})`} strokeLinejoin="round" strokeWidth="2.4">
          {Array.from({length:36},(_,i)=>{
            const scale = id === "eclipse" ? Math.sqrt(1 - ((i - 17.5)/18)**2) : 1 - .009*i;
            return <path key={i} d={shape} transform={`translate(${id==="maison" ? i*2-35 : 0} ${(i-17.5)*step}) rotate(${i*twist}) scale(${scale})`}/>;
          })}
        </g>
      </svg>
    </div>
  );
});
