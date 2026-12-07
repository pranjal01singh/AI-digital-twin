/**
 * GoogleRevolveButton — Reusable component that wraps any button/link
 * with the animated 4-colour revolving Google border.
 *
 * Props:
 *   children      — button label / content
 *   onClick       — click handler (for <button>)
 *   href          — if provided renders an <a> tag instead
 *   className     — extra classes on the outer wrapper (.google-btn-revolve)
 *   innerClassName— extra classes on the inner content div
 *   type          — button type (default 'button')
 *   icon          — show Google coloured icon (default true)
 *   disabled      — disabled state
 *   speed         — 'fast' | 'slow' | undefined (normal)
 */
export default function GoogleRevolveButton({
  children,
  onClick,
  href,
  className = '',
  innerClassName = '',
  type = 'button',
  icon = true,
  disabled = false,
  speed = '',
}) {
  const outerClass = `google-btn-revolve ${speed} ${className}`.trim()

  const inner = (
    <span className={`google-btn-revolve-inner ${innerClassName}`.trim()}>
      {icon && (
        <i
          className="fa-brands fa-google shrink-0"
          style={{
            background: 'linear-gradient(135deg, #4285F4, #EA4335, #FBBC05, #34A853)',
            WebkitBackgroundClip: 'text',
            WebkitTextFillColor: 'transparent',
          }}
        ></i>
      )}
      {children}
    </span>
  )

  if (href) {
    return (
      <a href={href} className={outerClass} onClick={onClick}>
        {inner}
      </a>
    )
  }

  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={outerClass}
    >
      {inner}
    </button>
  )
}
