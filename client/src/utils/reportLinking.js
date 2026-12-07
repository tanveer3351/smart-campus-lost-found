export function getRelatedLostReportId(locationState) {
  const reportId = locationState?.relatedLostReportId
  return typeof reportId === 'string' ? reportId : null
}
