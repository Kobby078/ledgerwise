const GREEN = new Set(['Paid', 'Accepted', 'Converted', 'Credited', 'Active', 'Settled'])
const RED = new Set(['Overdue', 'Declined', 'Voided', 'Expired', 'Reversed'])
const BLUE = new Set(['Partial', 'Unpaid', 'Issued', 'Due now'])

export function Badge({ value }: { value: string }) {
  const tone = GREEN.has(value)
    ? 'green'
    : RED.has(value)
      ? 'red'
      : BLUE.has(value)
        ? 'blue'
        : 'gray'
  return (
    <span className={`badge ${tone}`}>
      <i aria-hidden="true" />
      {value}
    </span>
  )
}
