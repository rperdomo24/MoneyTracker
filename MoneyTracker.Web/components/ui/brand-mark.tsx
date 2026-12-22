import Image from 'next/image'

// The app logo from the Blazor UI (rounded square, readable on light and dark). Decorative: the name sits next to it.
export const BrandMark = ({ size = 36 }: { size?: number }) => <Image src="/branding/logo-icon.png" alt="" width={size} height={size} priority className="rounded-xl shrink-0" style={{ width: size, height: size }} />
