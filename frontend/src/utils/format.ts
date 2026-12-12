export function formatPrice(amount: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function formatEventDate(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return isoString;
  return new Intl.DateTimeFormat("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

export function isEventStarted(isoString: string, referenceNow: Date = new Date()): boolean {
  const eventTime = new Date(isoString).getTime();
  return !Number.isNaN(eventTime) && eventTime <= referenceNow.getTime();
}

export function getCategoryStyles(category: string): string {
  switch (category.toLowerCase()) {
    case "concert":
      return "bg-amber-50 text-amber-800 border-amber-200";
    case "conference":
      return "bg-sky-50 text-sky-800 border-sky-200";
    case "sports":
      return "bg-emerald-50 text-emerald-800 border-emerald-200";
    case "theatre":
      return "bg-rose-50 text-rose-800 border-rose-200";
    default:
      return "bg-stone-100 text-stone-700 border-stone-200";
  }
}

export function toDateTimeLocalValue(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}`;
}
