"use client";

import { useId } from "react";

type ItemArtworkProps = { title: string };

export function ItemArtwork({ title }: ItemArtworkProps) {
  const id = useId().replaceAll(":", "");
  const label = title.toLowerCase();
  const gradient = (name: string) => `url(#${id}-${name})`;

  let object: React.ReactNode;
  if (label.includes("umbrella")) {
    object = <g filter={gradient("shadow")} transform="rotate(-27 115 76)"><path d="M115 30c-32 0-57 22-62 47 11-8 21-8 31 0 10-8 20-8 31 0 11-8 21-8 31 0-5-25-20-47-31-47Z" fill={gradient("green")} stroke="#456448" strokeWidth="2"/><path d="M115 32v45m-30-8 30 8 28-8" fill="none" stroke="#d8e1cf" strokeOpacity=".66"/><path d="M115 75v39q0 13 11 13 9 0 9-9" fill="none" stroke="#344339" strokeWidth="7" strokeLinecap="round"/><path d="M112 32q3-3 6 0" stroke="#fff" strokeOpacity=".45" strokeWidth="3"/></g>;
  } else if (label.includes("sunglass")) {
    object = <g filter={gradient("shadow")} transform="rotate(-8 115 76)"><path d="M34 57q2-10 14-10h47q10 0 11 11l-5 24q-3 14-18 14H64Q48 96 44 82l-6-25Zm91 1q1-11 11-11h47q12 0 14 10l-4 25q-4 14-19 14h-19q-15 0-18-14l-5-24Z" fill="#27302e" stroke="#161d1c" strokeWidth="5"/><path d="M107 59q8-6 17 0M38 57l-12-3M199 56l11-5" fill="none" stroke="#414b46" strokeWidth="6" strokeLinecap="round"/><path d="M50 53h40q6 0 7 6l-3 15q-2 9-11 9H67q-11 0-14-11l-4-16Zm88 0h39l-3 19q-2 11-13 11h-15q-9 0-11-9l-3-15q0-6 6-6Z" fill="#688291" fillOpacity=".72"/><path d="m58 57 22-2M146 56l23-1" stroke="#edf1e8" strokeOpacity=".72" strokeWidth="3" strokeLinecap="round"/></g>;
  } else if (label.includes("sleeve") || label.includes("laptop")) {
    object = <g filter={gradient("shadow")} transform="rotate(-9 115 76)"><rect x="47" y="27" width="136" height="96" rx="14" fill={gradient("slate")} stroke="#778184" strokeWidth="2"/><path d="M52 43q0-10 10-10h106q10 0 10 10v7H52Z" fill="#c9d1ce" fillOpacity=".5"/><path d="M53 50h122v60q0 8-9 8H62q-9 0-9-8Z" fill={gradient("slate")} stroke="#536063"/><path d="M59 105h111" stroke="#dae0da" strokeOpacity=".52" strokeWidth="2"/><path d="M80 117h68" stroke="#35403d" strokeWidth="2" strokeLinecap="round"/><circle cx="166" cy="116" r="3" fill="#b9c2bd"/></g>;
  } else if (label.includes("key")) {
    object = <g filter={gradient("shadow")} transform="rotate(10 115 76)"><path d="M100 62q0-28 17-28t17 28l-7 23h-20Z" fill={gradient("red")} stroke="#933f3b" strokeWidth="2"/><path d="M111 39q6 9 12 0" stroke="#f9d8b8" strokeOpacity=".65" strokeWidth="2"/><circle cx="116" cy="91" r="14" fill="none" stroke={gradient("gold")} strokeWidth="7"/><circle cx="116" cy="91" r="8" fill="#e8e2d0"/><path d="M103 98 76 124m13-12-7-7m2 18-8-8m57-17 28 27m-14-14 8-7m-2 15 8-8" fill="none" stroke={gradient("gold")} strokeWidth="7" strokeLinecap="round" strokeLinejoin="round"/><circle cx="75" cy="125" r="8" fill="none" stroke="#bb9657" strokeWidth="4"/></g>;
  } else if (label.includes("power bank") || label.includes("charger")) {
    object = <g filter={gradient("shadow")} transform="rotate(-12 115 76)"><rect x="70" y="22" width="94" height="111" rx="20" fill={gradient("metal")} stroke="#9da6a3" strokeWidth="2"/><rect x="76" y="29" width="82" height="97" rx="15" fill="#c8cfcb"/><path d="M86 38h62" stroke="#fff" strokeWidth="4" strokeLinecap="round"/><rect x="105" y="35" width="24" height="4" rx="2" fill="#58615f"/><circle cx="117" cy="116" r="3" fill="#78927d"/><path d="M84 53v48" stroke="#f8fbf3" strokeOpacity=".62" strokeWidth="3" strokeLinecap="round"/></g>;
  } else if (label.includes("wallet")) {
    object = <g filter={gradient("shadow")} transform="rotate(-10 115 76)"><rect x="48" y="38" width="137" height="82" rx="15" fill={gradient("leather")} stroke="#754c32" strokeWidth="2"/><path d="M50 50q0-10 12-10h98q11 0 11 11v18H50Z" fill="#b48256"/><path d="M50 69h121v39q0 9-11 9H63q-13 0-13-12Z" fill="#8d5f3e"/><rect x="142" y="69" width="42" height="32" rx="8" fill={gradient("leather2")} stroke="#6d4934" strokeWidth="2"/><circle cx="162" cy="85" r="3.5" fill="#d1ac70"/><path d="M65 51h62M62 105h68" stroke="#d6b38b" strokeOpacity=".8" strokeWidth="1.5" strokeDasharray="2 4"/></g>;
  } else if (label.includes("bottle")) {
    object = <g filter={gradient("shadow")} transform="rotate(7 115 76)"><rect x="92" y="18" width="47" height="20" rx="6" fill="#294e73"/><path d="M99 35h33v13q30 10 31 42v27q0 16-15 16h-64q-15 0-15-16V90q1-34 30-42Z" fill={gradient("blue")} stroke="#497499" strokeWidth="2"/><path d="M84 76h64" stroke="#b9d4e4" strokeOpacity=".48" strokeWidth="3"/><path d="M89 53q-12 20-9 53" fill="none" stroke="#f4fbff" strokeOpacity=".55" strokeWidth="4" strokeLinecap="round"/><rect x="98" y="59" width="34" height="31" rx="9" fill="#dce9e9" fillOpacity=".86"/><path d="M107 75h16M115 67v16" stroke="#779a96" strokeWidth="2" strokeLinecap="round"/></g>;
  } else if (label.includes("id") || label.includes("card holder")) {
    object = <g filter={gradient("shadow")} transform="rotate(-8 115 76)"><rect x="55" y="27" width="126" height="98" rx="13" fill="#8aa5a288" stroke="#66807d" strokeWidth="3"/><rect x="62" y="34" width="112" height="82" rx="8" fill="#faf6e9" stroke="#fff" strokeWidth="2"/><rect x="72" y="45" width="29" height="38" rx="7" fill={gradient("portrait")}/><circle cx="86" cy="57" r="7" fill="#d6b69a"/><path d="M74 78q12-15 24 0v5H74Z" fill="#5c7d77"/><path d="M109 49h48M109 60h38M109 72h42" stroke="#718177" strokeWidth="4" strokeLinecap="round"/><path d="M76 98h81" stroke="#ceb879" strokeWidth="5" strokeLinecap="round"/><path d="m145 103 7 7 13-16" fill="none" stroke="#63846a" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round"/></g>;
  } else {
    object = <g filter={gradient("shadow")} transform="rotate(-9 115 76)"><path d="M76 49q0-14 14-14h51q14 0 14 14v42q0 14-14 14H90q-14 0-14-14Z" fill={gradient("navy")} stroke="#263a50" strokeWidth="2"/><path d="M86 47q0-9 9-9h45q9 0 9 9v32H86Z" fill="#21354b"/><rect x="85" y="75" width="61" height="38" rx="13" fill={gradient("navy")} stroke="#697c8e" strokeWidth="2"/><path d="M91 78q27 7 49 0" fill="none" stroke="#d9e0df" strokeOpacity=".62" strokeWidth="2"/><circle cx="135" cy="103" r="2" fill="#e0c887"/><path d="M96 47q0-8 6-8t6 8v10q0 7-6 7t-6-7Zm23 0q0-8 6-8t6 8v10q0 7-6 7t-6-7Z" fill={gradient("earbud")} stroke="#d2d8d3" strokeWidth="1"/></g>;
  }

  return (
    <svg className="item-artwork" viewBox="0 0 230 150" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={`${id}-green`} x1="0" x2="1" y1="0" y2="1"><stop stopColor="#78956d"/><stop offset=".55" stopColor="#49684c"/><stop offset="1" stopColor="#314c3a"/></linearGradient>
        <linearGradient id={`${id}-red`} x1="0" x2="1" y1="0" y2="1"><stop stopColor="#d27658"/><stop offset="1" stopColor="#9c403c"/></linearGradient>
        <linearGradient id={`${id}-gold`} x1="0" x2="1" y1="0" y2="1"><stop stopColor="#f4d69a"/><stop offset=".5" stopColor="#bd914f"/><stop offset="1" stopColor="#805d31"/></linearGradient>
        <linearGradient id={`${id}-slate`} x1="0" x2="1" y1="0" y2="1"><stop stopColor="#abb7b9"/><stop offset=".43" stopColor="#748185"/><stop offset="1" stopColor="#4e5b60"/></linearGradient>
        <linearGradient id={`${id}-metal`} x1="0" x2="1" y1="0" y2="1"><stop stopColor="#eef0e9"/><stop offset=".44" stopColor="#a8b1ae"/><stop offset="1" stopColor="#687473"/></linearGradient>
        <linearGradient id={`${id}-leather`} x1="0" x2="1" y1="0" y2="1"><stop stopColor="#bd8b5b"/><stop offset=".55" stopColor="#8f603f"/><stop offset="1" stopColor="#684630"/></linearGradient>
        <linearGradient id={`${id}-leather2`} x1="0" x2="1" y1="0" y2="1"><stop stopColor="#aa7952"/><stop offset="1" stopColor="#785037"/></linearGradient>
        <linearGradient id={`${id}-blue`} x1="0" x2="1" y1="0" y2="1"><stop stopColor="#9fc2d7"/><stop offset=".4" stopColor="#5380a1"/><stop offset="1" stopColor="#284c71"/></linearGradient>
        <linearGradient id={`${id}-portrait`} x1="0" x2="1" y1="0" y2="1"><stop stopColor="#ead7bd"/><stop offset="1" stopColor="#94aaa0"/></linearGradient>
        <linearGradient id={`${id}-navy`} x1="0" x2="1" y1="0" y2="1"><stop stopColor="#526c83"/><stop offset=".46" stopColor="#213a53"/><stop offset="1" stopColor="#14283d"/></linearGradient>
        <linearGradient id={`${id}-earbud`} x1="0" x2="1" y1="0" y2="1"><stop stopColor="#fff"/><stop offset="1" stopColor="#b9c7c8"/></linearGradient>
        <filter id={`${id}-shadow`} x="-30%" y="-30%" width="160%" height="180%"><feDropShadow dx="0" dy="9" stdDeviation="6" floodColor="#17221a" floodOpacity=".28"/></filter>
      </defs>
      <ellipse cx="116" cy="129" rx="65" ry="10" fill="#23352a" opacity=".13" />
      {object}
    </svg>
  );
}
