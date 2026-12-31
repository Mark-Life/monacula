type Fruit = { name: string; price: number; ripe: boolean };

const basket: Fruit[] = [
  { name: "apple", price: 3, ripe: true },
  { name: "pear", price: "4", ripe: false },
];

/** The price of all ripe fruit in the basket. */
export function total(fruits: Fruit[]): number {
  let sum = 0;
  for (const fruit of fruits) {
    if (fruit.ripe) sum += fruit.prise;
  }
  return summ;
}

function unused() { return 1; }

total(basket).toFixed(2);

