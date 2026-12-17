import React from "react";

// The background uses a fixed set of stars so tracker refreshes don't move the sky.
const stars = Array.from({ length: 126 }, (_, i) => ({
  left: ((i * 61.8034) % 100) + "%",
  top: ((i * 1877 + i * i * 27) % 991) / 9.91 + "%",
  width: i % 7 === 0 ? 7 + (i % 4) * 2 : 1 + (i % 3),
  animationDelay: -(i % 11) * 0.32 + "s",
}));

export function NightLogo() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 52 50"
      width="48"
      height="46"
      fill="none"
    >
      <defs>
        <linearGradient id="pad" x2=".9" y2="1">
          <stop stopColor="#ffd3ec" />
          <stop offset=".48" stopColor="#ff87c9" />
          <stop offset="1" stopColor="#b88aff" />
        </linearGradient>
      </defs>
      <path
        d="M9 20 11 6Q11 3 14 5L23 14H30L39 5Q42 3 42 7L44 21"
        fill="#ff8bc9"
        stroke="#ffe4f5"
        strokeLinejoin="round"
      />
      <path d="m14 16 1-6 5 5m13 0 5-5 1 6" fill="#9b4f9c" />
      <path
        d="M11 15Q15 12 25 14Q39 11 43 17Q47 20 49 35C51 46 42 48 35 39L32 36H20L16 40C9 48 1 45 3 34Q5 19 11 15Z"
        fill="url(#pad)"
        stroke="#ffe6fa"
      />
      <path
        d="M11 25h9m-4.5-4.5v9"
        stroke="#522554"
        style={{ strokeWidth: 3.2 }}
        strokeLinecap="round"
      />
      <path
        d="M31 24C30 20 34 19 36 22C39 18 44 22 40 26L36 30Z"
        fill="#642b61"
      />
      <circle cx="23" cy="30" r="1.5" fill="#fff" />
      <circle cx="28" cy="30" r="1.5" fill="#fff" />
    </svg>
  );
}

export function NightCharm() {
  return (
    <svg
      aria-hidden="true"
      className="nightCharm"
      viewBox="0 0 60 46"
      fill="none"
    >
      <path
        d="M8 20C2 9 15 3 21 13C30 4 41 16 31 24L17 33Z"
        fill="currentColor"
        transform="rotate(-12 20 20)"
      />
      <path
        d="M43 0Q44 11 52 12Q44 13 43 24Q42 13 34 12Q42 11 43 0Z"
        fill="#ffde96"
      />
      <path
        d="M39 28Q40 35 46 36Q40 37 39 44Q38 37 32 36Q38 35 39 28Z"
        fill="#cbb2ff"
      />
    </svg>
  );
}

