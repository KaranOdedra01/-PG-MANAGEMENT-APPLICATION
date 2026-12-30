export function navigateTabs(event) {
  if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
  const tabs = [...event.currentTarget.querySelectorAll('[role="tab"]:enabled')];
  const index = tabs.indexOf(event.target);
  if (index < 0) return;
  event.preventDefault();
  const next = { Home: 0, End: tabs.length - 1, ArrowLeft: index - 1, ArrowRight: index + 1 };
  const target = tabs[(next[event.key] + tabs.length) % tabs.length];
  target.focus();
  target.click();
}
