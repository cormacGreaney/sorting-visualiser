// Log entries: [COMPARE, i, j], [SWAP, i, j], [WRITE, i, value]
const COMPARE = 0, SWAP = 1, WRITE = 2;

function record(list, sort) {
  const a = list.slice(), log = [];
  sort(a.length, {
    less(i, j) { log.push([COMPARE, i, j]); return a[i] < a[j]; },
    swap(i, j) { if (i !== j) { log.push([SWAP, i, j]); [a[i], a[j]] = [a[j], a[i]]; } },
    write(i, value) { log.push([WRITE, i, value]); a[i] = value; },
    copy: (from, to) => a.slice(from, to)
  });
  return { log, sorted: a };
}

const bubble = list => record(list, (n, { less, swap }) => {
  for (let end = n - 1, swapped = true; swapped && end > 0; end--) {
    swapped = false;
    for (let i = 0; i < end; i++) if (less(i + 1, i)) { swap(i, i + 1); swapped = true; }
  }
});

const insertion = list => record(list, (n, { less, swap }) => {
  for (let i = 1; i < n; i++) for (let j = i; j > 0 && less(j, j - 1); j--) swap(j, j - 1);
});

const merge = list => record(list, (n, { less, write, copy }) => {
  const sort = (from, to) => {
    if (to - from < 2) return;
    const mid = (from + to) >> 1, out = [];
    sort(from, mid);
    sort(mid, to);
    const items = copy(from, to);
    let l = from, r = mid;
    while (l < mid && r < to) out.push(items[(less(r, l) ? r++ : l++) - from]);
    while (l < mid) out.push(items[l++ - from]);
    while (r < to) out.push(items[r++ - from]);
    out.forEach((value, k) => write(from + k, value));
  };
  sort(0, n);
});

const quick = list => record(list, (n, { less, swap }) => {
  const sort = (from, to) => {
    if (from >= to) return;
    let edge = from;
    for (let i = from; i < to; i++) if (less(i, to)) swap(i, edge++);
    swap(edge, to);
    sort(from, edge - 1);
    sort(edge + 1, to);
  };
  sort(0, n - 1);
});

const heap = list => record(list, (n, { less, swap }) => {
  const sink = (i, end) => {
    for (;;) {
      let child = 2 * i + 1;
      if (child >= end) return;
      if (child + 1 < end && less(child, child + 1)) child++;
      if (!less(i, child)) return;
      swap(i, child);
      i = child;
    }
  };
  for (let i = (n >> 1) - 1; i >= 0; i--) sink(i, n);
  for (let end = n - 1; end > 0; end--) { swap(0, end); sink(0, end); }
});

const inOrder = n => Array.from({ length: n }, (_, i) => i);

function shuffled(n, random = Math.random) {
  const a = inOrder(n);
  for (let i = n - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

const reversed = n => inOrder(n).reverse();

function nearlySorted(n, random = Math.random) {
  const a = inOrder(n);
  for (let k = 0; k < n / 6; k++) { const i = Math.floor(random() * (n - 3)), j = i + 1 + Math.floor(random() * 3); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

if (typeof module !== 'undefined') module.exports = { COMPARE, SWAP, WRITE, bubble, insertion, merge, quick, heap, inOrder, shuffled, reversed, nearlySorted };
