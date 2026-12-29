import {
  ArrowLeft, ChevronRight, ChevronDown, Check, X, Phone, Copy, Mail, MessageCircle, MoreVertical,
  ExternalLink, WifiOff, Inbox, Home, ListOrdered, Users, Plus, ScanLine, Search, SlidersHorizontal,
  BarChart3, History, Settings, UserCog, LogOut, Languages, Share2, Download, Pencil, Truck, ShieldCheck,
  Camera, Flashlight, AlertCircle, Minus, FileText, Clock, CheckCircle2, XCircle, Ban, CircleDot,
  IndianRupee, RefreshCw, MapPin, type LucideIcon
} from 'lucide-react';

export type IconName =
  | 'home' | 'list' | 'users' | 'plus' | 'minus' | 'scan' | 'search' | 'chevron-right' | 'chevron-down'
  | 'check' | 'x' | 'phone' | 'copy' | 'mail' | 'message' | 'arrow-left' | 'more' | 'external' | 'wifi-off' | 'inbox'
  | 'filter' | 'chart' | 'history' | 'settings' | 'user-cog' | 'logout' | 'globe' | 'share' | 'download'
  | 'edit' | 'truck' | 'shield' | 'camera' | 'torch' | 'alert' | 'file'
  | 'clock' | 'check-circle' | 'x-circle' | 'ban' | 'circle-dot' | 'rupee' | 'refresh' | 'map-pin';

const MAP: Record<IconName, LucideIcon> = {
  home: Home, list: ListOrdered, users: Users, plus: Plus, minus: Minus, scan: ScanLine, search: Search,
  'chevron-right': ChevronRight, 'chevron-down': ChevronDown, check: Check, x: X, phone: Phone, copy: Copy,
  mail: Mail, message: MessageCircle, 'arrow-left': ArrowLeft, more: MoreVertical, external: ExternalLink,
  'wifi-off': WifiOff, inbox: Inbox, filter: SlidersHorizontal, chart: BarChart3, history: History,
  settings: Settings, 'user-cog': UserCog, logout: LogOut, globe: Languages, share: Share2, download: Download,
  edit: Pencil, truck: Truck, shield: ShieldCheck, camera: Camera, torch: Flashlight, alert: AlertCircle, file: FileText,
  clock: Clock, 'check-circle': CheckCircle2, 'x-circle': XCircle, ban: Ban, 'circle-dot': CircleDot,
  rupee: IndianRupee, refresh: RefreshCw, 'map-pin': MapPin
};

export const ICON_STROKE = 1.75;

/** Single icon set (Lucide) with consistent 1.75px stroke width. */
export function Icon({ name, size = 24, className }: { name: IconName; size?: number; stroke?: number; className?: string }) {
  const C = MAP[name];
  return <C size={size} strokeWidth={ICON_STROKE} className={className} aria-hidden="true" />;
}
