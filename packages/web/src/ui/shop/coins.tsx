/** An amount, with a coin in front of it. */
export function Coins({ count }: { count: number }) {
  return (
    <span class="coins">
      <i aria-hidden="true" />
      {count.toLocaleString("en")}
      <span class="is-only-read"> coins</span>
    </span>
  );
}
