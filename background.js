// Background script for Regex Tab Router (Tab Groups version)

let rules = [];
let groupCache = {}; // Maps group names to groupIds
let groupLocks = {}; // Maps group names to an in-flight get-or-create promise

// Valid Firefox tab group colors (tabGroups.Color enum). Anything else is coerced.
const VALID_GROUP_COLORS = ['grey', 'blue', 'red', 'yellow', 'green', 'pink', 'purple', 'cyan', 'orange'];

// Coerce a stored color into a valid tabGroups color, defaulting anything
// unrecognized to blue (tabGroups.update throws on an invalid color).
function normalizeColor(color) {
  if (!color) return 'blue';
  const c = String(color).toLowerCase();
  return VALID_GROUP_COLORS.includes(c) ? c : 'blue';
}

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

// Serialize get-or-create per group name. A single navigation fires several
// listeners (onCreated + onUpdated + onBeforeNavigate), all calling routeTab at
// once. Without this lock each would see "no group" and create its own, leaving
// you with 3 duplicate groups. Under the lock, callers for the same name run one
// at a time: the first creates the group, the rest find and reuse it.
function withGroupLock(groupName, fn) {
  const prev = groupLocks[groupName] || Promise.resolve();
  const next = prev.catch(() => {}).then(fn);
  groupLocks[groupName] = next;
  next.finally(() => {
    if (groupLocks[groupName] === next) {
      delete groupLocks[groupName];
    }
  });
  return next;
}

// Create a new tab group seeded with the given tab, then apply the rule's title
// and color. Returns { groupId, windowId }; throws on failure.
async function createGroup(groupName, groupColor, tabId) {
  // Creating a group from a tab places the group in that tab's current window.
  const groupId = await browser.tabs.group({ tabIds: [tabId] });
  const color = normalizeColor(groupColor);
  await browser.tabGroups.update(groupId, { title: groupName, color });
  const group = await browser.tabGroups.get(groupId);
  groupCache[groupName] = group.id;
  console.log(`Created group "${groupName}" (id ${group.id}, color ${color}) in window ${group.windowId}`);
  return { groupId: group.id, windowId: group.windowId };
}

// Find the group for a rule, creating it (with the rule's color) if it doesn't
// exist yet. The whole find-or-create runs under a per-name lock so concurrent
// navigation events can't spawn duplicate groups.
async function getOrCreateGroup(rule, tabId) {
  try {
    return await withGroupLock(rule.groupName, async () => {
      const existing = await findExistingGroup(rule.groupName);
      if (existing) return existing;
      return await createGroup(rule.groupName, rule.groupColor, tabId);
    });
  } catch (e) {
    console.error(`Error getting/creating group "${rule.groupName}":`, e);
    return null;
  }
}

// Move tab to appropriate group based on URL
async function routeTab(tabId, url, currentWindowId) {
  const rule = matchRule(url);

  if (!rule) {
    return; // No matching rule
  }

  // Never touch pinned tabs: grouping a pinned tab unpins it (and duplicate
  // handling could close it). Pinned tabs stay pinned and where they are.
  try {
    const current = await browser.tabs.get(tabId);
    if (current.pinned) {
      console.log(`Tab ${tabId} is pinned; skipping routing`);
      return;
    }
  } catch (e) {
    return; // Tab no longer exists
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
    // Find the target group, creating it (with the rule's color) if it's missing.
    const groupInfo = await getOrCreateGroup(rule, tabId);

    if (!groupInfo) {
      return; // Couldn't find or create the group
    }

    const { groupId: targetGroupId, windowId: targetWindowId } = groupInfo;

    // Re-fetch: creating the group may have already placed this tab in it.
    const tab = await browser.tabs.get(tabId);

    if (tab.groupId === targetGroupId) {
      console.log('Tab already in correct group');
    } else {
      // If the group lives in a different window, move the tab there first.
      if (tab.windowId !== targetWindowId) {
        console.log(`Moving tab ${tabId} from window ${tab.windowId} to window ${targetWindowId}`);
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

      // Optional: Focus the tab if specified. Only here — i.e. only when we
      // actually just moved it into a group. Doing this for tabs already in the
      // correct group would let late navigation events (redirects, SPA URL
      // changes) steal focus back after you've switched to another tab.
      if (rule.focusTab) {
        await browser.tabs.update(tabId, { active: true });
      }
    }
  } catch (e) {
    console.error(`Error routing tab ${tabId} (url ${url}) to group "${rule.groupName}":`, e);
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

// Listen for the START of a navigation. Catches the URL as typed/clicked, so a
// matching URL that then redirects *away* still gets grouped up front.
browser.webNavigation.onBeforeNavigate.addListener(async (details) => {
  if (details.frameId === 0) { // Main frame only
    console.log('Navigation detected:', details.url);
    const tab = await browser.tabs.get(details.tabId);
    await routeTab(details.tabId, details.url, tab.windowId);
  }
});

// Listen for the COMMITTED navigation. Unlike onBeforeNavigate, this fires with
// the FINAL url after server-side (HTTP 3xx) redirects resolve, so a tab that
// redirects INTO a pattern-matched URL still gets routed to its group.
browser.webNavigation.onCommitted.addListener(async (details) => {
  if (details.frameId === 0) { // Main frame only
    console.log('Navigation committed:', details.url);
    const tab = await browser.tabs.get(details.tabId);
    await routeTab(details.tabId, details.url, tab.windowId);
  }
});
