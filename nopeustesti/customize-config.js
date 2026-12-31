/* Sizes and insets for the runner and theme selection views, in LED glass-height units. */
const CUSTOMIZE_CONFIG = {
  coin: { top: 'var(--led-padding-top)', left: 'var(--led-padding-x)', fontSize: '6.225cqh', iconSize: '1em', gap: '.28em' },
  runner: {
    padding: 'var(--led-padding-top) var(--led-padding-x) var(--led-padding-bottom)',
    nameSize: 'min(10.5cqh, 7cqw)', descriptionSize: 'min(5.6cqh, 3.6cqw)', priceSize: 'min(6.225cqh, 4.5cqw)',
    detailsGap: '1.4cqh'
  },
  themes: {
    padding: 'var(--led-padding-top) var(--led-padding-x) var(--led-padding-bottom)',
    nameSize: '15cqh', priceSize: '6.225cqh',
    detailsTop: '26%', detailsGap: '3cqh'
  }
};
