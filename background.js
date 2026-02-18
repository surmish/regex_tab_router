// Background script for Regex Tab Router (Tab Groups version)

let rules = [];
let groupCache = {}; // Maps group names to groupIds

// Load rules from storage
async function loadConfig() {
  const result = await browser.storage.sync.get(['rules']);
  rules = result.rules || [];
  console.log('Loaded rules:', rules);
}

// Initialize on startup
loadConfig();

// Listen for storage changes
browser.storage.onChanged.addListener((changes, area) => {
  if (area === 'sync' && changes.rules) {
    rules = changes.rules.newValue || [];
    console.log('Rules updated:', rules);
  }
});

// Check if a URL matches any rule
function matchRule(url) {
  for (const rule of rules) {
    if (!rule.enabled) continue;

    try {
      const regex = new RegExp(rule.pattern, rule.flags || 'i');
      if (regex.test(url)) {
        console.log(`URL "${url}" matched rule: ${rule.name}`);
        return rule;
      }
    } catch (e) {
      console.error(`Invalid regex pattern: ${rule.pattern}`, e);
    }
  }
  return null;
}

// Normalize URL by stripping query parameters and hash fragments
function normalizeUrl(url) {
  try {
    const urlObj = new URL(url);
    return urlObj.protocol + '//' + urlObj.host + urlObj.pathname;
  } catch (e) {
    console.error('Error normalizing URL:', url, e);
    return url;
  }
}

// Find duplicate tab with matching normalized URL
async function findDuplicateTab(url, excludeTabId) {
  const normalizedUrl = normalizeUrl(url);
  const allTabs = await browser.tabs.query({});

  for (const tab of allTabs) {
    if (tab.id === excludeTabId || !tab.url) continue;
    if (normalizeUrl(tab.url) === normalizedUrl) {
      console.log(`Found duplicate tab: ${tab.id} with URL ${tab.url}`);
      return tab;
    }
  }
  return null;
}

// Find an existing tab group by name (searches across ALL windows)
// Returns the group info if found, or null if not found
async function findExistingGroup(groupName) {
  // Check cache first
  if (groupCache[groupName]) {
    try {
      const group = await browser.tabGroups.get(groupCache[groupName]);
      if (group) {
        console.log(`Found cached group "${groupName}" with ID ${group.id}`);
        return { groupId: group.id, windowId: group.windowId };
      }
    } catch (e) {
      // Group no longer exists, remove from cache
      delete groupCache[groupName];
      console.log(`Cached group "${groupName}" no longer exists, removed from cache`);
    }
  }

  // Query for existing groups across ALL windows
  const allGroups = await browser.tabGroups.query({});
  const existingGroup = allGroups.find(g => g.title === groupName);

  if (existingGroup) {
    groupCache[groupName] = existingGroup.id;
    console.log(`Found existing group "${groupName}" with ID ${existingGroup.id} in window ${existingGroup.windowId}`);
    return { groupId: existingGroup.id, windowId: existingGroup.windowId };
  }

  // No existing group found
  console.log(`No existing group found for "${groupName}"`);
  return null;
}

// Move tab to appropriate group based on URL
async function routeTab(tabId, url, currentWindowId) {
  const rule = matchRule(url);

  if (!rule) {
    return; // No matching rule
  }

  // Check for duplicates if rule has preventDuplicates enabled
  if (rule.preventDuplicates) {
    const duplicateTab = await findDuplicateTab(url, tabId);

    if (duplicateTab) {
      try {
        // Focus existing tab
        await browser.tabs.update(duplicateTab.id, { active: true });

        // Focus window if in different window
        if (duplicateTab.windowId !== currentWindowId) {
          await browser.windows.update(duplicateTab.windowId, { focused: true });
        }

        // Close new tab
        await browser.tabs.remove(tabId);
        console.log(`Closed duplicate tab ${tabId}, focused existing tab ${duplicateTab.id}`);
        return; // Exit early - don't proceed with group routing
      } catch (e) {
        console.error('Error handling duplicate tab:', e);
        // Fall through to normal routing if error
      }
    }
  }

  try {
    const tab = await browser.tabs.get(tabId);

    // Find existing group (don't create new ones)
    const groupInfo = await findExistingGroup(rule.groupName);

    if (!groupInfo) {
      console.log(`Group "${rule.groupName}" doesn't exist, leaving tab ungrouped`);
      return; // Don't create new groups
    }

    const { groupId: targetGroupId, windowId: targetWindowId } = groupInfo;

    // Check if tab is already in the correct group
    if (tab.groupId === targetGroupId) {
      console.log('Tab already in correct group');
      return;
    }

    // If group is in a different window, move tab to that window first
    if (targetWindowId !== currentWindowId) {
      console.log(`Moving tab ${tabId} from window ${currentWindowId} to window ${targetWindowId}`);
      await browser.tabs.move(tabId, {
        windowId: targetWindowId,
        index: -1
      });
    }

    // Add tab to the group
    await browser.tabs.group({
      tabIds: [tabId],
      groupId: targetGroupId
    });

    console.log(`Moved tab ${tabId} to group ${targetGroupId} (${rule.groupName}) in window ${targetWindowId}`);

    // Optional: Focus the tab if specified
    if (rule.focusTab) {
      await browser.tabs.update(tabId, { active: true });
    }
  } catch (e) {
    console.error('Error routing tab:', e);
  }
}

// Listen for new tabs
browser.tabs.onCreated.addListener(async (tab) => {
  if (tab.url && tab.url !== 'about:blank' && tab.url !== 'about:newtab') {
    console.log('New tab created:', tab.url);
    await routeTab(tab.id, tab.url, tab.windowId);
  }
});

// Listen for URL changes in existing tabs
browser.tabs.onUpdated.addListener(async (tabId, changeInfo, tab) => {
  if (changeInfo.url) {
    console.log('Tab URL updated:', changeInfo.url);
    await routeTab(tabId, changeInfo.url, tab.windowId);
  }
});

// Listen for navigation events (catches more cases)
browser.webNavigation.onBeforeNavigate.addListener(async (details) => {
  if (details.frameId === 0) { // Main frame only
    console.log('Navigation detected:', details.url);
    const tab = await browser.tabs.get(details.tabId);
    await routeTab(details.tabId, details.url, tab.windowId);
  }
});
