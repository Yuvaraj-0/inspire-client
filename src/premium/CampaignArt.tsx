import { useId } from "react";

// Decorative artwork for image-free promotions. IDs stay unique across previews.
export function CampaignArt({ type }: { type: string }) {
  const id = useId().replace(/:/g, "");
  const paint = (key: string) => "url(#" + id + key + ")";
  return (
    <svg className="cm-art" aria-hidden="true" viewBox="0 0 200 172" fill="none">
      <defs>
        <linearGradient id={id + "gold"} x2=".75" y2="1">
          <stop stopColor="#fffbd2" />
          <stop offset=".46" stopColor="#ffe56b" />
          <stop offset="1" stopColor="#ff9a18" />
        </linearGradient>
        <linearGradient id={id + "rose"} x2="1" y2=".3">
          <stop stopColor="#ff5462" />
          <stop offset=".45" stopColor="#ff9973" />
          <stop offset="1" stopColor="#c61568" />
        </linearGradient>
        <radialGradient id={id + "shine"}>
          <stop stopColor="#fff4a5" stopOpacity=".7" />
          <stop offset="1" stopColor="#ffa342" stopOpacity="0" />
        </radialGradient>
        <path id={id + "spark"} d="M0-10Q.6-.6 8 0Q.6.6 0 10Q-.6.6-8 0Q-.6-.6 0-10" fill="#fffae0" />
      </defs>
      {type === "Countdown" ? (
        <>
          <g stroke="#dbd3ff" opacity=".55" transform="rotate(-22 100 86)">
            {[48, 60, 72, 84].map((r) => (
              <ellipse key={r} cx="100" cy="86" rx={r + 13} ry={r * 0.46} />
            ))}
          </g>
          <path d="M110 20 53 95l38 6-12 56 14-4 60-82-39-2 21-52Z" fill="#f5832e" />
          <path d="M93 18h41l-31 53h43l-68 86 13-62H47Z" fill={paint("gold")} />
          <path d="m47 95 46-77h11L59 90Z" fill="#fff8c3" />
          <path d="m79 153 34-82H96L78 157Z" fill="#fffcdb" opacity=".44" />
        </>
      ) : type === "Festival" ? (
        <>
          <g stroke="#ffd780" strokeWidth=".9">
            {Array.from({ length: 18 }, (_, i) => (
              <path
                key={i}
                d="M100 10Q127 42 100 85Q73 42 100 10Z"
                opacity=".46"
                transform={"rotate(" + i * 20 + " 100 85)"}
              />
            ))}
            <circle cx="100" cy="85" r="65" strokeDasharray="1 6" strokeWidth="3" />
          </g>
          <circle fill={paint("shine")} cx="100" cy="72" r="65" />
          <path d="M100 95C63 74 97 57 100 26c4 26 35 43 0 69" fill={paint("gold")} />
          <path d="M100 94Q83 82 101 57Q116 82 100 94" fill="#fffde1" />
          <path
            d="M41 90Q99 114 159 90C143 155 57 155 41 90"
            fill={paint("rose")}
            stroke="#ffb147"
            strokeWidth="2"
          />
          <path d="M43 91Q100 111 157 91M51 108Q100 128 149 108" stroke={paint("gold")} strokeWidth="5" />
          <path d="M62 115Q100 136 138 115" stroke="#fff28e" strokeDasharray="2 5" strokeWidth="3" />
        </>
      ) : type === "Coupon" ? (
        <g transform="rotate(-16 100 86)">
          <path d="M30 42h140v30a14 14 0 0 0 0 28v30H30v-30a14 14 0 0 0 0-28Z" fill={paint("gold")} />
          <path d="M134 42v88" stroke="#954122" strokeDasharray="5 5" strokeWidth="3" />
          <g stroke="#953723" strokeWidth="7">
            <circle cx="68" cy="70" r="9" />
            <circle cx="104" cy="103" r="9" />
            <path d="M66 107 106 64" />
          </g>
        </g>
      ) : (
        <g transform="rotate(10 100 86)">
          <path d="m47 74 60 13 47-19v60l-47 21-60-15" fill="#ff9388" />
          <path d="M107 87v62l47-21V68" fill="#be3b65" />
          <path d="m38 59 51-20 74 12-55 25" fill="#ffc0a4" />
          <path d="m38 59 70 16 55-24v23L108 97 38 81Z" fill={paint("rose")} />
          <path d="m108 75 55-24v23l-55 23Z" fill="#dd3663" />
          <path d="m63 65 51-21 17 2-51 23v73l-17-4Z" fill={paint("gold")} />
          <path d="m142 61-65-18-15 6 66 17v74l14-6Z" fill={paint("gold")} />
          <path
            d="M97 57C35 41 71 5 98 54C122 1 165 31 97 57Z"
            stroke={paint("gold")}
            strokeWidth="10"
            strokeLinejoin="round"
          />
        </g>
      )}
      {[
        [26, 56, 1],
        [159, 21, 0.6],
        [169, 111, 1.1],
        [50, 145, 0.65],
        [147, 148, 0.48],
        [57, 22, 0.5],
        [180, 56, 0.45],
      ].map(([x, y, s]) => (
        <use
          key={x}
          href={"#" + id + "spark"}
          transform={"translate(" + x + " " + y + ") scale(" + s + ")"}
        />
      ))}
    </svg>
  );
}
