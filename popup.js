// Popup script

async function updateStats() {
  const result = await browser.storage.local.get(['rules']);
  const rules = result.rules || [];

  const activeRules = rules.filter(r => r.enabled).length;

  // Get unique group names from rules
  const groupNames = new Set(rules.map(r => r.groupName));

  document.getElementById('ruleCount').textContent = `${activeRules}/${rules.length}`;
  document.getElementById('groupCount').textContent = groupNames.size;
}

document.getElementById('openOptions').addEventListener('click', () => {
  browser.runtime.openOptionsPage();
});

updateStats();
