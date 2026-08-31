import { z } from 'zod';
import { WebDriverManager, SupportedBrowser } from '../driver/manager.js';

export const launchBrowserSchema = z.object({
  browser: z.enum(['chrome', 'firefox', 'edge']).optional().describe('Browser to launch (chrome, firefox, edge). Default: chrome'),
  headless: z.boolean().optional().describe('Whether to run browser in headless mode. Default: true'),
  width: z.number().int().positive().optional().describe('Viewport width in pixels. Default: 1280'),
  height: z.number().int().positive().optional().describe('Viewport height in pixels. Default: 800'),
  userAgent: z.string().optional().describe('Custom User-Agent string'),
  args: z.array(z.string()).optional().describe('Additional browser launch flags/arguments'),
  proxy: z.string().optional().describe('Proxy server string, e.g., "http://localhost:8080"')
});

export const navigateSchema = z.object({
  url: z.string().url().describe('The full URL to navigate to (e.g. "https://example.com")')
});

export const navigateHistorySchema = z.object({
  action: z.enum(['back', 'forward', 'refresh']).describe('Browser navigation action: "back", "forward", or "refresh"')
});

export const setWindowSizeSchema = z.object({
  width: z.number().int().positive().describe('Width in pixels'),
  height: z.number().int().positive().describe('Height in pixels')
});

export async function handleLaunchBrowser(args: z.infer<typeof launchBrowserSchema>) {
  const manager = WebDriverManager.getInstance();
  const result = await manager.launch(args);
  return {
    content: [{ type: 'text' as const, text: result }]
  };
}

export async function handleCloseBrowser() {
  const manager = WebDriverManager.getInstance();
  const result = await manager.quit();
  return {
    content: [{ type: 'text' as const, text: result }]
  };
}

export async function handleNavigate(args: z.infer<typeof navigateSchema>) {
  const manager = WebDriverManager.getInstance();
  const driver = await manager.ensureDriver();
  await driver.get(args.url);
  const title = await driver.getTitle();
  const currentUrl = await driver.getCurrentUrl();
  return {
    content: [
      {
        type: 'text' as const,
        text: `Navigated to: ${currentUrl}\nPage Title: ${title}`
      }
    ]
  };
}

export async function handleGetCurrentUrl() {
  const manager = WebDriverManager.getInstance();
  const driver = await manager.ensureDriver();
  const currentUrl = await driver.getCurrentUrl();
  const title = await driver.getTitle();
  return {
    content: [
      {
        type: 'text' as const,
        text: JSON.stringify({ url: currentUrl, title }, null, 2)
      }
    ]
  };
}

export async function handleNavigateHistory(args: z.infer<typeof navigateHistorySchema>) {
  const manager = WebDriverManager.getInstance();
  const driver = await manager.ensureDriver();
  if (args.action === 'back') {
    await driver.navigate().back();
  } else if (args.action === 'forward') {
    await driver.navigate().forward();
  } else if (args.action === 'refresh') {
    await driver.navigate().refresh();
  }
  const currentUrl = await driver.getCurrentUrl();
  const title = await driver.getTitle();
  return {
    content: [
      {
        type: 'text' as const,
        text: `Action "${args.action}" completed.\nCurrent URL: ${currentUrl}\nPage Title: ${title}`
      }
    ]
  };
}

export async function handleSetWindowSize(args: z.infer<typeof setWindowSizeSchema>) {
  const manager = WebDriverManager.getInstance();
  const driver = await manager.ensureDriver();
  await driver.manage().window().setRect({ width: args.width, height: args.height });
  return {
    content: [
      {
        type: 'text' as const,
        text: `Window size set to ${args.width}x${args.height}`
      }
    ]
  };
}
