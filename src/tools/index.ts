import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import {
  launchBrowserSchema,
  navigateSchema,
  navigateHistorySchema,
  setWindowSizeSchema,
  handleLaunchBrowser,
  handleCloseBrowser,
  handleNavigate,
  handleGetCurrentUrl,
  handleNavigateHistory,
  handleSetWindowSize
} from './browser.js';
import {
  clickElementSchema,
  fillElementSchema,
  clearElementSchema,
  hoverElementSchema,
  selectDropdownSchema,
  pressKeySchema,
  handleClickElement,
  handleFillElement,
  handleClearElement,
  handleHoverElement,
  handleSelectDropdown,
  handlePressKey
} from './interaction.js';
import {
  getPageContentSchema,
  findElementsSchema,
  takeScreenshotSchema,
  getElementAttributeSchema,
  handleGetPageContent,
  handleFindElements,
  handleTakeScreenshot,
  handleGetElementAttribute
} from './content.js';
import {
  executeScriptSchema,
  waitForElementSchema,
  manageTabsSchema,
  manageCookiesSchema,
  switchFrameSchema,
  handleExecuteScript,
  handleWaitForElement,
  handleManageTabs,
  handleManageCookies,
  handleSwitchFrame
} from './advanced.js';

export function registerTools(server: McpServer) {
  // Browser Lifecycle & Navigation
  server.tool(
    'launch_browser',
    'Launch a browser instance (Chrome, Firefox, Edge) with optional headless mode, viewport dimensions, proxy, and custom arguments.',
    launchBrowserSchema.shape,
    async (args) => {
      try {
        return await handleLaunchBrowser(args);
      } catch (err: any) {
        return { isError: true, content: [{ type: 'text', text: `Error launching browser: ${err.message}` }] };
      }
    }
  );

  server.tool(
    'close_browser',
    'Close the active Selenium browser session and free resources.',
    {},
    async () => {
      try {
        return await handleCloseBrowser();
      } catch (err: any) {
        return { isError: true, content: [{ type: 'text', text: `Error closing browser: ${err.message}` }] };
      }
    }
  );

  server.tool(
    'navigate',
    'Navigate the active browser to a specified URL.',
    navigateSchema.shape,
    async (args) => {
      try {
        return await handleNavigate(args);
      } catch (err: any) {
        return { isError: true, content: [{ type: 'text', text: `Navigation error: ${err.message}` }] };
      }
    }
  );

  server.tool(
    'get_current_url',
    'Get current page URL and page title.',
    {},
    async () => {
      try {
        return await handleGetCurrentUrl();
      } catch (err: any) {
        return { isError: true, content: [{ type: 'text', text: `Error getting URL: ${err.message}` }] };
      }
    }
  );

  server.tool(
    'navigate_history',
    'Perform browser navigation actions: back, forward, or refresh.',
    navigateHistorySchema.shape,
    async (args) => {
      try {
        return await handleNavigateHistory(args);
      } catch (err: any) {
        return { isError: true, content: [{ type: 'text', text: `History navigation error: ${err.message}` }] };
      }
    }
  );

  server.tool(
    'set_window_size',
    'Set browser window width and height in pixels.',
    setWindowSizeSchema.shape,
    async (args) => {
      try {
        return await handleSetWindowSize(args);
      } catch (err: any) {
        return { isError: true, content: [{ type: 'text', text: `Error setting window size: ${err.message}` }] };
      }
    }
  );

  // Interaction Tools
  server.tool(
    'click_element',
    'Click an element matching selector strategy (css, xpath, id, name, text, partialText).',
    clickElementSchema.shape,
    async (args) => {
      try {
        return await handleClickElement(args);
      } catch (err: any) {
        return { isError: true, content: [{ type: 'text', text: `Error clicking element: ${err.message}` }] };
      }
    }
  );

  server.tool(
    'fill_element',
    'Type text into an input or textarea element.',
    fillElementSchema.shape,
    async (args) => {
      try {
        return await handleFillElement(args);
      } catch (err: any) {
        return { isError: true, content: [{ type: 'text', text: `Error filling element: ${err.message}` }] };
      }
    }
  );

  server.tool(
    'clear_element',
    'Clear text from an input or textarea element.',
    clearElementSchema.shape,
    async (args) => {
      try {
        return await handleClearElement(args);
      } catch (err: any) {
        return { isError: true, content: [{ type: 'text', text: `Error clearing element: ${err.message}` }] };
      }
    }
  );

  server.tool(
    'hover_element',
    'Hover mouse over a target element.',
    hoverElementSchema.shape,
    async (args) => {
      try {
        return await handleHoverElement(args);
      } catch (err: any) {
        return { isError: true, content: [{ type: 'text', text: `Error hovering element: ${err.message}` }] };
      }
    }
  );

  server.tool(
    'select_dropdown',
    'Select an option in a HTML <select> dropdown by value, visible text, or index.',
    selectDropdownSchema.shape,
    async (args) => {
      try {
        return await handleSelectDropdown(args);
      } catch (err: any) {
        return { isError: true, content: [{ type: 'text', text: `Error selecting dropdown: ${err.message}` }] };
      }
    }
  );

  server.tool(
    'press_key',
    'Send special keyboard keys (ENTER, TAB, ESCAPE, BACK_SPACE, ARROWS, etc.) to page or element.',
    pressKeySchema.shape,
    async (args) => {
      try {
        return await handlePressKey(args);
      } catch (err: any) {
        return { isError: true, content: [{ type: 'text', text: `Error pressing key: ${err.message}` }] };
      }
    }
  );

  // Content & Inspection
  server.tool(
    'get_page_content',
    'Retrieve text, full HTML source, or interactive structure outline of current page.',
    getPageContentSchema.shape,
    async (args) => {
      try {
        return await handleGetPageContent(args);
      } catch (err: any) {
        return { isError: true, content: [{ type: 'text', text: `Error getting page content: ${err.message}` }] };
      }
    }
  );

  server.tool(
    'find_elements',
    'Find and inspect elements matching a selector, returning tag, text, attributes, and visibility.',
    findElementsSchema.shape,
    async (args) => {
      try {
        return await handleFindElements(args);
      } catch (err: any) {
        return { isError: true, content: [{ type: 'text', text: `Error finding elements: ${err.message}` }] };
      }
    }
  );

  server.tool(
    'get_element_attribute',
    'Retrieve specific attribute or property (e.g. href, src, value, class) from an element.',
    getElementAttributeSchema.shape,
    async (args) => {
      try {
        return await handleGetElementAttribute(args);
      } catch (err: any) {
        return { isError: true, content: [{ type: 'text', text: `Error getting attribute: ${err.message}` }] };
      }
    }
  );

  server.tool(
    'take_screenshot',
    'Take a screenshot of the current page viewport or a specific element and return PNG image data.',
    takeScreenshotSchema.shape,
    async (args) => {
      try {
        return await handleTakeScreenshot(args);
      } catch (err: any) {
        return { isError: true, content: [{ type: 'text', text: `Error taking screenshot: ${err.message}` }] };
      }
    }
  );

  // Advanced Tools
  server.tool(
    'execute_script',
    'Execute arbitrary JavaScript code in the browser page context and return the result.',
    executeScriptSchema.shape,
    async (args) => {
      try {
        return await handleExecuteScript(args);
      } catch (err: any) {
        return { isError: true, content: [{ type: 'text', text: `Script execution error: ${err.message}` }] };
      }
    }
  );

  server.tool(
    'wait_for_element',
    'Wait until an element satisfies condition (present, visible, clickable, invisible).',
    waitForElementSchema.shape,
    async (args) => {
      try {
        return await handleWaitForElement(args);
      } catch (err: any) {
        return { isError: true, content: [{ type: 'text', text: `Wait condition error: ${err.message}` }] };
      }
    }
  );

  server.tool(
    'manage_tabs',
    'Manage browser tabs: list active tabs, switch tab, open new tab, or close tab.',
    manageTabsSchema.shape,
    async (args) => {
      try {
        return await handleManageTabs(args);
      } catch (err: any) {
        return { isError: true, content: [{ type: 'text', text: `Tab management error: ${err.message}` }] };
      }
    }
  );

  server.tool(
    'manage_cookies',
    'Manage browser cookies: get_all, get, set, delete, or delete_all.',
    manageCookiesSchema.shape,
    async (args) => {
      try {
        return await handleManageCookies(args);
      } catch (err: any) {
        return { isError: true, content: [{ type: 'text', text: `Cookie error: ${err.message}` }] };
      }
    }
  );

  server.tool(
    'switch_frame',
    'Switch execution context to an iframe, parent frame, or default document.',
    switchFrameSchema.shape,
    async (args) => {
      try {
        return await handleSwitchFrame(args);
      } catch (err: any) {
        return { isError: true, content: [{ type: 'text', text: `Frame switch error: ${err.message}` }] };
      }
    }
  );
}
