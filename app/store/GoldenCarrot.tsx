// 황금 당근 그림. 체인에 저장된 메타데이터의 그림(jayverse-token DeployStore.s.sol)과 같은 모양이다.
export default function GoldenCarrot({ className, label }: { className?: string; label?: string }) {
  return (
    <svg className={className} viewBox="0 0 200 200" role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      <rect width="200" height="200" rx="24" fill="#1f2a44" />
      <g transform="rotate(35 100 100)">
        <path d="M100 62C88 46 88 28 93 14c9 10 12 28 7 48zM98 64C78 56 68 42 64 26c16 5 30 20 34 38zM102 64c20-8 30-22 34-38-16 5-30 20-34 38z" fill="#4caf50" />
        <path d="M100 186C82 154 70 114 70 86c0-16 12-26 30-26s30 10 30 26c0 28-12 68-30 100z" fill="#f5c542" stroke="#b8860b" strokeWidth="4" strokeLinejoin="round" />
        <path d="M74 96h20M106 116h18M82 138h16" stroke="#b8860b" strokeWidth="4" strokeLinecap="round" />
      </g>
    </svg>
  );
}
