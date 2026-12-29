# Regex Tab Router for Firefox

Automatically route tabs to specific Firefox tab groups based on regex URL patterns.

## Features

- Define regex patterns to match URLs
- Automatically move tabs to designated tab groups
- Automatically create the target group (with your chosen color) if it doesn't exist yet
- Set custom colors for each group
- Enable/disable rules individually
- Prevent duplicate tabs: automatically close new tabs and focus the existing one if the same URL is already open
- Pinned tabs are left alone: they stay pinned and are never grouped or closed as duplicates
- Clean, simple UI for managing rules
- Works with Firefox's native Tab Groups feature

## Requirements

- Firefox 142 or later (for Tab Groups API support)

## Installation (Development)

1. Open Firefox and navigate to `about:debugging`
2. Click "This Firefox" in the left sidebar
3. Click "Load Temporary Add-on"
4. Navigate to this directory and select `manifest.json`

The add-on will be active until you close Firefox. For permanent installation, you'll need to sign it through AMO (addons.mozilla.org).

## Usage

### Setting Up Rules

1. Click the extension icon in the toolbar
2. Click "Manage Rules" to open the options page
3. Fill in the form:
   - **Rule Name**: A friendly name (e.g., "Work Sites")
   - **URL Pattern**: A JavaScript regex (e.g., `^https://.*\.work\.com/.*`)
   - **Group Name**: Name for the tab group (e.g., "work")
   - **Group Color**: Visual color for the group
   - **Focus tab**: Whether to focus tabs when moved
   - **Prevent duplicate tabs**: Close new tabs and focus the existing one if the URL (ignoring query params and hash) is already open
   - **Enable this rule**: Whether the rule is active

### Example Patterns

- GitHub: `^https://github\.com/.*`
- All Google: `^https://.*\.google\.com/.*`
- Social media: `^https://.*(reddit|twitter|facebook)\.com/.*`
- Local dev: `localhost|127\.0\.0\.1`
- Work domains: `^https://.*\.(company|work)\.com/.*`
- Gmail only: `^https://mail\.google\.com/.*`

### How It Works

When you navigate to a URL (by typing in the address bar, clicking a link, or opening a new tab):

1. The extension checks if the URL matches any active rule (pinned tabs are always skipped, since grouping a tab would unpin it)
2. If the rule has **Prevent duplicate tabs** enabled and the URL is already open somewhere, the new tab is closed and the existing tab is focused instead
3. Otherwise, if a match is found, it identifies the target tab group and moves the tab into it
4. Groups are matched by name across all windows; if no group with that name exists yet, one is created (in the current window) using the rule's color
5. A single navigation triggers several browser events, but group creation is serialized per group name so only one group is ever created

## Technical Details

- Uses `tabs.group()` API for grouping tabs and creating new groups
- Uses `tabGroups` API for setting group title and color
- Uses `webNavigation` API to catch all navigation events
- Uses `storage.sync` for persisting rules
- Regex patterns are evaluated with the `i` flag (case-insensitive) by default
- Valid group colors: `grey`, `blue`, `red`, `yellow`, `green`, `pink`, `purple`, `cyan`, `orange`

## Permissions

- `tabs`: Required to move tabs between groups
- `tabGroups`: Required to create and manage tab groups
- `webNavigation`: Required to detect URL changes
- `storage`: Required to save rules
- `<all_urls>`: Required to read URLs from all tabs

## Troubleshooting

**Tabs aren't moving:**

- Check that the rule is enabled
- Verify your regex pattern matches the URL (test it in the browser console)
- Look for errors in the Browser Console (Ctrl+Shift+J)
- Ensure you're using Firefox 142 or later

**Duplicate tab prevention isn't working:**

- Make sure "Prevent duplicate tabs" is checked for the rule
- The comparison ignores query parameters and hash fragments — two URLs that differ only by `?query=...` or `#anchor` are treated as the same
- The tab must match the rule's URL pattern for duplicate detection to apply

**Groups have wrong color:**

- Group colors may appear differently based on your Firefox theme
- Check that the color is set correctly in the rule

**Regex not matching:**

- Remember to escape special characters: `.` should be `\.`
- Use `.*` for wildcards, not just `*`
- Test patterns at regex101.com

## License

MIT

## Sources

- [Firefox Tab Groups API](https://developer.mozilla.org/en-US/docs/Mozilla/Add-ons/WebExtensions/API/tabs/group)
- [WebExtensions Support for Tab Groups](https://blog.mozilla.org/addons/2025/04/30/webextensions-support-for-tab-groups/)
