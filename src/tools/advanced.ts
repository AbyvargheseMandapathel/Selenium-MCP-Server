import { z } from 'zod';
import { until } from 'selenium-webdriver';
import { WebDriverManager, LocatorStrategy } from '../driver/manager.js';

const locatorStrategySchema = z.enum(['css', 'xpath', 'id', 'name', 'tag', 'class', 'text', 'partialText'])
  .default('css')
  .describe('Strategy to find element. Default: css');

export const executeScriptSchema = z.object({
  script: z.string().describe('JavaScript code to execute in browser context. Use "return" to return values.'),
  args: z.array(z.any()).optional().describe('Arguments to pass to script (accessible via arguments[0], arguments[1], etc.)')
});

export const waitForElementSchema = z.object({
  selector: z.string().describe('Selector for the target element'),
  strategy: locatorStrategySchema,
  condition: z.enum(['present', 'visible', 'clickable', 'invisible']).default('visible').describe('Condition to wait for (present, visible, clickable, invisible). Default: visible'),
  timeoutMs: z.number().int().positive().default(10000).describe('Timeout in milliseconds. Default: 10000')
});

export const manageTabsSchema = z.object({
  action: z.enum(['list', 'switch', 'new', 'close']).describe('Tab action: "list", "switch", "new", or "close"'),
  tabIndex: z.number().int().nonnegative().optional().describe('Zero-based index of tab to switch to (required when action is "switch")'),
  url: z.string().url().optional().describe('Optional URL to open when creating a new tab (when action is "new")')
});

export const manageCookiesSchema = z.object({
  action: z.enum(['get_all', 'get', 'set', 'delete', 'delete_all']).describe('Cookie action to perform'),
  name: z.string().optional().describe('Cookie name (for "get", "set", or "delete")'),
  value: z.string().optional().describe('Cookie value (for "set")'),
  domain: z.string().optional().describe('Cookie domain (for "set")'),
  path: z.string().optional().describe('Cookie path (for "set")'),
  secure: z.boolean().optional().describe('Cookie secure flag (for "set")'),
  httpOnly: z.boolean().optional().describe('Cookie httpOnly flag (for "set")')
});

export const switchFrameSchema = z.object({
  target: z.enum(['default', 'parent', 'element', 'index']).describe('Frame target to switch to'),
  frameIndex: z.number().int().nonnegative().optional().describe('Index of the frame (when target is "index")'),
  selector: z.string().optional().describe('Selector of iframe element (when target is "element")'),
  strategy: locatorStrategySchema.optional()
});

export async function handleExecuteScript(args: z.infer<typeof executeScriptSchema>) {
  const manager = WebDriverManager.getInstance();
  const driver = await manager.ensureDriver();
  const scriptArgs = args.args || [];
  const result = await driver.executeScript(args.script, ...scriptArgs);
  return {
    content: [
      {
        type: 'text' as const,
        text: JSON.stringify({ result }, null, 2)
      }
    ]
  };
}

export async function handleWaitForElement(args: z.infer<typeof waitForElementSchema>) {
  const manager = WebDriverManager.getInstance();
  const driver = await manager.ensureDriver();
  const locator = manager.resolveLocator(args.strategy as LocatorStrategy, args.selector);
  const timeout = args.timeoutMs || 10000;

  if (args.condition === 'present') {
    await driver.wait(until.elementLocated(locator), timeout);
  } else if (args.condition === 'visible') {
    const el = await driver.wait(until.elementLocated(locator), timeout);
    await driver.wait(until.elementIsVisible(el), timeout);
  } else if (args.condition === 'clickable') {
    const el = await driver.wait(until.elementLocated(locator), timeout);
    await driver.wait(until.elementIsVisible(el), timeout);
    await driver.wait(until.elementIsEnabled(el), timeout);
  } else if (args.condition === 'invisible') {
    const elements = await driver.findElements(locator);
    if (elements.length > 0) {
      await driver.wait(until.elementIsNotVisible(elements[0]), timeout);
    }
  }

  return {
    content: [
      {
        type: 'text' as const,
        text: `Condition "${args.condition}" satisfied for element ${args.strategy}="${args.selector}" within ${timeout}ms`
      }
    ]
  };
}

