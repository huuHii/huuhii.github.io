const STATISTICS_MENU = {
  title: 'STATISTICS',
  caption: '',
  edgeLayout: 'start',
  edgeItemGap: 4, // percent of the row width
  rows: [
    { key: 'averageScore', label: 'AVERAGE SCORE', format: 'average' },
    { key: 'totalTaps', label: 'TOTAL TAPS' },
    { key: 'totalTimeMs', label: 'TOTAL TIME RAN', format: 'time' },
    { key: 'totalDeaths', label: 'TOTAL DEATHS' }
  ]
};
