// Event queue helpers. Events are plain objects drained by presentation/tests.
export function emit(state, event) {
  if (!Array.isArray(state.events)) state.events = [];
  state.events.push(event);
  return event;
}

export function emitError(state, type, message, extra = {}) {
  return emit(state, { type, message, ...extra });
}

export function drainEvents(state) {
  const events = state.events || [];
  state.events = [];
  return events;
}
