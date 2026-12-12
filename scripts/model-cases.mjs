// Check named facts in their intended fields. Echoing the input is insufficient.
export const examples = [
  {
    id: "borrow-limit",
    input: "图书馆读者可以借阅图书。每位读者最多同时借阅3本书。达到上限时必须拒绝借阅并提示借阅已达上限。",
    facts: [
      ["actors", /读者|^Reader$/i], ["functions", /借阅|^BorrowBook$/i], ["entities", /图书|书籍|^Book$/i],
      ["constraints", /(?:最多|上限|不超过|不得超过|不能超过|至多|≤|<=).{0,12}[3三](?!\d)/],
      ["exceptions", /上限|超限|超出/],
    ],
  },
  {
    id: "cancel-order",
    input: "顾客可以取消订单。只有未发货的订单可以取消。订单已发货时必须拒绝取消，并提示订单已发货。",
    facts: [
      ["actors", /顾客|^Customer$/i], ["functions", /取消|^CancelOrder$/i], ["entities", /订单|^Order$/i],
      ["constraints", /未发货|尚未发货/], ["exceptions", /已发货|已经发货/],
    ],
  },
];

export function evaluate(example, output) {
  const failures = [];
  for (const [field, expected] of example.facts) {
    const entries = output?.[field];
    const matched = Array.isArray(entries) && entries.some((entry) => {
      if (!entry || typeof entry !== "object") return false;
      if (field === "exceptions" && !/拒绝|不允许|禁止|不予|不能/.test(entry.handling ?? "")) return false;
      const values = field === "exceptions" ? [entry.description, entry.trigger] :
        field === "constraints" ? [entry.description] : [entry.name, entry.canonicalName];
      return values.some((value) => typeof value === "string" && expected.test(value));
    });
    if (!matched) failures.push(field + " missing " + expected.source);
  }
  return failures;
}
