// Icon beside a bucket's status when it has an open follow-up (same icon as the Follow-up tab).
export function FollowUpFlag({ meta }) {
  const icon = meta.bucketTabs.find((x) => x.key === 'followUp')?.icon;
  return <i className={`bi ${icon} bl-fu-flag`} title={meta.text.openFollowUp} aria-label={meta.text.openFollowUp} role="img" />;
}
