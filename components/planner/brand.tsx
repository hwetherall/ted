export function Brand() {
  return (
    <span className="brand">
      <svg
        viewBox="0 0 54 42"
        aria-hidden="true"
        width="48"
        height="40"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.3"
        strokeLinecap="round"
      >
        <path d="M16 24a11 11 0 0 1 22 0" fill="currentColor" />
        {Array.from({ length: 11 }, (_, i) => (
          <path
            key={i}
            d="M27 8V3"
            transform={`rotate(${i * 16 - 80} 27 24)`}
          />
        ))}
        <path d="M3 24h48M6 30q5-3 10 0t11 0 11 0 10 0M12 36q4 2 9 0t10 0 10 0" />
      </svg>
      Ted’s Bucks
    </span>
  );
}
