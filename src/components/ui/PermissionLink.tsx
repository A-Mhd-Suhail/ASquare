import Link from 'next/link';

/** A small link, wherever something is blocked for want of permission, straight to this child's ticks. */
export function PermissionLink({ student }: { student: string }) {
  return <Link href={`/parent?tab=privacy&student=${encodeURIComponent(student)}&back=1`} className="link text-sm">Click here to give permission</Link>;
}
