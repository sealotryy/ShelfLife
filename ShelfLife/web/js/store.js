// Things the backend doesn't store yet, kept in this browser (per device):
//   starred     saved recipes {id, name, area, cat, thumb}
//   recipeOn    which saved recipes are switched on in Shopping {mealId: true}
//   labels      your own labels for shopping items {shoppingId: "For Sunday brunch"}
//   invChoice   per shopping item: "yes" (goes into Inventory) or "nofood"
//   hideConfirm "don't show this message again" on the Shopping popup
//   buyAgain    things you marked eaten [{name, qty, unit}]
//   daysAhead   the Inventory "Show the next N days" number
//   reminders   expiry reminders {on, lead: days before the date}
//   remindersSent  which items have already had a notification
const KEY = "shelflife.v1";
let data = {};
try { data = JSON.parse(localStorage.getItem(KEY) || "{}") || {}; } catch { data = {}; }

const save = () => { try { localStorage.setItem(KEY, JSON.stringify(data)); } catch { /* private mode: keep in memory */ } };

export const store = {
  get(key, fallback) { return key in data ? data[key] : fallback; },
  set(key, value) { data[key] = value; save(); },
  update(key, fallback, fn) { data[key] = fn(key in data ? data[key] : fallback); save(); return data[key]; },
};
