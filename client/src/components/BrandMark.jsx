export default function BrandMark({ size = 36 }) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      className="brand-mark"
      xmlns="http://www.w3.org/2000/svg"
    >
      <rect x="1" y="1" width="38" height="38" rx="12" fill="#14221F" stroke="#31574C" strokeWidth="1.5" />
      <path d="M9 29V17L17 23L26 11L32 16" stroke="#68E6C1" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="9" cy="29" r="3" fill="#68E6C1" />
      <circle cx="32" cy="16" r="3" fill="#B7F5DF" stroke="#14221F" strokeWidth="1.5" />
      <path d="M29.7 10.4L32.6 7.5L35.5 10.4" stroke="#9C8AF7" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}