export async function handleManageTabs(args: z.infer<typeof manageTabsSchema>) {
  const manager = WebDriverManager.getInstance();
  const driver = await manager.ensureDriver();

  if (args.action === 'list') {
    const handles = await driver.getAllWindowHandles();
    const currentHandle = await driver.getWindowHandle();
    const tabsInfo = [];

    for (let i = 0; i < handles.length; i++) {
      await driver.switchTo().window(handles[i]);
      const title = await driver.getTitle();
      const url = await driver.getCurrentUrl();
      tabsInfo.push({
        index: i,
        handle: handles[i],
        title,
        url,
        isCurrent: handles[i] === currentHandle
      });
    }

    // Switch back to original active handle
    await driver.switchTo().window(currentHandle);

    return {
      content: [
        {
          type: 'text' as const,
          text: JSON.stringify(tabsInfo, null, 2)
        }
      ]
    };
  }

  if (args.action === 'switch') {
    if (args.tabIndex === undefined) {
      throw new Error('tabIndex is required when switching tabs');
    }
    const handles = await driver.getAllWindowHandles();
    if (args.tabIndex < 0 || args.tabIndex >= handles.length) {
      throw new Error(`Tab index ${args.tabIndex} out of range (total tabs: ${handles.length})`);
    }
    await driver.switchTo().window(handles[args.tabIndex]);
    const currentUrl = await driver.getCurrentUrl();
    const title = await driver.getTitle();
    return {
      content: [
        {
          type: 'text' as const,
          text: `Switched to tab index ${args.tabIndex} (${title}) - ${currentUrl}`
        }
      ]
    };
  }

  if (args.action === 'new') {
    await driver.switchTo().newWindow('tab');
    if (args.url) {
      await driver.get(args.url);
    }
    const currentUrl = await driver.getCurrentUrl();
    return {
      content: [
        {
          type: 'text' as const,
          text: `Opened new tab at: ${currentUrl}`
        }
      ]
    };
  }

  if (args.action === 'close') {
    await driver.close();
    const remainingHandles = await driver.getAllWindowHandles();
    if (remainingHandles.length > 0) {
      await driver.switchTo().window(remainingHandles[remainingHandles.length - 1]);
    }
    return {
      content: [
        {
          type: 'text' as const,
          text: `Current tab closed. ${remainingHandles.length} tab(s) remaining.`
        }
      ]
    };
  }

  throw new Error(`Unknown tab action: ${args.action}`);
}

export async function handleManageCookies(args: z.infer<typeof manageCookiesSchema>) {
  const manager = WebDriverManager.getInstance();
  const driver = await manager.ensureDriver();

  if (args.action === 'get_all') {
    const cookies = await driver.manage().getCookies();
    return {
      content: [{ type: 'text' as const, text: JSON.stringify(cookies, null, 2) }]
    };
  }

  if (args.action === 'get') {
    if (!args.name) throw new Error('Cookie name is required for "get" action');
    const cookie = await driver.manage().getCookie(args.name);
    return {
      content: [{ type: 'text' as const, text: JSON.stringify(cookie, null, 2) }]
    };
  }

  if (args.action === 'set') {
    if (!args.name || args.value === undefined) {
      throw new Error('Cookie "name" and "value" are required for "set" action');
    }
    await driver.manage().addCookie({
      name: args.name,
      value: args.value,
      domain: args.domain,
      path: args.path,
      secure: args.secure,
      httpOnly: args.httpOnly
    });
    return {
      content: [{ type: 'text' as const, text: `Cookie "${args.name}" set successfully` }]
    };
  }

  if (args.action === 'delete') {
    if (!args.name) throw new Error('Cookie name is required for "delete" action');
    await driver.manage().deleteCookie(args.name);
    return {
      content: [{ type: 'text' as const, text: `Cookie "${args.name}" deleted successfully` }]
    };
  }

  if (args.action === 'delete_all') {
    await driver.manage().deleteAllCookies();
    return {
      content: [{ type: 'text' as const, text: 'All cookies deleted successfully' }]
    };
  }

  throw new Error(`Unknown cookie action: ${args.action}`);
}

export async function handleSwitchFrame(args: z.infer<typeof switchFrameSchema>) {
  const manager = WebDriverManager.getInstance();
  const driver = await manager.ensureDriver();

  if (args.target === 'default') {
    await driver.switchTo().defaultContent();
    return {
      content: [{ type: 'text' as const, text: 'Switched to default/top page content' }]
    };
  }

  if (args.target === 'parent') {
    await driver.switchTo().parentFrame();
    return {
      content: [{ type: 'text' as const, text: 'Switched to parent frame' }]
    };
  }

  if (args.target === 'index') {
    if (args.frameIndex === undefined) throw new Error('frameIndex is required');
    await driver.switchTo().frame(args.frameIndex);
    return {
      content: [{ type: 'text' as const, text: `Switched to frame index ${args.frameIndex}` }]
    };
  }

  if (args.target === 'element') {
    if (!args.selector) throw new Error('selector is required for element frame target');
    const iframeElement = await manager.findElement((args.strategy || 'css') as LocatorStrategy, args.selector);
    await driver.switchTo().frame(iframeElement);
    return {
      content: [{ type: 'text' as const, text: `Switched to frame element: ${args.selector}` }]
    };
  }

  throw new Error(`Unknown frame target: ${args.target}`);
}
