import React from 'react';

const ink = '#122041';
const blue = '#3157ed';
const cream = '#fff9e9';
const gold = '#ffcf43';

function Plant({ x, y }) {
  return <g transform={`translate(${x} ${y})`}>
    <path fill="#39b897" d="M0 0Q-22-9-18-23Q-6-22 0-4Q-9-28 2-34Q11-27 4-6Q10-24 21-22Q20-5 0 0Z"/>
    <path fill="#ff805c" d="M-13-3H13L10 14H-9Z"/>
  </g>;
}

function Balcony({ upper }) {
  return <>
    <path fill="#bed5ff" d="M10 7H239V83H10Z"/>
    {[24, 101, 178].map(x => <g key={x} transform={`translate(${x} 14)`}>
      <rect width="47" height="68" fill={ink}/>
      <path fill={cream} d="M4 3H44V64H4Z"/>
      <path fill={upper ? gold : '#8fb8ff'} d="M4 3H24V64H4Z"/>
      <path d="M24 3V63M4 17H44M-4 0H51V-5H-4Z" fill={cream}/>
      <path d="M28 32L39 21M32 37L40 29" stroke="white"/>
    </g>)}
    <Plant x={upper ? 204 : 65} y={67}/>
    {upper ? <g className="laundry">
      <path d="M5 18Q70 39 147 12" fill="none"/>
      <path fill="#ff825e" d="M18 23L51 27L48 57L15 53Z"/>
      <path fill={blue} d="M65 26L76 25Q82 34 88 24L97 23L108 33L100 42L96 39L98 59L71 62L69 41L63 46L55 36Z"/>
      <path d="M17 46L49 50" stroke={cream} strokeWidth="4"/>
    </g> : <>
      <path fill={gold} d="M165 14Q199 1 232 14L224 20H174Z"/>
      <path d="M198 19V82M174 82L178 59H211L216 82M177 64H211"/>
    </>}
    <path fill="#769dff" d="M-7 81H256L250 95H0Z"/>
    <path fill={cream} d="M-7 81H256V89H-7Z"/>
    <path fill="none" d="M-4 81V51H253V81M-4 58H253"/>
    {Array.from({length:18},(_,i)=><path key={i} d={`M${10+i*14} 58v23`}/>)}
  </>;
}

function Tree({ x, y, scale=1 }) {
  return <g transform={`translate(${x} ${y}) scale(${scale})`}>
    <path fill="#33b991" d="M0-34C-54-33-45-84-35-94C-38-141-17-184 0-184S29-157 30-125C56-83 46-30 0-34Z"/>
    <path fill="none" d="M0 0V-143M0-69L-21-95M0-90L19-114M0-113L-12-129M15-55l9-9M-24-117l4 5"/>
  </g>;
}

export function House() {
  return <svg viewBox="0 0 640 566" aria-hidden="true" className="house" fill="none" stroke={ink} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="424" cy="235" r="193" fill={gold} stroke="none"/>
    <g fill="white" strokeWidth="2" className="clouds">
      <path d="M35 165Q38 146 61 146C62 107 120 104 126 143Q161 132 168 165Z"/>
      <path d="M446 111Q450 93 474 95C484 52 548 65 543 103Q573 89 591 111Z"/>
      <path d="M510 195Q523 177 545 183Q572 142 602 190L623 195Z"/>
    </g>
    <path className="birds" d="M145 71q14 1 19 12q4-14 18-17M189 48q9 0 13 8q4-9 12-11M112 94q9 1 12 7q3-8 10-10" strokeWidth="3.5"/>
    <path d="M18 457V317H64V285H118V336H528V300H568V258H604V464Z" stroke="none" fill="#aac9fc" opacity=".55"/>
    <path fill={ink} d="M42 466L319 411L600 490L202 546Z"/>
    <Tree x={549} y={478} scale={1.22}/>
    <Tree x={589} y={486} scale={.72}/>
    <Tree x={97} y={458} scale={1.32}/>
    <g transform="matrix(1 .38 0 1 392 134)">
      <path fill={blue} d="M0 0H134V315H0Z"/>
      <path fill="#7398ff" d="M66 0H134V315H66Z"/>
      {[18,118,218].map(y => <g key={y} transform={`translate(0 ${y})`}>
        <path fill={ink} d="M15 0H51V62H15ZM82 0H117V62H82Z"/>
        <path fill={gold} d="M22 7H51V62H22Z"/>
        <path fill="#cce5ff" d="M89 7H117V62H89Z"/>
        <path d="M36 7V62M22 24H51M89 24H117M103 7V62"/>
        <path fill={cream} d="M12 62H55V69H12ZM79 62H121V69H79Z"/>
      </g>)}
      <path fill={cream} d="M-6-10H142V2H-6Z"/>
      <path d="M125 4V302H135M129 4V298H135"/>
    </g>
    <g transform="matrix(1 -.22 0 1 142 189)">
      <path fill={cream} d="M0 0H250V315H0Z"/>
      <path fill={ink} d="M33-8V-64H92V-8Z"/>
      <ellipse cx="62.5" cy="-64" rx="29.5" ry="6" fill="#5673b9"/>
      <path stroke="#849ee2" d="M38-51Q63-42 87-51M38-41Q63-32 87-41M38-31Q63-22 87-31"/>
      <path d="M55-71V-81H19V-5M183-11V-79M163-66H203M174-77H193M184-31L224-5"/>
      <Plant x={138} y={-19}/>
      <path fill={cream} d="M-7-11H256V2H-7Z"/>
      <Balcony upper/>
      <g transform="translate(0 101)"><Balcony/></g>
      <path fill={ink} d="M18 221H99V315H18ZM116 224H229V288H116Z"/>
      <path fill={gold} d="M29 230H92V315H29Z"/>
      <path fill="#aad7ff" d="M39 241H82V273H39ZM122 230H223V282H122Z"/>
      <path d="M75 283H84M173 230V282M131 261L151 241M136 267L151 252M186 262L206 242"/>
      <path fill={cream} d="M8 315H105V323H8ZM2 323H111V330H2Z"/>
      {Array.from({length:8},(_,i)=><path key={i} transform={`translate(${109+i*16} 204)`} fill={i%2 ? cream : '#ff774f'} d="M0 0H16L11 24Q3 36-5 24Z"/>)}
      <Plant x={132} y={299}/>
      <Plant x={216} y={299}/>
    </g>
    <Tree x={59} y={486} scale={.72}/>
    <g transform="translate(450 488)" strokeWidth="3">
      <circle r="27" fill={cream}/><circle cx="90" r="27" fill={cream}/>
      <path strokeWidth="5" stroke={blue} d="M0 0L24-39L43 0H0M43 0L75-44H23"/>
      <path d="M90 0L71-57H85M43 0L19-52M8-52H30" strokeWidth="5"/>
      <circle cx="43" r="6" fill={gold}/>
      <path d="M43 0l7 10h7"/>
    </g>
    <path d="M20 510H127M365 534H518M554 513H608M65 521H97M290 552H391"/>
  </svg>;
}
