export const EVENT_LABELS: Record<string, string> = {
  checkout: 'Book checked out',
  return: 'Book returned',
  loan_requested: 'Loan requested',
  loan_request_cancelled: 'Loan request cancelled',
  loan_request_approved: 'Loan request approved',
  loan_request_rejected: 'Loan request rejected',
  copy_withdrawn: 'Copy withdrawn',
  copy_restored: 'Copy restored',
  copy_condition_updated: 'Copy condition updated',
  title_deleted: 'Title deleted',
  title_discontinued: 'Title discontinued',
  return_reminder_sent: 'Return reminder sent',
  user_suspended: 'User suspended',
  user_reactivated: 'User reactivated',
  user_deleted: 'User account deleted',
  role_updated: 'Role updated',
}

export function eventLabel(type: string): string {
  return EVENT_LABELS[type] ?? type.replace(/_/g, ' ')
}

export function describeEventMetadata(metadata: Record<string, unknown> | null | undefined): string | null {
  if (!metadata) return null
  const parts: string[] = []
  if (metadata.barcode) parts.push(`Barcode: ${metadata.barcode}`)
  if (metadata.from && metadata.to) parts.push(`${metadata.from} → ${metadata.to}`)
  if (metadata.reason) parts.push(`Reason: ${metadata.reason}`)
  return parts.length ? parts.join(' · ') : null
}
