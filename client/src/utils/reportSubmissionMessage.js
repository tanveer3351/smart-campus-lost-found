export function getReportSubmissionMessage(moderationStatus) {
  if (moderationStatus === 'approved') {
    return 'Your report has been approved and is now publicly visible.'
  }
  if (moderationStatus === 'pending') {
    return 'Your report has been submitted for review. It will appear publicly after approval.'
  }
  return 'Your report was submitted, but its moderation status could not be confirmed. Check My Reports before submitting again.'
}
