/** Only decoration. The name next to it is what screen readers read. */
export function Logo({ size = 24 }: { size?: number }) {
  return <img className="logo" src="/icon.svg" alt="" width={size} height={size} />
}
