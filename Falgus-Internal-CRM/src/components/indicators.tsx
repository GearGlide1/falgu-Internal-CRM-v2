import { useSession } from '../lib/session';
import { paidState } from '../lib/format';
import type { Order, Status } from '../lib/types';
import { Icon, type IconName } from './icons';
import { cn } from '../lib/utils';

export type StatusChipTone = 'amber' | 'blue' | 'green' | 'red' | 'grey';

const TONE_CLS: Record<StatusChipTone, string> = {
  amber: 'bg-warn-tint text-warn-text',
  blue: 'bg-blue-tint text-blue-text',
  green: 'bg-green-tint text-green-text',
  red: 'bg-danger-tint text-danger',
  grey: 'bg-grey-tint text-grey-text'
};

/**
 * Icon + word status badge. Never uses colour alone.
 */
export function StatusChip({
  icon,
  label,
  tone,
  className
}: {
  icon: IconName;
  label: string;
  tone: StatusChipTone;
  className?: string;
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-3 py-1 t-caption font-semibold leading-none whitespace-nowrap',
        TONE_CLS[tone],
        className
      )}
    >
      <Icon name={icon} size={15} />
      <span>{label}</span>
    </span>
  );
}

const ORDER_STATUS_MAP: Record<Status, { key: string; tone: StatusChipTone; icon: IconName }> = {
  requested: { key: 'st_requested', tone: 'amber', icon: 'clock' },
  approved: { key: 'st_approved', tone: 'blue', icon: 'circle-dot' },
  picked: { key: 'st_picked', tone: 'green', icon: 'check-circle' },
  rejected: { key: 'st_rejected', tone: 'red', icon: 'x-circle' },
  cancelled: { key: 'st_cancelled', tone: 'grey', icon: 'ban' }
};

export function StatusIndicator({ status }: { status: Status }) {
  const { t } = useSession();
  const m = ORDER_STATUS_MAP[status];
  return <StatusChip icon={m.icon} label={t(m.key)} tone={m.tone} />;
}

export function PaymentIndicator({ order }: { order: Pick<Order, 'amount' | 'paid' | 'refunded' | 'due'> }) {
  const { t } = useSession();
  const s = paidState(order);
  if (s === 'over') return <StatusChip icon="check-circle" label={t('payOver')} tone="green" />;
  if (s === 'paid') return <StatusChip icon="check-circle" label={t('payPaid')} tone="green" />;
  if (s === 'part') return <StatusChip icon="circle-dot" label={t('payPart')} tone="blue" />;
  return <StatusChip icon="clock" label={t('payPending')} tone="amber" />;
}
