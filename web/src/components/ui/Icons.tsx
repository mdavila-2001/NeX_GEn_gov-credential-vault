import type { SVGProps } from "react";

type IconProps = SVGProps<SVGSVGElement>;

function Icon({ children, ...props }: IconProps) {
  return (
    <svg
      width={20}
      height={20}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      {...props}
    >
      {children}
    </svg>
  );
}

export function HomeGridIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <rect x="3.5" y="3.5" width="7" height="7" rx="1" />
      <rect x="13.5" y="3.5" width="7" height="7" rx="1" />
      <rect x="3.5" y="13.5" width="7" height="7" rx="1" />
      <rect x="13.5" y="13.5" width="7" height="7" rx="1" />
    </Icon>
  );
}

export function ShieldCheckIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M12 2.75 4.5 6v5.5c0 4.85 3.18 9.25 7.5 10.5 4.32-1.25 7.5-5.65 7.5-10.5V6L12 2.75Z" />
      <path d="m9.25 12.25 1.9 1.9 3.6-3.9" />
    </Icon>
  );
}

export function FileSearchIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M14 2.75H6.75A1.75 1.75 0 0 0 5 4.5v15a1.75 1.75 0 0 0 1.75 1.75h10.5A1.75 1.75 0 0 0 19 19.5V7.75L14 2.75Z" />
      <path d="M14 2.75v5h5" />
      <circle cx="11.25" cy="13.75" r="2.5" />
      <path d="m13.1 15.6 1.65 1.65" />
    </Icon>
  );
}

export function FileStampIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M14 2.75H6.75A1.75 1.75 0 0 0 5 4.5v15a1.75 1.75 0 0 0 1.75 1.75h10.5A1.75 1.75 0 0 0 19 19.5V7.75L14 2.75Z" />
      <path d="M14 2.75v5h5" />
      <path d="M8.75 13.5h6.5" />
      <path d="M8.75 16.75h4" />
    </Icon>
  );
}

export function BuildingColumnsIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M3.5 9.5 12 4l8.5 5.5H3.5Z" />
      <path d="M6 12v6" />
      <path d="M10 12v6" />
      <path d="M14 12v6" />
      <path d="M18 12v6" />
      <path d="M3.5 20h17" />
    </Icon>
  );
}

export function LockVaultIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <rect x="4.5" y="10.5" width="15" height="10" rx="1.5" />
      <path d="M8 10.5V7.5a4 4 0 0 1 8 0v3" />
      <circle cx="12" cy="15.5" r="1.25" />
    </Icon>
  );
}

export function UploadPdfIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M12 15.5V4.5" />
      <path d="m7.75 8.75 4.25-4.25 4.25 4.25" />
      <path d="M4.5 15.5v2.75A1.75 1.75 0 0 0 6.25 20h11.5a1.75 1.75 0 0 0 1.75-1.75V15.5" />
    </Icon>
  );
}

export function AlertTriangleIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="m10.35 4.35-7.1 12.3a1.9 1.9 0 0 0 1.65 2.85h14.2a1.9 1.9 0 0 0 1.65-2.85l-7.1-12.3a1.9 1.9 0 0 0-3.3 0Z" />
      <path d="M12 9.5v4.25" />
      <circle cx="12" cy="16.5" r="0.5" fill="currentColor" />
    </Icon>
  );
}

export function XOctagonIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M8.1 3h7.8L21 8.1v7.8L15.9 21H8.1L3 15.9V8.1L8.1 3Z" />
      <path d="m9.25 9.25 5.5 5.5" />
      <path d="m14.75 9.25-5.5 5.5" />
    </Icon>
  );
}

export function ExternalLinkIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M14.5 4.5h5v5" />
      <path d="M19.5 4.5 11 13" />
      <path d="M18 13.5v4.75A1.75 1.75 0 0 1 16.25 20H5.75A1.75 1.75 0 0 1 4 18.25V7.75A1.75 1.75 0 0 1 5.75 6H10.5" />
    </Icon>
  );
}

export function CopyIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <rect x="9" y="9" width="11" height="11" rx="1.5" />
      <path d="M5 15H4.75A1.75 1.75 0 0 1 3 13.25V4.75A1.75 1.75 0 0 1 4.75 3h8.5A1.75 1.75 0 0 1 15 4.75V5" />
    </Icon>
  );
}

export function CheckIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="m5 12.5 4.25 4.25L19 7" />
    </Icon>
  );
}

export function WalletIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M4.75 6.5A1.75 1.75 0 0 1 6.5 4.75h11a1.75 1.75 0 0 1 1.75 1.75v2H15.5a3 3 0 0 0 0 6h3.75v3A1.75 1.75 0 0 1 17.5 19.25h-11a1.75 1.75 0 0 1-1.75-1.75v-11Z" />
      <path d="M19.25 10.5H15.5a1.5 1.5 0 0 0 0 3h3.75v-3Z" />
    </Icon>
  );
}

export function ArrowRightIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M5 12h14" />
      <path d="m13 6 6 6-6 6" />
    </Icon>
  );
}

export function VolumeIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M11 5.5 6.5 9H3.75A.75.75 0 0 0 3 9.75v4.5c0 .41.34.75.75.75H6.5L11 18.5V5.5Z" />
      <path d="M15.25 8.75a4.75 4.75 0 0 1 0 6.5" />
      <path d="M18 6.25a8.25 8.25 0 0 1 0 11.5" />
    </Icon>
  );
}

export function SquareStopIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <rect x="6" y="6" width="12" height="12" rx="1.5" />
    </Icon>
  );
}
