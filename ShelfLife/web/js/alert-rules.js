// Which food needs a reminder, and what the reminder says. No page or browser calls in here.
import { daysUntil, plural } from "./util.js";

/** "past", "today", "soon" (within `lead` days), or null when no reminder is needed. */
export const stageOf = (days, lead) => (days == null ? null : days < 0 ? "past" : days === 0 ? "today" : days <= lead ? "soon" : null);

/** The items that need attention, soonest date first, each with `days` and `stage`. */
export const dueItems = (items, lead) => items
  .map((it) => { const days = daysUntil(it.expires_on); return { ...it, days, stage: stageOf(days, lead) }; })
  .filter((it) => it.stage)
  .sort((a, b) => a.days - b.days);

/** One item is reminded about once per stage; changing its date starts over. */
export const keyOf = (it) => `${it.id}|${it.expires_on}|${it.stage}`;

const MAX_NAMES = 4;
const names = (list) => {
  const shown = list.slice(0, MAX_NAMES).map((it) => it.name).join(", ");
  return list.length > MAX_NAMES ? `${shown} +${list.length - MAX_NAMES} more` : shown;
};

/** One summary notification for a non-empty list of due items. */
export function message(due) {
  const of = (stage) => due.filter((it) => it.stage === stage);
  const today = of("today"), soon = of("soon"), past = of("past");
  const use = today.length + soon.length;
  const title = use ? `${plural(use, "food")} to use soon` : `${plural(past.length, "food")} past ${past.length === 1 ? "its" : "their"} date`;
  const lines = [];
  if (today.length) lines.push(`Today: ${names(today)}`);
  if (soon.length) lines.push(`Coming up: ${names(soon)}`);
  if (past.length) lines.push(`Past date, check before eating: ${names(past)}`);
  return { title, body: lines.join("\n") };
}
