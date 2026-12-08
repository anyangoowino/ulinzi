export const kes = (n?: number): string =>
  n == null ? "—" : `KES ${n.toLocaleString("en-KE")}`;

const parseDate = (iso: string): Date => new Date(iso);

export const shortDate = (iso: string): string => {
  const date = parseDate(iso);

  if (Number.isNaN(date.getTime())) return "—";

  return date.toLocaleDateString("en-KE", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
};

export const dateTime = (iso: string): string => {
  const date = parseDate(iso);

  if (Number.isNaN(date.getTime())) return "—";

  return date.toLocaleString("en-KE", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};
