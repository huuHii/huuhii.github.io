const STATISTICS_MENU = {
  title: 'STATISTICS',
  caption: '',
  edgeLayout: 'spread',
  edgeItemGap: 4, // percent of the row width
  rows: [
    { key: 'personalBest', label: 'PERSONAL BEST' },
    { key: 'averageScore', label: 'AVERAGE SCORE', format: 'average' },
    { key: 'totalTaps', label: 'TOTAL TAPS' },
    { key: 'totalCoins', label: 'TOTAL COINS COLLECTED', format: 'coins' },
    { key: 'totalTimeMs', label: 'TOTAL TIME RAN', format: 'time' },
    { key: 'totalDeaths', label: 'TOTAL DEATHS' }
  ]
};
