import { statusLabels, type TournamentStatus } from '@/lib/types';

export default function StatusBadge({ status }: { status: TournamentStatus }) {
  return <span className={`badge badge-${status}`}>{statusLabels[status]}</span>;
}
