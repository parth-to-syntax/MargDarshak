export default function BrandMark({ size = 28 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="shrink-0"
      aria-hidden="true"
    >
      <rect width="32" height="32" rx="8" fill="#10B981" fillOpacity="0.14" />
      <rect x="0.75" y="0.75" width="30.5" height="30.5" rx="7.25" stroke="#10B981" strokeOpacity="0.4" strokeWidth="1.5" />
      <path
        d="M9 22V12L16 18L23 10"
        stroke="#34D399"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="9" cy="22" r="2" fill="#10B981" />
      <circle cx="23" cy="10" r="2.2" fill="#34D399" />
    </svg>
  )
}
