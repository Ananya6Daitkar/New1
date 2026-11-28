function localInputValue(value: Date) {
  return new Date(value.getTime() - value.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

export function sameDayPickupBounds(now = new Date()) {
  const minDate = new Date(now.getTime() + 30 * 60_000);
  minDate.setMinutes(Math.ceil(minDate.getMinutes() / 30) * 30, 0, 0);
  if (minDate.toDateString() !== now.toDateString()) return null;
  const maxDate = new Date(now);
  maxDate.setHours(23, 59, 0, 0);
  return { min: localInputValue(minDate), max: localInputValue(maxDate) };
}

export function describeSameDayPickup(place: string, localDateTime: string) {
  const date = new Date(localDateTime);
  if (!Number.isFinite(date.getTime())) throw new Error('Choose a valid pickup time.');
  const now = new Date();
  if (date.toDateString() !== now.toDateString() || date.getTime() < now.getTime() + 20 * 60_000) {
    throw new Error('Choose a pickup window later today, at least 20 minutes from now.');
  }
  const time = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' }).format(date);
  const zone = new Intl.DateTimeFormat(undefined, { timeZoneName: 'short' }).formatToParts(date).find(part => part.type === 'timeZoneName')?.value;
  const result = `${place.trim()} · Today ${time}${zone ? ` ${zone}` : ''}`;
  if (result.length > 160) throw new Error('Shorten the meeting place so it fits in the proposal.');
  return result;
}
