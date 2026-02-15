// Options page script

let rules = [];
let editingIndex = null;

// Load rules from storage
async function loadRules() {
  const result = await browser.storage.sync.get('rules');
  rules = result.rules || [];
  renderRules();
}

// Save rules to storage
async function saveRules() {
  await browser.storage.sync.set({ rules });
  showStatus('Rules saved successfully', 'success');
}

// Render rules list
function renderRules() {
  const container = document.getElementById('rulesList');

  if (rules.length === 0) {
    container.innerHTML = '<p style="color: #666;">No rules defined yet. Add one below!</p>';
    return;
  }

  container.innerHTML = rules.map((rule, index) => {
    // Sanitize color to prevent XSS (only allow valid CSS color names or hex)
    const safeColor = /^(#[0-9A-Fa-f]{6}|[a-z]+)$/.test(rule.groupColor) ? rule.groupColor : 'blue';
    return `
    <div class="rule-item ${rule.enabled ? '' : 'disabled'}">
      <div class="rule-header">
        <div>
          <div class="rule-name">${escapeHtml(rule.name)}</div>
          <div class="rule-pattern">Pattern: ${escapeHtml(rule.pattern)}</div>
          <div class="rule-group">Group: ${escapeHtml(rule.groupName)}<span class="color-badge" style="background:${safeColor};"></span></div>
        </div>
        <div class="rule-controls">
          <button class="secondary edit-rule" data-index="${index}">Edit</button>
          <button class="secondary toggle-rule" data-index="${index}">
            ${rule.enabled ? 'Disable' : 'Enable'}
          </button>
          <button class="danger delete-rule" data-index="${index}">Delete</button>
        </div>
      </div>
    </div>
  `;
  }).join('');

  // Attach event listeners to buttons
  attachRuleEventListeners();
}

// Add or update rule
document.getElementById('addRuleForm').addEventListener('submit', async (e) => {
  e.preventDefault();

  const name = document.getElementById('ruleName').value;
  const pattern = document.getElementById('rulePattern').value;
  const groupName = document.getElementById('ruleGroup').value;
  const groupColor = document.getElementById('ruleColor').value;
  const focusTab = document.getElementById('ruleFocus').checked;
  const enabled = document.getElementById('ruleEnabled').checked;

  // Validate regex
  try {
    new RegExp(pattern);
  } catch (e) {
    showStatus('Invalid regex pattern: ' + e.message, 'error');
    return;
  }

  const ruleData = {
    name,
    pattern,
    groupName,
    groupColor,
    focusTab,
    enabled,
    flags: 'i'
  };

  if (editingIndex !== null) {
    // Update existing rule
    rules[editingIndex] = ruleData;
    editingIndex = null;
    showStatus('Rule updated successfully', 'success');
  } else {
    // Add new rule
    rules.push(ruleData);
  }

  await saveRules();

  // Reset form
  resetForm();

  renderRules();
});

// Attach event listeners to rule buttons
function attachRuleEventListeners() {
  // Edit buttons
  document.querySelectorAll('.edit-rule').forEach(button => {
    button.addEventListener('click', (e) => {
      const index = parseInt(e.target.dataset.index);
      editRule(index);
    });
  });

  // Toggle buttons
  document.querySelectorAll('.toggle-rule').forEach(button => {
    button.addEventListener('click', async (e) => {
      const index = parseInt(e.target.dataset.index);
      rules[index].enabled = !rules[index].enabled;
      await saveRules();
      renderRules();
    });
  });

  // Delete buttons
  document.querySelectorAll('.delete-rule').forEach(button => {
    button.addEventListener('click', async (e) => {
      const index = parseInt(e.target.dataset.index);
      if (confirm('Are you sure you want to delete this rule?')) {
        rules.splice(index, 1);
        await saveRules();
        renderRules();
      }
    });
  });
}

// Edit a rule
function editRule(index) {
  const rule = rules[index];
  editingIndex = index;

  // Populate form with rule data
  document.getElementById('ruleName').value = rule.name;
  document.getElementById('rulePattern').value = rule.pattern;
  document.getElementById('ruleGroup').value = rule.groupName;
  document.getElementById('ruleColor').value = rule.groupColor || 'blue';
  document.getElementById('ruleFocus').checked = rule.focusTab || false;
  document.getElementById('ruleEnabled').checked = rule.enabled;

  // Update button text and show cancel button
  document.getElementById('submitButton').textContent = 'Update Rule';
  document.getElementById('cancelButton').style.display = 'inline-block';
  document.getElementById('formTitle').textContent = 'Edit Rule';

  // Scroll to form
  document.getElementById('addRuleForm').scrollIntoView({ behavior: 'smooth' });
}

// Reset form to add mode
function resetForm() {
  editingIndex = null;
  document.getElementById('addRuleForm').reset();
  document.getElementById('ruleEnabled').checked = true;
  document.getElementById('submitButton').textContent = 'Add Rule';
  document.getElementById('cancelButton').style.display = 'none';
  document.getElementById('formTitle').textContent = 'Add New Rule';
}

// Cancel editing
document.addEventListener('DOMContentLoaded', () => {
  const cancelButton = document.getElementById('cancelButton');
  if (cancelButton) {
    cancelButton.addEventListener('click', (e) => {
      e.preventDefault();
      resetForm();
    });
  }
});

// Show status message
function showStatus(message, type) {
  const statusEl = document.getElementById('statusMessage');
  statusEl.textContent = message;
  statusEl.className = `status-message ${type}`;
  statusEl.style.display = 'block';

  setTimeout(() => {
    statusEl.style.display = 'none';
  }, 3000);
}

// Escape HTML to prevent XSS
function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

// Initialize
loadRules();
