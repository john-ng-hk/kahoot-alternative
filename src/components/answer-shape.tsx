export const ANSWER_SHAPE_NAMES = [
  'triangle',
  'diamond',
  'circle',
  'square',
] as const

export function AnswerShape({
  index,
  className,
}: {
  index: number
  className?: string
}) {
  const shape = index % 4

  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={className}
    >
      {shape === 0 && <path d="M12 2 23 22H1L12 2Z" />}
      {shape === 1 && <path d="M12 1 23 12 12 23 1 12 12 1Z" />}
      {shape === 2 && <circle cx="12" cy="12" r="11" />}
      {shape === 3 && <rect x="1" y="1" width="22" height="22" />}
    </svg>
  )
}
