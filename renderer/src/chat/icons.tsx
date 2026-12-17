const icon = (path: string) =>
  function Icon() {
    return (
      <svg viewBox="0 0 24 24" aria-hidden>
        <path d={path} />
      </svg>
    )
  }

export const MicIcon = icon(
  'M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3ZM5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21'
)
export const SendIcon = icon('M12 19V5M5.5 11.5 12 5l6.5 6.5')
export const CheckIcon = icon('m5 12.5 4.5 4.5L19 7.5')
export const CloseIcon = icon('m6.5 6.5 11 11M17.5 6.5l-11 11')
