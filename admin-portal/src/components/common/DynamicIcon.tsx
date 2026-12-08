import {
  Award,
  BookOpen,
  Briefcase,
  Camera,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  CreditCard,
  Crop,
  FileCheck2,
  FileSpreadsheet,
  FileStack,
  FileText,
  Globe,
  GraduationCap,
  IdCard,
  Image as ImageIcon,
  Landmark,
  Laptop,
  Monitor,
  Printer,
  QrCode,
  Scan,
  ShieldCheck,
  Sparkles,
  Stamp,
  Upload,
  Wifi,
  Zap,
  type LucideIcon,
} from 'lucide-react';

const ICON_MAP: Record<string, LucideIcon> = {
  award: Award,
  bookopen: BookOpen,
  briefcase: Briefcase,
  camera: Camera,
  checkcircle2: CheckCircle2,
  clipboardcheck: ClipboardCheck,
  clock: Clock,
  creditcard: CreditCard,
  crop: Crop,
  filecheck2: FileCheck2,
  filespreadsheet: FileSpreadsheet,
  filestack: FileStack,
  filetext: FileText,
  globe: Globe,
  graduationcap: GraduationCap,
  idcard: IdCard,
  image: ImageIcon,
  landmark: Landmark,
  laptop: Laptop,
  monitor: Monitor,
  printer: Printer,
  qrcode: QrCode,
  scan: Scan,
  shieldcheck: ShieldCheck,
  sparkles: Sparkles,
  stamp: Stamp,
  upload: Upload,
  wifi: Wifi,
  zap: Zap,
};

export const AVAILABLE_ICON_NAMES = [
  'FileText',
  'GraduationCap',
  'CreditCard',
  'FileCheck2',
  'Printer',
  'Landmark',
  'Crop',
  'FileStack',
  'ClipboardCheck',
  'Camera',
  'Scan',
  'IdCard',
  'Monitor',
  'Laptop',
  'Wifi',
  'ShieldCheck',
  'Award',
  'BookOpen',
  'Briefcase',
  'Globe',
  'Stamp',
  'QrCode',
  'Upload',
  'Zap',
  'Sparkles',
] as const;

interface DynamicIconProps {
  name?: string | null;
  className?: string;
}

export function DynamicIcon({ name, className = 'h-5 w-5' }: DynamicIconProps) {
  const normalized = (name ?? '')
    .trim()
    .toLowerCase()
    .replace(/[-_\s]/g, '');
  const IconComponent = ICON_MAP[normalized] ?? Sparkles;
  return <IconComponent className={className} aria-hidden="true" />;
}
