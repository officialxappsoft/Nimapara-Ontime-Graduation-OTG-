export function formatCount(value: number | null): string {
  return value === null ? "—" : value.toLocaleString("en-IN");
}

export function formatPercent(value: number | null): string {
  return value === null ? "—" : value.toFixed(2);
}

const ROMAN_NUMERALS = ["", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"];

export function romanSemester(semester: number): string {
  return ROMAN_NUMERALS[semester] ?? String(semester);
}

export function semesterLabel(semester: number): string {
  const suffix = semester % 10 === 1 && semester !== 11
    ? "st"
    : semester % 10 === 2 && semester !== 12
      ? "nd"
      : semester % 10 === 3 && semester !== 13
        ? "rd"
        : "th";
  return `${semester}${suffix}`;
}
