import Image from "next/image";
import Link from "next/link";

export default function Brand({ size = 32 }: { size?: number }) {
  return (
    <Link
      href="/"
      className="flex items-center gap-2 font-semibold tracking-tight"
    >
      <Image
        src="/spit-logo.png"
        alt="Sardar Patel Institute of Technology logo"
        width={size}
        height={size}
        priority
      />
      <span>
        CCD <span className="text-indigo-600">T&amp;P</span>
      </span>
    </Link>
  );
}