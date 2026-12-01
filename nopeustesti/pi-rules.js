const PI_RULES = {
  stepMs: 480,
  slideMs: 150,
  actions: ['straight', 'blue', 'blue', 'blue', 'red', 'straight', 'green', 'yellow', 'yellow', 'yellow']
};

// Integer spigot. Emit a digit only once both bounds agree on it.
function* piDecimals() {
  let q = 1n, r = 0n, t = 1n, k = 1n, digit = 3n, odd = 3n;
  let integerPart = true;
  while (true) {
    if (4n * q + r - t < digit * t) {
      if (!integerPart) yield String(digit);
      integerPart = false;
      [q, r, digit] = [10n * q, 10n * (r - digit * t), 10n * (3n * q + r) / t - 10n * digit];
    } else {
      [q, r, t, digit] = [q * k, (2n * q + r) * odd, t * odd,
        (q * (7n * k + 2n) + r * odd) / (t * odd)];
      k++;
      odd += 2n;
    }
  }
}