export const NightSky = React.memo(function NightSky() {
  return (
    <div className="nightSky" aria-hidden="true">
      <div className="nightStars">
        {stars.map((style, i) => (
          <i key={i} style={style} />
        ))}
      </div>
      <svg
        className="skyline"
        viewBox="0 0 1550 245"
        preserveAspectRatio="none"
      >
        <defs>
          <linearGradient id="skyBack" x2="0" y2="1">
            <stop stopColor="#ae6ac4" />
            <stop offset="1" stopColor="#47246d" />
          </linearGradient>
          <linearGradient id="skyMiddle" x2="0" y2="1">
            <stop stopColor="#6f438e" />
            <stop offset="1" stopColor="#39205d" />
          </linearGradient>
          <linearGradient id="skyFront" x2="0" y2="1">
            <stop stopColor="#512b74" />
            <stop offset="1" stopColor="#251838" />
          </linearGradient>
        </defs>
        <path
          d="M-2 65Q86 31 130 113Q188 84 231 149Q299 130 332 183Q391 151 431 199Q467 174 514 218Q565 165 666 231Q737 178 815 211Q896 161 955 193Q988 144 1047 165Q1111 88 1182 146Q1236 90 1290 118Q1383 44 1462 93Q1493 41 1552 45V246H-2Z"
          fill="url(#skyBack)"
          opacity=".52"
        />
        <path
          d="M-2 125Q55 85 106 137Q183 122 222 186Q273 150 317 199Q410 170 456 222Q513 203 560 235Q642 194 694 228Q734 213 784 240Q844 201 890 218Q944 162 1004 202Q1072 151 1129 176Q1168 140 1222 174Q1287 106 1350 143Q1428 83 1480 113Q1510 76 1552 81V246H-2Z"
          fill="url(#skyMiddle)"
          stroke="#e2a2ff"
          strokeOpacity=".21"
        />
        <path
          d="M-2 179Q43 154 85 193Q141 129 186 194Q229 180 259 216Q308 190 360 232Q418 204 464 246H1552V139Q1500 111 1457 162Q1397 121 1336 191Q1282 153 1239 199Q1164 165 1124 219Q1056 191 1007 227Q945 204 881 246H-2Z"
          fill="url(#skyFront)"
        />
      </svg>
      <svg className="nightMoon" viewBox="0 0 340 214" fill="none">
        <defs>
          <linearGradient id="luna" x2=".8" y2=".9">
            <stop stopColor="#fff4bc" />
            <stop offset=".65" stopColor="#ffd6af" />
            <stop offset="1" stopColor="#ffa6c8" />
          </linearGradient>
          <linearGradient id="fur" x2=".2" y2="1">
            <stop stopColor="white" />
            <stop offset="1" stopColor="#e5c8ff" />
          </linearGradient>
          <path
            id="glint"
            d="M0 -12Q1 -1 9 0Q1 1 0 12Q-1 1 -9 0Q-1 -1 0 -12Z"
          />
          <path
            id="star"
            d="m0 -11 3.4 7.4L11 -3 5 2.5 7 10 0 6-7 10-5 2.5-11-3-3.4-3.6Z"
            strokeLinejoin="round"
          />
        </defs>
        <g fill="#ffe49c">
          <use href="#glint" x="46" y="123" />
          <use href="#glint" x="267" y="45" />
          <use href="#glint" x="117" y="24" />
        </g>
        <g fill="#ffb6df">
          <use href="#glint" x="296" y="95" />
          <use href="#glint" x="82" y="73" />
          <use href="#glint" x="242" y="132" />
        </g>
        <path
          d="M154 31C102 36 82 105 131 141C166 168 220 154 231 109C191 142 116 92 154 31Z"
          fill="url(#luna)"
          stroke="#ffecbf"
          strokeWidth="2"
        />
        <path
          d="M149 106C137 80 163 70 182 80C204 78 210 110 228 105Q241 102 236 93"
          stroke="#e3c8ff"
          strokeLinecap="round"
          style={{ strokeWidth: 10 }}
        />
        <g stroke="#b688c9" strokeWidth="1.3">
          <path
            d="M148 111C141 97 148 84 164 85C170 71 202 76 207 91C220 100 213 119 196 119Z"
            fill="url(#fur)"
          />
          <path
            d="M138 79 142 55Q143 51 147 55L159 66Q169 63 175 67L191 56Q194 54 194 61L193 82C202 113 130 117 138 79Z"
            fill="url(#fur)"
          />
        </g>
        <path d="m143 71 2-10 8 8m28 1 9-8-1 12" fill="#ffabd7" />
        <path
          d="M147 86q4 5 8 0m20 0q4 5 8 0m-21 5q3 4 5 0q2 4 5 0"
          stroke="#643663"
          strokeLinecap="round"
          style={{ strokeWidth: 2.2 }}
        />
        <ellipse cx="148" cy="92" rx="5" ry="2.7" fill="#ffb2ce" />
        <ellipse cx="183" cy="92" rx="5" ry="2.7" fill="#ffb2ce" />
        <use
          href="#star"
          transform="translate(185 71) rotate(13) scale(.65)"
          fill="#ffdf7e"
          stroke="#f4b755"
        />
        <path
          d="M157 104Q140 100 147 111Q151 117 157 110M179 107Q163 103 169 115Q176 120 180 113"
          fill="#fff4ff"
          stroke="#bd95d1"
        />
        <path
          d="M259 133c-7-10-21 0-10 10l10 8 10-8c11-10-3-20-10-10"
          fill="#ff87cc"
          transform="rotate(13 259 140)"
        />
        <use
          href="#star"
          transform="translate(78 151) rotate(-15)"
          fill="#edbcff"
        />
      </svg>
    </div>
  );
});
