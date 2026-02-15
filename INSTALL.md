# Installation Guide

## Requirements

You need **Firefox 138 or later** for this extension to work. Firefox 138 introduced the Tab Groups API.

Check your version: Type `about:support` in the address bar and look for "Version".

## Quick Start (5 minutes)

### Step 1: Load the Extension

1. Open Firefox
2. Type `about:debugging` in the address bar and press Enter
3. Click **"This Firefox"** in the left sidebar
4. Click the **"Load Temporary Add-on..."** button
5. Navigate to this folder: `/home/urmishs/Software/firefox_regex_grouping`
6. Select the `manifest.json` file
7. Click "Open"

You should see "Regex Tab Router" appear in the list of extensions.

### Step 2: Set Up Your First Rule

1. Click the extension icon in the Firefox toolbar (it has a `.*` symbol)
2. Click **"Manage Rules"**
3. Scroll down to "Add New Rule"
4. Try this example:
   - **Rule Name**: `GitHub`
   - **URL Pattern**: `^https://github\.com/.*`
   - **Group Name**: `github`
   - **Group Color**: `Blue`
   - Check **"Enable this rule"**
5. Click **"Add Rule"**

### Step 3: Test It

1. Open a new tab (Ctrl+T)
2. Type `github.com` and press Enter
3. The tab should automatically move to a new tab group called "github"
4. Check your tab groups sidebar (View > Sidebar > Tab Groups, or Ctrl+Shift+E)

That's it! The extension is working.

## Creating Rules

### Pattern Examples

```
GitHub only:
^https://github\.com/.*

All work domains:
^https://.*(work|company|internal)\.com/.*

Social media:
(reddit|twitter|facebook|instagram)\.com

Local development:
(localhost|127\.0\.0\.1)

Google services:
^https://.*\.google\.com/.*

Gmail specifically:
^https://mail\.google\.com/.*
```

### Tips

- Use `.` to match any character (escape it as `\.` for literal dots)
- Use `.*` for "anything"
- Use `(option1|option2)` for OR conditions
- Use `^` at the start for "must begin with"
- Use `$` at the end for "must end with"
- Test your regex at https://regex101.com/

## Available Group Colors

- Blue
- Red
- Yellow
- Green
- Pink
- Purple
- Cyan
- Orange
- Gray

## Limitations

**Temporary Add-on:**
This will be removed when you close Firefox. Each time you restart, you'll need to load it again via `about:debugging`.

**To Make It Permanent:**
1. Sign up at https://addons.mozilla.org
2. Submit the extension for review
3. Or use `web-ext sign` with your API credentials

**Tab Group Behavior:**
- Groups are created automatically when first matched
- If you manually delete a group, it will be recreated on next match
- Groups must contain at least one tab (empty groups are auto-removed by Firefox)

## Troubleshooting

**Extension icon doesn't appear:**
- Look for it in the overflow menu (puzzle piece icon)
- Right-click the toolbar and select "Customize Toolbar"
- Drag the extension icon to your toolbar

**Tabs not moving:**
- Open Browser Console (Ctrl+Shift+J) to see debug logs
- Check that your rule is enabled (visible in options page)
- Verify the regex pattern matches your URL
- Ensure you have Firefox 138+

**Pattern not matching:**
- Test your regex at regex101.com
- Remember to escape special characters
- Check the Browser Console for "Invalid regex" errors

**Groups not visible:**
- Open the Tab Groups sidebar: View > Sidebar > Tab Groups
- Or press Ctrl+Shift+E
- The sidebar should show all your groups

## Uninstalling

1. Go to `about:debugging`
2. Find "Regex Tab Router" under "This Firefox"
3. Click "Remove"

Your tab groups will remain but tabs will stop auto-routing.
